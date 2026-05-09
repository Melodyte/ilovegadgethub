import { ArticleCategory, PrismaClient } from "@prisma/client";
import { TECH_TREND_SOURCES } from "@/config/techTrendSources";
import { parseRssFeed } from "@/lib/news/rss";
import { sourceLinkHash, isLikelyDuplicate } from "@/lib/news/dedupe";
import { rewriteTrendWithOptionalAI } from "@/lib/news/aiTrendRewrite";
import { scoreTrendCandidate } from "@/lib/news/triage";
import { buildSourceNativeContent, fetchSourceContext } from "@/lib/news/sourceContext";
import { readTimeEstimate, slugify } from "@/lib/utils";
import { sendEmail } from "@/lib/api/email";

const prisma = new PrismaClient();

function hasFlag(args: string[], name: string) {
  return args.includes(`--${name}`);
}

function readIntArg(args: string[], name: string, fallback: number) {
  const match = args.find((arg) => arg.startsWith(`--${name}=`));
  if (!match) return fallback;
  const value = Number.parseInt(match.split("=")[1] || "", 10);
  return Number.isFinite(value) ? value : fallback;
}

function getMappedCategory(rawCategory: string, title: string, preferred: "NEWS" | "RUMOR" | "LAUNCH_EVENT" | "GUIDE") {
  if (rawCategory === "review") return ArticleCategory.REVIEW;
  if (title.toLowerCase().includes("launch")) return ArticleCategory.LAUNCH_EVENT;
  return ArticleCategory[preferred];
}

async function sendAlertIfConfigured(payload: Record<string, unknown>) {
  const webhookUrl = process.env.NEWS_ALERT_WEBHOOK_URL?.trim();
  if (!webhookUrl) return false;
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
}

async function sendQueueDigestIfConfigured(totalQueued: number, sampleTitles: string[]) {
  const to = process.env.NEWS_ALERT_EMAIL?.trim();
  if (!to || totalQueued < 1) return { sent: false };
  const html = [
    "<h2>New tech news queued for review</h2>",
    `<p><strong>${totalQueued}</strong> new items are waiting in your admin panel.</p>`,
    sampleTitles.length
      ? `<p>Top queued headlines:</p><ul>${sampleTitles.map((title) => `<li>${title}</li>`).join("")}</ul>`
      : "",
    "<p>Open /admin/articles to review, edit, add cover image, and publish.</p>",
  ].join("");
  await sendEmail(to, `News queue update: ${totalQueued} new item(s)`, html);
  return { sent: true };
}

async function main() {
  const args = process.argv.slice(2);
  const limitPerSource = readIntArg(args, "limit-per-source", 6);
  const dryRun = hasFlag(args, "dry-run");
  const enabledSources = TECH_TREND_SOURCES.filter((source) => source.enabled && source.feedUrl);

  const author = await prisma.user.findFirst({
    where: { role: { in: ["ADMIN", "EDITOR"] } },
    orderBy: { createdAt: "asc" },
  });
  if (!author) throw new Error("No ADMIN or EDITOR user found for article import.");

  const recentArticles = await prisma.article.findMany({
    orderBy: { createdAt: "desc" },
    take: 800,
    select: { title: true, content: true, tags: true },
  });

  let scanned = 0;
  let queued = 0;
  let autoPublished = 0;
  let aiRewritten = 0;
  let sourceNativeCaptured = 0;
  let duplicates = 0;
  let sourceErrors = 0;
  const queuedTitles: string[] = [];

  for (const source of enabledSources) {
    try {
      const response = await fetch(source.feedUrl, {
        headers: { "user-agent": "ilovegadgethub-news-watch/1.0" },
      });
      if (!response.ok) {
        sourceErrors += 1;
        continue;
      }

      const xml = await response.text();
      const items = parseRssFeed(xml).slice(0, limitPerSource);

      for (const item of items) {
        scanned += 1;

        const linkHash = sourceLinkHash(item.link);
        const initialTitle = item.title?.trim() || "";
        if (!initialTitle) continue;
        if (isLikelyDuplicate(initialTitle, linkHash, recentArticles)) {
          duplicates += 1;
          continue;
        }

        const rewritten = source.allowRewrite
          ? await rewriteTrendWithOptionalAI({
              sourceName: source.name,
              sourceUrl: item.link,
              title: item.title,
              description: item.description,
            })
          : {
              title: item.title,
              excerpt: item.description.slice(0, 220),
              content: `What happened: ${item.description.slice(0, 380)}\n\nWhy it matters: This may affect devices, platforms, or launch timelines tracked on ilovegadgethub.\n\nSource: ${item.link}`,
              usedAi: false,
            };

        if (rewritten.usedAi) aiRewritten += 1;
        if (isLikelyDuplicate(rewritten.title, linkHash, recentArticles)) {
          duplicates += 1;
          continue;
        }

        const triage = scoreTrendCandidate({
          source,
          title: rewritten.title,
          description: rewritten.excerpt,
          publishedAt: Number.isNaN(item.pubDate.getTime()) ? new Date() : item.pubDate,
        });

        const sourceContext = await fetchSourceContext(item.link);
        const finalTitle = sourceContext?.title || rewritten.title;
        const finalExcerpt = sourceContext?.description || rewritten.excerpt;
        const finalContent = sourceContext
          ? buildSourceNativeContent(sourceContext, item.description, item.link)
          : rewritten.content;
        if (sourceContext) sourceNativeCaptured += 1;

        const mappedCategory = getMappedCategory(item.category, finalTitle, source.preferredCategory);
        const slugBase = slugify(finalTitle).slice(0, 82);
        const slug = `${slugBase}-${linkHash}`.slice(0, 95);
        const published = triage.shouldAutoPublish;

        if (!dryRun) {
          await prisma.article.upsert({
            where: { slug },
            create: {
              title: finalTitle,
              slug,
              content: finalContent,
              excerpt: finalExcerpt,
              coverImage: "/images/editorial/home-news-hero-v1.png",
              authorId: author.id,
              category: mappedCategory,
              tags: [
                ...source.baseTags,
                ...source.defaultTopics.map((topic) => `topic:${topic.toLowerCase()}`),
                `source-id:${source.id}`,
                `source-link:${linkHash}`,
                `triage:score:${triage.score}`,
                `triage:confidence:${triage.confidence}`,
                `draft:source-native:${sourceContext ? "captured" : "fallback"}`,
                published ? "triage:published:auto" : "triage:pending",
              ],
              published,
              readTime: readTimeEstimate(finalContent),
              publishedAt: published ? (Number.isNaN(item.pubDate.getTime()) ? new Date() : item.pubDate) : null,
              metaTitle: finalTitle,
              metaDescription: finalExcerpt,
            },
            update: {
              title: finalTitle,
              content: finalContent,
              excerpt: finalExcerpt,
              category: mappedCategory,
              readTime: readTimeEstimate(finalContent),
              metaTitle: finalTitle,
              metaDescription: finalExcerpt,
            },
          });
        }

        recentArticles.unshift({
          title: finalTitle,
          content: finalContent,
          tags: [`source-link:${linkHash}`],
        });

        if (published) {
          autoPublished += 1;
          await sendAlertIfConfigured({
            event: "news.auto_published",
            title: finalTitle,
            source: source.name,
            score: triage.score,
            slug,
            url: item.link,
          });
        } else {
          queued += 1;
          if (queuedTitles.length < 6) queuedTitles.push(finalTitle);
        }
      }
    } catch {
      sourceErrors += 1;
    }
  }

  const emailDigest = dryRun ? { sent: false } : await sendQueueDigestIfConfigured(queued, queuedTitles);

  console.log(
    JSON.stringify(
      {
        dryRun,
        scanned,
        queued,
        autoPublished,
        aiRewritten,
        sourceNativeCaptured,
        duplicates,
        sourceErrors,
        emailDigestSent: emailDigest.sent,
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
