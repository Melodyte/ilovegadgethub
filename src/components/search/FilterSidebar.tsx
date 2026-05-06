import { Input } from "@/components/ui/input";
import { Category } from "@prisma/client";

type FilterValues = {
  q?: string;
  brand?: string;
  category?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
};

const SORT_OPTIONS = [
  { value: "latest", label: "Latest" },
  { value: "popular", label: "Popular" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "rating", label: "Rating" },
];

export function FilterSidebar({ values }: { values: FilterValues }) {
  return (
    <aside className="surface-panel rounded-xl p-4 lg:sticky lg:top-28">
      <p className="eyebrow mb-2">Refine</p>
      <h3 className="font-display text-2xl font-semibold tracking-tight text-research-text">Filters</h3>
      <form action="/devices" method="GET" className="space-y-3">
        <Input name="q" defaultValue={values.q || ""} placeholder="Search model or brand" />
        <Input name="brand" defaultValue={values.brand || ""} placeholder="Brand slug (e.g. samsung)" />

        <select
          name="category"
          defaultValue={values.category || ""}
          className="h-11 w-full rounded-md border border-research-border bg-research-elevated px-4 text-sm text-research-text outline-none transition-all focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
        >
          <option value="">All Categories</option>
          {Object.values(Category).map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <select
          name="sort"
          defaultValue={values.sort || "latest"}
          className="h-11 w-full rounded-md border border-research-border bg-research-elevated px-4 text-sm text-research-text outline-none transition-all focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <Input name="minPrice" placeholder="Min price" type="number" defaultValue={values.minPrice || ""} />
          <Input name="maxPrice" placeholder="Max price" type="number" defaultValue={values.maxPrice || ""} />
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-white shadow-glow transition hover:-translate-y-0.5 hover:bg-primary/95"
          >
            Apply
          </button>
          <a
            href="/devices"
            className="inline-flex h-11 items-center rounded-md border border-research-border bg-research-elevated px-5 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
          >
            Clear
          </a>
        </div>
      </form>
    </aside>
  );
}

