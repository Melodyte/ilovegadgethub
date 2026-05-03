import { StatsCard } from "@/components/admin/StatsCard";

export function AnalyticsDashboard() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatsCard label="Page Views" value="124k" />
      <StatsCard label="Active Users" value="9.2k" />
      <StatsCard label="Review Submissions" value="1.8k" />
    </div>
  );
}

