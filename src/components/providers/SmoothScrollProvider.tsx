"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      duration: 1.2,
      wheelMultiplier: 1,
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
