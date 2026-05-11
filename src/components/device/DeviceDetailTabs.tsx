"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Gauge, LayoutGrid, List, MessageSquare, Newspaper } from "lucide-react";

type TabKey = "overview" | "specs" | "reviews" | "news";

type DeviceDetailTabsProps = {
  overview: ReactNode;
  fullSpecs: ReactNode;
  reviews: ReactNode;
  news: ReactNode;
  compareHref: string;
  reviewCount: number;
};

export function DeviceDetailTabs({ overview, fullSpecs, reviews, news, compareHref, reviewCount }: DeviceDetailTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  const tabs: Array<{ key: TabKey; label: string; icon: typeof LayoutGrid }> = [
    { key: "overview", label: "Overview", icon: LayoutGrid },
    { key: "specs", label: "Full specs", icon: List },
    { key: "reviews", label: `Reviews (${reviewCount})`, icon: MessageSquare },
    { key: "news", label: "News", icon: Newspaper },
  ];

  return (
    <section className="px-3 pb-8 sm:px-6">
      <div>
        <div className="flex items-center gap-3 overflow-x-auto border-b border-research-border px-0.5 pt-1" role="tablist" aria-label="Device sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`tab-${tab.key}`}
                aria-selected={isActive}
                aria-controls={`tabpanel-${tab.key}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 py-3 text-[13px] sm:py-4 sm:text-sm ${
                  isActive
                    ? "border-primary font-semibold text-primary"
                    : "border-transparent font-medium text-slate-500 transition hover:text-primary"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
          <Link
            href={compareHref}
            className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-1 py-3 text-[13px] font-medium text-slate-500 transition hover:text-primary sm:py-4 sm:text-sm"
          >
            <Gauge className="h-4 w-4" />
            Compare
          </Link>
        </div>

        <div
          className="px-0 py-5"
          role="tabpanel"
          id={`tabpanel-${activeTab}`}
          aria-labelledby={`tab-${activeTab}`}
        >
          {activeTab === "overview" ? overview : null}
          {activeTab === "specs" ? fullSpecs : null}
          {activeTab === "reviews" ? reviews : null}
          {activeTab === "news" ? news : null}
        </div>
      </div>
    </section>
  );
}
