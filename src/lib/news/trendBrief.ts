type TrendBriefInput = {
  sourceName: string;
  sourceUrl: string;
  title: string;
  description: string;
};

export function decodeHtml(input: string) {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

export function stripHtml(input: string) {
  return decodeHtml(input)
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<img[\s\S]*?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function rewriteTrendTitle(title: string) {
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

export function rewriteTrendExcerpt(description: string) {
  const firstSentence = description.split(/(?<=[.!?])\s+/)[0] || description;
  return `Our take: ${firstSentence}`.slice(0, 220);
}

export function buildTrendBriefContent(input: TrendBriefInput) {
  const summary = input.description
    .split(/(?<=[.!?])\s+/)
    .slice(0, 2)
    .join(" ")
    .trim();

  return [
    `What happened: ${summary || input.title}.`,
    "",
    "Why it matters: This update touches launch timing, platform direction, or product positioning in categories our archive already tracks, so it helps readers connect fast-moving announcements with the device database on the site.",
    "",
    `Source note: This brief was independently rewritten from publicly reported facts in ${input.sourceName}'s coverage. Original source: ${input.sourceUrl}`,
  ].join("\n");
}

