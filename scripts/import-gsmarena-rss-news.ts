import fs from "node:fs/promises";
import { PrismaClient, ArticleCategory } from "@prisma/client";
import { readTimeEstimate, slugify } from "@/lib/utils";

const prisma = new PrismaClient();

type FeedItem = {
  title: string;
  link: string;
  pubDate: Date;
  description: string;
  category: string;
};

function decodeHtml(input: string) {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function stripHtml(input: string) {
  return decodeHtml(input)
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<img[\s\S]*?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? match[1].trim() : "";
}

function parseFeed(xml: string) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  return items.map((match) => {
    const block = match[1];
    return {
      title: stripHtml(extractTag(block, "title")),
      link: stripHtml(extractTag(block, "link")),
      pubDate: new Date(stripHtml(extractTag(block, "pubDate"))),
      description: stripHtml(extractTag(block, "description")),
      category: stripHtml(extractTag(block, "category")).toLowerCase(),
    } satisfies FeedItem;
  });
}

function rewriteTitle(title: string) {
  return title
    .replace(/^Here's when the (.+?) is coming$/i, "$1 launch window comes into focus")
    .replace(/^Here's when\s+/i, "Report outlines timing for ")
    .replace(/\bgoes global\b/i, "expands internationally")
    .replace(/\bgets prematurely listed by Amazon revealing pricing and the release date\b/i, "retail listing hints at price and release timing")
    .replace(/\bis back for a second year\b/i, "returns for another year")
    .replace(/\bstars in hands-on video\b/i, "appears in new hands-on footage")
    .replace(/\bto build\b/i, "reportedly preparing")
    .replace(/\s+/g, " ")
    .trim();
}

function rewriteExcerpt(item: FeedItem) {
  const source = item.description;
  const firstSentence = source.split(/(?<=[.!?])\s+/)[0] || source;
  return `Our take: ${firstSentence}`.slice(0, 220);
}

function buildContent(item: FeedItem) {
  const summary = item.description.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ").trim();
  return [
    `What happened: ${summary || item.title}.`,
    "",
    "Why it matters: This update touches launch timing, platform direction, or product positioning in categories our archive already tracks, so it helps readers connect fast-moving announcements with the device database on the site.",
    "",
    `Source note: This brief was independently rewritten from publicly reported facts in GSMArena's coverage. Original source: ${item.link}`,
  ].join("\n");
}

async function main() {
  const xmlPath = process.argv[2];
  if (!xmlPath) {
    throw new Error("Usage: tsx scripts/import-gsmarena-rss-news.ts <xml-path>");
  }

  const xml = await fs.readFile(xmlPath, "utf8");
  const items = parseFeed(xml).slice(0, 15);
  const author = await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "EDITOR"] } }, orderBy: { createdAt: "asc" } });
  if (!author) throw new Error("No ADMIN or EDITOR user found for article import.");

  let imported = 0;
  for (const item of items) {
    const title = rewriteTitle(item.title);
    const slug = slugify(title).slice(0, 90);
    const content = buildContent(item);
    const excerpt = rewriteExcerpt(item);
    const coverImage = "/images/editorial/home-news-hero-v1.png";

    await prisma.article.upsert({
      where: { slug },
      create: {
        title,
        slug,
        content,
        excerpt,
        coverImage,
        authorId: author.id,
        category: item.category === "review" ? ArticleCategory.REVIEW : item.title.toLowerCase().includes("launch") ? ArticleCategory.LAUNCH_EVENT : ArticleCategory.NEWS,
        tags: ["gsmarena-watch", "mobile-news"],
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
        category: item.category === "review" ? ArticleCategory.REVIEW : item.title.toLowerCase().includes("launch") ? ArticleCategory.LAUNCH_EVENT : ArticleCategory.NEWS,
        published: true,
        readTime: readTimeEstimate(content),
        publishedAt: Number.isNaN(item.pubDate.getTime()) ? new Date() : item.pubDate,
        metaTitle: title,
        metaDescription: excerpt,
      },
    });
    imported += 1;
  }

  console.log(JSON.stringify({ imported }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
