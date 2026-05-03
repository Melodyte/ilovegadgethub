import Link from "next/link";
import { prisma } from "@/lib/prisma";

type DirectoryBrand = Awaited<ReturnType<typeof getDirectoryBrands>>[number];

const FEATURED_BRAND_SLUGS = [
  "samsung",
  "apple",
  "xiaomi",
  "google",
  "huawei",
  "oneplus",
  "oppo",
  "vivo",
  "realme",
];

function isDirectoryBrand(brand: DirectoryBrand | undefined): brand is DirectoryBrand {
  return Boolean(brand);
}

async function getDirectoryBrands() {
  return prisma.brand.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      logo: true,
      _count: { select: { devices: true } },
    },
  });
}

export async function BrandDirectory() {
  const brands = await getDirectoryBrands();

  const brandBySlug = new Map(brands.map((brand) => [brand.slug, brand]));
  const featuredBrands = FEATURED_BRAND_SLUGS.map((slug) => brandBySlug.get(slug)).filter(isDirectoryBrand);
  const featuredSlugs = new Set(featuredBrands.map((brand) => brand.slug));
  const remainingBrands = brands.filter((brand) => !featuredSlugs.has(brand.slug));

  return (
    <section className="space-y-6">
      <div>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Popular Brands</h2>
          <Link href="/devices?page=1" className="text-sm text-primary underline">
            Browse all devices
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {featuredBrands.map((brand) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.slug}`}
              className="rounded-lg border border-primary/30 bg-primary/5 p-3 transition hover:border-primary hover:bg-primary/10 dark:border-primary/40 dark:bg-primary/10"
            >
              <p className="line-clamp-1 font-medium">{brand.name}</p>
              <p className="text-xs text-slate-500">{brand._count.devices} devices</p>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-2xl font-semibold">All Brands</h2>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {remainingBrands.map((brand) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.slug}`}
              className="rounded-lg border border-slate-200 p-3 transition hover:border-primary hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              <p className="line-clamp-1 font-medium">{brand.name}</p>
              <p className="text-xs text-slate-500">{brand._count.devices} devices</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
