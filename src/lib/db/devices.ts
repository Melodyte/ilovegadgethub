import { Prisma, Category, Status } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type DeviceFilters = {
  q?: string;
  brand?: string;
  category?: Category;
  minPrice?: number;
  maxPrice?: number;
  sort?: "latest" | "popular" | "price_asc" | "price_desc" | "rating";
};

export const deviceCardSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  avgRating: true,
  releaseDate: true,
  category: true,
  mainImage: true,
  brand: {
    select: {
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.DeviceSelect;

export async function listDevices(page: number, limit: number, filters: DeviceFilters) {
  const where: Prisma.DeviceWhereInput = {
    status: Status.PUBLISHED,
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { slug: { contains: filters.q, mode: "insensitive" } },
            { brand: { name: { contains: filters.q, mode: "insensitive" } } },
            { keyFacts: { chipset: { contains: filters.q, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(filters.brand ? { brand: { slug: filters.brand } } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.minPrice || filters.maxPrice
      ? { price: { gte: filters.minPrice, lte: filters.maxPrice } }
      : {}),
  };

  const orderBy: Prisma.DeviceOrderByWithRelationInput =
    filters.sort === "popular"
      ? { views: "desc" }
      : filters.sort === "price_asc"
        ? { price: "asc" }
        : filters.sort === "price_desc"
          ? { price: "desc" }
          : filters.sort === "rating"
            ? { avgRating: "desc" }
            : { createdAt: "desc" };

  const [items, total] = await Promise.all([
    prisma.device.findMany({
      where,
      select: deviceCardSelect,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.device.count({ where }),
  ]);

  return { items, total };
}

export async function getDeviceById(id: string) {
  return prisma.device.findUnique({ where: { id }, include: { brand: true, reviews: true } });
}

export async function getDeviceBySlug(slug: string) {
  return prisma.device.findUnique({
    where: { slug },
    include: { brand: true, reviews: { where: { status: "APPROVED" }, include: { user: true } } },
  });
}

