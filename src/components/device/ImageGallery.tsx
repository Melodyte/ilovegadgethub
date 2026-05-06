"use client";

import Image from "next/image";

export function ImageGallery({ images, name = "Device image" }: { images: string[]; name?: string }) {
  const active = images.length ? images[0] : "/images/placeholder.svg";
  const useUnoptimized = /^https?:\/\//.test(active);

  return (
    <div className="w-full">
      <div className="mx-auto max-w-[160px] sm:max-w-[178px]">
        <div className="relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-[1.5rem] bg-white/35">
          <Image
            src={active}
            alt={name}
            fill
            className="object-contain"
            sizes="(max-width: 640px) 140px, 178px"
            quality={95}
            priority
            unoptimized={useUnoptimized}
          />
        </div>
      </div>
    </div>
  );
}
