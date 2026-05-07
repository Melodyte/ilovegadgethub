import Link from "next/link";
import { prisma } from "@/lib/prisma";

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
  const brands = (await getDirectoryBrands()).filter(
    (brand) =>
      !brand.name.toLowerCase().includes("specreview test") &&
      !brand.slug.toLowerCase().includes("specreview-test"),
  );

  return (
    <section className="space-y-4">
      <div className="mb-1 flex items-end justify-between">
        <h2 className="section-title text-research-text">All Brands</h2>
        <Link href="/devices?page=1" className="text-sm font-semibold text-primary underline underline-offset-4">
          Browse all devices
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {brands.map((brand) => (
          <Link
            key={brand.id}
            href={`/brands/${brand.slug}`}
            className="surface-muted p-4 transition hover:border-primary/30 hover:bg-white/75"
          >
            <p className="line-clamp-1 text-base font-semibold text-research-text">{brand.name}</p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.15em] text-research-textMuted">{brand._count.devices} devices</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
