import { ComparisonSelector } from "@/components/comparison/ComparisonSelector";

export default function CompareIndexPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Compare Devices</h1>
        <p className="text-sm text-slate-500">Search Samsung devices, add up to four, and use the S-series, A-series, Watch, Tab, Buds, and Foldable presets to compare in real time.</p>
      </div>
      <ComparisonSelector />
    </div>
  );
}

