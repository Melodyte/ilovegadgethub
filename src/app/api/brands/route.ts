import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { brandSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const brands = await prisma.brand.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { devices: true } },
    },
    take: 40,
  });
  return success(brands);
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(["ADMIN"]);
    const body = await req.json();
    const parsed = brandSchema.safeParse(body);
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });
    const brand = await prisma.brand.create({ data: parsed.data });
    return success(brand);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

