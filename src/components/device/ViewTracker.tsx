"use client";

import { useEffect } from "react";

export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    if (!slug || typeof window === "undefined") return;
    const key = `dev_view:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* session storage unavailable (e.g. private mode) — proceed anyway */
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/devices/views`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug }),
        keepalive: true,
      }).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [slug]);

  return null;
}
