import Link from "next/link";
import { prisma } from "@/lib/prisma";

export async function Footer() {
  const latestUpdates = await prisma.article.findMany({
    where: { published: true },
    orderBy: { publishedAt: "desc" },
    take: 3,
    select: {
      id: true,
      title: true,
      slug: true,
      publishedAt: true,
    },
  }).catch(() => []);

  return (
    <footer className="container-page mt-14 pb-10">
      <div className="border-t border-research-border pt-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_repeat(4,minmax(0,1fr))]">
          <div className="space-y-4">
            <Link href="/" className="text-2xl font-semibold tracking-[-0.04em] text-research-text">
              ilovegadgethub
            </Link>
            <p className="max-w-xs text-sm leading-7 text-research-textMuted">
              Device research, news, reviews, and archives powering smarter gadget decisions.
            </p>
            <p className="text-xs uppercase tracking-[0.16em] text-research-textMuted">
              Built for researchers. Made for everyone.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Explore</p>
            <div className="grid gap-2 text-sm">
              <Link href="/devices" className="transition hover:text-primary">Mobile devices</Link>
              <Link href="/devices?category=SMARTWATCH" className="transition hover:text-primary">Smartwatch</Link>
              <Link href="/compare" className="transition hover:text-primary">Compare</Link>
              <Link href="/brands" className="transition hover:text-primary">Brands</Link>
              <Link href="/news" className="transition hover:text-primary">News</Link>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Research</p>
            <div className="grid gap-2 text-sm">
              <Link href="/devices" className="transition hover:text-primary">Device archives</Link>
              <Link href="/news" className="transition hover:text-primary">Reviews</Link>
              <Link href="/devices" className="transition hover:text-primary">Specifications</Link>
              <Link href="/compare" className="transition hover:text-primary">Compare tools</Link>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Company</p>
            <div className="grid gap-2 text-sm">
              <Link href="/about" className="transition hover:text-primary">About us</Link>
              <Link href="/privacy" className="transition hover:text-primary">Privacy policy</Link>
              <Link href="/terms" className="transition hover:text-primary">Terms</Link>
              <Link href="/contact" className="transition hover:text-primary">Contact</Link>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">Latest updates</p>
            <div className="grid gap-3">
              {latestUpdates.map((article) => (
                <Link key={article.id} href={`/news/${article.slug}`} className="transition hover:text-primary">
                  <p className="text-sm font-medium leading-6 text-research-text">{article.title}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-research-textMuted">
                    {article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-research-border pt-4 text-xs text-research-textMuted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ilovegadgethub. All rights reserved.</span>
          <span>Device research, refined.</span>
        </div>
      </div>
    </footer>
  );
}

