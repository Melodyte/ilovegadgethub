export function QuickSpecs({ specs }: { specs: Record<string, unknown> | null }) {
  if (!specs) return null;
  return (
    <ul className="grid gap-2 text-sm sm:grid-cols-2">
      {Object.entries(specs).slice(0, 4).map(([k, v]) => (
        <li key={k} className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{k}</p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-100">{String(v)}</p>
        </li>
      ))}
    </ul>
  );
}

