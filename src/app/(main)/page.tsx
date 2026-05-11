import Image from "next/image";
import Link from "next/link";
import { Search, ArrowRight, SearchCheck, Rows3, BookOpenText, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ArticleCategory, Status } from "@prisma/client";
import { NewsletterSignup } from "@/components/home/NewsletterSignup";

export const dynamic = "force-dynamic";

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

const TOP_STORY_IMAGE = "/images/editorial/home-news-hero-v1.png";

const HERO_SIDE_IMAGE_FALLBACKS = [
  "/images/editorial/news-iphone-camera-upgrade.png",
  "/images/editorial/news-snapdragon-analysis.png",
  "/images/editorial/news-pixel-rumor-render.png",
];

const TRENDING_IMAGE_FALLBACKS = [
  "/images/editorial/news-huawei-watch.png",
  "/images/editorial/news-xiaomi-design.png",
  "/images/editorial/news-tensor-chip.png",
  "/images/editorial/news-earbuds-anc.png",
  "/images/editorial/news-fitness-band-review.png",
];

const EDITORIAL_IMAGE_FALLBACKS = [
  "/images/editorial/review-iphone-pro-max-feature.png",
  "/images/editorial/review-smartwatch-performance.png",
  "/images/editorial/review-headphones-noise-cancelling.png",
];

function formatDate(value: Date | null | undefined) {
  if (!value) return "Recent";
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

function categoryLabel(input: string) {
  return input.replaceAll("_", " ");
}

function getArticleCoverImage(image: string | null | undefined, fallback: string) {
  return image || fallback;
}

export default async function HomePage() {
  const [latestNews, deepAnalysisNews, latestDevices, compareDevices, archiveDevices] = await Promise.all([
    prisma.article.findMany({
      where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 20,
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
    prisma.article.findMany({
      where: {
        published: true,
        NOT: { tags: { has: "deleted:manual" } },
        category: {
          in: [ArticleCategory.REVIEW, ArticleCategory.GUIDE, ArticleCategory.COMPARISON],
        },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 5,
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
  const topStory = latestNews[0];
  const sideStories = latestNews.slice(1, 4);
  const trendingStories = latestNews.slice(4, 9);
  const deepReviewStories = deepAnalysisNews.length > 0 ? deepAnalysisNews.slice(0, 3) : latestNews.slice(9, 12);
  const compareVisuals = compareDevices.slice(0, 3);
  const archiveStack = archiveDevices.slice(0, 6);
  const homeBrandTiles = Object.entries(BRAND_TILE_MAP);

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.08fr_0.92fr]">
          <Link
            href={topStory ? `/news/${topStory.slug}` : "/news"}
            className="group relative overflow-hidden rounded-2xl border border-research-border bg-[#071730]"
          >
            <div className="absolute left-5 top-5 z-10 rounded-md bg-[#e11d48] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-white shadow-sm">
              Top story
            </div>
            <div className="absolute inset-0">
              <Image
                src={getArticleCoverImage(topStory?.coverImage, TOP_STORY_IMAGE)}
                alt={topStory?.title || "Top story"}
                fill
                className="object-cover transition duration-500 group-hover:scale-[1.02]"
                sizes="(max-width: 1280px) 100vw, 60vw"
                priority
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,18,39,0.96)_0%,rgba(5,18,39,0.88)_36%,rgba(5,18,39,0.42)_66%,rgba(5,18,39,0.08)_100%)]" />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,18,39,0.2)_0%,rgba(5,18,39,0.04)_30%,rgba(5,18,39,0.52)_100%)]" />
            </div>
            <div className="relative z-10 flex min-h-[420px] flex-col justify-end p-6 sm:p-8">
              <div className="max-w-[42rem] space-y-4 rounded-2xl bg-[linear-gradient(180deg,rgba(6,15,31,0.18),rgba(6,15,31,0.38))] p-4 sm:p-5">
                <p className="pt-10 text-[11px] uppercase tracking-[0.18em] text-white/80 sm:pt-12">
                  {topStory ? `${formatDate(topStory.publishedAt)}  •  FEATURE` : "LATEST  •  FEATURE"}
                </p>
                <h1 className="max-w-[36rem] text-[1.95rem] font-semibold leading-[1.04] tracking-[-0.04em] text-white sm:text-[3rem]">
                  {topStory?.title || "News-led gadget coverage now sits at the center of ilovegadgethub."}
                </h1>
                <p className="max-w-[34rem] text-sm leading-7 text-white/86 sm:text-base">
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
            {sideStories.map((story, index) => (
              <Link key={story.id} href={`/news/${story.slug}`} className="group grid overflow-hidden rounded-2xl border border-research-border bg-white/90 sm:grid-cols-[1fr_220px]">
                <div className="space-y-3 p-5 sm:p-6">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e11d48]">{categoryLabel(story.category)}</p>
                  <h2 className="text-[1.25rem] font-semibold leading-tight tracking-[-0.03em] text-research-text sm:text-[1.55rem]">{story.title}</h2>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{formatDate(story.publishedAt)}</p>
                </div>
                <div className="relative min-h-[180px] border-t border-research-border bg-research-muted/40 sm:min-h-full sm:border-l sm:border-t-0">
                  <Image
                    src={getArticleCoverImage(story.coverImage, HERO_SIDE_IMAGE_FALLBACKS[index] || "/images/editorial/news-iphone-camera-upgrade.png")}
                    alt={story.title}
                    fill
                    className="object-cover transition duration-500 group-hover:scale-[1.02]"
                    sizes="(max-width: 640px) 100vw, 240px"
                  />
                  <div className="absolute inset-0 bg-[linear-gradient(95deg,rgba(255,255,255,0.98)_0%,rgba(255,255,255,0.93)_38%,rgba(255,255,255,0.65)_65%,rgba(255,255,255,0.06)_100%)]" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Link href="/devices" className="flex items-center gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-4 transition hover:border-primary/30">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-research-muted text-research-text">
              <Search className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-research-text">Find a device</p>
              <p className="text-xs text-research-textMuted">Search specs, reviews, and more</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-research-textMuted" />
          </Link>
          <Link href="/compare" className="flex items-center gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-4 transition hover:border-primary/30">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-research-muted text-research-text">
              <Rows3 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-research-text">Compare devices</p>
              <p className="text-xs text-research-textMuted">Side-by-side specs and insights</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-research-textMuted" />
          </Link>
          <Link href="/brands" className="flex items-center gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-4 transition hover:border-primary/30">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-research-muted text-research-text">
              <BookOpenText className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-research-text">Explore archives</p>
              <p className="text-xs text-research-textMuted">Browse our device library</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-research-textMuted" />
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
          {trendingStories.map((story, index) => (
            <Link key={story.id} href={`/news/${story.slug}`} className="overflow-hidden rounded-xl border border-research-border bg-[rgba(255,255,255,0.72)] transition hover:border-primary/30">
              <div className="relative aspect-[6/5] border-b border-research-border bg-research-muted/30">
                <Image src={getArticleCoverImage(story.coverImage, TRENDING_IMAGE_FALLBACKS[index] || "/images/editorial/news-huawei-watch.png")} alt={story.title} fill className="object-cover" sizes="(max-width: 1280px) 50vw, 20vw" />
              </div>
              <div className="space-y-2 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e11d48]">{categoryLabel(story.category)}</p>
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
            <Link href={`/news/${deepReviewStories[0].slug}`} className="grid overflow-hidden rounded-2xl border border-research-border bg-white/90 md:grid-cols-[240px_1fr]">
              <div className="relative min-h-[280px] border-b border-research-border bg-research-muted/30 md:border-b-0 md:border-r">
                <Image src={getArticleCoverImage(deepReviewStories[0].coverImage, EDITORIAL_IMAGE_FALLBACKS[0])} alt={deepReviewStories[0].title} fill className="object-cover" sizes="(max-width: 768px) 100vw, 280px" />
              </div>
              <div className="space-y-4 p-6">
                <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">
                  {formatDate(deepReviewStories[0].publishedAt)}  •  EDITORIAL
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
            {deepReviewStories.slice(1).map((story, index) => (
              <Link key={story.id} href={`/news/${story.slug}`} className="grid overflow-hidden rounded-2xl border border-research-border bg-white/90 md:grid-cols-[1fr_180px]">
                <div className="space-y-3 p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-research-textMuted">{formatDate(story.publishedAt)} • EDITORIAL</p>
                  <h3 className="text-[1.65rem] font-semibold leading-tight tracking-[-0.03em] text-research-text">{story.title}</h3>
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-research-text">
                    Read review
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
                <div className="relative min-h-[180px] border-t border-research-border bg-research-muted/30 md:border-l md:border-t-0">
                  <Image src={getArticleCoverImage(story.coverImage, EDITORIAL_IMAGE_FALLBACKS[index + 1] || "/images/editorial/review-smartwatch-performance.png")} alt={story.title} fill className="object-cover" sizes="(max-width: 768px) 100vw, 180px" />
                  <div className="absolute inset-0 bg-[linear-gradient(95deg,rgba(255,255,255,0.98)_0%,rgba(255,255,255,0.9)_38%,rgba(255,255,255,0.6)_65%,rgba(255,255,255,0.06)_100%)]" />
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
          {homeBrandTiles.map(([slug, imagePath]) => (
            <Link
              key={slug}
              href={`/brands/${slug}`}
              className="flex min-h-[88px] items-center justify-center rounded-lg border border-research-border bg-[rgba(255,255,255,0.72)] px-4 py-4 text-center text-lg font-semibold tracking-[-0.03em] text-research-text transition hover:border-primary/30 hover:text-primary"
            >
              <div className="relative h-12 w-full max-w-[158px]">
                <Image src={imagePath} alt={slug} fill className="object-contain" sizes="120px" />
              </div>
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
