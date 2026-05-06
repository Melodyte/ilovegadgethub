type SpecRow = { label: string; value: string };

function normalizeSectionTitle(title: string): string {
  const normalized = title.trim().toLowerCase();
  if (normalized === "our tests" || normalized === "tests") return "Tests";
  if (normalized === "platform") return "Performance";
  if (normalized === "body") return "Design";
  if (normalized === "main camera") return "Rear camera";
  if (normalized === "selfie camera") return "Front camera";
  if (normalized === "comms") return "Wireless & ports";
  if (normalized === "misc") return "Model info";
  if (normalized === "launch") return "Availability";
  if (normalized === "memory") return "Memory & storage";
  if (normalized === "features") return "Sensors & extras";
  return title;
}

export function SpecsTable({ title, specs, rows }: { title: string; specs?: Record<string, unknown> | null; rows?: SpecRow[] | null }) {
  const displayTitle = normalizeSectionTitle(title);
  const entries = (rows && rows.length > 0
    ? rows.map((row) => [row.label, row.value] as [string, string])
    : Object.entries(specs || {}).filter(
        ([label, value]) => label.trim().toLowerCase() !== "price" && value !== null && value !== undefined && String(value).trim().length > 0,
      ))
    .filter(([label, value]) => label.trim().toLowerCase() !== "price" && value !== null && value !== undefined && String(value).trim().length > 0);
  if (entries.length === 0 || displayTitle === "Tests") return null;

  const sectionId = `specs-${displayTitle.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <section id={sectionId} aria-labelledby={`${sectionId}-title`} className="mb-5 overflow-hidden rounded-[1.5rem] border border-research-border bg-research-elevated shadow-card">
      <div className="border-b border-research-border bg-research-muted/65 px-4 py-3">
        <h3 id={`${sectionId}-title`} className="text-sm font-black uppercase tracking-[0.18em] text-research-text">{displayTitle}</h3>
      </div>
      <div className="flex flex-col min-w-0">
          {entries.map(([key, value], index) => (
            <div
              key={`${key}-${index}`}
              className={`grid gap-1 px-4 py-3 text-sm md:grid-cols-[148px_minmax(0,1fr)] lg:grid-cols-[188px_minmax(0,1fr)] min-w-0 ${
                index !== entries.length - 1 ? "border-b border-research-border" : ""
              } ${index % 2 === 0 ? "bg-research-elevated" : "bg-research-muted/40"}`}
            >
              <span className="flex items-center break-words text-[11px] font-semibold uppercase tracking-[0.14em] text-research-textMuted md:text-[12px]">{key}</span>
              <span className="whitespace-pre-line break-words font-medium leading-relaxed text-research-text">{String(value)}</span>
            </div>
          ))}
      </div>
    </section>
  );
}
