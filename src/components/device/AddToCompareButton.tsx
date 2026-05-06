"use client";

import { useRouter } from "next/navigation";
import { Scale } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "ilovegadgethub-compare-seed";

function readStoredSeeds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

export function AddToCompareButton({ deviceId, className }: { deviceId: string; className?: string }) {
  const router = useRouter();

  function handleClick() {
    const nextSeeds = [deviceId, ...readStoredSeeds().filter((value) => value !== deviceId)].slice(0, 4);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSeeds));
    router.push(`/compare?seed=${encodeURIComponent(nextSeeds.join(","))}`);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-[1rem] border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary",
        className,
      )}
    >
      <Scale className="h-4 w-4" />
      Add to compare
    </button>
  );
}
