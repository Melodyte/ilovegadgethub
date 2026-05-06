import {
  BatteryCharging,
  BadgeCheck,
  Camera,
  Cpu,
  Database,
  Gauge,
  Monitor,
  Palette,
  Ruler,
  ScanFace,
  Sparkles,
  TabletSmartphone,
  Wifi,
} from "lucide-react";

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

function swatchColor(label: string): string {
  const value = label.toLowerCase();
  if (value.includes("black") || value.includes("graphite")) return "#3A3A3A";
  if (value.includes("gray") || value.includes("grey") || value.includes("silver") || value.includes("titanium")) return "#9A948D";
  if (value.includes("white") || value.includes("cream")) return "#E8E1D2";
  if (value.includes("blue")) return "#7D89B8";
  if (value.includes("green")) return "#80937C";
  if (value.includes("gold") || value.includes("yellow")) return "#C7AE6B";
  if (value.includes("purple") || value.includes("violet")) return "#8A79A8";
  if (value.includes("red")) return "#AE5D5D";
  return "#6B7280";
}

function iconForLabel(label: string) {
  const normalized = label.toLowerCase();
  if (normalized.includes("display") || normalized.includes("screen")) return TabletSmartphone;
  if (normalized.includes("platform") || normalized.includes("chipset") || normalized.includes("cpu") || normalized.includes("gpu")) return Cpu;
  if (normalized.includes("battery") || normalized.includes("charging")) return BatteryCharging;
  if (normalized.includes("memory") || normalized.includes("storage") || normalized.includes("ram")) return Database;
  if (normalized.includes("camera")) return normalized.includes("front") || normalized.includes("selfie") ? ScanFace : Camera;
  if (normalized.includes("dimension") || normalized.includes("weight") || normalized.includes("build")) return Ruler;
  if (normalized.includes("color")) return Palette;
  if (normalized.includes("wifi") || normalized.includes("bluetooth") || normalized.includes("usb") || normalized.includes("nfc")) return Wifi;
  if (normalized.includes("sim") || normalized.includes("protection") || normalized.includes("water") || normalized.includes("dust")) return BadgeCheck;
  if (normalized.includes("os") || normalized.includes("feature") || normalized.includes("sensor")) return Sparkles;
  if (normalized.includes("resolution") || normalized.includes("refresh")) return Monitor;
  return Gauge;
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
  const splitIndex = Math.ceil(entries.length / 2);
  const columns = [entries.slice(0, splitIndex), entries.slice(splitIndex)].filter((column) => column.length > 0);

  return (
    <section id={sectionId} aria-labelledby={`${sectionId}-title`} className="mb-5 overflow-hidden rounded-[1.4rem] border border-research-border bg-white">
      <div className="border-b border-research-border px-5 py-4">
        <h3 id={`${sectionId}-title`} className="text-[1.2rem] font-semibold tracking-tight text-slate-950">{displayTitle}</h3>
      </div>
      <div className={`grid gap-x-10 px-5 py-3 ${columns.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {columns.map((column, columnIndex) => (
          <div key={columnIndex}>
            {column.map(([key, value], index) => {
              const Icon = iconForLabel(key);
              const isColors = key.trim().toLowerCase() === "colors";
              const colors = isColors
                ? String(value)
                    .split(/[;,/]/)
                    .map((entry) => entry.trim())
                    .filter(Boolean)
                    .slice(0, 6)
                : [];

              return (
                <div key={`${key}-${index}`} className="grid grid-cols-[28px_96px_minmax(0,1fr)] items-start gap-3 border-b border-slate-100 py-3 last:border-b-0">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="pt-0.5 text-sm font-medium text-slate-600">{key}</span>
                  {isColors && colors.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {colors.map((color) => (
                        <span key={color} className="h-4 w-4 rounded-full border border-slate-200" style={{ backgroundColor: swatchColor(color) }} title={color} />
                      ))}
                    </div>
                  ) : (
                    <span className="whitespace-pre-line break-words pt-0.5 text-sm leading-6 text-slate-500">{String(value)}</span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
