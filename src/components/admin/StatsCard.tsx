export function StatsCard({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-semibold">{value}</p></div>;
}

