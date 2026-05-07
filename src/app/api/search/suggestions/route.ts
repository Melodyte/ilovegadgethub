import { NextRequest } from "next/server";
import { Status } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { brandSearchTerms, normalizeBrandSlug } from "@/lib/brand-aliases";
import { enforceRateLimit } from "@/lib/rate-limit";
import { failure, success } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const key = `suggestions:${req.headers.get("x-forwarded-for") || "local"}`;
  if (!enforceRateLimit(key, 10, 60_000)) {
    return failure(429, { code: "RATE_LIMIT", message: "Too many requests" });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const brandSlug = searchParams.get("brand")?.trim() || undefined;
  const canonicalBrandSlug = brandSlug ? normalizeBrandSlug(brandSlug) : undefined;

  if (q.length < 1) {
    return success({ devices: [], brands: [] });
  }

  const searchTerms = brandSearchTerms(q);
  const deviceSearch = searchTerms.flatMap((term) => [
    { name: { contains: term, mode: "insensitive" as const } },
    { slug: { contains: term, mode: "insensitive" as const } },
  ]);
  const brandSearch = searchTerms.flatMap((term) => [
    { name: { contains: term, mode: "insensitive" as const } },
    { slug: { contains: term, mode: "insensitive" as const } },
  ]);

  const deviceWhere = canonicalBrandSlug
    ? {
        status: Status.PUBLISHED,
        brand: { slug: canonicalBrandSlug },
        OR: deviceSearch,
      }
    : {
        status: Status.PUBLISHED,
        OR: [
          ...deviceSearch,
          ...brandSearch.map((condition) => ({ brand: condition })),
        ],
      };

  const devices = await prisma.device.findMany({
    where: deviceWhere,
    select: {
      id: true,
      name: true,
      slug: true,
      mainImage: true,
      brand: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
    take: 8,
  });

  const brands =
    canonicalBrandSlug || !q
      ? []
      : await prisma.brand.findMany({
          where: {
            OR: brandSearch,
          },
          select: { id: true, name: true, slug: true },
          take: 5,
        });

  return success({ devices, brands });
}
