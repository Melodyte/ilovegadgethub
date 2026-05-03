import { SearchBar } from "@/components/search/SearchBar";
import { DeviceGrid } from "@/components/device/DeviceGrid";
import { ArticleList } from "@/components/article/ArticleList";
import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";
import { BrandDirectory } from "@/components/brand/BrandDirectory";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Outfit } from "next/font/google";

export const dynamic = "force-dynamic";

const outfit = Outfit({ subsets: ["latin"], display: "swap" });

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
    <div className={`${outfit.className} space-y-16`} id="main-content">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-xl shadow-slate-200/60 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70 dark:shadow-black/30 sm:p-8 lg:p-12">
        <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.22em] text-primary">I Love Gadget Hub</p>
            <h1 className="max-w-4xl text-4xl font-black leading-tight text-slate-950 dark:text-white sm:text-5xl lg:text-6xl">
              Find phones, watches, tablets, and specs faster.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">
              Browse a growing device catalog with GSMArena-style spec pages, quick search, category pages, and side-by-side comparisons.
            </p>
            <div className="mt-7 max-w-2xl">
              <SearchBar placeholder="Search Galaxy S21, iPhone, Pixel, Xiaomi..." />
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/70">
                  <p className="text-2xl font-bold text-slate-950 dark:text-white">{stat.value}</p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-primary/10 via-sky-100/60 to-emerald-100/50 p-6 dark:border-slate-800 dark:from-primary/20 dark:via-slate-900 dark:to-emerald-950/30">
            <div className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-lg backdrop-blur dark:border-white/10 dark:bg-slate-950/70">
              <p className="text-sm font-semibold text-primary">Quick actions</p>
              <div className="mt-4 grid gap-3">
                <Link
                  href="/devices?page=1"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                >
                  Browse all devices
                </Link>
                <Link
                  href="/brands/samsung"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                >
                  Open Samsung catalog
                </Link>
                <Link
                  href="/compare"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                >
                  Compare devices
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Featured</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-950 dark:text-white">Featured Devices</h2>
          </div>
          <Link href="/devices?page=1" className="text-sm font-semibold text-primary underline underline-offset-4">
            View all devices
          </Link>
        </div>
        <DeviceGrid />
      </section>

      <BrandDirectory />

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white/80 p-5 shadow-lg shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-950/70 dark:shadow-black/20">
          <div className="mb-5">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Compare</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-950 dark:text-white">Build a comparison</h2>
          </div>
          <ComparisonSelector showPresets={false} />
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white/80 p-5 shadow-lg shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-950/70 dark:shadow-black/20">
          <div className="mb-5">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">News</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-950 dark:text-white">Latest News</h2>
          </div>
          <ArticleList />
        </div>
      </section>
    </div>
  );
}
