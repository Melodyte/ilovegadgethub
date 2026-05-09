import { PrismaClient, ArticleCategory } from "@prisma/client";
import { TECH_TREND_SOURCES } from "@/config/techTrendSources";
import { parseRssFeed } from "@/lib/news/rss";
import { rewriteTrendWithOptionalAI } from "@/lib/news/aiTrendRewrite";
import { buildSourceNativeContent, fetchSourceContext } from "@/lib/news/sourceContext";
import { isLikelyDuplicate, sourceLinkHash } from "@/lib/news/dedupe";
import { readTimeEstimate, slugify } from "@/lib/utils";

const prisma = new PrismaClient();

async function main() {
  const limitPerSource = Number(process.argv[2] ?? "8");
  const enabledSources = TECH_TREND_SOURCES.filter((source) => source.enabled && source.feedUrl);
  const author = await prisma.user.findFirst({
    where: { role: { in: ["ADMIN", "EDITOR"] } },
    orderBy: { createdAt: "asc" },
  });
  if (!author) throw new Error("No ADMIN or EDITOR user found for article import.");

  const recentArticles = await prisma.article.findMany({
    where: { published: true },
    orderBy: { publishedAt: "desc" },
    take: 500,
    select: { title: true, content: true, tags: true },
  });

  let imported = 0;
  let aiRewritten = 0;
  let sourceNativeCaptured = 0;
  let skippedAsDuplicate = 0;
  let sourceErrors = 0;

  for (const sourceProfile of enabledSources) {
    try {
      const res = await fetch(sourceProfile.feedUrl, {
        headers: { "user-agent": "ilovegadgethub-tech-trend-importer/1.0" },
      });
      if (!res.ok) {
        sourceErrors += 1;
        continue;
      }
      const xml = await res.text();
      const items = parseRssFeed(xml).slice(0, limitPerSource);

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

        const mappedCategory =
          item.category === "review"
            ? ArticleCategory.REVIEW
            : item.title.toLowerCase().includes("launch")
              ? ArticleCategory.LAUNCH_EVENT
              : ArticleCategory[sourceProfile.preferredCategory];

        const content = sourceContext
          ? buildSourceNativeContent(sourceContext, item.description, item.link)
          : rewritten.content;
        const excerpt = sourceContext?.description || rewritten.excerpt;
        if (sourceContext) sourceNativeCaptured += 1;
        const slug = slugify(title).slice(0, 90);

        await prisma.article.upsert({
          where: { slug },
          create: {
            title,
            slug,
            content,
            excerpt,
            coverImage: "/images/editorial/home-news-hero-v1.png",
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
            coverImage: "/images/editorial/home-news-hero-v1.png",
            category: mappedCategory,
            published: true,
            readTime: readTimeEstimate(content),
            publishedAt: Number.isNaN(item.pubDate.getTime()) ? new Date() : item.pubDate,
            metaTitle: title,
            metaDescription: excerpt,
          },
        });

        recentArticles.unshift({ title, content, tags: [`source-link:${linkHash}`] });
        imported += 1;
      }
    } catch (_error) {
      sourceErrors += 1;
    }
  }

  console.log(JSON.stringify({ imported, aiRewritten, sourceNativeCaptured, skippedAsDuplicate, sourceErrors }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
