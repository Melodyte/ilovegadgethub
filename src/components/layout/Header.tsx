"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SearchBar } from "@/components/search/SearchBar";

const navItems = [
  { href: "/devices", label: "Devices" },
  { href: "/brands", label: "Brands" },
  { href: "/compare", label: "Compare" },
  { href: "/news", label: "News" },
  { href: "/search", label: "Search" },
];

export function Header() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isHome = pathname === "/";

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  return (
    <div className="sticky top-0 z-50 border-b border-research-border bg-[rgba(247,251,255,0.72)] px-3 py-2.5 backdrop-blur-xl sm:px-6 lg:px-8">
      <header className="pointer-events-auto relative mx-auto max-w-7xl px-1 sm:px-2">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="min-w-0 shrink-0"
          >
            <span className="eyebrow block text-[10px]">Research platform</span>
            <span className="font-display block text-xl font-semibold tracking-tight text-research-text sm:text-2xl">
              ilovegadgethub
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 xl:block">
            {!isHome ? <SearchBar className="mx-auto max-w-xl" placeholder="Search devices, brands, and specs" /> : null}
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-4 py-2 text-sm font-semibold tracking-wide text-slate-600 transition-colors hover:bg-white/70 hover:text-primary dark:text-slate-300 dark:hover:bg-slate-950/70 dark:hover:text-primary"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/search"
              className="hidden rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text shadow-sm transition hover:border-primary/40 hover:text-primary md:inline-flex xl:hidden"
            >
              Search
            </Link>
            <button
              className="flex h-10 w-11 flex-col items-center justify-center rounded-xl border border-research-border bg-research-elevated shadow-sm transition-colors hover:border-primary/40 hover:bg-white/80 md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle Navigation"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              <span className={`block h-0.5 w-5 bg-slate-700 transition-transform dark:bg-slate-300 ${isMobileMenuOpen ? "translate-y-[5px] rotate-45" : "-translate-y-1"}`}></span>
              <span className={`my-0.5 block h-0.5 w-5 bg-slate-700 transition-opacity dark:bg-slate-300 ${isMobileMenuOpen ? "opacity-0" : "opacity-100"}`}></span>
              <span className={`block h-0.5 w-5 bg-slate-700 transition-transform dark:bg-slate-300 ${isMobileMenuOpen ? "-translate-y-[5px] -rotate-45" : "translate-y-1"}`}></span>
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div
            id="mobile-navigation"
            className="surface-panel absolute left-0 right-0 top-[calc(100%+0.6rem)] mx-1 flex flex-col gap-2 p-3 md:hidden"
          >
            <SearchBar placeholder="Search the catalog" />
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="rounded-2xl px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-white/80 hover:text-primary dark:text-slate-200 dark:hover:bg-slate-900/70"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </header>
    </div>
  );
}

