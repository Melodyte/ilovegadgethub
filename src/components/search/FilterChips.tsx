export function FilterChips({ filters }: { filters: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {filters.map((f) => <span key={f} className="rounded-full bg-slate-100 px-3 py-1 text-xs dark:bg-slate-800">{f}</span>)}
    </div>
  );
}

