import { NextRequest } from "next/server";
import { listDevices } from "@/lib/db/devices";
import { enforceRateLimit } from "@/lib/rate-limit";
import { failure, success } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const key = `search:${req.headers.get("x-forwarded-for") || "local"}`;
  if (!enforceRateLimit(key, 10, 60_000)) return failure(429, { code: "RATE_LIMIT", message: "Too many requests" });
  const { searchParams } = new URL(req.url);
  const { items, total } = await listDevices(Number(searchParams.get("page") || 1), Number(searchParams.get("limit") || 20), {
    q: searchParams.get("q") || undefined,
    brand: searchParams.get("brand") || undefined,
    sort: (searchParams.get("sort") as "latest" | "popular" | "price_asc" | "price_desc" | "rating" | null) || "latest",
  });
  return success(items, { total });
}

