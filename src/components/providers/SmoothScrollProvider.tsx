"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (pathname !== "/") return;

    const lenis = new Lenis({
      autoRaf: true,
      duration: 0.72,
      smoothWheel: true,
      gestureOrientation: "vertical",
      wheelMultiplier: 0.74,
      touchMultiplier: 0.95,
      anchors: true,
    });

    return () => {
      lenis.destroy();
    };
  }, [pathname]);

  return <>{children}</>;
}
