import fs from "node:fs/promises";
import { PrismaClient, ArticleCategory } from "@prisma/client";
import { readTimeEstimate, slugify } from "@/lib/utils";
import { getTechTrendSourceById } from "@/config/techTrendSources";
import { rewriteTrendWithOptionalAI } from "@/lib/news/aiTrendRewrite";
import { buildSourceNativeContent, fetchSourceContext } from "@/lib/news/sourceContext";
import { isLikelyDuplicate, sourceLinkHash } from "@/lib/news/dedupe";
import { parseRssFeed } from "@/lib/news/rss";

const prisma = new PrismaClient();

async function main() {
  const xmlPath = process.argv[2];
  if (!xmlPath) {
    throw new Error("Usage: tsx scripts/import-gsmarena-rss-news.ts <xml-path> [source-id]");
  }
  const sourceId = process.argv[3] ?? "gsmarena_news_rss";
  const sourceProfile = getTechTrendSourceById(sourceId);
  if (!sourceProfile) {
    throw new Error(`Unknown source id: ${sourceId}`);
  }

  const xml = await fs.readFile(xmlPath, "utf8");
  const items = parseRssFeed(xml).slice(0, 15);
  const recentArticles = await prisma.article.findMany({
    where: { published: true },
    orderBy: { publishedAt: "desc" },
    take: 350,
    select: { title: true, content: true, tags: true },
  });
  const author = await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "EDITOR"] } }, orderBy: { createdAt: "asc" } });
  if (!author) throw new Error("No ADMIN or EDITOR user found for article import.");

  let imported = 0;
  let aiRewritten = 0;
  let sourceNativeCaptured = 0;
  let skippedAsDuplicate = 0;
  for (const item of items) {
    const rewritten = await rewriteTrendWithOptionalAI({
      sourceName: sourceProfile.name,
      sourceUrl: item.link,
      title: item.title,
      description: item.description,
    });
    if (rewritten.usedAi) aiRewritten += 1;

    const sourceContext = await fetchSourceContext(item.link);
    const title = sourceContext?.title || rewritten.title;
    const linkHash = sourceLinkHash(item.link);

    if (isLikelyDuplicate(title, linkHash, recentArticles)) {
      skippedAsDuplicate += 1;
      continue;
    }

    const slug = slugify(title).slice(0, 90);
    const content = sourceContext
      ? buildSourceNativeContent(sourceContext, item.description, item.link)
      : rewritten.content;
    const excerpt = sourceContext?.description || rewritten.excerpt;
    if (sourceContext) sourceNativeCaptured += 1;
    const coverImage = "/images/editorial/home-news-hero-v1.png";

    const mappedCategory =
      item.category === "review"
        ? ArticleCategory.REVIEW
        : item.title.toLowerCase().includes("launch")
          ? ArticleCategory.LAUNCH_EVENT
          : ArticleCategory[sourceProfile.preferredCategory];

    await prisma.article.upsert({
      where: { slug },
      create: {
        title,
        slug,
        content,
        excerpt,
        coverImage,
        authorId: author.id,
        category: mappedCategory,
        tags: [
          ...sourceProfile.baseTags,
          ...sourceProfile.defaultTopics.map((topic) => `topic:${topic.toLowerCase()}`),
          `source-id:${sourceProfile.id}`,
          `source-link:${linkHash}`,
          `draft:source-native:${sourceContext ? "captured" : "fallback"}`,
        ],
        published: true,
        readTime: readTimeEstimate(content),
        publishedAt: Number.isNaN(item.pubDate.getTime()) ? new Date() : item.pubDate,
        metaTitle: title,
        metaDescription: excerpt,
      },
      update: {
        title,
        content,
        excerpt,
        coverImage,
        category: mappedCategory,
        published: true,
        readTime: readTimeEstimate(content),
        publishedAt: Number.isNaN(item.pubDate.getTime()) ? new Date() : item.pubDate,
        metaTitle: title,
        metaDescription: excerpt,
      },
    });
    recentArticles.unshift({
      title,
      content,
      tags: [`source-link:${linkHash}`],
    });
    imported += 1;
  }

  console.log(JSON.stringify({ imported, aiRewritten, sourceNativeCaptured, skippedAsDuplicate }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
