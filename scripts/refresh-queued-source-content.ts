import { PrismaClient } from "@prisma/client";
import { buildSourceNativeContent, fetchSourceContext } from "@/lib/news/sourceContext";
import { readTimeEstimate } from "@/lib/utils";

const prisma = new PrismaClient();

function extractSourceUrl(articleContent: string, tags: string[]) {
  const sourceUrlTag = tags.find((tag) => tag.startsWith("source-url:"));
  if (sourceUrlTag) return sourceUrlTag.replace("source-url:", "").trim();
  const match = articleContent.match(/Source:\s*(https?:\/\/\S+)/i) || articleContent.match(/https?:\/\/\S+/i);
  return match ? match[1] || match[0] : null;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const rows = await prisma.article.findMany({
    where: {
      published: false,
      tags: { has: "triage:pending" },
    },
    orderBy: { createdAt: "desc" },
    take: 400,
  });

  let scanned = 0;
  let updated = 0;
  let skippedNoSource = 0;
  let sourceFetchFailed = 0;

  for (const row of rows) {
    scanned += 1;
    const sourceUrl = extractSourceUrl(row.content, row.tags);
    if (!sourceUrl) {
      skippedNoSource += 1;
      continue;
    }

    const ctx = await fetchSourceContext(sourceUrl);
    if (!ctx) {
      sourceFetchFailed += 1;
      continue;
    }

    const nextTitle = ctx.title || row.title;
    const nextExcerpt = ctx.description || row.excerpt || row.title.slice(0, 220);
    const nextContent = buildSourceNativeContent(ctx, row.excerpt || row.title, sourceUrl);
    const nextTags = row.tags
      .filter((tag) => !tag.startsWith("draft:source-native:"))
      .concat("draft:source-native:captured", "queue:refreshed-source-native");

    if (!dryRun) {
      await prisma.article.update({
        where: { id: row.id },
        data: {
          title: nextTitle,
          excerpt: nextExcerpt,
          content: nextContent,
          readTime: readTimeEstimate(nextContent),
          metaTitle: nextTitle,
          metaDescription: nextExcerpt,
          tags: nextTags,
        },
      });
    }
    updated += 1;
  }

  console.log(
    JSON.stringify(
      {
        dryRun,
        scanned,
        updated,
        skippedNoSource,
        sourceFetchFailed,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
