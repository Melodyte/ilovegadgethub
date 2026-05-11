import Link from "next/link";
import Image from "next/image";
import { Facebook, Instagram, Linkedin, Twitter, Youtube } from "lucide-react";
import { prisma } from "@/lib/prisma";

async function getLatestUpdates() {
  try {
    return await prisma.article.findMany({
      where: { published: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: { id: true, title: true, slug: true, publishedAt: true },
    });
  } catch {
    return [];
  }
}

function formatFooterDate(value: Date | null | undefined) {
  if (!value) return "";
  return value
    .toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
    .toUpperCase();
}

export async function Footer() {
  const latestUpdates = await getLatestUpdates();

  return (
    <footer className="container-page mt-14 pb-10">
      <div className="border-t border-research-border pt-8">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_repeat(3,minmax(0,0.85fr))_1.15fr]">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center" aria-label="ilovegadgethub home">
              <Image src="/logo.svg" alt="ilovegadgethub" width={220} height={36} className="h-8 w-auto" />
            </Link>
            <p className="max-w-xs text-sm leading-7 text-research-textMuted">
              Device research, news, reviews, and archives powering smarter gadget decisions.
            </p>
            <div className="flex items-center gap-3 pt-1 text-research-textMuted">
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                aria-label="ilovegadgethub on X"
                className="transition hover:text-research-text"
              >
                <Twitter className="h-4 w-4" />
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                aria-label="ilovegadgethub on Facebook"
                className="transition hover:text-research-text"
              >
                <Facebook className="h-4 w-4" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="ilovegadgethub on Instagram"
                className="transition hover:text-research-text"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="ilovegadgethub on YouTube"
                className="transition hover:text-research-text"
              >
                <Youtube className="h-4 w-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                aria-label="ilovegadgethub on LinkedIn"
                className="transition hover:text-research-text"
              >
                <Linkedin className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Explore</p>
            <div className="grid gap-1 text-sm">
              <Link href="/devices" className="py-2 transition hover:text-primary sm:py-1">Mobile devices</Link>
              <Link href="/devices?category=SMARTWATCH" className="py-2 transition hover:text-primary sm:py-1">Smartwatch</Link>
              <Link href="/compare" className="py-2 transition hover:text-primary sm:py-1">Compare</Link>
              <Link href="/brands" className="py-2 transition hover:text-primary sm:py-1">Brands</Link>
              <Link href="/news" className="py-2 transition hover:text-primary sm:py-1">News</Link>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Research</p>
            <div className="grid gap-1 text-sm">
              <Link href="/devices" className="py-2 transition hover:text-primary sm:py-1">Device archives</Link>
              <Link href="/news" className="py-2 transition hover:text-primary sm:py-1">Reviews</Link>
              <Link href="/devices" className="py-2 transition hover:text-primary sm:py-1">Specifications</Link>
              <Link href="/compare" className="py-2 transition hover:text-primary sm:py-1">Compare tools</Link>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Company</p>
            <div className="grid gap-1 text-sm">
              <Link href="/about" className="py-2 transition hover:text-primary sm:py-1">About us</Link>
              <Link href="/news" className="py-2 transition hover:text-primary sm:py-1">Editorial policy</Link>
              <Link href="/privacy" className="py-2 transition hover:text-primary sm:py-1">Privacy policy</Link>
              <Link href="/terms" className="py-2 transition hover:text-primary sm:py-1">Terms</Link>
              <Link href="/contact" className="py-2 transition hover:text-primary sm:py-1">Contact us</Link>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Latest updates</p>
            <div className="grid gap-4 text-sm">
              {latestUpdates.length === 0 ? (
                <p className="text-research-textMuted">No recent articles yet.</p>
              ) : (
                latestUpdates.map((article) => (
                  <Link
                    key={article.id}
                    href={`/news/${article.slug}`}
                    className="group block transition hover:text-primary"
                  >
                    <p className="line-clamp-2 text-[13px] font-medium leading-snug text-research-text group-hover:text-primary">
                      {article.title}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">
                      {formatFooterDate(article.publishedAt)}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-research-border pt-4 text-xs text-research-textMuted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ilovegadgethub. All rights reserved.</span>
          <span>Built for researchers. Made for everyone.</span>
        </div>
      </div>
    </footer>
  );
}
