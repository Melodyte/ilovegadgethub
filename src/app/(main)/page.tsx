import Image from "next/image";
import Link from "next/link";
import { Search, ArrowRight, SearchCheck, Rows3, BookOpenText, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Status } from "@prisma/client";
import { NewsletterSignup } from "@/components/home/NewsletterSignup";

export const dynamic = "force-dynamic";

const TOP_STORY_SLUG = "samsung-confirms-the-galaxy-a27";
const SIDE_STORY_SLUGS = [
  "iphone-ultra-dummy-unit-appears-in-new-hands-on-footage",
  "apple-reportedly-preparing-ai-extension-system-for-third-party-models-in-ios-27-ipados-27-",
  "sony-xperia-1-viii-retail-listing-hints-at-price-and-release-timing",
];
const TRENDING_SLUGS = [
  "redmi-watch-6-expands-internationally-with-huge-2-inch-screen-24-day-battery-life",
  "huawei-mate-90-pro-max-camera-specs-tipped",
  "googles-the-android-show-io-edition-returns-for-another-year",
  "watch-the-vivo-x300-ultra-and-x300-fes-indian-launch-live",
  "samsung-galaxy-ring-2-launch-window-comes-into-focus",
];
const DEEP_REVIEW_SLUGS = [
  "tipster-20th-anniversary-iphone-will-have-solid-state-buttons",
  "the-fcc-wants-carriers-to-put-more-effort-into-preventing-spam-calls---or-get-punished",
  "lenovo-legion-tab-gen-5-lands-in-the-us",
];
const BRAND_TILE_MAP: Record<string, string> = {
  samsung: "/images/brand-tiles/samsung.png",
  apple: "/images/brand-tiles/apple.png",
  xiaomi: "/images/brand-tiles/xiaomi.png",
  google: "/images/brand-tiles/google.png",
  oneplus: "/images/brand-tiles/oneplus.png",
  vivo: "/images/brand-tiles/vivo.png",
  oppo: "/images/brand-tiles/oppo.png",
  sony: "/images/brand-tiles/sony.png",
};

function formatDate(value: Date | null | undefined) {
  if (!value) return "Recent";
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

function categoryLabel(input: string) {
  return input.replaceAll("_", " ");
}

function articleMap<T extends { slug: string }>(items: T[]) {
  return new Map(items.map((item) => [item.slug, item]));
}

function isPresent<T>(value: T | undefined): value is T {
  return value !== undefined;
}

export default async function HomePage() {
  const [articles, latestDevices, topBrands, compareDevices, archiveDevices] = await Promise.all([
    prisma.article.findMany({
      where: {
        published: true,
        slug: {
          in: [TOP_STORY_SLUG, ...SIDE_STORY_SLUGS, ...TRENDING_SLUGS, ...DEEP_REVIEW_SLUGS],
        },
      },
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
    prisma.device.findMany({
      where: { status: Status.PUBLISHED },
      orderBy: [{ createdAt: "desc" }],
      take: 6,
      select: {
        id: true,
        name: true,
        slug: true,
        mainImage: true,
        brand: { select: { name: true, slug: true } },
        announcedDate: true,
        createdAt: true,
      },
    }).catch(() => []),
    prisma.brand.findMany({
      orderBy: { devices: { _count: "desc" } },
      take: 8,
      select: {
        id: true,
        name: true,
        slug: true,
      },
    }).catch(() => []),
    prisma.device.findMany({
      where: { status: Status.PUBLISHED },
      orderBy: [{ views: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: {
        id: true,
        name: true,
        slug: true,
        mainImage: true,
        brand: { select: { name: true } },
      },
    }).catch(() => []),
    prisma.device.findMany({
      where: { status: Status.PUBLISHED },
      orderBy: [{ createdAt: "desc" }],
      take: 7,
      select: {
        id: true,
        name: true,
        slug: true,
        mainImage: true,
        brand: { select: { name: true } },
        announcedDate: true,
      },
    }).catch(() => []),
  ]);

  const bySlug = articleMap(articles);
  const topStory = bySlug.get(TOP_STORY_SLUG);
  const sideStories = SIDE_STORY_SLUGS.map((slug) => bySlug.get(slug)).filter(isPresent);
  const trendingStories = TRENDING_SLUGS.map((slug) => bySlug.get(slug)).filter(isPresent);
  const deepReviewStories = DEEP_REVIEW_SLUGS.map((slug) => bySlug.get(slug)).filter(isPresent);
  const compareVisuals = compareDevices.slice(0, 3);
  const archiveStack = archiveDevices.slice(0, 6);

  return (
    <div className="space-y-10" id="main-content">
      <section className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.08fr_0.92fr]">
          <Link
            href={topStory ? `/news/${topStory.slug}` : "/news"}
            className="group relative overflow-hidden rounded-2xl border border-research-border bg-[#071730]"
          >
            <div className="absolute left-5 top-5 z-10 rounded-md bg-primary px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-white">
              Top story
            </div>
            <div className="absolute inset-0">
              <Image
                src={topStory?.coverImage || "/images/editorial/news-top-story-samsung-ultra.png"}
                alt={topStory?.title || "Top story"}
                fill
                className="object-cover transition duration-500 group-hover:scale-[1.02]"
                sizes="(max-width: 1280px) 100vw, 60vw"
                priority
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,23,48,0.92)_0%,rgba(7,23,48,0.64)_45%,rgba(7,23,48,0.12)_100%)]" />
            </div>
            <div className="relative z-10 flex min-h-[420px] flex-col justify-end p-6 sm:p-8">
              <div className="max-w-xl space-y-4">
                <p className="text-[11px] uppercase tracking-[0.16em] text-white/78">
                  {topStory ? `${formatDate(topStory.publishedAt)}  •  FEATURE` : "LATEST  •  FEATURE"}
                </p>
                <h1 className="max-w-lg text-[1.95rem] font-semibold leading-[1.04] tracking-[-0.04em] text-white sm:text-[3.2rem]">
                  {topStory?.title || "News-led gadget coverage now sits at the center of ilovegadgethub."}
                </h1>
                <p className="max-w-lg text-sm leading-7 text-white/78 sm:text-base">
                  {topStory?.excerpt || "Follow fast-moving launches, design leaks, and platform shifts, then move directly into specs and archive research."}
                </p>
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                  Read full story
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          </Link>

          <div className="grid gap-3">
            {sideStories.map((story) => (
              <Link key={story.id} href={`/news/${story.slug}`} className="group grid overflow-hidden rounded-2xl border border-research-border bg-[rgba(255,255,255,0.72)] sm:grid-cols-[1fr_220px]">
                <div className="space-y-3 p-5 sm:p-6">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{categoryLabel(story.category)}</p>
                  <h2 className="text-[1.25rem] font-semibold leading-tight tracking-[-0.03em] text-research-text sm:text-[1.55rem]">{story.title}</h2>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{formatDate(story.publishedAt)}</p>
                </div>
                <div className="relative min-h-[180px] border-t border-research-border bg-research-muted/40 sm:min-h-full sm:border-l sm:border-t-0">
                  <Image
                    src={story.coverImage || "/images/editorial/news-iphone-camera-upgrade.png"}
                    alt={story.title}
                    fill
                    className="object-cover transition duration-500 group-hover:scale-[1.02]"
                    sizes="(max-width: 640px) 100vw, 240px"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Link href="/devices" className="grid gap-2 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-5 transition hover:border-primary/30">
            <div className="flex items-center justify-between gap-3">
              <Search className="h-5 w-5 text-research-text" />
              <ArrowRight className="h-4 w-4 text-research-textMuted" />
            </div>
            <p className="text-lg font-semibold tracking-[-0.02em] text-research-text">Find a device</p>
            <p className="text-sm text-research-textMuted">Search specs, reviews, and more</p>
          </Link>
          <Link href="/compare" className="grid gap-2 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-5 transition hover:border-primary/30">
            <div className="flex items-center justify-between gap-3">
              <Rows3 className="h-5 w-5 text-research-text" />
              <ArrowRight className="h-4 w-4 text-research-textMuted" />
            </div>
            <p className="text-lg font-semibold tracking-[-0.02em] text-research-text">Compare devices</p>
            <p className="text-sm text-research-textMuted">Side-by-side specs and insights</p>
          </Link>
          <Link href="/brands" className="grid gap-2 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-5 transition hover:border-primary/30">
            <div className="flex items-center justify-between gap-3">
              <BookOpenText className="h-5 w-5 text-research-text" />
              <ArrowRight className="h-4 w-4 text-research-textMuted" />
            </div>
            <p className="text-lg font-semibold tracking-[-0.02em] text-research-text">Explore archives</p>
            <p className="text-sm text-research-textMuted">Browse our device library</p>
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.65rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Trending news</h2>
          <Link href="/news" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            View all news
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {trendingStories.map((story) => (
            <Link key={story.id} href={`/news/${story.slug}`} className="overflow-hidden rounded-xl border border-research-border bg-[rgba(255,255,255,0.72)] transition hover:border-primary/30">
              <div className="relative aspect-[6/5] border-b border-research-border bg-research-muted/30">
                <Image src={story.coverImage || "/images/editorial/news-huawei-watch.png"} alt={story.title} fill className="object-cover" sizes="(max-width: 1280px) 50vw, 20vw" />
              </div>
              <div className="space-y-2 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{categoryLabel(story.category)}</p>
                <h3 className="text-[1.05rem] font-semibold leading-snug tracking-[-0.02em] text-research-text">{story.title}</h3>
                <p className="text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{formatDate(story.publishedAt)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.65rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Latest launches</h2>
          <Link href="/devices?page=1&sort=latest" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            View all launches
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {latestDevices.map((device) => (
            <Link key={device.id} href={`/devices/${device.slug}`} className="rounded-xl border border-research-border bg-[rgba(255,255,255,0.74)] p-4 transition hover:border-primary/30">
              <div className="relative mx-auto h-36 w-full max-w-[110px] bg-white">
                <Image src={device.mainImage || "/images/placeholder.svg"} alt={device.name} fill className="object-contain p-2" sizes="120px" />
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-sm font-semibold text-research-text">{device.brand.name}</p>
                <p className="line-clamp-2 text-base font-medium leading-snug text-research-textMuted">{device.name}</p>
                <p className="pt-2 text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{formatDate(device.announcedDate || device.createdAt)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.65rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Deep reviews</h2>
          <Link href="/news" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            View all reviews
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          {deepReviewStories[0] ? (
            <Link href={`/news/${deepReviewStories[0].slug}`} className="grid overflow-hidden rounded-2xl border border-research-border bg-[rgba(255,255,255,0.72)] md:grid-cols-[240px_1fr]">
              <div className="relative min-h-[280px] border-b border-research-border bg-research-muted/30 md:border-b-0 md:border-r">
                <Image src={deepReviewStories[0].coverImage || "/images/editorial/review-iphone-pro-max-feature.png"} alt={deepReviewStories[0].title} fill className="object-cover" sizes="(max-width: 768px) 100vw, 280px" />
              </div>
              <div className="space-y-4 p-6">
                <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">
                  {formatDate(deepReviewStories[0].publishedAt)}  •  IN-DEPTH REVIEW
                </p>
                <h3 className="text-[1.7rem] font-semibold leading-[1.04] tracking-[-0.04em] text-research-text sm:text-[2.2rem]">{deepReviewStories[0].title}</h3>
                <p className="max-w-xl text-base leading-8 text-research-textMuted">{deepReviewStories[0].excerpt}</p>
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-research-text">
                  Read review
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          ) : null}

          <div className="grid gap-4">
            {deepReviewStories.slice(1).map((story) => (
              <Link key={story.id} href={`/news/${story.slug}`} className="grid overflow-hidden rounded-2xl border border-research-border bg-[rgba(255,255,255,0.72)] md:grid-cols-[1fr_180px]">
                <div className="space-y-3 p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">{formatDate(story.publishedAt)}</p>
                  <h3 className="text-[1.65rem] font-semibold leading-tight tracking-[-0.03em] text-research-text">{story.title}</h3>
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-research-text">
                    Read review
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
                <div className="relative min-h-[180px] border-t border-research-border bg-research-muted/30 md:border-l md:border-t-0">
                  <Image src={story.coverImage || "/images/editorial/review-smartwatch-performance.png"} alt={story.title} fill className="object-cover" sizes="(max-width: 768px) 100vw, 180px" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Link href="/compare" className="grid gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.72)] p-5 sm:p-6 transition hover:border-primary/30 md:grid-cols-[1fr_240px]">
          <div className="space-y-4">
            <h2 className="text-[1.6rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Compare devices</h2>
            <p className="max-w-md text-base leading-8 text-research-textMuted">Find the right device with our powerful comparison tools.</p>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              Compare now
              <ArrowRight className="h-4 w-4" />
            </span>
            <div className="grid gap-2 pt-2 text-sm text-research-textMuted">
              <p className="inline-flex items-center gap-2"><SearchCheck className="h-4 w-4" /> Side-by-side specs</p>
              <p className="inline-flex items-center gap-2"><SearchCheck className="h-4 w-4" /> Detailed difference breakdowns</p>
              <p className="inline-flex items-center gap-2"><SearchCheck className="h-4 w-4" /> Smart recommendations</p>
            </div>
          </div>
          <div className="relative hidden items-center justify-center sm:flex">
            {compareVisuals.map((device, index) => (
              <div
                key={device.id}
                className={`relative h-40 w-24 overflow-hidden border border-research-border bg-white shadow-sm ${index === 0 ? "translate-x-10" : index === 1 ? "z-10" : "-translate-x-10"}`}
              >
                <Image src={device.mainImage || "/images/placeholder.svg"} alt={device.name} fill className="object-contain p-2" sizes="120px" />
              </div>
            ))}
            <div className="absolute z-20 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">VS</div>
          </div>
        </Link>

        <Link href="/brands" className="grid gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.72)] p-5 sm:p-6 transition hover:border-primary/30 md:grid-cols-[1fr_240px]">
          <div className="space-y-4">
            <h2 className="text-[1.6rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Explore device archives</h2>
            <p className="max-w-md text-base leading-8 text-research-textMuted">Access our deep database of specs, reviews, and history.</p>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              Browse archives
              <ArrowRight className="h-4 w-4" />
            </span>
            <div className="grid gap-2 pt-2 text-sm text-research-textMuted">
              <p className="inline-flex items-center gap-2"><SearchCheck className="h-4 w-4" /> Historical data and specs</p>
              <p className="inline-flex items-center gap-2"><SearchCheck className="h-4 w-4" /> Reviews and insights</p>
            </div>
          </div>
          <div className="relative hidden items-center justify-center sm:flex">
            {archiveStack.map((device, index) => (
              <div
                key={device.id}
                className="absolute h-40 w-24 overflow-hidden border border-research-border bg-white shadow-sm"
                style={{ transform: `translateX(${index * 18}px)` }}
              >
                <Image src={device.mainImage || "/images/placeholder.svg"} alt={device.name} fill className="object-contain p-2" sizes="120px" />
              </div>
            ))}
            {archiveStack[0] ? (
              <div className="absolute right-0 top-2 z-20 w-32 border border-research-border bg-white p-3 shadow-lg">
                <p className="text-sm font-semibold text-research-text">{archiveStack[0].brand.name}</p>
                <p className="mt-1 text-lg font-semibold leading-tight tracking-[-0.03em] text-research-text">{archiveStack[0].name}</p>
                <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{archiveStack[0].announcedDate ? archiveStack[0].announcedDate.getUTCFullYear() : "Recent"}</p>
              </div>
            ) : null}
          </div>
        </Link>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.65rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Browse brands</h2>
          <Link href="/brands" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            View all brands
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
          {topBrands.map((brand) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.slug}`}
              className="flex min-h-[88px] items-center justify-center rounded-lg border border-research-border bg-[rgba(255,255,255,0.72)] px-4 py-4 text-center text-lg font-semibold tracking-[-0.03em] text-research-text transition hover:border-primary/30 hover:text-primary"
            >
              {BRAND_TILE_MAP[brand.slug] ? (
                <div className="relative h-9 w-full max-w-[120px]">
                  <Image src={BRAND_TILE_MAP[brand.slug]} alt={brand.name} fill className="object-contain" sizes="120px" />
                </div>
              ) : (
                brand.name
              )}
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-research-border bg-[linear-gradient(90deg,rgba(227,238,255,0.9),rgba(245,248,255,0.9))] p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-[1fr_420px] lg:items-center">
          <div className="flex gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/80 text-primary">
              <Mail className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-[1.45rem] font-semibold tracking-[-0.03em] text-research-text">Stay ahead with gadget intelligence</h2>
              <p className="text-sm leading-7 text-research-textMuted">
                Get the latest news, reviews, and research straight to your inbox.
              </p>
            </div>
          </div>
          <NewsletterSignup />
        </div>
      </section>
    </div>
  );
}
