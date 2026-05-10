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
];

export function Header() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isHome = pathname === "/";

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const { body } = document;
    if (isMobileMenuOpen) {
      const previous = body.style.overflow;
      body.style.overflow = "hidden";
      return () => {
        body.style.overflow = previous;
      };
    }
  }, [isMobileMenuOpen]);

  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-research-border bg-[rgba(247,251,255,0.74)] px-3 py-2.5 backdrop-blur-xl sm:px-6 lg:px-8">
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
              href="/devices"
              className="hidden rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text shadow-sm transition hover:border-primary/40 hover:text-primary md:inline-flex xl:hidden"
            >
              Search
            </Link>
            <button
              className="relative z-[60] flex h-10 w-11 flex-col items-center justify-center rounded-none border-0 bg-transparent shadow-none transition-colors hover:bg-transparent md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              <span className={`block h-0.5 w-5 bg-slate-700 transition-transform dark:bg-slate-300 ${isMobileMenuOpen ? "translate-y-[5px] rotate-45" : "-translate-y-1"}`}></span>
              <span className={`my-0.5 block h-0.5 w-5 bg-slate-700 transition-opacity dark:bg-slate-300 ${isMobileMenuOpen ? "opacity-0" : "opacity-100"}`}></span>
              <span className={`block h-0.5 w-5 bg-slate-700 transition-transform dark:bg-slate-300 ${isMobileMenuOpen ? "-translate-y-[5px] -rotate-45" : "translate-y-1"}`}></span>
            </button>
          </div>
        </div>

        <div
          className={`fixed inset-0 z-40 bg-[rgba(8,15,28,0.28)] backdrop-blur-[2px] transition-opacity duration-300 md:hidden ${
            isMobileMenuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
          }`}
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden={!isMobileMenuOpen}
        />
        <aside
          id="mobile-navigation"
          className={`fixed right-0 top-0 z-50 h-dvh w-[88vw] max-w-sm border-l border-research-border bg-[rgba(248,251,255,0.96)] px-5 pb-6 pt-20 shadow-[0_20px_80px_rgba(15,23,42,0.16)] backdrop-blur-2xl transition-transform duration-300 md:hidden ${
            isMobileMenuOpen ? "translate-x-0" : "translate-x-full pointer-events-none"
          }`}
          aria-hidden={!isMobileMenuOpen}
        >
          <div className="space-y-4">
            <SearchBar placeholder="Search devices and specs" tabIndex={isMobileMenuOpen ? 0 : -1} />
            <nav className="grid gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  tabIndex={isMobileMenuOpen ? 0 : -1}
                  aria-hidden={!isMobileMenuOpen}
                  className="border-b border-research-border/80 px-1 py-4 text-base font-semibold text-slate-700 transition-colors hover:text-primary dark:text-slate-200"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </aside>
      </header>
    </div>
  );
}

