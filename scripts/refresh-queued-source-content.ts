import { PrismaClient } from "@prisma/client";
import { buildSourceNativeContent, fetchSourceContext } from "@/lib/news/sourceContext";
import { TECH_TREND_SOURCES } from "@/config/techTrendSources";
import { parseRssFeed } from "@/lib/news/rss";
import { sourceLinkHash } from "@/lib/news/dedupe";
import { readTimeEstimate } from "@/lib/utils";

const prisma = new PrismaClient();

function extractSourceUrl(articleContent: string, tags: string[]) {
  const sourceUrlTag = tags.find((tag) => tag.startsWith("source-url:"));
  if (sourceUrlTag) return sourceUrlTag.replace("source-url:", "").trim();
  const match = articleContent.match(/Source:\s*(https?:\/\/\S+)/i) || articleContent.match(/https?:\/\/\S+/i);
  return match ? match[1] || match[0] : null;
}

function extractSourceLinkHash(tags: string[]) {
  const tag = tags.find((entry) => entry.startsWith("source-link:"));
  return tag ? tag.replace("source-link:", "").trim() : null;
}

async function buildHashToUrlMap(limitPerSource = 40) {
  const map = new Map<string, string>();
  const enabled = TECH_TREND_SOURCES.filter((source) => source.enabled);
  for (const source of enabled) {
    try {
      const response = await fetch(source.feedUrl, {
        headers: { "user-agent": "ilovegadgethub-refresh-source/1.0" },
      });
      if (!response.ok) continue;
      const xml = await response.text();
      const items = parseRssFeed(xml).slice(0, limitPerSource);
      for (const item of items) {
        const url = item.link?.trim();
        if (!url) continue;
        map.set(sourceLinkHash(url), url);
      }
    } catch {
      // continue with available sources
    }
  }
  return map;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const hashToUrl = await buildHashToUrlMap();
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
  let recoveredFromHash = 0;
  let sourceFetchFailed = 0;

  for (const row of rows) {
    scanned += 1;
    let sourceUrl = extractSourceUrl(row.content, row.tags);
    if (!sourceUrl) {
      const hash = extractSourceLinkHash(row.tags);
      if (hash && hashToUrl.has(hash)) {
        sourceUrl = hashToUrl.get(hash) || null;
        if (sourceUrl) recoveredFromHash += 1;
      }
    }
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
        recoveredFromHash,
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
