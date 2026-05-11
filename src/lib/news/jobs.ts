import { ArticleCategory, PrismaClient } from "@prisma/client";
import { TECH_TREND_SOURCES, type TechTrendSource } from "@/config/techTrendSources";
import { sendEmail } from "@/lib/api/email";
import { rewriteTrendWithOptionalAI } from "@/lib/news/aiTrendRewrite";
import { isLikelyDuplicate, sourceLinkHash } from "@/lib/news/dedupe";
import { collectNewsroomStoryLinks } from "@/lib/news/newsroom";
import { parseRssFeed } from "@/lib/news/rss";
import { buildSourceNativeContent, fetchSourceContext } from "@/lib/news/sourceContext";
import { scoreTrendCandidate } from "@/lib/news/triage";
import { readTimeEstimate, slugify } from "@/lib/utils";

type JobOptions = {
  dryRun?: boolean;
};

type TechWatchOptions = JobOptions & {
  limitPerSource?: number;
};

type PhoneImportOptions = JobOptions & {
  limitPerSource?: number;
};

type ArticleSnapshot = {
  title: string;
  content: string;
  tags: string[];
};

export type TechWatchSummary = {
  dryRun: boolean;
  scanned: number;
  queued: number;
  autoPublished: number;
  aiRewritten: number;
  sourceNativeCaptured: number;
  skippedMissingSourceBody: number;
  duplicates: number;
  sourceErrors: number;
  queuedTitles: string[];
};

export type PhoneImportSummary = {
  dryRun: boolean;
  scanned: number;
  queued: number;
  duplicates: number;
  sourceNativeCaptured: number;
  skippedMissingSourceBody: number;
  sourceErrors: number;
  queuedTitles: string[];
};

export type QueueDigestSummary = {
  sent: boolean;
  provider?: string;
  target?: string;
  totalQueued: number;
  techQueued: number;
  phoneQueued: number;
};

function getMappedCategory(rawCategory: string, title: string, preferred: "NEWS" | "RUMOR" | "LAUNCH_EVENT" | "GUIDE") {
  if (rawCategory === "review") return ArticleCategory.REVIEW;
  if (title.toLowerCase().includes("launch")) return ArticleCategory.LAUNCH_EVENT;
  return ArticleCategory[preferred];
}

function getPhoneCategory(source: TechTrendSource, title: string) {
  if (title.toLowerCase().includes("launch")) return ArticleCategory.LAUNCH_EVENT;
  return ArticleCategory[source.preferredCategory];
}

async function findAuthor(prisma: PrismaClient) {
  const author = await prisma.user.findFirst({
    where: { role: { in: ["ADMIN", "EDITOR"] } },
    orderBy: { createdAt: "asc" },
  });

  if (!author) {
    throw new Error("No ADMIN or EDITOR user found for article import.");
  }

  return author;
}

async function loadRecentArticles(prisma: PrismaClient, take = 800): Promise<ArticleSnapshot[]> {
  return prisma.article.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: { title: true, content: true, tags: true },
  });
}

export async function runTechNewsWatch(prisma: PrismaClient, options: TechWatchOptions = {}): Promise<TechWatchSummary> {
  const limitPerSource = options.limitPerSource ?? 6;
  const dryRun = !!options.dryRun;
  const enabledSources = TECH_TREND_SOURCES.filter((source) => source.enabled && source.feedUrl);
  const author = await findAuthor(prisma);
  const recentArticles = await loadRecentArticles(prisma);

  let scanned = 0;
  let queued = 0;
  let autoPublished = 0;
  let aiRewritten = 0;
  let sourceNativeCaptured = 0;
  let skippedMissingSourceBody = 0;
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
        if (!sourceContext?.body?.trim()) {
          skippedMissingSourceBody += 1;
          continue;
        }
        const finalTitle = sourceContext.title || rewritten.title;
        const finalExcerpt = sourceContext.description || rewritten.excerpt;
        const finalContent = buildSourceNativeContent(sourceContext, item.description, item.link);
        sourceNativeCaptured += 1;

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
                "draft:source-native:captured",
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
        } else {
          queued += 1;
          if (queuedTitles.length < 6) queuedTitles.push(finalTitle);
        }
      }
    } catch {
      sourceErrors += 1;
    }
  }

  return {
    dryRun,
    scanned,
    queued,
    autoPublished,
    aiRewritten,
    sourceNativeCaptured,
    skippedMissingSourceBody,
    duplicates,
    sourceErrors,
    queuedTitles,
  };
}

export async function runPhoneNewsImport(prisma: PrismaClient, options: PhoneImportOptions = {}): Promise<PhoneImportSummary> {
  const limitPerSource = options.limitPerSource ?? 8;
  const dryRun = !!options.dryRun;
  const phoneSources = TECH_TREND_SOURCES.filter((source) => source.enabled && source.listingUrl && source.baseTags.includes("phone-news"));
  const author = await findAuthor(prisma);
  const recentArticles = await loadRecentArticles(prisma);

  let scanned = 0;
  let queued = 0;
  let duplicates = 0;
  let sourceNativeCaptured = 0;
  let skippedMissingSourceBody = 0;
  let sourceErrors = 0;
  const queuedTitles: string[] = [];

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
        scanned += 1;
        const linkHash = sourceLinkHash(link.url);
        if (isLikelyDuplicate(link.title, linkHash, recentArticles)) {
          duplicates += 1;
          continue;
        }

        const context = await fetchSourceContext(link.url);
        if (!context?.body?.trim()) {
          skippedMissingSourceBody += 1;
          continue;
        }
        const title = context.title || link.title;
        const excerpt = context.description || link.title;
        const content = buildSourceNativeContent(context, link.title, link.url);
        const slugBase = slugify(title).slice(0, 82);
        const slug = `${slugBase}-${linkHash}`.slice(0, 95);
        sourceNativeCaptured += 1;

        if (!dryRun) {
          await prisma.article.upsert({
            where: { slug },
            create: {
              title,
              slug,
              content,
              excerpt,
              coverImage: "/images/editorial/home-news-hero-v1.png",
              authorId: author.id,
              category: getPhoneCategory(source, title),
              tags: [
                ...source.baseTags,
                ...source.defaultTopics.map((topic) => `topic:${topic.toLowerCase()}`),
                `source-id:${source.id}`,
                `source-link:${linkHash}`,
                "draft:source-native:captured",
                "triage:pending",
              ],
              published: false,
              readTime: readTimeEstimate(content),
              publishedAt: null,
              metaTitle: title,
              metaDescription: excerpt,
            },
            update: {
              title,
              content,
              excerpt,
              coverImage: "/images/editorial/home-news-hero-v1.png",
              category: getPhoneCategory(source, title),
              published: false,
              publishedAt: null,
              readTime: readTimeEstimate(content),
              metaTitle: title,
              metaDescription: excerpt,
            },
          });
        }

        recentArticles.unshift({ title, content, tags: [`source-link:${linkHash}`] });
        queued += 1;
        if (queuedTitles.length < 6) queuedTitles.push(title);
      }
    } catch {
      sourceErrors += 1;
    }
  }

  return {
    dryRun,
    scanned,
    queued,
    duplicates,
    sourceNativeCaptured,
    skippedMissingSourceBody,
    sourceErrors,
    queuedTitles,
  };
}

export async function sendCombinedQueueDigestIfConfigured(params: {
  techQueued: number;
  phoneQueued: number;
  sampleTitles: string[];
}) {
  const to = process.env.NEWS_ALERT_EMAIL?.trim();
  const webhook = process.env.NEWS_ALERT_WEBHOOK_URL?.trim();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://ilovegadgethub.vercel.app";
  const totalQueued = params.techQueued + params.phoneQueued;

  // Webhook fires even on zero so you can see the pipeline is alive.
  if (webhook) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event: "news.queue.update",
          totalQueued,
          techQueued: params.techQueued,
          phoneQueued: params.phoneQueued,
          sampleTitles: params.sampleTitles,
          adminUrl: `${appUrl}/admin/articles`,
          ranAt: new Date().toISOString(),
        }),
      });
    } catch {
      // webhook delivery is best-effort
    }
  }

  if (!to || totalQueued < 1) {
    return { sent: false, totalQueued, techQueued: params.techQueued, phoneQueued: params.phoneQueued } satisfies QueueDigestSummary;
  }

  const html = [
    "<h2>New news items queued for review</h2>",
    `<p><strong>${totalQueued}</strong> new items are waiting in your admin panel.</p>`,
    `<ul><li>Tech news: ${params.techQueued}</li><li>Phone news: ${params.phoneQueued}</li></ul>`,
    params.sampleTitles.length
      ? `<p>Sample queued headlines:</p><ul>${params.sampleTitles.map((title) => `<li>${title}</li>`).join("")}</ul>`
      : "",
    `<p><a href="${appUrl}/admin/articles">Open the admin queue</a> to review, edit, add cover image, and publish.</p>`,
  ].join("");

  const result = await sendEmail(to, `News queue update: ${totalQueued} new item(s)`, html);

  return {
    sent: !result.skipped,
    provider: result.via || "none",
    target: to,
    totalQueued,
    techQueued: params.techQueued,
    phoneQueued: params.phoneQueued,
  } satisfies QueueDigestSummary;
}
