import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { deviceIds: string[]; slug?: string };
  if (!Array.isArray(body.deviceIds) || body.deviceIds.length < 2 || body.deviceIds.length > 4) {
    return failure(400, { code: "BAD_REQUEST", message: "deviceIds must contain between 2 and 4 devices" });
  }

  const base = body.slug || `compare-${Date.now()}`;
  let slug = base;
  let attempt = 0;

  // Ensure unique shareable URL even when users compare similar device sets.
  while (attempt < 5) {
    const exists = await prisma.comparison.findUnique({ where: { slug } });
    if (!exists) break;
    attempt += 1;
    slug = `${base}-${Date.now().toString().slice(-4)}-${attempt}`;
  }

  const comparison = await prisma.comparison.create({ data: { slug, deviceIds: body.deviceIds } });
  return success(comparison);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  if (!slug) return failure(400, { code: "BAD_REQUEST", message: "slug query param is required" });
  const comparison = await prisma.comparison.findUnique({ where: { slug } });
  if (!comparison) return failure(404, { code: "NOT_FOUND", message: "Comparison not found" });
  return success(comparison);
}

