import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function extractOgImage(html: string) {
  const primary =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  return primary?.[1] || null;
}

function cleanArticleContent(content: string) {
  return content
    .replace(
      /\n*Source note: This brief was independently rewritten from publicly reported facts in GSMArena's coverage\. Original source: https?:\/\/\S+/gi,
      "",
    )
    .trim();
}

async function main() {
  const rows = await prisma.article.findMany({
    where: { published: true },
    select: { id: true, slug: true, content: true, coverImage: true },
  });

  let updated = 0;

  for (const row of rows) {
    const urls = row.content.match(/https?:\/\/\S+/g) || [];
    const sourceUrl = urls[urls.length - 1];
    const nextContent = cleanArticleContent(row.content);
    let nextCoverImage = row.coverImage;

    if (sourceUrl) {
      try {
        const response = await fetch(sourceUrl, {
          headers: { "user-agent": "Mozilla/5.0 ilovegadgethub/1.0" },
        });
        const html = await response.text();
        const ogImage = extractOgImage(html);
        if (ogImage) nextCoverImage = ogImage;
      } catch {
        // Keep the existing cover if the source page cannot be reached.
      }
    }

    if (nextContent !== row.content || nextCoverImage !== row.coverImage) {
      await prisma.article.update({
        where: { id: row.id },
        data: {
          content: nextContent,
          coverImage: nextCoverImage,
        },
      });
      updated += 1;
    }
  }

  console.log(JSON.stringify({ updated }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
