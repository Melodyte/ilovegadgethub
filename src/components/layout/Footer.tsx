import Link from "next/link";

export function Footer() {
  return (
    <footer className="container-page mt-16 pb-10">
      <div className="surface-panel overflow-hidden px-5 py-6 sm:px-8 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div className="space-y-3">
            <p className="eyebrow">Device research, refined</p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-research-text sm:text-3xl">
              Explore archives, compare devices, and read specs without losing the signal in the noise.
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-research-textMuted">
              ilovegadgethub is built around catalog depth, comparison workflows, and fast access to device information across modern and older gadget archives.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/devices" className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary">
              Browse devices
            </Link>
            <Link href="/brands" className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary">
              Browse brands
            </Link>
            <Link href="/compare" className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary">
              Compare devices
            </Link>
            <Link href="/news" className="surface-muted px-4 py-3 text-sm font-semibold text-research-text transition hover:border-primary/40 hover:text-primary">
              Read news
            </Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-research-border pt-4 text-xs uppercase tracking-[0.18em] text-research-textMuted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} ilovegadgethub</span>
          <span>Specs, reviews, and comparison tools</span>
        </div>
      </div>
    </footer>
  );
}

