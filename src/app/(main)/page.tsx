import { SearchBar } from "@/components/search/SearchBar";
import { DeviceGrid } from "@/components/device/DeviceGrid";
import { ArticleList } from "@/components/article/ArticleList";
import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";
import { BrandDirectory } from "@/components/brand/BrandDirectory";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [deviceCount, brandCount, samsungCount] = await Promise.all([
    prisma.device.count({ where: { status: "PUBLISHED" } }).catch(() => 0),
    prisma.brand.count().catch(() => 0),
    prisma.device.count({ where: { status: "PUBLISHED", brand: { slug: "samsung" } } }).catch(() => 0),
  ]);

  const stats = [
    { label: "Published devices", value: deviceCount.toLocaleString() },
    { label: "Brands", value: brandCount.toLocaleString() },
    { label: "Samsung devices", value: samsungCount.toLocaleString() },
  ];

  return (
    <div className="space-y-16" id="main-content">
      <section className="surface-panel subtle-grid overflow-hidden p-6 sm:p-8 lg:p-12">
        <div className="grid gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
          <div>
            <p className="eyebrow mb-4">Gadget research platform</p>
            <h1 className="page-title max-w-4xl text-balance leading-[0.95] text-research-text lg:text-7xl">
              Find devices, compare specs, and explore gadget archives with less friction.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-research-textMuted sm:text-lg">
              Search across a deep catalog of mobile devices and smartwatches, browse brands, inspect full specs, and build side-by-side comparisons around the data already in the archive.
            </p>
            <div className="mt-7 max-w-2xl">
              <SearchBar placeholder="Search Galaxy S21, iPhone, Pixel, Xiaomi..." className="max-w-2xl" />
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {stats.map((stat) => (
                <div key={stat.label} className="surface-elevated p-4">
                  <p className="font-display text-3xl font-semibold text-research-text">{stat.value}</p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-muted p-5 sm:p-6">
            <div className="surface-elevated p-5">
              <p className="eyebrow">Quick actions</p>
              <div className="mt-4 grid gap-3">
                <Link
                  href="/devices?page=1"
                  className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
                >
                  Browse all devices
                </Link>
                <Link
                  href="/brands/samsung"
                  className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
                >
                  Open Samsung catalog
                </Link>
                <Link
                  href="/compare"
                  className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
                >
                  Compare devices
                </Link>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-research-border bg-research-highlightSoft/70 px-4 py-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">Catalog focus</p>
                  <p className="mt-2 text-sm leading-6 text-research-text">Mobile devices and smartwatches organized for fast search, archive browsing, and full-spec reading.</p>
                </div>
                <div className="rounded-2xl border border-research-border bg-white/70 px-4 py-4 dark:bg-slate-950/60">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">Use it for</p>
                  <p className="mt-2 text-sm leading-6 text-research-text">Quick research, spec verification, brand exploration, and side-by-side device comparisons.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Featured</p>
            <h2 className="section-title mt-2 text-research-text">Featured Devices</h2>
          </div>
          <Link href="/devices?page=1" className="text-sm font-semibold text-primary underline underline-offset-4">
            View all devices
          </Link>
        </div>
        <DeviceGrid />
      </section>

      <BrandDirectory />

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="surface-panel p-5">
          <div className="mb-5">
            <p className="eyebrow">Compare</p>
            <h2 className="section-title mt-2 text-research-text">Build a comparison</h2>
          </div>
          <ComparisonSelector showPresets={false} />
        </div>
        <div className="surface-panel p-5">
          <div className="mb-5">
            <p className="eyebrow">News</p>
            <h2 className="section-title mt-2 text-research-text">Latest News</h2>
          </div>
          <ArticleList />
        </div>
      </section>
    </div>
  );
}
