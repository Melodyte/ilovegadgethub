import { load } from "cheerio";
import { stripHtml } from "@/lib/news/trendBrief";

export type SourceContext = {
  title: string;
  description: string;
  body: string;
};

function normalize(text: string) {
  return stripHtml(text).replace(/\s+/g, " ").trim();
}

function joinBestParagraphs($: ReturnType<typeof load>) {
  const blocks = $("article p, main p, .post-content p, .entry-content p, p")
    .toArray()
    .map((node) => normalize($(node).text()))
    .filter((text) => text.length > 40 && text.length < 700);

  const unique: string[] = [];
  for (const block of blocks) {
    if (!unique.some((seen) => seen === block)) unique.push(block);
    if (unique.length >= 18) break;
  }
  return unique.join("\n");
}

export async function fetchSourceContext(url: string, timeoutMs = 15000): Promise<SourceContext | null> {
  const sourceUrl = (url || "").trim();
  if (!/^https?:\/\//i.test(sourceUrl)) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(sourceUrl, {
      signal: controller.signal,
      headers: { "user-agent": "ilovegadgethub-source-context/1.0" },
    });
    if (!response.ok) return null;

    const html = await response.text();
    const $ = load(html);

    const title =
      normalize($("meta[property='og:title']").attr("content") || "") ||
      normalize($("title").text() || "");
    const description =
      normalize($("meta[property='og:description']").attr("content") || "") ||
      normalize($("meta[name='description']").attr("content") || "");
    const body = joinBestParagraphs($);

    if (!title && !description && !body) return null;
    return { title, description, body };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function buildSourceNativeContent(context: SourceContext, fallbackDescription: string, sourceUrl: string) {
  const safeTitle = normalize(context.title);
  const safeDescription = normalize(context.description || fallbackDescription);
  const safeBody = normalize(context.body).replace(/\. /g, ".\n");

  return [
    safeTitle ? `Title: ${safeTitle}` : "",
    safeDescription ? `Summary: ${safeDescription}` : "",
    "",
    safeBody || safeDescription || "No article body captured from source page.",
    "",
    `Source: ${sourceUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
}
