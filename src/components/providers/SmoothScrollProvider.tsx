"use client";

import { useEffect } from "react";
import Lenis from "lenis";

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isSafari = /safari/.test(userAgent) && !/chrome|chromium|crios|android|fxios|edg\//.test(userAgent);
    if (!isSafari) return;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      duration: 1,
      wheelMultiplier: 0.92,
      anchors: true,
      easing: (value: number) => Math.min(1, 1.001 - Math.pow(2, -10 * value)),
      prevent: (node) => Boolean(node.closest("[data-lenis-prevent]")),
    });

    return () => {
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
