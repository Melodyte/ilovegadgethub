import { NextRequest } from "next/server";
import { Category, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deviceSchema, paginationSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/auth-guards";
import { listDevices } from "@/lib/db/devices";

function rateKey(req: NextRequest, scope: string) {
  return `${scope}:${req.headers.get("x-forwarded-for") || "local"}`;
}

export async function GET(req: NextRequest) {
  if (!enforceRateLimit(rateKey(req, "devices-read"), 100, 60_000)) return failure(429, { code: "RATE_LIMIT", message: "Too many requests" });
  const { searchParams } = new URL(req.url);
  const parsed = paginationSchema.safeParse({ page: searchParams.get("page") || 1, limit: searchParams.get("limit") || 20 });
  if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid pagination", details: parsed.error.flatten() });

  const { items, total } = await listDevices(parsed.data.page, parsed.data.limit, {
    q: searchParams.get("q") || undefined,
    brand: searchParams.get("brand") || undefined,
    category: searchParams.get("category") && searchParams.get("category")! in Category ? (searchParams.get("category") as Category) : undefined,
    minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined,
    maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined,
    sort: (searchParams.get("sort") as "latest" | "popular" | "price_asc" | "price_desc" | "rating" | null) || "latest",
  });
  return success(items, { page: parsed.data.page, limit: parsed.data.limit, total });
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(["ADMIN"]);
    const body = await req.json();
    const parsed = deviceSchema.safeParse(body);
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });

    const created = await prisma.device.create({ data: { ...parsed.data } as Prisma.DeviceUncheckedCreateInput });
    return success(created);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}


