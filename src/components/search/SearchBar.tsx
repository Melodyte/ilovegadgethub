"use client";

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDebounce } from "@/hooks/useDebounce";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import Image from "next/image";

type SearchResultDevice = {
  id: string;
  name: string;
  slug: string;
  mainImage?: string | null;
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
  tabIndex?: number;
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
  tabIndex,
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

    router.push(`/devices?q=${encodeURIComponent(value)}`);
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
          className="h-12 rounded-none border-x-0 border-y border-research-border bg-[rgba(255,255,255,0.26)] pr-14 text-sm shadow-none backdrop-blur-xl dark:bg-[rgba(16,24,40,0.26)]"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-haspopup="listbox"
          tabIndex={tabIndex}
        />
        <button
          type="submit"
          className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-none border border-research-border bg-[rgba(255,255,255,0.2)] text-research-text transition hover:text-primary dark:bg-[rgba(16,24,40,0.24)]"
          aria-label="Search"
          tabIndex={tabIndex}
        >
          <Search className="h-4 w-4" />
        </button>
      </form>

      {open && canSearch ? (
        <div className="surface-panel absolute z-30 mt-3 w-full overflow-hidden">
          <div className="flex items-center justify-between border-b border-research-border px-4 py-3 text-xs uppercase tracking-[0.16em] text-research-textMuted">
            <span>{loading ? "Searching..." : `${items.length} suggestions`}</span>
            <span>{scope === "brand" && brandSlug ? brandSlug : "All brands"}</span>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {items.map((item, index) => {
              const isActive = index === activeIndex;
              const baseClasses = `flex w-full items-center justify-between gap-3 border-b border-research-border px-4 py-3 text-left transition-colors last:border-b-0 ${
                isActive ? "bg-research-highlightSoft/60 dark:bg-research-highlightSoft/50" : "hover:bg-white/70 dark:hover:bg-slate-900/60"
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
                  <span className="flex min-w-0 items-center gap-3">
                    {item.kind === "device" ? (
                      <span className="relative h-10 w-8 shrink-0 overflow-hidden border border-research-border bg-white">
                        <Image
                          src={item.device.mainImage || "/images/placeholder.svg"}
                          alt={item.title}
                          fill
                          className="object-contain p-0.5"
                          sizes="32px"
                        />
                      </span>
                    ) : null}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-research-text">{item.title}</span>
                      <span className="block truncate text-xs uppercase tracking-[0.15em] text-research-textMuted">{item.subtitle}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium uppercase tracking-[0.15em] text-primary">{item.kind === "device" ? "Device" : "Brand"}</span>
                </button>
              );
            })}

            {!loading && items.length === 0 ? <p className="px-4 py-4 text-sm text-research-textMuted">No matches found.</p> : null}
          </div>

          <div className="border-t border-research-border px-4 py-3 text-xs text-research-textMuted">
            Use arrow keys to browse, Enter to open, or keep typing to narrow the list.
          </div>
        </div>
      ) : null}
    </div>
  );
}
