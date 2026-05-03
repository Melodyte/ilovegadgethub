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
    <aside className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h3 className="mb-3 font-semibold">Filters</h3>
      <form action="/devices" method="GET" className="space-y-3">
        <Input name="q" defaultValue={values.q || ""} placeholder="Search model or brand" />
        <Input name="brand" defaultValue={values.brand || ""} placeholder="Brand slug (e.g. samsung)" />

        <select
          name="category"
          defaultValue={values.category || ""}
          className="h-10 w-full rounded-md border border-slate-300 bg-background px-3 text-sm dark:border-slate-700"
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
          className="h-10 w-full rounded-md border border-slate-300 bg-background px-3 text-sm dark:border-slate-700"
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
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-white hover:opacity-90"
          >
            Apply
          </button>
          <a
            href="/devices"
            className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-sm dark:border-slate-700"
          >
            Clear
          </a>
        </div>
      </form>
    </aside>
  );
}

