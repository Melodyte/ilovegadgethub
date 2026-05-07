import { BrandsSearchWidget } from "@/components/brand/BrandsSearchWidget";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function BrandsPage() {
  const brands = await prisma.brand.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { devices: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="eyebrow">
          Brand catalogue
        </p>
        <h1 className="page-title text-research-text">
          Browse every brand
        </h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          Find complete device archives by brand in a clean research-first directory.
        </p>
      </div>
      <BrandsSearchWidget initialBrands={brands} />
    </div>
  );
}
