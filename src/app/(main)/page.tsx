import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Category, Status } from "@prisma/client";
import { SearchBar } from "@/components/search/SearchBar";
import { DeviceCard } from "@/components/device/DeviceCard";
import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";
import { BrandDirectory } from "@/components/brand/BrandDirectory";
import { deviceCardSelect } from "@/lib/db/devices";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [articles, deviceCount, mobileCount, watchCount, featuredDevices, latestDevices, topBrands] = await Promise.all([
    prisma.article.findMany({
      where: { published: true },
      orderBy: [{ publishedAt: "desc" }],
      take: 15,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        category: true,
        coverImage: true,
        publishedAt: true,
      },
    }).catch(() => []),
    prisma.device.count({ where: { status: Status.PUBLISHED } }).catch(() => 0),
    prisma.device.count({ where: { status: Status.PUBLISHED, category: Category.MOBILE_DEVICES } }).catch(() => 0),
    prisma.device.count({ where: { status: Status.PUBLISHED, category: Category.SMARTWATCH } }).catch(() => 0),
    prisma.device.findMany({
      where: { status: Status.PUBLISHED, featured: true },
      orderBy: [{ createdAt: "desc" }],
      take: 6,
      select: deviceCardSelect,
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
    prisma.brand.findMany({
      select: { id: true, name: true, slug: true, _count: { select: { devices: true } } },
      orderBy: { devices: { _count: "desc" } },
      take: 8,
    }).catch(() => []),
  ]);

  const leadArticle = articles[0];
  const secondaryArticles = articles.slice(1, 5);
  const trendingArticles = articles.slice(5, 11);
  const deepReads = articles.slice(11, 15);

  return (
    <div className="space-y-14" id="main-content">
      <section className="overflow-hidden rounded-2xl border border-research-border bg-[rgba(255,255,255,0.34)] shadow-[0_24px_70px_rgba(15,23,42,0.06)] backdrop-blur-xl">
        <div className="grid gap-8 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_360px] lg:px-8 lg:py-8">
          <div className="space-y-6">
            <div className="space-y-4">
              <p className="eyebrow">News-led research platform</p>
              <h1 className="max-w-4xl text-[2.7rem] font-semibold leading-[0.94] tracking-[-0.04em] text-research-text sm:text-[3.5rem] lg:text-[4.8rem]">
                The signal-rich homepage for device news, launches, and archive research.
              </h1>
              <p className="max-w-3xl text-base leading-7 text-research-textMuted sm:text-lg">
                Follow launch news, scan the latest device shifts, then move straight into archives, specs, and side-by-side comparisons without leaving the same research flow.
              </p>
            </div>

            <div className="max-w-3xl">
              <SearchBar placeholder="Search news, devices, brands, and chipsets" className="max-w-3xl" />
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
              <Link href={leadArticle ? `/news/${leadArticle.slug}` : "/news"} className="group overflow-hidden rounded-2xl border border-research-border bg-white/45 transition hover:border-primary/30">
                <div className="relative aspect-[16/9] border-b border-research-border bg-research-muted/30">
                  <Image
                    src={leadArticle?.coverImage || "/images/editorial/home-news-hero-v1.png"}
                    alt={leadArticle?.title || "ilovegadgethub editorial lead"}
                    fill
                    className="object-cover transition duration-500 group-hover:scale-[1.02]"
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    priority
                  />
                </div>
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.16em] text-research-textMuted">
                    <span>{leadArticle?.category || "News"}</span>
                    <span>{leadArticle?.publishedAt ? leadArticle.publishedAt.toISOString().slice(0, 10) : "Latest"}</span>
                  </div>
                  <h2 className="text-2xl font-semibold leading-tight tracking-[-0.03em] text-research-text sm:text-[2.15rem]">
                    {leadArticle?.title || "Fresh device coverage now sits at the center of the ilovegadgethub experience."}
                  </h2>
                  <p className="max-w-3xl text-sm leading-7 text-research-textMuted sm:text-base">
                    {leadArticle?.excerpt || "Launch recaps, platform shifts, and quick analysis will lead users into the broader archive and comparison tools."}
                  </p>
                </div>
              </Link>

              <div className="grid gap-3">
                {secondaryArticles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/news/${article.slug}`}
                    className="border-b border-research-border px-1 py-3 transition hover:text-primary"
                  >
                    <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.16em] text-research-textMuted">
                      <span>{article.category}</span>
                      <span>{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</span>
                    </div>
                    <h3 className="mt-2 text-lg font-semibold leading-snug tracking-[-0.02em] text-research-text">{article.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-research-textMuted">{article.excerpt}</p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <Link href="/devices?page=1" className="border border-research-border bg-white/20 px-4 py-4 backdrop-blur-sm transition hover:border-primary/30 hover:text-primary">
                <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">Browse archive</p>
                <p className="mt-2 text-lg font-semibold text-research-text">{deviceCount.toLocaleString()} published devices</p>
              </Link>
              <Link href="/compare" className="border border-research-border bg-white/20 px-4 py-4 backdrop-blur-sm transition hover:border-primary/30 hover:text-primary">
                <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">Compare tools</p>
                <p className="mt-2 text-lg font-semibold text-research-text">Build side-by-side decisions faster</p>
              </Link>
              <Link href="/brands" className="border border-research-border bg-white/20 px-4 py-4 backdrop-blur-sm transition hover:border-primary/30 hover:text-primary">
                <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">Brand archives</p>
                <p className="mt-2 text-lg font-semibold text-research-text">Mobile devices and watches across top brands</p>
              </Link>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="border border-research-border bg-white/26 p-5 backdrop-blur-sm">
              <p className="eyebrow">Live snapshot</p>
              <div className="mt-4 grid gap-3">
                <div className="border-b border-research-border pb-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">Mobile devices</p>
                  <p className="mt-1 text-3xl font-semibold tracking-[-0.04em] text-research-text">{mobileCount.toLocaleString()}</p>
                </div>
                <div className="border-b border-research-border pb-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">Smartwatch</p>
                  <p className="mt-1 text-3xl font-semibold tracking-[-0.04em] text-research-text">{watchCount.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">News briefs</p>
                  <p className="mt-1 text-3xl font-semibold tracking-[-0.04em] text-research-text">{articles.length.toLocaleString()}</p>
                </div>
              </div>
            </div>

            <div className="border border-research-border bg-white/26 p-5 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">Latest launches</p>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-research-text">Archive arrivals</h2>
                </div>
                <Link href="/devices?page=1&sort=latest" className="text-sm font-semibold text-primary">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {latestDevices.map((device) => (
                  <Link key={device.id} href={`/devices/${device.slug}`} className="flex gap-3 border-b border-research-border pb-3 last:border-b-0 last:pb-0">
                    <div className="relative h-16 w-14 shrink-0 bg-white">
                      <Image src={device.mainImage || "/images/placeholder.svg"} alt={device.name} fill className="object-contain p-1.5" sizes="56px" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-research-textMuted">{device.brand.name}</p>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-research-text">{device.name}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Trending news</p>
            <h2 className="section-title mt-2 text-research-text">The latest movement across the gadget cycle</h2>
          </div>
          <Link href="/news" className="text-sm font-semibold text-primary">
            Open full newsroom
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {trendingArticles.map((article) => (
            <Link key={article.id} href={`/news/${article.slug}`} className="border border-research-border bg-white/24 p-5 backdrop-blur-sm transition hover:border-primary/30">
              <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.16em] text-research-textMuted">
                <span>{article.category}</span>
                <span>{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</span>
              </div>
              <h3 className="mt-3 text-xl font-semibold leading-snug tracking-[-0.02em] text-research-text">{article.title}</h3>
              <p className="mt-3 text-sm leading-7 text-research-textMuted">{article.excerpt}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Deep reads</p>
              <h2 className="section-title mt-2 text-research-text">More context beyond the headline</h2>
            </div>
            <Link href="/news" className="text-sm font-semibold text-primary">
              See all stories
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {deepReads.map((article) => (
              <Link key={article.id} href={`/news/${article.slug}`} className="border-b border-research-border px-2 py-4 transition hover:text-primary">
                <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">{article.category}</p>
                <h3 className="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em] text-research-text">{article.title}</h3>
                <p className="mt-2 text-sm leading-7 text-research-textMuted">{article.excerpt}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="border border-research-border bg-white/28 p-5 backdrop-blur-sm">
            <div className="mb-5">
              <p className="eyebrow">Compare devices</p>
              <h2 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-research-text">Decision tools stay close to the news cycle</h2>
            </div>
            <ComparisonSelector showPresets={false} />
          </div>

          <div className="border border-research-border bg-white/28 p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Browse brands</p>
                <h2 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-research-text">Archive leaders</h2>
              </div>
              <Link href="/brands" className="text-sm font-semibold text-primary">
                View all
              </Link>
            </div>
            <div className="mt-4 grid gap-2">
              {topBrands.map((brand) => (
                <Link
                  key={brand.id}
                  href={`/brands/${brand.slug}`}
                  className="flex items-center justify-between border-b border-research-border py-3 text-sm transition hover:text-primary last:border-b-0"
                >
                  <span className="font-semibold text-research-text">{brand.name}</span>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{brand._count.devices}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Featured devices</p>
            <h2 className="section-title mt-2 text-research-text">Research-ready picks from the archive</h2>
          </div>
          <Link href="/devices?page=1" className="text-sm font-semibold text-primary">
            Explore all devices
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {featuredDevices.map((device) => (
            <DeviceCard key={device.id} device={device} />
          ))}
        </div>
      </section>

      <BrandDirectory />
    </div>
  );
}
