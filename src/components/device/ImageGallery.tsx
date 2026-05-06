"use client";

import Image from "next/image";

export function ImageGallery({ images }: { images: string[] }) {
  const normalized = images.length ? images : ["/images/placeholder.svg"];
  const active = normalized[0];
  const useUnoptimized = /^https?:\/\//.test(active);

  return (
    <div className="mx-auto w-full max-w-[156px] lg:max-w-[176px]">
      <div className="rounded-[1.4rem] border border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.9),rgba(241,236,230,0.82))] px-4 py-5 shadow-card dark:bg-[radial-gradient(circle_at_50%_30%,rgba(51,65,85,0.65),rgba(15,23,42,0.95)_58%,rgba(2,6,23,1))]">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-[128px] overflow-hidden lg:max-w-[148px]">
          <Image
            src={active}
            alt="Device image"
            fill
            className="object-contain drop-shadow-[0_8px_16px_rgba(15,23,42,0.12)] dark:drop-shadow-[0_16px_24px_rgba(2,6,23,0.55)]"
            sizes="(max-width: 1024px) 128px, 148px"
            quality={95}
            priority
            unoptimized={useUnoptimized}
          />
        </div>
      </div>
    </div>
  );
}


