import { PrismaClient, ArticleCategory } from "@prisma/client";
import { TECH_TREND_SOURCES } from "@/config/techTrendSources";
import { collectNewsroomStoryLinks } from "@/lib/news/newsroom";
import { fetchSourceContext, buildSourceNativeContent } from "@/lib/news/sourceContext";
import { readTimeEstimate, slugify } from "@/lib/utils";
import { sourceLinkHash, isLikelyDuplicate } from "@/lib/news/dedupe";

const prisma = new PrismaClient();

async function main() {
  const limitPerSource = Number(process.argv[2] ?? "8");
  const phoneSources = TECH_TREND_SOURCES.filter((source) => source.enabled && source.listingUrl && source.baseTags.includes("phone-news"));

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
  let skipped = 0;
  let sourceErrors = 0;

  for (const source of phoneSources) {
    if (!source.listingUrl) continue;
    try {
      const response = await fetch(source.listingUrl, {
        headers: { "user-agent": "ilovegadgethub-phone-news-importer/1.0" },
      });
      if (!response.ok) {
        sourceErrors += 1;
        continue;
      }

      const html = await response.text();
      const links = collectNewsroomStoryLinks(source, html).slice(0, limitPerSource);

      for (const link of links) {
        const linkHash = sourceLinkHash(link.url);
        if (isLikelyDuplicate(link.title, linkHash, recentArticles)) {
          skipped += 1;
          continue;
        }

        const context = await fetchSourceContext(link.url);
        const title = context?.title || link.title;
        const excerpt = context?.description || link.title;
        const content = context
          ? buildSourceNativeContent(context, link.title, link.url)
          : `Title: ${link.title}\n\nSource: ${link.url}`;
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
            category: ArticleCategory.NEWS,
            tags: [
              ...source.baseTags,
              `source-id:${source.id}`,
              `source-link:${linkHash}`,
              `source-native:${context ? "captured" : "listing-only"}`,
            ],
            published: true,
            readTime: readTimeEstimate(content),
            publishedAt: new Date(),
            metaTitle: title,
            metaDescription: excerpt,
          },
          update: {
            title,
            content,
            excerpt,
            coverImage: "/images/editorial/home-news-hero-v1.png",
            category: ArticleCategory.NEWS,
            published: true,
            readTime: readTimeEstimate(content),
            publishedAt: new Date(),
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

  console.log(JSON.stringify({ imported, skipped, sourceErrors }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
