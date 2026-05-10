import Link from "next/link";

export function Footer() {
  return (
    <footer className="container-page mt-14 pb-10">
      <div className="border-t border-research-border pt-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_repeat(3,minmax(0,1fr))]">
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
              <Link href="/privacy" className="py-2 transition hover:text-primary sm:py-1">Privacy policy</Link>
              <Link href="/terms" className="py-2 transition hover:text-primary sm:py-1">Terms</Link>
              <Link href="/contact" className="py-2 transition hover:text-primary sm:py-1">Contact</Link>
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
