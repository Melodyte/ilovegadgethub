import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 900; // 15 min cache

function escapeXml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://ilovegadgethub.vercel.app").replace(/\/$/, "");
  const articles = await prisma.article.findMany({
    where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 40,
    select: { title: true, slug: true, excerpt: true, publishedAt: true, createdAt: true, category: true },
  });

  const items = articles
    .map((article) => {
      const link = `${appUrl}/news/${article.slug}`;
      const pub = (article.publishedAt ?? article.createdAt).toUTCString();
      return [
        "  <item>",
        `    <title>${escapeXml(article.title)}</title>`,
        `    <link>${link}</link>`,
        `    <guid isPermaLink="true">${link}</guid>`,
        `    <pubDate>${pub}</pubDate>`,
        `    <category>${escapeXml(article.category)}</category>`,
        article.excerpt ? `    <description>${escapeXml(article.excerpt)}</description>` : "",
        "  </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>ilovegadgethub — News</title>
  <link>${appUrl}</link>
  <description>Latest gadget news, launches, reviews, and comparisons.</description>
  <language>en</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
</channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=900, s-maxage=900",
    },
  });
}
