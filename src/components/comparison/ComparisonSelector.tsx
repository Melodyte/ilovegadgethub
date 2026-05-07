"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ComparisonTable } from "@/components/comparison/ComparisonTable";
import { useDebounce } from "@/hooks/useDebounce";
import Image from "next/image";

type SearchSuggestion = {
  id: string;
  name: string;
  slug: string;
  mainImage?: string | null;
  brand: { name: string; slug: string };
};

type DeviceDetail = {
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
    refreshRateHz: number | null;
    chipset: string | null;
    batteryMah: number | null;
    nfc?: boolean | null;
    esim?: boolean | null;
    usbType?: string | null;
    jack35mm?: boolean | null;
    ramOptionsGb?: number[] | null;
    storageOptionsGb?: number[] | null;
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

type ComparisonResponse = {
  data?: {
    slug?: string;
  };
};

type ComparePreset = {
  label: string;
  queries: string[];
};

type ComparisonSelectorProps = {
  showPresets?: boolean;
};

const PRESETS: ComparePreset[] = [
  { label: "Flagships", queries: ["Galaxy S24 Ultra", "iPhone 15 Pro Max", "Xiaomi 14 Ultra", "Pixel 8 Pro"] },
  { label: "Value picks", queries: ["Galaxy A55 5G", "Redmi Note 13 Pro", "Nothing Phone (2a)", "Pixel 8a"] },
  { label: "Foldables", queries: ["Galaxy Z Fold6", "Galaxy Z Flip6", "Honor Magic V3", "Pixel Fold"] },
  { label: "Smartwatch", queries: ["Galaxy Watch7", "Apple Watch Series 9", "Pixel Watch 2", "Huawei Watch GT 5"] },
];

type SuggestionsResponse = {
  data?: {
    devices?: SearchSuggestion[];
  };
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 64);
}

function readStoredCompareSeeds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("ilovegadgethub-compare-seed");
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

function exportComparisonCsv(devices: DeviceDetail[]) {
  const headers = ["Spec", ...devices.map((device) => device.name)];
  const rows = [
    ["Price", ...devices.map((device) => (device.price ? `$${device.price.toLocaleString()}` : "-"))],
    ["Release", ...devices.map((device) => device.releaseDate || "-")],
    [
      "Display",
      ...devices.map((device) =>
        device.keyFacts?.displaySizeIn && device.keyFacts?.displayResolutionW && device.keyFacts?.displayResolutionH
          ? `${device.keyFacts.displaySizeIn}" ${device.keyFacts.displayResolutionW}x${device.keyFacts.displayResolutionH}`
          : device.fullSpecs?.Display?.Type || "-",
      ),
    ],
    ["Platform", ...devices.map((device) => device.keyFacts?.chipset || device.fullSpecs?.Platform?.Chipset || device.fullSpecs?.Platform?.OS || "-")],
    ["Battery", ...devices.map((device) => (device.keyFacts?.batteryMah ? `${device.keyFacts.batteryMah} mAh` : device.fullSpecs?.Battery?.Type || "-"))],
    [
      "Comms",
      ...devices.map((device) => {
        const comms = [
          typeof device.keyFacts?.nfc === "boolean" ? `NFC ${device.keyFacts.nfc ? "Yes" : "No"}` : null,
          typeof device.keyFacts?.esim === "boolean" ? `eSIM ${device.keyFacts.esim ? "Yes" : "No"}` : null,
          device.keyFacts?.usbType || null,
        ].filter((entry): entry is string => Boolean(entry));
        return comms.length > 0 ? comms.join(" / ") : device.fullSpecs?.Comms?.NFC || "-";
      }),
    ],
    ["Colors", ...devices.map((device) => device.fullSpecs?.Misc?.Colors || "-")],
  ];

  const csv = [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `compare-${Date.now()}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function ComparisonSelector({ showPresets = true }: ComparisonSelectorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [selected, setSelected] = useState<SearchSuggestion[]>([]);
  const [comparisonDevices, setComparisonDevices] = useState<DeviceDetail[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [loadingComparison, setLoadingComparison] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const requestIdRef = useRef(0);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const debouncedQuery = useDebounce(query, 220);

  useEffect(() => {
    let cancelled = false;

    async function loadSeedDevices() {
      const seedValue = searchParams.get("seed");
      const seedIds = Array.from(
        new Set(
          `${seedValue || ""},${readStoredCompareSeeds().join(",")}`
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        ),
      ).slice(0, 3);

      if (seedIds.length === 0) return;

      try {
        const devices = await Promise.all(
          seedIds.map(async (id) => {
            const response = await fetch(`/api/devices/${id}`);
            const json = (await response.json()) as { data?: SearchSuggestion };
            return json.data || null;
          }),
        );

        if (cancelled) return;

        const nextSelected = devices
          .filter((device): device is SearchSuggestion => Boolean(device))
          .map((device) => ({
            id: device.id,
            name: device.name,
            slug: device.slug,
            brand: device.brand,
          }));

        if (nextSelected.length > 0) {
          setSelected((previous) => {
            const merged = [...previous];
            for (const device of nextSelected) {
              if (!merged.some((entry) => entry.id === device.id)) {
                merged.push(device);
              }
            }
            return merged.slice(0, 3);
          });
        }
      } catch {
        // Seeded compare state is optional; ignore if it cannot be restored.
      }
    }

    loadSeedDevices();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadSuggestions() {
      const value = debouncedQuery.trim();
      if (value.length < 2) {
        setSuggestions([]);
        setLoadingSuggestions(false);
        return;
      }

      setLoadingSuggestions(true);
      try {
        const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(value)}`, { signal: controller.signal });
        const json = (await response.json()) as SuggestionsResponse;
        if (cancelled) return;
        setSuggestions(json.data?.devices || []);
        setOpen(true);
        setActiveIndex(0);
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setLoadingSuggestions(false);
      }
    }

    loadSuggestions();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [debouncedQuery]);

  useEffect(() => {
    let cancelled = false;
    const requestId = ++requestIdRef.current;

    async function loadComparison() {
      if (selected.length < 2) {
        setComparisonDevices([]);
        setError(null);
        return;
      }

      setLoadingComparison(true);
      try {
        const settled = await Promise.allSettled(
          selected.map(async (device) => {
            const response = await fetch(`/api/devices/${device.id}`);
            if (!response.ok) return null;
            const json = (await response.json()) as { data?: DeviceDetail };
            return json.data || null;
          }),
        );
        if (cancelled || requestIdRef.current !== requestId) return;
        const devices = settled
          .filter((entry): entry is PromiseFulfilledResult<DeviceDetail | null> => entry.status === "fulfilled")
          .map((entry) => entry.value)
          .filter((device): device is DeviceDetail => Boolean(device));
        setComparisonDevices(devices);
        setError(null);
      } catch {
        if (!cancelled) {
          setComparisonDevices([]);
          setError("Could not load full comparison data. Please try again.");
        }
      } finally {
        if (!cancelled && requestIdRef.current === requestId) {
          setLoadingComparison(false);
        }
      }
    }

    loadComparison();

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const selectedIds = useMemo(() => new Set(selected.map((device) => device.id)), [selected]);

  function addDevice(device: SearchSuggestion) {
    setError(null);
    if (selectedIds.has(device.id)) return;
    if (selected.length >= 3) return;
    setSelected((previous) => [...previous, device]);
    setQuery("");
    setSuggestions([]);
    setOpen(false);
  }

  function removeDevice(id: string) {
    setSelected((previous) => previous.filter((device) => device.id !== id));
  }

  async function createComparison() {
    if (selected.length < 2) return;
    setSaving(true);
    const slug = slugify(selected.map((device) => device.name.split(" ").slice(0, 2).join(" ")).join(" vs "));

    try {
      const response = await fetch("/api/comparison", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceIds: selected.map((device) => device.id), slug }),
      });
      const json = (await response.json()) as ComparisonResponse;
      const nextSlug = json.data?.slug || slug;
      router.push(`/compare/${nextSlug}`);
    } catch {
      setError("Could not create a shareable comparison link.");
    } finally {
      setSaving(false);
    }
  }

  async function applyPreset(preset: ComparePreset) {
    setError(null);
    setLoadingSuggestions(true);
    try {
          const resolved = await Promise.all(
        preset.queries.map(async (query) => {
          const response = await fetch(`/api/devices/search?q=${encodeURIComponent(query)}&limit=10`);
          const json = (await response.json()) as { data?: SearchSuggestion[] };
          const matches = json.data || [];
          return matches.find((device) => device.name.toLowerCase().includes(query.toLowerCase())) || matches[0] || null;
        }),
      );
      const nextSelected = resolved.filter((device): device is SearchSuggestion => Boolean(device));
      setSelected(nextSelected.slice(0, 3));
    } catch {
      setError("Could not load the preset comparison.");
    } finally {
      setLoadingSuggestions(false);
    }
  }

  return (
    <div ref={wrapperRef} className="surface-panel space-y-5 border border-research-border bg-[rgba(255,255,255,0.72)] p-5 sm:p-6">
      {showPresets ? (
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-full border border-research-border bg-research-elevated px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-research-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              {preset.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="space-y-2">
        <p className="text-sm leading-7 text-research-textMuted">Select 2 to 3 devices and compare them live.</p>
        <div className="relative">
          <Input
            placeholder="Search phones, tablets, and watches..."
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => {
              if (suggestions.length > 0) setOpen(true);
            }}
            onKeyDown={(event) => {
              if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                setOpen(true);
                return;
              }

              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((current) => Math.min(current + 1, Math.max(suggestions.length - 1, 0)));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((current) => Math.max(current - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                const activeSuggestion = suggestions[activeIndex];
                if (activeSuggestion) {
                  addDevice(activeSuggestion);
                }
              } else if (event.key === "Escape") {
                setOpen(false);
              }
            }}
            className="h-12 rounded-[1.2rem]"
          />

          {open && query.trim().length > 1 ? (
            <div className="surface-panel absolute z-20 mt-2 w-full overflow-hidden">
              <div className="flex items-center justify-between border-b border-research-border px-4 py-3 text-xs uppercase tracking-[0.15em] text-research-textMuted">
                <span>{loadingSuggestions ? "Searching..." : `${suggestions.length} suggestions`}</span>
                <span>Device catalog</span>
              </div>
              <div className="max-h-72 overflow-y-auto">
                {suggestions.map((device, index) => {
                  const active = index === activeIndex;
                  const selectedAlready = selectedIds.has(device.id);
                  return (
                    <button
                      key={device.id}
                      type="button"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        addDevice(device);
                      }}
                      className={`flex w-full items-center justify-between gap-3 border-b border-research-border px-4 py-3 text-left transition-colors last:border-b-0 ${
                        active ? "bg-research-highlightSoft/60 dark:bg-research-highlightSoft/50" : "hover:bg-white/70 dark:hover:bg-slate-900/60"
                      } ${selectedAlready ? "opacity-60" : ""}`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="relative h-10 w-8 shrink-0 overflow-hidden border border-research-border bg-white">
                          <Image
                            src={device.mainImage || "/images/placeholder.svg"}
                            alt={device.name}
                            fill
                            className="object-contain p-0.5"
                            sizes="32px"
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-research-text">{device.name}</span>
                          <span className="block truncate text-xs uppercase tracking-[0.15em] text-research-textMuted">{device.brand.name}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-xs font-medium uppercase tracking-[0.14em] text-primary">{selectedAlready ? "Added" : "Add"}</span>
                    </button>
                  );
                })}
                {!loadingSuggestions && suggestions.length === 0 ? <p className="px-4 py-4 text-sm text-research-textMuted">No matches found.</p> : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        {selected.map((device) => (
          <span key={device.id} className="inline-flex items-center gap-2 rounded-full border border-research-border bg-research-elevated px-3 py-2 text-sm text-research-text">
            <span className="max-w-44 truncate">{device.name}</span>
            <button type="button" onClick={() => removeDevice(device.id)} className="text-xs font-semibold text-primary">
              Remove
            </button>
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs uppercase tracking-[0.14em] text-research-textMuted">Selected: {selected.length}/3</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => exportComparisonCsv(comparisonDevices)} disabled={comparisonDevices.length < 2}>
            Export CSV
          </Button>
          <Button type="button" variant="outline" onClick={() => window.print()} disabled={comparisonDevices.length < 2}>
            Print
          </Button>
          <Button type="button" variant="outline" onClick={() => setSelected([])} disabled={selected.length === 0}>
            Clear
          </Button>
          <Button onClick={createComparison} disabled={selected.length < 2 || saving}>
            {saving ? "Saving..." : "Create shareable comparison"}
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {loadingComparison && selected.length >= 2 ? <p className="text-sm text-research-textMuted">Loading live comparison...</p> : null}
        {comparisonDevices.length >= 2 ? <ComparisonTable devices={comparisonDevices} /> : null}
        {selected.length < 2 ? <p className="text-sm text-research-textMuted">Add at least two devices to see a live comparison.</p> : null}
      </div>
    </div>
  );
}
