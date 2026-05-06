"use client";

import Image from "next/image";

export function ImageGallery({ images, name = "Device image" }: { images: string[]; name?: string }) {
  const active = images.length ? images[0] : "/images/placeholder.svg";
  const useUnoptimized = /^https?:\/\//.test(active);

  return (
    <div className="w-full">
      <div className="mx-auto max-w-[170px] sm:max-w-[188px]">
        <div className="relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-[1.5rem] bg-white/22">
          <Image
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
    </div>
  );
}
