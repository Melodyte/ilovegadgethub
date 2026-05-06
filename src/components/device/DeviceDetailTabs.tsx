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

  return (
    <section className="px-3 pb-8 sm:px-6">
      <div>
        <div className="flex items-center gap-3 overflow-x-auto border-b border-research-border px-0.5 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 py-3 text-[13px] sm:py-4 sm:text-sm ${activeTab === "overview" ? "border-primary font-semibold text-primary" : "border-transparent font-medium text-slate-500 transition hover:text-primary"}`}
          >
            <LayoutGrid className="h-4 w-4" />
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("specs")}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 py-3 text-[13px] sm:py-4 sm:text-sm ${activeTab === "specs" ? "border-primary font-semibold text-primary" : "border-transparent font-medium text-slate-500 transition hover:text-primary"}`}
          >
            <List className="h-4 w-4" />
            Full specs
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reviews")}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 py-3 text-[13px] sm:py-4 sm:text-sm ${activeTab === "reviews" ? "border-primary font-semibold text-primary" : "border-transparent font-medium text-slate-500 transition hover:text-primary"}`}
          >
            <MessageSquare className="h-4 w-4" />
            Reviews ({reviewCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("news")}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 py-3 text-[13px] sm:py-4 sm:text-sm ${activeTab === "news" ? "border-primary font-semibold text-primary" : "border-transparent font-medium text-slate-500 transition hover:text-primary"}`}
          >
            <Newspaper className="h-4 w-4" />
            News
          </button>
          <Link href={compareHref} className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-1 py-3 text-[13px] font-medium text-slate-500 transition hover:text-primary sm:py-4 sm:text-sm">
            <Gauge className="h-4 w-4" />
            Compare
          </Link>
        </div>

        <div className="px-0 py-5">
          {activeTab === "overview" ? overview : null}
          {activeTab === "specs" ? fullSpecs : null}
          {activeTab === "reviews" ? reviews : null}
          {activeTab === "news" ? news : null}
        </div>
      </div>
    </section>
  );
}
