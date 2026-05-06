"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";

export function ImageGallery({ images, name = "Device image" }: { images: string[]; name?: string }) {
  const normalized = images.length ? images : ["/images/placeholder.svg"];
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = Math.min(activeIndex, normalized.length - 1);
  const active = normalized[safeIndex];
  const useUnoptimized = /^https?:\/\//.test(active);

  return (
    <div className="w-full">
      <div className="grid gap-5 sm:grid-cols-[82px_minmax(0,1fr)]">
        <div className="order-2 flex gap-3 overflow-x-auto pb-1 sm:order-1 sm:flex-col sm:overflow-visible sm:pb-0">
          {normalized.slice(0, 6).map((image, index) => {
            const isActive = index === safeIndex;
            const thumbUnoptimized = /^https?:\/\//.test(image);
            return (
              <button
                key={`${image}-${index}`}
                type="button"
                onClick={() => setActiveIndex(index)}
                className={`relative h-[74px] min-w-[62px] overflow-hidden rounded-[0.95rem] border bg-white px-2 py-2 transition sm:h-[92px] sm:min-w-0 ${
                  isActive ? "border-[2px] border-primary shadow-[0_10px_24px_rgba(47,112,227,0.16)]" : "border-research-border hover:border-primary/35"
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
          {normalized.length > 3 ? (
            <button
              type="button"
              onClick={() => setActiveIndex((current) => (current + 1) % normalized.length)}
              className="hidden h-[42px] w-[42px] items-center justify-center rounded-full border border-research-border bg-white text-research-text shadow-sm transition hover:border-primary/35 hover:text-primary sm:flex"
              aria-label={`Show next image for ${name}`}
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="order-1 rounded-[1.6rem] bg-white px-2 py-2 sm:order-2 sm:px-3">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[300px] overflow-hidden sm:max-w-[320px]">
            <Image
              src={active}
              alt={name}
              fill
              className="object-contain"
              sizes="(max-width: 640px) 240px, (max-width: 1280px) 300px, 320px"
              quality={95}
              priority
              unoptimized={useUnoptimized}
            />
          </div>
        </div>
      </div>
    </div>
  );
}


