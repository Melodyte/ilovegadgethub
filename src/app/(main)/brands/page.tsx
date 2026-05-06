import { BrandDirectory } from "@/components/brand/BrandDirectory";

export const dynamic = "force-dynamic";

export default function BrandsPage() {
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
          Find complete device archives by brand, including Xiaomi, Samsung, Apple, Google, and the older catalogues we imported.
        </p>
      </div>

      <BrandDirectory />
    </div>
  );
}
