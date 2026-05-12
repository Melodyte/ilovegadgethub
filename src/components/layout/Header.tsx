"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";
import { SearchBar } from "@/components/search/SearchBar";

const navItems: Array<{ href: string; label: string; match: (p: string) => boolean }> = [
  { href: "/devices", label: "Mobile devices", match: (p) => p === "/devices" || p.startsWith("/devices/") },
  { href: "/devices?category=SMARTWATCH", label: "Smartwatch", match: () => false },
  { href: "/compare", label: "Compare", match: (p) => p.startsWith("/compare") },
  { href: "/brands", label: "Brands", match: (p) => p.startsWith("/brands") },
  { href: "/news", label: "News", match: (p) => p.startsWith("/news") },
];

export function Header() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const { body, documentElement } = document;
    if (isMobileMenuOpen) {
      const previousBody = body.style.overflow;
      const previousHtml = documentElement.style.overflow;
      body.style.overflow = "hidden";
      documentElement.style.overflow = "hidden";
      return () => {
        body.style.overflow = previousBody;
        documentElement.style.overflow = previousHtml;
      };
    }
  }, [isMobileMenuOpen]);

  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-research-border bg-[rgba(247,251,255,0.92)] px-3 py-2.5 backdrop-blur-md sm:px-6 lg:px-8 lg:backdrop-blur-none">
      <header className="pointer-events-auto relative mx-auto max-w-7xl px-1 sm:px-2">
        <div className="flex items-center gap-4 lg:gap-6">
          <Link
            href="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex min-w-0 shrink-0 items-center"
            aria-label="ilovegadgethub home"
          >
            <Image
              src="/logo.svg"
              alt="ilovegadgethub"
              width={220}
              height={36}
              priority
              className="h-7 w-auto sm:h-8"
            />
          </Link>

          <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex">
            {navItems.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-none px-3 py-2 text-[13px] font-semibold tracking-wide transition-colors ${
                    active
                      ? "text-research-text after:absolute after:inset-x-2 after:-bottom-[11px] after:h-[2px] after:bg-[#e11d48]"
                      : "text-slate-600 hover:text-research-text dark:text-slate-300"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden min-w-0 flex-1 lg:block lg:max-w-sm xl:max-w-md">
            <SearchBar placeholder="Search devices, news, specs..." />
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 lg:flex-initial">
            <Link
              href="/profile"
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-research-border bg-research-elevated text-research-textMuted transition hover:border-primary/40 hover:text-research-text lg:inline-flex"
              aria-label="Account"
            >
              <User className="h-4 w-4" />
            </Link>
            <button
              className="relative z-[60] flex h-10 w-11 flex-col items-center justify-center rounded-none border-0 bg-transparent shadow-none transition-colors hover:bg-transparent lg:hidden"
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
          className={`fixed inset-0 z-40 bg-[rgba(8,15,28,0.52)] backdrop-blur-2xl transition-opacity duration-300 lg:hidden ${
            isMobileMenuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
          }`}
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden={!isMobileMenuOpen}
        />
        <aside
          id="mobile-navigation"
          className={`fixed right-0 top-0 z-50 h-dvh-safe w-[88vw] max-w-sm border-l border-white/25 bg-[rgba(248,251,255,0.985)] px-5 pb-6 pt-20 shadow-[0_24px_90px_rgba(15,23,42,0.24)] backdrop-blur-[28px] transition-transform duration-300 lg:hidden ${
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
