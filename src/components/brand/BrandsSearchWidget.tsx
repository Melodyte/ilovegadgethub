"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

type BrandItem = {
  id: string;
  name: string;
  slug: string;
  _count: { devices: number };
};

export function BrandsSearchWidget({ initialBrands }: { initialBrands: BrandItem[] }) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<BrandItem[]>(initialBrands);

  useEffect(() => {
    const normalized = query.trim();
    if (!normalized) {
      setResults(initialBrands);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/brands?q=${encodeURIComponent(normalized)}`, { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json();
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setResults(rows);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timeoutId);
  }, [query, initialBrands]);

  const filtered = useMemo(
    () =>
      results.filter(
        (brand) =>
          !brand.name.toLowerCase().includes("specreview test") &&
          !brand.slug.toLowerCase().includes("specreview-test"),
      ),
    [results],
  );

  return (
    <section className="space-y-4">
      <div className="relative max-w-2xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-research-textMuted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search brands"
          className="h-12 w-full border-x-0 border-y border-research-border bg-[rgba(255,255,255,0.26)] pl-10 pr-10 text-sm text-research-text outline-none backdrop-blur-xl transition focus:border-primary/40"
        />
        {loading ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs uppercase tracking-[0.12em] text-research-textMuted">Loading</span> : null}
      </div>

      <div className="mb-1 flex items-end justify-between">
        <h2 className="section-title text-research-text">All Brands</h2>
        <Link href="/devices?page=1" className="text-sm font-semibold text-primary underline underline-offset-4">
          Browse all devices
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {filtered.map((brand) => (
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

      {filtered.length === 0 ? <p className="text-sm text-research-textMuted">No brands matched your search.</p> : null}
    </section>
  );
}
