"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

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
  keyFacts?: {
    displaySizeIn: number | null;
    displayResolutionW: number | null;
    displayResolutionH: number | null;
    chipset: string | null;
    batteryMah: number | null;
    nfc?: boolean | null;
    esim?: boolean | null;
    usbType?: string | null;
  } | null;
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

type Props = {
  slug: string;
  devices: CompareDevice[];
};

function getValue(section: Record<string, string> | undefined, key: string) {
  return section?.[key] || "";
}

function createCsv(devices: CompareDevice[]) {
  const headers = ["Spec", ...devices.map((device) => device.name)];
  const rows = [
    ["Price", ...devices.map((device) => (device.price ? `$${device.price.toLocaleString()}` : "-"))],
    ["Release", ...devices.map((device) => device.releaseDate || "-")],
    [
      "Display",
      ...devices.map((device) =>
        device.keyFacts?.displaySizeIn && device.keyFacts?.displayResolutionW && device.keyFacts?.displayResolutionH
          ? `${device.keyFacts.displaySizeIn}" ${device.keyFacts.displayResolutionW}x${device.keyFacts.displayResolutionH}`
          : getValue(device.fullSpecs?.Display, "Type") || "-",
      ),
    ],
    ["Platform", ...devices.map((device) => device.keyFacts?.chipset || getValue(device.fullSpecs?.Platform, "Chipset") || getValue(device.fullSpecs?.Platform, "OS") || "-")],
    ["Battery", ...devices.map((device) => (device.keyFacts?.batteryMah ? `${device.keyFacts.batteryMah} mAh` : getValue(device.fullSpecs?.Battery, "Type") || "-"))],
    [
      "Comms",
      ...devices.map((device) => {
        const comms = [
          typeof device.keyFacts?.nfc === "boolean" ? `NFC ${device.keyFacts.nfc ? "Yes" : "No"}` : null,
          typeof device.keyFacts?.esim === "boolean" ? `eSIM ${device.keyFacts.esim ? "Yes" : "No"}` : null,
          device.keyFacts?.usbType || null,
        ].filter((entry): entry is string => Boolean(entry));
        return comms.length > 0 ? comms.join(" / ") : getValue(device.fullSpecs?.Comms, "NFC") || "-";
      }),
    ],
    ["Misc", ...devices.map((device) => getValue(device.fullSpecs?.Misc, "Models") || "-")],
  ];

  return [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");
}

export function CompareActions({ slug, devices }: Props) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const shareUrl = useMemo(() => `${typeof window !== "undefined" ? window.location.origin : ""}/compare/${slug}`, [slug]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1500);
    } catch {
      setCopyState("error");
    }
  }

  async function shareLink() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Compare ${devices.map((device) => device.name).join(" vs ")}`,
          text: "Check out this comparison page on ilovegadgethub.",
          url: shareUrl,
        });
        return;
      }
      await copyLink();
    } catch {
      setCopyState("error");
    }
  }

  function downloadCsv() {
    const csv = createCsv(devices);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slug}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:flex-wrap sm:items-center dark:border-slate-800 dark:bg-slate-900/40">
      <Button type="button" variant="outline" onClick={copyLink}>
        {copyState === "copied" ? "Copied" : copyState === "error" ? "Copy failed" : "Copy link"}
      </Button>
      <Button type="button" variant="outline" onClick={shareLink}>
        Share
      </Button>
      <Button type="button" variant="outline" onClick={downloadCsv}>
        Export CSV
      </Button>
      <Button type="button" variant="outline" onClick={() => window.print()}>
        Print
      </Button>
      <Link href="/compare" className="text-sm font-semibold text-primary hover:underline">
        Back to builder
      </Link>
    </div>
  );
}
