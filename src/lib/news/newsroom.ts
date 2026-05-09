import { load } from "cheerio";
import { TechTrendSource } from "@/config/techTrendSources";

export type NewsroomStoryLink = {
  title: string;
  url: string;
};

function resolveUrl(baseUrl: string, href: string) {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return null;
  }
}

export function collectNewsroomStoryLinks(source: TechTrendSource, html: string): NewsroomStoryLink[] {
  if (!source.listingUrl) return [];
  const $ = load(html);
  const selector = source.linkSelector || "a";
  const results: NewsroomStoryLink[] = [];
  const seen = new Set<string>();

  $(selector)
    .toArray()
    .forEach((node) => {
      const rawHref = $(node).attr("href") || "";
      const url = resolveUrl(source.listingUrl || source.homepageUrl, rawHref);
      const title = ($(node).text() || "").replace(/\s+/g, " ").trim();
      if (!url || !title) return;
      if (seen.has(url)) return;
      if (source.id === "apple_iphone_newsroom" && !url.includes("/newsroom/")) return;
      if (source.id === "samsung_mobile_newsroom" && !url.includes("/us/")) return;
      if (source.id === "google_pixel_blog" && !url.includes("/products/") && !url.includes("/devices/")) return;
      const normalizedTitle = title.toLowerCase();
      if (source.includeTitleKeywords?.length) {
        const matchesInclude = source.includeTitleKeywords.some((keyword) => normalizedTitle.includes(keyword.toLowerCase()));
        if (!matchesInclude) return;
      }
      if (source.excludeTitleKeywords?.length) {
        const matchesExclude = source.excludeTitleKeywords.some((keyword) => normalizedTitle.includes(keyword.toLowerCase()));
        if (matchesExclude) return;
      }
      seen.add(url);
      results.push({ title, url });
    });

  return results.slice(0, 30);
}
