"use client";

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDebounce } from "@/hooks/useDebounce";
import { Input } from "@/components/ui/input";

type SearchResultDevice = {
  id: string;
  name: string;
  slug: string;
  brand: { name: string; slug: string };
};

type SearchResultBrand = {
  id: string;
  name: string;
  slug: string;
};

type SearchBarProps = {
  scope?: "global" | "brand";
  brandSlug?: string;
  placeholder?: string;
  className?: string;
  onDeviceSelect?: (device: SearchResultDevice) => void;
};

type SearchResponse = {
  data?: {
    devices?: SearchResultDevice[];
    brands?: SearchResultBrand[];
  };
};

type SuggestionItem =
  | { kind: "device"; id: string; title: string; subtitle: string; device: SearchResultDevice }
  | { kind: "brand"; id: string; title: string; subtitle: string; brand: SearchResultBrand };

export function SearchBar({
  scope = "global",
  brandSlug,
  placeholder = "Search gadgets, brands, and specs",
  className,
  onDeviceSelect,
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [devices, setDevices] = useState<SearchResultDevice[]>([]);
  const [brands, setBrands] = useState<SearchResultBrand[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const debounced = useDebounce(query, 220);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const canSearch = debounced.trim().length > 1;

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }

    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadSuggestions() {
      if (!canSearch) {
        setDevices([]);
        setBrands([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      const params = new URLSearchParams({ q: debounced.trim() });
      if (scope === "brand" && brandSlug) params.set("brand", brandSlug);

      try {
        const response = await fetch(`/api/search/suggestions?${params.toString()}`, { signal: controller.signal });
        const json = (await response.json()) as SearchResponse;
        if (cancelled) return;
        setDevices(json.data?.devices || []);
        setBrands(scope === "global" ? json.data?.brands || [] : []);
        setOpen(true);
        setActiveIndex(0);
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        if (!cancelled) {
          setDevices([]);
          setBrands([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSuggestions();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [brandSlug, canSearch, debounced, scope]);

  const items = useMemo<SuggestionItem[]>(() => {
    const deviceItems = devices.map((device) => ({
      kind: "device" as const,
      id: device.id,
      title: device.name,
      subtitle: device.brand.name,
      device,
    }));
    const brandItems =
      scope === "global"
        ? brands.map((brand) => ({
            kind: "brand" as const,
            id: brand.id,
            title: brand.name,
            subtitle: "Brand",
            brand,
          }))
        : [];
    return [...deviceItems, ...brandItems];
  }, [brands, devices, scope]);

  useEffect(() => {
    setActiveIndex(items.length ? 0 : -1);
  }, [items.length]);

  function selectDevice(device: SearchResultDevice) {
    onDeviceSelect?.(device);
    if (!onDeviceSelect) {
      router.push(`/devices/${device.slug}`);
    }
    setOpen(false);
    setQuery("");
    setDevices([]);
    setBrands([]);
    setActiveIndex(-1);
  }

  function selectBrand(brand: SearchResultBrand) {
    router.push(`/brands/${brand.slug}`);
    setOpen(false);
    setQuery("");
    setDevices([]);
    setBrands([]);
    setActiveIndex(-1);
  }

  function submitSearch() {
    const value = query.trim();
    if (!value) return;

    if (scope === "brand" && brandSlug) {
      router.push(`/brands/${brandSlug}?q=${encodeURIComponent(value)}`);
      setOpen(false);
      return;
    }

    router.push(`/search?q=${encodeURIComponent(value)}`);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => {
        if (!items.length) return -1;
        return Math.min(current + 1, items.length - 1);
      });
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => {
        if (!items.length) return -1;
        return Math.max(current - 1, 0);
      });
      return;
    }

    if (event.key === "Enter") {
      if (open && activeIndex >= 0 && items[activeIndex]) {
        event.preventDefault();
        const active = items[activeIndex];
        if (active.kind === "device") {
          selectDevice(active.device);
        } else {
          selectBrand(active.brand);
        }
        return;
      }

      event.preventDefault();
      submitSearch();
      return;
    }

    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div ref={wrapperRef} className={`relative ${className ?? ""}`}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
        className="relative"
      >
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (items.length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="h-12 rounded-xl border-slate-300 bg-white/95 pr-24 text-base shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-950/95"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-haspopup="listbox"
        />
        <button
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
        >
          Search
        </button>
      </form>

      {open && canSearch ? (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800">
            <span>{loading ? "Searching..." : `${items.length} suggestions`}</span>
            <span>{scope === "brand" && brandSlug ? brandSlug : "All brands"}</span>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {items.map((item, index) => {
              const isActive = index === activeIndex;
              const baseClasses = `flex w-full items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors last:border-b-0 dark:border-slate-800 ${
                isActive ? "bg-slate-50 dark:bg-slate-900/70" : "hover:bg-slate-50 dark:hover:bg-slate-900/60"
              }`;

              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    if (item.kind === "device") {
                      selectDevice(item.device);
                    } else {
                      selectBrand(item.brand);
                    }
                  }}
                  className={baseClasses}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</span>
                    <span className="block truncate text-xs text-slate-500">{item.subtitle}</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-primary">{item.kind === "device" ? "Device" : "Brand"}</span>
                </button>
              );
            })}

            {!loading && items.length === 0 ? <p className="px-4 py-4 text-sm text-slate-500">No matches found.</p> : null}
          </div>

          <div className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800">
            Use arrow keys to browse, Enter to open, or keep typing to narrow the list.
          </div>
        </div>
      ) : null}
    </div>
  );
}
