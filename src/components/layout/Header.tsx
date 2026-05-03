"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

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

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  return (
    <div className="sticky top-0 z-50 pt-4 pb-2 px-2 sm:px-6 lg:px-8 w-full pointer-events-none">
      <header className="relative mx-auto max-w-6xl rounded-2xl glass-panel pointer-events-auto bg-white/70 dark:bg-slate-900/70 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex h-14 items-center justify-between px-4 sm:px-6">
          <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className="text-lg font-bold tracking-tight text-slate-900 dark:text-white hover:text-primary transition-colors">
            ilovegadgethub
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="text-sm font-semibold tracking-wide text-slate-600 transition-colors hover:text-primary dark:text-slate-300 dark:hover:text-primary">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <button
              className="md:hidden flex flex-col justify-center items-center w-8 h-8 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle Navigation"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              <span className={`block w-5 h-0.5 bg-slate-700 dark:bg-slate-300 transition-transform ${isMobileMenuOpen ? "rotate-45 translate-y-[5px]" : "-translate-y-1"}`}></span>
              <span className={`block w-5 h-0.5 bg-slate-700 dark:bg-slate-300 transition-opacity my-0.5 ${isMobileMenuOpen ? "opacity-0" : "opacity-100"}`}></span>
              <span className={`block w-5 h-0.5 bg-slate-700 dark:bg-slate-300 transition-transform ${isMobileMenuOpen ? "-rotate-45 -translate-y-[5px]" : "translate-y-1"}`}></span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {isMobileMenuOpen && (
          <div id="mobile-navigation" className="md:hidden absolute top-[calc(100%+0.5rem)] left-0 right-0 rounded-2xl bg-white dark:bg-slate-900 shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden mx-2 flex flex-col">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="px-6 py-4 text-sm font-semibold text-slate-700 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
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

