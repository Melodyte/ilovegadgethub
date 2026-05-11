import Image from "next/image";
import Link from "next/link";
import { Search, ArrowRight, SearchCheck, Rows3, BookOpenText, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Status } from "@prisma/client";
import { NewsletterSignup } from "@/components/home/NewsletterSignup";

export const dynamic = "force-dynamic";

const HOME_BRANDS = [
  { slug: "apple", label: "Apple", mark: "Apple", className: "font-serif text-[1.28rem] tracking-[-0.05em] text-[#111827]" },
  { slug: "samsung", label: "Samsung", mark: "SAMSUNG", className: "text-[1rem] font-semibold tracking-[0.28em] text-[#1428A0]" },
  { slug: "google", label: "Google", mark: "Google", className: "text-[1.2rem] font-semibold tracking-[-0.03em] text-[#1A73E8]" },
  { slug: "oneplus", label: "OnePlus", mark: "ONEPLUS", className: "text-[1rem] font-semibold tracking-[0.18em] text-[#EB0029]" },
  { slug: "xiaomi", label: "Xiaomi", mark: "Xiaomi", className: "text-[1.15rem] font-semibold tracking-[-0.02em] text-[#FF6900]" },
  { slug: "vivo", label: "vivo", mark: "vivo", className: "text-[1.28rem] font-semibold italic tracking-[-0.04em] text-[#415FFF]" },
  { slug: "oppo", label: "OPPO", mark: "OPPO", className: "text-[1.12rem] font-semibold tracking-[0.22em] text-[#0A8F42]" },
  { slug: "nothing", label: "Nothing", mark: "NOTHING", className: "text-[0.96rem] font-semibold tracking-[0.24em] text-[#111827]" },
] as const;

const TOP_STORY_IMAGE = "/images/editorial/home-news-hero-v1.png";
const SUPPORTING_NEWS_FALLBACKS = [
  "/images/editorial/news-iphone-camera-upgrade.png",
  "/images/editorial/news-snapdragon-analysis.png",
  "/images/editorial/news-pixel-rumor-render.png",
  "/images/editorial/news-huawei-watch.png",
  "/images/editorial/news-xiaomi-design.png",
  "/images/editorial/news-tensor-chip.png",
  "/images/editorial/news-earbuds-anc.png",
  "/images/editorial/news-fitness-band-review.png",
];

function formatDate(value: Date | null | undefined) {
  if (!value) return "Recent";
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

function getArticleCoverImage(image: string | null | undefined, fallback: string) {
  return image || fallback;
}

export default async function HomePage() {
  const [latestNews, latestDevices, compareDevices, archiveDevices] = await Promise.all([
    prisma.article.findMany({
      where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 20,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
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
  const supportingStories = latestNews.slice(1, 5);
  const moreNewsStories = latestNews.slice(5, 13);
  const compareVisuals = compareDevices.slice(0, 3);
  const archiveStack = archiveDevices.slice(0, 6);
  const homeBrandTiles = HOME_BRANDS;

  return (
    <div className="space-y-10" id="main-content">
      <section className="space-y-5">
        <div className="grid gap-4 xl:grid-cols-[1.14fr_0.86fr]">
          <Link
            href={topStory ? `/news/${topStory.slug}` : "/news"}
            className="group relative overflow-hidden rounded-[2rem] border border-research-border bg-[linear-gradient(135deg,#f8fbff_0%,#edf4ff_52%,#dfeefe_100%)] shadow-[0_24px_70px_rgba(25,55,115,0.12)]"
          >
            <div className="absolute left-5 top-5 z-10 rounded-full bg-[#0f4cc9] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-white shadow-sm">
              Top story
            </div>
            <div className="grid min-h-[460px] gap-0 lg:grid-cols-[1.04fr_0.96fr]">
              <div className="relative z-10 flex flex-col justify-end p-6 sm:p-8">
                <div className="max-w-[32rem] space-y-4">
                  <p className="pt-10 text-[11px] uppercase tracking-[0.18em] text-slate-500 sm:pt-12">
                    {topStory ? `${formatDate(topStory.publishedAt)}  •  LEAD STORY` : "LATEST  •  LEAD STORY"}
                  </p>
                  <h1 className="max-w-[34rem] text-[2.1rem] font-semibold leading-[0.98] tracking-[-0.05em] text-slate-950 sm:text-[3.35rem]">
                    {topStory?.title || "Latest gadget news and launches."}
                  </h1>
                  <p className="max-w-[30rem] text-sm leading-7 text-slate-700 sm:text-base">
                    {topStory?.excerpt || "Latest device news and updates."}
                  </p>
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0f4cc9]">
                    Read full story
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
              <div className="relative min-h-[280px] border-t border-research-border/60 lg:border-l lg:border-t-0">
                <Image
                  src={getArticleCoverImage(topStory?.coverImage, TOP_STORY_IMAGE)}
                  alt={topStory?.title || "Top story"}
                  fill
                  className="object-cover transition duration-500 group-hover:scale-[1.02]"
                  sizes="(max-width: 1280px) 100vw, 44vw"
                  priority
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.02)_0%,rgba(255,255,255,0)_48%,rgba(7,18,48,0.1)_100%)]" />
              </div>
            </div>
          </Link>

          <div className="grid gap-3">
            {supportingStories.map((story, index) => (
              <Link key={story.id} href={`/news/${story.slug}`} className="group grid overflow-hidden rounded-[1.5rem] border border-research-border bg-white/88 shadow-[0_14px_44px_rgba(20,34,64,0.06)] sm:grid-cols-[1fr_190px]">
                <div className="space-y-3 p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f4cc9]">{formatDate(story.publishedAt)}</p>
                  <h2 className="text-[1.1rem] font-semibold leading-tight tracking-[-0.03em] text-slate-950 sm:text-[1.28rem]">{story.title}</h2>
                  <p className="line-clamp-2 text-sm leading-6 text-slate-600">{story.excerpt || "Open the story for full details."}</p>
                </div>
                <div className="relative min-h-[170px] border-t border-research-border bg-research-muted/40 sm:min-h-full sm:border-l sm:border-t-0">
                  <Image
                    src={getArticleCoverImage(story.coverImage, SUPPORTING_NEWS_FALLBACKS[index] || "/images/editorial/news-iphone-camera-upgrade.png")}
                    alt={story.title}
                    fill
                    className="object-cover transition duration-500 group-hover:scale-[1.02]"
                    sizes="(max-width: 640px) 100vw, 200px"
                  />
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
              <p className="text-xs text-research-textMuted">Search devices and specs</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-research-textMuted" />
          </Link>
          <Link href="/compare" className="flex items-center gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-4 transition hover:border-primary/30">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-research-muted text-research-text">
              <Rows3 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-research-text">Compare devices</p>
              <p className="text-xs text-research-textMuted">Side-by-side specs</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-research-textMuted" />
          </Link>
          <Link href="/brands" className="flex items-center gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.68)] px-5 py-4 transition hover:border-primary/30">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-research-muted text-research-text">
              <BookOpenText className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-research-text">Explore archives</p>
              <p className="text-xs text-research-textMuted">Browse the device library</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-research-textMuted" />
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.65rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Latest news</h2>
          <Link href="/news" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            View all news
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {moreNewsStories.map((story, index) => (
            <Link key={story.id} href={`/news/${story.slug}`} className="overflow-hidden rounded-[1.4rem] border border-research-border bg-[rgba(255,255,255,0.78)] shadow-[0_16px_44px_rgba(20,34,64,0.06)] transition hover:-translate-y-1 hover:border-primary/30">
              <div className="relative aspect-[5/4] border-b border-research-border bg-research-muted/30">
                <Image src={getArticleCoverImage(story.coverImage, SUPPORTING_NEWS_FALLBACKS[index + 2] || "/images/editorial/news-huawei-watch.png")} alt={story.title} fill className="object-cover" sizes="(max-width: 1280px) 50vw, 25vw" />
              </div>
              <div className="space-y-3 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f4cc9]">{formatDate(story.publishedAt)}</p>
                <h3 className="text-[1.08rem] font-semibold leading-snug tracking-[-0.02em] text-research-text">{story.title}</h3>
                <p className="line-clamp-3 text-sm leading-6 text-research-textMuted">{story.excerpt || "Open the story for full details."}</p>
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

      <section className="grid gap-4 lg:grid-cols-2">
        <Link href="/compare" className="grid gap-4 rounded-2xl border border-research-border bg-[rgba(255,255,255,0.72)] p-5 sm:p-6 transition hover:border-primary/30 md:grid-cols-[1fr_240px]">
          <div className="space-y-4">
            <h2 className="text-[1.6rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Compare devices</h2>
            <p className="max-w-md text-base leading-8 text-research-textMuted">Compare devices side by side.</p>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              Compare now
              <ArrowRight className="h-4 w-4" />
            </span>
            <div className="grid gap-2 pt-2 text-sm text-research-textMuted">
              <p className="inline-flex items-center gap-2"><SearchCheck className="h-4 w-4" /> Side-by-side specs</p>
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
            <h2 className="text-[1.6rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[2rem]">Browse the device library</h2>
            <p className="max-w-md text-base leading-8 text-research-textMuted">Specs and reviews across major brands.</p>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              Browse brands
              <ArrowRight className="h-4 w-4" />
            </span>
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
          {homeBrandTiles.map((brand) => (
            <Link
              key={brand.slug}
              href={`/brands/${brand.slug}`}
              className="flex min-h-[88px] items-center justify-center rounded-lg border border-research-border bg-[rgba(255,255,255,0.72)] px-4 py-4 text-center text-lg font-semibold tracking-[-0.03em] text-research-text transition hover:border-primary/30 hover:text-primary"
            >
              <span className={brand.className}>{brand.mark}</span>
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
            <div className="space-y-2">
              <p className="eyebrow">Newsletter</p>
              <h2 className="text-[1.5rem] font-semibold tracking-[-0.04em] text-research-text sm:text-[1.9rem]">Get the latest gadget updates</h2>
              <p className="max-w-2xl text-sm leading-7 text-research-textMuted">Join the list for launches, news, and product analysis.</p>
            </div>
          </div>
          <NewsletterSignup />
        </div>
      </section>
    </div>
  );
}
