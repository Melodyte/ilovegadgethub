import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://ilovegadgethub.vercel.app").replace(/\/$/, "");
  const now = new Date();

  const staticRoutes = [
    "",
    "/devices",
    "/brands",
    "/compare",
    "/news",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
  ].map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: path === "" ? 1 : 0.7,
  }));

  // Limit to keep the response under Google's 50k-URL cap.
  const [devices, brands, articles] = await Promise.all([
    prisma.device.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 25_000,
    }).catch(() => []),
    prisma.brand.findMany({
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 2_000,
    }).catch(() => []),
    prisma.article.findMany({
      where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
      select: { slug: true, updatedAt: true, publishedAt: true },
      orderBy: { publishedAt: "desc" },
      take: 10_000,
    }).catch(() => []),
  ]);

  const deviceRoutes = devices.map((d) => ({
    url: `${base}/devices/${d.slug}`,
    lastModified: d.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));
  const brandRoutes = brands.map((b) => ({
    url: `${base}/brands/${b.slug}`,
    lastModified: b.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));
  const articleRoutes = articles.map((a) => ({
    url: `${base}/news/${a.slug}`,
    lastModified: a.updatedAt,
    changeFrequency: "daily" as const,
    priority: 0.6,
  }));

  return [...staticRoutes, ...deviceRoutes, ...brandRoutes, ...articleRoutes];
}
