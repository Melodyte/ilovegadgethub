"use client";

import type { ComponentType } from "react";
import Image from "next/image";
import {
  Battery,
  Camera,
  Cpu,
  CreditCard,
  HardDrive,
  MemoryStick,
  Ruler,
  ScanFace,
  Shield,
  TabletSmartphone,
} from "lucide-react";

type CompareDevice = {
  id: string;
  name: string;
  slug: string;
  price: number | null;
  avgRating: number | null;
  releaseDate: string | null;
  category: string;
  mainImage: string | null;
  brand: { name: string; slug: string };
  keyFacts?:
    | {
        displaySizeIn?: number | null;
        displayResolutionW?: number | null;
        displayResolutionH?: number | null;
        refreshRateHz?: number | null;
        chipset?: string | null;
        batteryMah?: number | null;
        nfc?: boolean | null;
        esim?: boolean | null;
        usbType?: string | null;
        jack35mm?: boolean | null;
        ramOptionsGb?: number[] | null;
        storageOptionsGb?: number[] | null;
      }
    | null;
  fullSpecs: Record<string, Record<string, string>> | null;
  displaySpecs?: Record<string, string> | null;
  performanceSpecs?: Record<string, string> | null;
  cameraSpecs?: Record<string, string> | null;
  batterySpecs?: Record<string, string> | null;
  connectivitySpecs?: Record<string, string> | null;
  designSpecs?: Record<string, string> | null;
  softwareSpecs?: Record<string, string> | null;
  specialFeatures?: string[] | null;
};

type ComparisonRow = {
  label: string;
  values: (device: CompareDevice) => string;
  icon?: ComponentType<{ className?: string }>;
};

function formatCurrency(value: number | null) {
  if (value === null) return "-";
  return `$${value.toLocaleString()}`;
}

function formatDate(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function getSectionValue(section: Record<string, string> | undefined, keys: string[]) {
  if (!section) return "";
  const entries = Object.entries(section);
  const matched = keys
    .map((key) => entries.find(([entryKey]) => entryKey.toLowerCase() === key.toLowerCase())?.[1]?.trim())
    .filter((value): value is string => Boolean(value));
  if (matched.length) return matched.join(" / ");
  return entries.map(([, value]) => value.trim()).filter(Boolean).join(" / ");
}

function getFallbackSectionValue(
  device: CompareDevice,
  sectionName: string,
  keys: string[],
  fallbackSection?: Record<string, string> | null,
) {
  const primary = getSectionValue(device.fullSpecs?.[sectionName], keys);
  if (primary) return primary;
  return getSectionValue(fallbackSection || undefined, keys);
}

function getRows(): ComparisonRow[] {
  return [
    { label: "Price", values: (device) => formatCurrency(device.price), icon: CreditCard },
    { label: "Release", values: (device) => formatDate(device.releaseDate) },
    { label: "Category", values: (device) => device.category.replaceAll("_", " ") },
    {
      label: "Display",
      icon: TabletSmartphone,
      values: (device) =>
        device.keyFacts?.displaySizeIn && device.keyFacts?.displayResolutionW && device.keyFacts?.displayResolutionH
          ? `${device.keyFacts.displaySizeIn}" ${device.keyFacts.displayResolutionW}x${device.keyFacts.displayResolutionH}${device.keyFacts.refreshRateHz ? ` ${device.keyFacts.refreshRateHz}Hz` : ""}`
          : getFallbackSectionValue(device, "Display", ["Type", "Size", "Resolution", "Refresh rate", "Protection"], device.displaySpecs),
    },
    {
      label: "Software",
      icon: Cpu,
      values: (device) => getFallbackSectionValue(device, "Platform", ["OS"], device.softwareSpecs),
    },
    {
      label: "Platform",
      icon: Cpu,
      values: (device) => device.keyFacts?.chipset || getFallbackSectionValue(device, "Platform", ["Chipset", "CPU", "GPU"], device.performanceSpecs),
    },
    {
      label: "Memory",
      icon: MemoryStick,
      values: (device) =>
        device.keyFacts?.ramOptionsGb?.length || device.keyFacts?.storageOptionsGb?.length
          ? `${device.keyFacts.storageOptionsGb?.join("/") || "-"}GB / ${device.keyFacts.ramOptionsGb?.join("/") || "-"}GB RAM`
          : getSectionValue(device.fullSpecs?.Memory, ["Internal", "Card slot", "RAM"]),
    },
    {
      label: "Main camera",
      icon: Camera,
      values: (device) => getFallbackSectionValue(device, "Main Camera", ["Setup", "Single", "Dual", "Triple", "Quad", "Features", "Video"], device.cameraSpecs),
    },
    { label: "Selfie camera", icon: ScanFace, values: (device) => getSectionValue(device.fullSpecs?.["Selfie camera"], ["Setup", "Single", "Features", "Video"]) },
    {
      label: "Features",
      icon: Shield,
      values: (device) => getSectionValue(device.fullSpecs?.Features, ["Sensors", "Stylus"]) || (device.specialFeatures || []).join(" / "),
    },
    {
      label: "Battery",
      icon: Battery,
      values: (device) =>
        device.keyFacts?.batteryMah
          ? `${device.keyFacts.batteryMah} mAh`
          : getFallbackSectionValue(device, "Battery", ["Type", "Charging", "Capacity"], device.batterySpecs),
    },
    {
      label: "Comms",
      icon: Shield,
      values: (device) => {
        const keyFactsComms = [
          typeof device.keyFacts?.nfc === "boolean" ? `NFC: ${device.keyFacts.nfc ? "Yes" : "No"}` : null,
          typeof device.keyFacts?.esim === "boolean" ? `eSIM: ${device.keyFacts.esim ? "Yes" : "No"}` : null,
          device.keyFacts?.usbType ? `USB: ${device.keyFacts.usbType}` : null,
          typeof device.keyFacts?.jack35mm === "boolean" ? `3.5mm: ${device.keyFacts.jack35mm ? "Yes" : "No"}` : null,
        ].filter((entry): entry is string => Boolean(entry));

        if (keyFactsComms.length > 0) return keyFactsComms.join(" / ");
        return getFallbackSectionValue(device, "Comms", ["WLAN", "Bluetooth", "NFC", "USB", "Positioning"], device.connectivitySpecs);
      },
    },
    { label: "Body", icon: Ruler, values: (device) => getFallbackSectionValue(device, "Body", ["Dimensions", "Weight", "Build", "SIM"], device.designSpecs) },
    { label: "Misc", icon: HardDrive, values: (device) => getSectionValue(device.fullSpecs?.Misc, ["Colors", "Models", "SAR", "Price"]) },
  ];
}

export function ComparisonTable({ devices }: { devices: CompareDevice[] }) {
  const rows = getRows();

  return (
    <div className="surface-panel overflow-hidden">
      <div className="border-b border-research-border px-4 py-4">
        <p className="eyebrow">Live matrix</p>
        <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-research-text">Real-time comparison</p>
        <p className="mt-1 text-xs uppercase tracking-[0.15em] text-research-textMuted">Shared specs are highlighted in green, differences in amber.</p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-research-muted/70">
            <tr>
                <th className="sticky left-0 z-10 w-36 border-b border-research-border bg-research-muted/95 px-3 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-research-textMuted sm:w-40 sm:px-4">
                  Spec
                </th>
              {devices.map((device) => (
                <th key={device.id} className="min-w-[15rem] border-b border-research-border px-3 py-4 align-top sm:min-w-64 sm:px-4">
                  <div className="space-y-3">
                    <div className="relative h-24 overflow-hidden rounded-[1rem] border border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(241,236,230,0.86))] dark:bg-[linear-gradient(180deg,rgba(22,28,38,1),rgba(14,19,28,1))] sm:h-28">
                      <Image
                        src={device.mainImage || "/images/placeholder.svg"}
                        alt={device.name}
                        fill
                        className="object-contain p-3"
                        sizes="220px"
                        unoptimized={/^https?:\/\//.test(device.mainImage || "")}
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{device.brand.name}</p>
                      <p className="text-base font-semibold text-research-text sm:text-lg">{device.name}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs uppercase tracking-[0.14em] text-research-textMuted">
                      <span>{device.releaseDate ? formatDate(device.releaseDate) : "Unknown release"}</span>
                      <span>/</span>
                      <span>{formatCurrency(device.price)}</span>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => {
              const values = devices.map((device) => row.values(device).trim());
              const uniqueValues = new Set(values.filter(Boolean));
              const hasDifference = uniqueValues.size > 1;

              return (
                <tr key={row.label} className="border-t border-research-border">
                  <th className="sticky left-0 z-10 w-36 border-r border-research-border bg-research-muted/95 px-3 py-4 align-top text-xs font-semibold uppercase tracking-[0.16em] text-research-text sm:w-40 sm:px-4">
                    <span className="flex items-center gap-2">
                      {row.icon ? <row.icon className="h-4 w-4 text-primary" /> : null}
                      <span>{row.label}</span>
                    </span>
                  </th>
                  {values.map((value, index) => {
                    const cellTone = !value
                      ? "bg-research-muted/45 text-research-textMuted"
                      : hasDifference
                        ? "bg-amber-50/70 text-research-text dark:bg-amber-950/25"
                        : "bg-emerald-50/70 text-emerald-950 dark:bg-emerald-950/25 dark:text-emerald-100";

                    return (
                      <td key={`${row.label}-${devices[index].id}`} className={`border-r border-research-border px-3 py-4 align-top last:border-r-0 sm:px-4 ${cellTone}`}>
                        <div className="max-w-[18rem] whitespace-pre-wrap text-sm leading-6 sm:max-w-[22rem]">{value || "-"}</div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
