import { listDevices } from "@/lib/db/devices";
import { SearchResults } from "@/components/search/SearchResults";
import { FilterSidebar } from "@/components/search/FilterSidebar";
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

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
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
        <h1 className="text-3xl font-bold">All Devices</h1>
        <p className="text-sm text-slate-500">
          Showing {items.length} devices on page {page} of {totalPages} (total {total}).
        </p>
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
  );
}

