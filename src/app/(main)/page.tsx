import { SearchBar } from "@/components/search/SearchBar";
import { DeviceGrid } from "@/components/device/DeviceGrid";
import { ArticleList } from "@/components/article/ArticleList";
import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";
import { BrandDirectory } from "@/components/brand/BrandDirectory";
import { prisma } from "@/lib/prisma";
import { Category, Status } from "@prisma/client";
import Link from "next/link";
import Image from "next/image";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [deviceCount, brandCount, categoryCounts, topBrands, latestDevices, topViewedDevices] = await Promise.all([
    prisma.device.count({ where: { status: Status.PUBLISHED } }).catch(() => 0),
    prisma.brand.count().catch(() => 0),
    prisma.device.groupBy({
      by: ["category"],
      where: { status: Status.PUBLISHED },
      _count: { _all: true },
    }).catch(() => []),
    prisma.brand.findMany({
      select: { id: true, name: true, slug: true, _count: { select: { devices: true } } },
      orderBy: { devices: { _count: "desc" } },
      take: 8,
    }).catch(() => []),
    prisma.device.findMany({
      where: { status: Status.PUBLISHED },
      orderBy: [{ createdAt: "desc" }],
      take: 4,
      select: {
        id: true,
        name: true,
        slug: true,
        mainImage: true,
        category: true,
        brand: { select: { name: true, slug: true } },
      },
    }).catch(() => []),
    prisma.device.findMany({
      where: { status: Status.PUBLISHED },
      orderBy: [{ views: "desc" }],
      take: 3,
      select: {
        id: true,
        name: true,
        slug: true,
        mainImage: true,
        brand: { select: { name: true, slug: true } },
      },
    }).catch(() => []),
  ]);

  const categoryCountMap = new Map(categoryCounts.map((entry) => [entry.category, entry._count._all]));
  const mobileDeviceCount = categoryCountMap.get(Category.MOBILE_DEVICES) || 0;
  const smartwatchCount = categoryCountMap.get(Category.SMARTWATCH) || 0;

  const stats = [
    { label: "Published devices", value: deviceCount.toLocaleString() },
    { label: "Brands", value: brandCount.toLocaleString() },
    { label: "Mobile devices", value: mobileDeviceCount.toLocaleString() },
    { label: "Smartwatch", value: smartwatchCount.toLocaleString() },
  ];

  return (
    <div className="space-y-16" id="main-content">
      <section className="surface-panel subtle-grid overflow-hidden p-6 sm:p-8 lg:p-10 xl:p-12">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_380px]">
          <div className="space-y-6">
            <div className="max-w-4xl">
              <p className="eyebrow mb-4">Gadget research platform</p>
              <h1 className="page-title max-w-5xl text-balance leading-[0.92] text-research-text lg:text-[4.75rem]">
                Search faster, compare better, and navigate device history like a modern archive.
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-research-textMuted sm:text-lg">
                ilovegadgethub is built for research, not noise: searchable device catalogs, brand archives, spec-heavy detail pages, and side-by-side comparison flows built around the data already on the site.
              </p>
            </div>

            <div className="max-w-3xl">
              <SearchBar placeholder="Search Galaxy S21, iPhone, Pixel, Xiaomi..." className="max-w-3xl" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {stats.map((stat, index) => (
                <div
                  key={stat.label}
                  className={index === 0 ? "rounded-[1.5rem] border border-primary/20 bg-research-highlightSoft/70 p-4 shadow-card" : "surface-elevated p-4"}
                >
                  <p className="font-display text-3xl font-semibold text-research-text">{stat.value}</p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="surface-elevated p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="eyebrow">Latest launches</p>
                    <h2 className="section-title mt-2 text-research-text">Newest additions</h2>
                  </div>
                  <Link href="/devices?page=1&sort=latest" className="text-sm font-semibold text-primary underline underline-offset-4">
                    See all
                  </Link>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {latestDevices.map((device) => (
                    <Link
                      key={device.id}
                      href={`/devices/${device.slug}`}
                      className="group rounded-[1.25rem] border border-research-border bg-research-muted/35 p-3 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-white/75"
                    >
                      <div className="flex gap-3">
                        <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[1rem] border border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(241,236,230,0.86))] dark:bg-[linear-gradient(180deg,rgba(22,28,38,1),rgba(14,19,28,1))]">
                          <Image
                            src={device.mainImage || "/images/placeholder.svg"}
                            alt={device.name}
                            fill
                            className="object-contain p-2"
                            sizes="80px"
                            quality={82}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">{device.brand.name}</p>
                          <h3 className="mt-1 line-clamp-2 text-base font-semibold leading-snug tracking-tight text-research-text group-hover:text-primary">
                            {device.name}
                          </h3>
                          <p className="mt-2 text-[11px] uppercase tracking-[0.15em] text-research-textMuted">
                            {device.category === Category.MOBILE_DEVICES ? "Mobile devices" : "Smartwatch"}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="surface-muted p-5">
                <p className="eyebrow">Top brands</p>
                <h2 className="section-title mt-2 text-research-text">Archive leaders</h2>
                <div className="mt-5 grid gap-2">
                  {topBrands.map((brand) => (
                    <Link
                      key={brand.id}
                      href={`/brands/${brand.slug}`}
                      className="flex items-center justify-between rounded-[1rem] border border-research-border bg-research-elevated px-4 py-3 transition hover:border-primary/30 hover:text-primary"
                    >
                      <span className="font-semibold text-research-text">{brand.name}</span>
                      <span className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">{brand._count.devices}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="surface-muted p-5">
              <div className="surface-elevated p-5">
                <p className="eyebrow">Research paths</p>
                <div className="mt-4 grid gap-3">
                  <Link
                    href="/devices?page=1"
                    className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
                  >
                    Browse all devices
                  </Link>
                  <Link
                    href="/brands"
                    className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
                  >
                    Open brand archives
                  </Link>
                  <Link
                    href="/compare"
                    className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary"
                  >
                    Compare devices
                  </Link>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <div className="rounded-[1.5rem] border border-research-border bg-white/75 p-5 shadow-card dark:bg-research-elevated">
                <p className="eyebrow">Categories</p>
                <div className="mt-4 grid gap-3">
                  <div className="rounded-[1.1rem] border border-research-border bg-research-highlightSoft/70 px-4 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">Primary archive</p>
                    <p className="mt-2 font-display text-2xl font-semibold text-research-text">Mobile devices</p>
                    <p className="mt-2 text-sm text-research-textMuted">{mobileDeviceCount.toLocaleString()} models across modern and legacy catalogs.</p>
                  </div>
                  <div className="rounded-[1.1rem] border border-research-border bg-research-elevated px-4 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">Secondary archive</p>
                    <p className="mt-2 font-display text-2xl font-semibold text-research-text">Smartwatch</p>
                    <p className="mt-2 text-sm text-research-textMuted">{smartwatchCount.toLocaleString()} watch entries ready for browsing and comparison.</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.5rem] border border-research-border bg-white/75 p-5 shadow-card dark:bg-research-elevated">
                <p className="eyebrow">Most viewed</p>
                <div className="mt-4 space-y-3">
                  {topViewedDevices.map((device, index) => (
                    <Link
                      key={device.id}
                      href={`/devices/${device.slug}`}
                      className="flex items-center gap-3 rounded-[1rem] border border-research-border bg-research-muted/35 px-3 py-3 transition hover:border-primary/30 hover:bg-white/80"
                    >
                      <span className="font-display text-2xl font-semibold text-research-textMuted">{String(index + 1).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">{device.brand.name}</p>
                        <p className="truncate text-sm font-semibold text-research-text">{device.name}</p>
                      </div>
                    </Link>
                  ))}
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
            <p className="mt-3 max-w-2xl text-sm leading-7 text-research-textMuted">
              A curated cross-section of the current archive, presented in a cleaner editorial grid that keeps the emphasis on names, brands, and readable product imagery.
            </p>
          </div>
          <Link href="/devices?page=1" className="text-sm font-semibold text-primary underline underline-offset-4">
            View all devices
          </Link>
        </div>
        <div className="surface-panel p-5 sm:p-6">
          <DeviceGrid />
        </div>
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
