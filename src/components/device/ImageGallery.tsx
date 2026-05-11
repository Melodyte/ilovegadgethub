"use client";

import Image from "next/image";
import { useState } from "react";

export function ImageGallery({ images, name = "Device image" }: { images: string[]; name?: string }) {
  const validImages = images.filter(Boolean);
  const gallery = validImages.length ? validImages : ["/images/placeholder.svg"];
  const [activeIndex, setActiveIndex] = useState(0);
  const active = gallery[activeIndex] || gallery[0];
  const useUnoptimized = /^https?:\/\//.test(active);

  return (
    <div className="w-full space-y-3">
      <div className="mx-auto max-w-[170px] sm:max-w-[188px]">
        <div className="relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-[1rem] bg-white">
          <Image
            key={active}
            src={active}
            alt={name}
            fill
            className="object-contain p-3 sm:p-4"
            sizes="(max-width: 640px) 132px, 168px"
            quality={95}
            priority
            unoptimized={useUnoptimized}
          />
        </div>
      </div>
      {gallery.length > 1 ? (
        <div className="flex justify-center gap-2">
          {gallery.slice(0, 5).map((src, index) => {
            const isActive = index === activeIndex;
            const isRemote = /^https?:\/\//.test(src);
            return (
              <button
                key={`${src}-${index}`}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`View image ${index + 1}`}
                aria-current={isActive ? "true" : undefined}
                className={`relative h-10 w-10 overflow-hidden rounded-md border bg-white transition ${
                  isActive ? "border-primary shadow-[0_0_0_2px_rgba(225,29,72,0.15)]" : "border-research-border hover:border-primary/40"
                }`}
              >
                <Image src={src} alt="" fill className="object-contain p-1" sizes="40px" unoptimized={isRemote} />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
