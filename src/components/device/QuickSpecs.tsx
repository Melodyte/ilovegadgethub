export function QuickSpecs({ specs }: { specs: Record<string, unknown> | null }) {
  if (!specs) return null;
  return (
    <ul className="grid gap-2 text-sm sm:grid-cols-2">
      {Object.entries(specs).slice(0, 4).map(([k, v]) => (
        <li key={k} className="rounded-[1rem] border border-research-border bg-research-elevated px-3 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-research-textMuted">{k}</p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-research-text">{String(v)}</p>
        </li>
      ))}
    </ul>
  );
}

