import { listDevices } from "@/lib/db/devices";
import { SearchResults } from "@/components/search/SearchResults";
import { FilterSidebar } from "@/components/search/FilterSidebar";
import { AISearchAssistant } from "@/components/search/AISearchAssistant";
import { Category } from "@prisma/client";
import Link from "next/link";

export default async function DevicesPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const page = Number(searchParams.page || 1);
  const q = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const brand = typeof searchParams.brand === "string" ? searchParams.brand : undefined;
  const sort = typeof searchParams.sort === "string" ? searchParams.sort : undefined;
  const minPrice =
    typeof searchParams.minPrice === "string" && searchParams.minPrice.length > 0 ? Number(searchParams.minPrice) : undefined;
  const maxPrice =
    typeof searchParams.maxPrice === "string" && searchParams.maxPrice.length > 0 ? Number(searchParams.maxPrice) : undefined;
  const rawCategory = typeof searchParams.category === "string" ? searchParams.category : undefined;
  const category = rawCategory && rawCategory in Category ? (rawCategory as Category) : undefined;

  const { items, total } = await listDevices(page, 20, {
    q,
    brand,
    category,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    sort: sort as "latest" | "popular" | "price_asc" | "price_desc" | "rating" | undefined,
  });
  const totalPages = Math.max(1, Math.ceil(total / 20));

  const baseParams = new URLSearchParams();
  if (q) baseParams.set("q", q);
  if (brand) baseParams.set("brand", brand);
  if (sort) baseParams.set("sort", sort);
  if (category) baseParams.set("category", category);
  if (typeof minPrice === "number" && Number.isFinite(minPrice)) baseParams.set("minPrice", String(minPrice));
  if (typeof maxPrice === "number" && Number.isFinite(maxPrice)) baseParams.set("maxPrice", String(maxPrice));

  const hrefForPage = (targetPage: number) => {
    const params = new URLSearchParams(baseParams.toString());
    params.set("page", String(targetPage));
    return `/devices?${params.toString()}`;
  };

  const hrefForCategory = (targetCategory?: Category) => {
    const params = new URLSearchParams(baseParams.toString());
    params.delete("page");
    if (targetCategory) {
      params.set("category", targetCategory);
    } else {
      params.delete("category");
    }
    return `/devices?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="eyebrow">Device archive</p>
        <h1 className="page-title text-research-text">All Devices</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          Browse the full catalog by brand, category, and search terms while keeping the focus on specs, model history, and comparison-ready discovery.
        </p>
      </div>
      <AISearchAssistant />

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <FilterSidebar
        values={{
          q,
          brand,
          category,
          sort,
          minPrice: typeof minPrice === "number" && Number.isFinite(minPrice) ? String(minPrice) : "",
          maxPrice: typeof maxPrice === "number" && Number.isFinite(maxPrice) ? String(maxPrice) : "",
        }}
      />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-research-textMuted">
          <Link href={hrefForCategory(undefined)} className={`rounded-md border px-3 py-2 transition ${!category ? "border-primary/30 bg-research-highlightSoft/70 text-primary" : "border-research-border bg-research-elevated hover:border-primary/30 hover:text-primary"}`}>
            All
          </Link>
          <Link href={hrefForCategory(Category.MOBILE_DEVICES)} className={`rounded-md border px-3 py-2 transition ${category === Category.MOBILE_DEVICES ? "border-primary/30 bg-research-highlightSoft/70 text-primary" : "border-research-border bg-research-elevated hover:border-primary/30 hover:text-primary"}`}>
            Mobile devices
          </Link>
          <Link href={hrefForCategory(Category.SMARTWATCH)} className={`rounded-md border px-3 py-2 transition ${category === Category.SMARTWATCH ? "border-primary/30 bg-research-highlightSoft/70 text-primary" : "border-research-border bg-research-elevated hover:border-primary/30 hover:text-primary"}`}>
            Smartwatch
          </Link>
        </div>

        <div className="surface-panel rounded-xl flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">Results overview</p>
            <p className="mt-1 text-sm text-research-textMuted">
              Showing {items.length} devices on page {page} of {totalPages} (total {total}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-research-textMuted">
            {category ? <span className="rounded-md border border-research-border bg-research-elevated px-3 py-2">{category.replace(/_/g, " ")}</span> : null}
            {brand ? <span className="rounded-md border border-research-border bg-research-elevated px-3 py-2">{brand}</span> : null}
            <span className="rounded-md border border-research-border bg-research-highlightSoft/70 px-3 py-2">{sort || "latest"}</span>
          </div>
        </div>
        <SearchResults devices={items} />
        <div className="flex items-center justify-between">
          {page > 1 ? (
            <Link href={hrefForPage(page - 1)} className="text-primary underline">
              Previous
            </Link>
          ) : (
            <span />
          )}
          {page < totalPages ? (
            <Link href={hrefForPage(page + 1)} className="text-primary underline">
              Next
            </Link>
          ) : null}
        </div>
      </div>
      </div>
    </div>
  );
}

