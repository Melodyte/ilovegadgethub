import { Suspense } from "react";
import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";

export default function CompareIndexPage() {
  return (
    <div className="space-y-6">
      <div className="surface-panel border border-research-border bg-[linear-gradient(135deg,rgba(240,247,255,0.9),rgba(255,255,255,0.78))] p-6 sm:p-8">
        <p className="eyebrow">Comparison</p>
        <h1 className="page-title text-research-text">Compare devices</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          Add up to three devices from any brand, inspect key differences first, then drill down into full specs in a clean side-by-side matrix.
        </p>
      </div>
      <Suspense fallback={<div className="surface-panel p-5 text-sm text-research-textMuted">Loading comparison tools...</div>}>
        <ComparisonSelector />
      </Suspense>
    </div>
  );
}

