import { NextRequest } from "next/server";
import { Category } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";

type DeviceSort = "latest" | "popular" | "price_asc" | "price_desc" | "rating";

type SearchIntent = {
  q?: string;
  brand?: string;
  category?: Category;
  minPrice?: number;
  maxPrice?: number;
  sort?: DeviceSort;
};

function parseMoney(input: string) {
  const normalized = input.replace(/,/g, "").toLowerCase();
  const match = normalized.match(/(\d+(?:\.\d+)?)(k)?/);
  if (!match) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return undefined;
  return match[2] ? Math.round(value * 1000) : Math.round(value);
}

function extractPriceBounds(text: string): Pick<SearchIntent, "minPrice" | "maxPrice"> {
  const between = text.match(/between\s+\$?([\d,.k]+)\s+(?:and|to)\s+\$?([\d,.k]+)/i);
  if (between) {
    const min = parseMoney(between[1]);
    const max = parseMoney(between[2]);
    return { minPrice: min, maxPrice: max };
  }

  const under = text.match(/(?:under|below|less than|max)\s+\$?([\d,.k]+)/i);
  const over = text.match(/(?:over|above|more than|at least|min)\s+\$?([\d,.k]+)/i);
  return {
    minPrice: over ? parseMoney(over[1]) : undefined,
    maxPrice: under ? parseMoney(under[1]) : undefined,
  };
}

function extractSort(text: string): DeviceSort | undefined {
  const source = text.toLowerCase();
  if (/(top rated|best rated|highest rated|rating)/.test(source)) return "rating";
  if (/(popular|trending|most viewed)/.test(source)) return "popular";
  if (/(cheap|cheapest|lowest price|price low|budget)/.test(source)) return "price_asc";
  if (/(premium|expensive|flagship|highest price)/.test(source)) return "price_desc";
  if (/(newest|latest|recent)/.test(source)) return "latest";
  return undefined;
}

function extractCategory(text: string): Category | undefined {
  const source = text.toLowerCase();
  if (/(watch|smartwatch|wearable)/.test(source)) return Category.SMARTWATCH;
  if (/(phone|mobile|smartphone|android|iphone)/.test(source)) return Category.MOBILE_DEVICES;
  return undefined;
}

function stripNoise(text: string) {
  return text
    .replace(/\b(show|find|search|for|me|please|devices|device|with|that|the|and|or|under|over|between|to|and|less|than|more|at|least|max|min|top|best|rated|popular|latest|newest|cheap|cheapest|premium|expensive)\b/gi, " ")
    .replace(/\$?[\d,.]+k?/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toQueryString(intent: SearchIntent) {
  const params = new URLSearchParams();
  if (intent.q) params.set("q", intent.q);
  if (intent.brand) params.set("brand", intent.brand);
  if (intent.category) params.set("category", intent.category);
  if (intent.minPrice !== undefined) params.set("minPrice", String(intent.minPrice));
  if (intent.maxPrice !== undefined) params.set("maxPrice", String(intent.maxPrice));
  if (intent.sort) params.set("sort", intent.sort);
  params.set("page", "1");
  return params.toString();
}

export async function GET(req: NextRequest) {
  const key = `ai-search:${req.headers.get("x-forwarded-for") || "local"}`;
  if (!enforceRateLimit(key, 20, 60_000)) return failure(429, { code: "RATE_LIMIT", message: "Too many requests" });

  const { searchParams } = new URL(req.url);
  const prompt = searchParams.get("prompt")?.trim();
  if (!prompt || prompt.length < 2) return failure(400, { code: "BAD_REQUEST", message: "prompt is required" });

  const brands = await prisma.brand.findMany({ select: { slug: true, name: true } });
  const source = prompt.toLowerCase();
  const brandMatch = brands.find((brand) => source.includes(brand.slug) || source.includes(brand.name.toLowerCase()));

  const price = extractPriceBounds(prompt);
  const category = extractCategory(prompt);
  const sort = extractSort(prompt);
  const q = stripNoise(prompt);

  const intent: SearchIntent = {
    q: q.length > 1 ? q : undefined,
    brand: brandMatch?.slug,
    category,
    minPrice: price.minPrice,
    maxPrice: price.maxPrice,
    sort,
  };

  const query = toQueryString(intent);
  return success({
    intent,
    query,
    url: `/devices?${query}`,
  });
}

