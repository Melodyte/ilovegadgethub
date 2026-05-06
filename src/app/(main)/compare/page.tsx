import { Suspense } from "react";
import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";

export default function CompareIndexPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="eyebrow">Comparison</p>
        <h1 className="page-title text-research-text">Compare Devices</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          Search Samsung devices, add up to four, and use the S-series, A-series, Watch, Tab, Buds, and Foldable presets to compare in real time.
        </p>
      </div>
      <Suspense fallback={<div className="surface-panel p-5 text-sm text-research-textMuted">Loading comparison tools...</div>}>
        <ComparisonSelector />
      </Suspense>
    </div>
  );
}

