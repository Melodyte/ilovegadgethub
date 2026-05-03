import { BrandDirectory } from "@/components/brand/BrandDirectory";

export const dynamic = "force-dynamic";

export default function BrandsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">
          Brand catalogue
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          Browse every brand
        </h1>
        <p className="max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Find complete device archives by brand, including Xiaomi, Samsung, Apple, Google, and the older catalogues we imported.
        </p>
      </div>

      <BrandDirectory />
    </div>
  );
}
