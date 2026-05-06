import Link from "next/link";
import Image from "next/image";
import { Card } from "@/components/ui/card";

type DeviceCardProps = {
  device: {
    id: string;
    name: string;
    slug: string;
    price: number | null;
    avgRating: number | null;
    mainImage: string | null;
    brand: { name: string; slug?: string };
  };
  compact?: boolean;
};

export function DeviceCard({ device, compact = false }: DeviceCardProps) {
  const imageSrc = device.mainImage || "/images/placeholder.svg";

  return (
    <Card
      className={`group relative flex h-full flex-col overflow-hidden border-research-border transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 ${
        compact ? "rounded-[1.15rem] p-3" : "rounded-[1.5rem] p-4"
      }`}
    >
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden border border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(241,236,230,0.86))] transition-all duration-500 dark:bg-[linear-gradient(180deg,rgba(22,28,38,1),rgba(14,19,28,1))] ${
          compact ? "mb-3 aspect-[3/4] rounded-[1rem] p-2.5" : "mb-4 aspect-[4/5] rounded-[1.25rem] p-4"
        }`}
      >
        <Image
          src={imageSrc}
          alt={`${device.name} image`}
          fill
          className="object-contain transition-transform duration-500 ease-in-out group-hover:scale-[1.03]"
          sizes={compact ? "(max-width: 640px) 44vw, (max-width: 1024px) 22vw, 14vw" : "(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 20vw"}
          quality={compact ? 80 : 85}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.38),transparent_58%)] mix-blend-screen"></div>
      </div>
      <div className="flex flex-1 flex-col justify-between">
        <div className="px-1">
          <p className={`mb-1 font-semibold uppercase tracking-[0.18em] text-research-textMuted ${compact ? "text-[10px]" : "text-xs"}`}>
            {device.brand.name}
          </p>
          <Link href={`/devices/${device.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            <h3
              className={`line-clamp-2 font-semibold leading-snug tracking-tight text-research-text transition-colors group-hover:text-primary ${
                compact ? "text-sm" : "text-base md:text-lg"
              }`}
            >
              {device.name}
            </h3>
          </Link>
        </div>
      </div>
    </Card>
  );
}
