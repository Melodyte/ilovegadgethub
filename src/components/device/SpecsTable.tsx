type SpecRow = { label: string; value: string };

export function SpecsTable({ title, specs, rows }: { title: string; specs?: Record<string, unknown> | null; rows?: SpecRow[] | null }) {
  const displayTitle = title.trim().toLowerCase() === "our tests" ? "Tests" : title;
  const entries = (rows && rows.length > 0
    ? rows.map((row) => [row.label, row.value] as [string, string])
    : Object.entries(specs || {}).filter(
        ([label, value]) => label.trim().toLowerCase() !== "price" && value !== null && value !== undefined && String(value).trim().length > 0,
      ))
    .filter(([label, value]) => label.trim().toLowerCase() !== "price" && value !== null && value !== undefined && String(value).trim().length > 0);
  if (entries.length === 0) return null;

  const sectionId = `specs-${displayTitle.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <section id={sectionId} aria-labelledby={`${sectionId}-title`} className="mb-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="border-b border-slate-200 bg-slate-50/85 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/65">
        <h3 id={`${sectionId}-title`} className="text-sm font-black uppercase tracking-[0.18em] text-slate-900 dark:text-slate-50">{displayTitle}</h3>
      </div>
      <div className="flex flex-col min-w-0">
          {entries.map(([key, value], index) => (
            <div
              key={`${key}-${index}`}
              className={`grid gap-1 px-4 py-3 text-sm md:grid-cols-[148px_minmax(0,1fr)] lg:grid-cols-[188px_minmax(0,1fr)] min-w-0 ${
                index !== entries.length - 1 ? "border-b border-slate-100 dark:border-slate-800/60" : ""
              } ${index % 2 === 0 ? "bg-white dark:bg-slate-950" : "bg-slate-50/70 dark:bg-slate-900/35"}`}
            >
              <span className="font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 break-words flex items-center text-[11px] md:text-[12px]">{key}</span>
              <span className="whitespace-pre-line break-words font-medium leading-relaxed text-slate-800 dark:text-slate-200">{String(value)}</span>
            </div>
          ))}
      </div>
    </section>
  );
}
