"use client";

import { useState } from "react";
import Image from "next/image";

export function ImageGallery({ images, name = "Device image" }: { images: string[]; name?: string }) {
  const normalized = images.length ? images : ["/images/placeholder.svg"];
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = Math.min(activeIndex, normalized.length - 1);
  const active = normalized[safeIndex];
  const useUnoptimized = /^https?:\/\//.test(active);

  return (
    <div className="w-full">
      <div className="grid gap-3 sm:grid-cols-[64px_minmax(0,1fr)] lg:grid-cols-[72px_minmax(0,1fr)]">
        <div className="order-2 flex gap-2 overflow-x-auto pb-1 sm:order-1 sm:flex-col sm:overflow-visible">
          {normalized.slice(0, 6).map((image, index) => {
            const isActive = index === safeIndex;
            const thumbUnoptimized = /^https?:\/\//.test(image);
            return (
              <button
                key={`${image}-${index}`}
                type="button"
                onClick={() => setActiveIndex(index)}
                className={`relative h-[72px] min-w-[56px] overflow-hidden rounded-[1rem] border bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(241,236,230,0.82))] px-2 py-2 transition sm:h-[86px] sm:min-w-0 ${
                  isActive ? "border-primary shadow-[0_16px_32px_rgba(47,112,227,0.16)]" : "border-research-border hover:border-primary/35"
                }`}
                aria-label={`View image ${index + 1} for ${name}`}
              >
                <Image
                  src={image}
                  alt={`${name} thumbnail ${index + 1}`}
                  fill
                  className="object-contain p-2"
                  sizes="72px"
                  quality={90}
                  unoptimized={thumbUnoptimized}
                />
              </button>
            );
          })}
        </div>

        <div className="order-1 rounded-[1.8rem] border border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(244,240,235,0.88))] px-6 py-6 shadow-card dark:bg-[radial-gradient(circle_at_50%_30%,rgba(51,65,85,0.65),rgba(15,23,42,0.95)_58%,rgba(2,6,23,1))] sm:order-2 sm:px-8 sm:py-8">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[320px] overflow-hidden lg:max-w-[360px]">
            <Image
              src={active}
              alt={name}
              fill
              className="object-contain drop-shadow-[0_16px_28px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_24px_32px_rgba(2,6,23,0.55)]"
              sizes="(max-width: 640px) 280px, (max-width: 1280px) 340px, 360px"
              quality={95}
              priority
              unoptimized={useUnoptimized}
            />
          </div>
          {normalized.length > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              {normalized.slice(0, 6).map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={`h-2 rounded-full transition-all ${index === safeIndex ? "w-7 bg-primary" : "w-2 bg-research-borderStrong/70 hover:bg-primary/40"}`}
                  aria-label={`Go to image ${index + 1}`}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}


