import { stripHtml } from "@/lib/news/trendBrief";

export type FeedItem = {
  title: string;
  link: string;
  pubDate: Date;
  description: string;
  category: string;
};

function extractTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? match[1].trim() : "";
}

export function parseRssFeed(xml: string): FeedItem[] {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  return items.map((match) => {
    const block = match[1];
    return {
      title: stripHtml(extractTag(block, "title")),
      link: stripHtml(extractTag(block, "link")),
      pubDate: new Date(stripHtml(extractTag(block, "pubDate"))),
      description: stripHtml(extractTag(block, "description")),
      category: stripHtml(extractTag(block, "category")).toLowerCase(),
    };
  });
}

