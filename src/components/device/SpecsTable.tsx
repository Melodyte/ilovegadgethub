import {
  AppWindow,
  BatteryCharging,
  Bluetooth,
  Camera,
  CalendarClock,
  CreditCard,
  Cpu,
  Fingerprint,
  Flag,
  Gauge,
  HardDrive,
  MapPinned,
  MemoryStick,
  Mic,
  Monitor,
  Radio,
  Ruler,
  Scale,
  Shield,
  ShieldCheck,
  Smartphone,
  TabletSmartphone,
  Usb,
  Video,
  Volume2,
  Wifi,
} from "lucide-react";

type SpecRow = { label: string; value: string };

function normalizeSectionTitle(title: string): string {
  const normalized = title.trim().toLowerCase();
  if (normalized === "our tests" || normalized === "tests") return "Tests";
  if (normalized === "platform") return "Performance";
  if (normalized === "body") return "Design";
  if (normalized === "main camera") return "Main camera";
  if (normalized === "selfie camera") return "Front camera";
  if (normalized === "comms") return "Wireless & ports";
  if (normalized === "misc") return "Model info";
  if (normalized === "launch") return "Availability";
  if (normalized === "memory") return "Memory & storage";
  if (normalized === "features") return "Sensors & extras";
  return title;
}

function iconForSpec(sectionTitle: string, label: string) {
  const section = normalizeSectionTitle(sectionTitle).toLowerCase();
  const key = label.trim().toLowerCase();

  if (section === "availability") {
    if (key.includes("status")) return Flag;
    if (key.includes("announced")) return CalendarClock;
  }

  if (section === "design") {
    if (key.includes("sim")) return CreditCard;
    if (key.includes("weight")) return Scale;
    if (key.includes("dimension")) return Ruler;
    if (key.includes("build")) return Shield;
  }

  if (section === "display") {
    if (key.includes("size")) return TabletSmartphone;
    if (key.includes("protection")) return ShieldCheck;
    if (key.includes("type")) return Monitor;
  }

  if (section === "performance" && key.includes("os")) return AppWindow;

  if (section === "memory & storage") {
    if (key.includes("internal")) return HardDrive;
    if (key.includes("card slot")) return MemoryStick;
  }

  if (section === "main camera") {
    if (key.includes("quad")) return Camera;
    if (key.includes("video")) return Video;
  }

  if (section === "front camera") {
    if (key.includes("single")) return Camera;
    if (key.includes("video")) return Video;
  }

  if (section === "sound") {
    if (key.includes("3.5mm")) return Mic;
    if (key.includes("loudspeaker")) return Volume2;
  }

  if (section === "wireless & ports") {
    if (key.includes("nfc")) return Smartphone;
    if (key.includes("usb")) return Usb;
    if (key.includes("wlan") || key.includes("wi-fi") || key.includes("wifi")) return Wifi;
    if (key.includes("bluetooth")) return Bluetooth;
    if (key.includes("radio")) return Radio;
    if (key.includes("positioning") || key.includes("gps")) return MapPinned;
  }

  if (section === "sensors & extras" && key.includes("sensor")) return Fingerprint;
  if (section === "battery" && key.includes("type")) return BatteryCharging;

  if (key.includes("chipset") || key.includes("cpu") || key.includes("gpu")) return Cpu;
  if (key.includes("battery")) return BatteryCharging;
  if (key.includes("camera")) return Camera;
  if (key.includes("sim")) return CreditCard;
  if (key.includes("weight")) return Scale;
  if (key.includes("build")) return Shield;
  if (key.includes("display") || key.includes("screen")) return TabletSmartphone;
  if (key.includes("memory") || key.includes("ram")) return MemoryStick;
  if (key.includes("storage")) return HardDrive;
  if (key.includes("dimension")) return Ruler;
  if (key.includes("resolution") || key.includes("refresh")) return Monitor;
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
    <section id={sectionId} aria-labelledby={`${sectionId}-title`} className="mb-8">
      <div className="border-b border-research-border px-1 py-4">
        <h3 id={`${sectionId}-title`} className="text-[1.2rem] font-semibold tracking-tight text-slate-950">{displayTitle}</h3>
      </div>
      <div className={`grid gap-x-10 px-1 py-3 ${columns.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {columns.map((column, columnIndex) => (
          <div key={columnIndex}>
            {column.map(([key, value], index) => {
              const Icon = iconForSpec(displayTitle, key);

              return (
                <div key={`${key}-${index}`} className="grid grid-cols-[28px_88px_minmax(0,1fr)] items-start gap-3 border-b border-slate-100 py-3 last:border-b-0">
                  <div className="flex h-7 w-7 items-center justify-center text-slate-500">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="pt-0.5 text-sm font-medium text-slate-600">{key}</span>
                  <span className="whitespace-pre-line break-words pt-0.5 text-sm leading-6 text-slate-500">{String(value)}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
