import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";

type DirectoryBrand = Awaited<ReturnType<typeof getDirectoryBrands>>[number];

const FEATURED_BRAND_SLUGS = [
  "samsung",
  "apple",
  "xiaomi",
  "google",
  "oneplus",
  "oppo",
  "vivo",
  "sony",
];
const BRAND_TILE_MAP: Record<string, string> = {
  samsung: "/images/brand-tiles/samsung.png",
  apple: "/images/brand-tiles/apple.png",
  xiaomi: "/images/brand-tiles/xiaomi.png",
  google: "/images/brand-tiles/google.png",
  oneplus: "/images/brand-tiles/oneplus.png",
  vivo: "/images/brand-tiles/vivo.png",
  oppo: "/images/brand-tiles/oppo.png",
  sony: "/images/brand-tiles/sony.png",
};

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
          <div>
            <p className="eyebrow">Brands</p>
            <h2 className="section-title mt-2 text-research-text">Popular Brands</h2>
          </div>
          <Link href="/devices?page=1" className="text-sm font-semibold text-primary underline underline-offset-4">
            Browse all devices
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {featuredBrands.map((brand) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.slug}`}
              className="surface-elevated flex min-h-[108px] flex-col justify-between p-4 transition hover:-translate-y-1 hover:border-primary/30"
            >
              <div className="relative h-10 w-full max-w-[130px]">
                <Image
                  src={BRAND_TILE_MAP[brand.slug] || "/images/logo.svg"}
                  alt={brand.name}
                  fill
                  className="object-contain object-left"
                  sizes="130px"
                />
              </div>
              <div className="pt-2">
                <p className="text-xs uppercase tracking-[0.15em] text-research-textMuted">{brand._count.devices} devices</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <h2 className="section-title mb-4 text-research-text">All Brands</h2>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {remainingBrands.map((brand) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.slug}`}
              className="surface-muted rounded-lg p-4 transition hover:border-primary/30 hover:bg-white/75"
            >
              <p className="line-clamp-1 font-semibold text-research-text">{brand.name}</p>
              <p className="mt-2 text-[11px] uppercase tracking-[0.15em] text-research-textMuted">{brand._count.devices} devices</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
