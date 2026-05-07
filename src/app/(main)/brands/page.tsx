import { BrandDirectory } from "@/components/brand/BrandDirectory";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

export default function BrandsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const query = typeof searchParams.q === "string" ? searchParams.q.trim() : "";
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
      <form action="/brands" method="GET" className="max-w-2xl">
        <div className="flex gap-2">
          <Input name="q" defaultValue={query} placeholder="Search brands" className="h-12 rounded-none border-x-0 border-y bg-[rgba(255,255,255,0.26)] shadow-none backdrop-blur-xl" />
          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center border border-research-border bg-white/60 px-5 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
          >
            Search
          </button>
        </div>
      </form>

      <BrandDirectory query={query} />
    </div>
  );
}
