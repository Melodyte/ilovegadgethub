"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";

type IntentResponse = {
  data?: {
    url: string;
  };
  error?: { message?: string };
};

export function AISearchAssistant() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = prompt.trim();
    if (!value) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/ai/search-intent?prompt=${encodeURIComponent(value)}`);
      const json = (await res.json()) as IntentResponse;
      if (!res.ok || !json.data?.url) {
        setError(json.error?.message || "Unable to interpret search request.");
        return;
      }
      router.push(json.data.url);
    } catch {
      setError("Unable to interpret search request.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-y border-research-border bg-[rgba(255,255,255,0.14)] px-3 py-3 backdrop-blur-xl">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-primary">
        <Sparkles className="h-3.5 w-3.5" />
        AI search
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Try: top rated Samsung phones under $700"
          className="h-11 w-full border-y border-research-border bg-transparent px-2 text-sm text-research-text outline-none placeholder:text-research-textMuted"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-11 shrink-0 border border-research-border px-3 text-sm font-semibold text-research-text transition hover:text-primary disabled:opacity-60"
        >
          {loading ? "..." : "Apply"}
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </form>
  );
}

