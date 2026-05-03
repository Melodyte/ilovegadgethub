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
      className={`group relative flex h-full flex-col overflow-hidden transition-all duration-300 ease-out border border-slate-200/60 dark:border-slate-800/60 bg-white dark:bg-slate-950 hover:-translate-y-1 hover:shadow-lg ${
        compact ? "rounded-xl p-3 shadow-sm" : "rounded-2xl p-4 shadow-md hover:shadow-xl hover:shadow-primary/5"
      }`}
    >
      <div
        className={`relative w-full overflow-hidden transition-all duration-500 flex items-center justify-center bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 ${
          compact ? "mb-3 aspect-[3/4] rounded-lg p-2" : "mb-4 aspect-[4/5] rounded-xl p-4"
        }`}
      >
        <Image
          src={imageSrc}
          alt={`${device.name} image`}
          fill
          className="object-contain transition-transform duration-500 ease-in-out group-hover:scale-105"
          sizes={compact ? "(max-width: 640px) 44vw, (max-width: 1024px) 22vw, 14vw" : "(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 20vw"}
          quality={compact ? 80 : 85}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-white/10 to-transparent dark:from-black/10 mix-blend-overlay"></div>
      </div>
      <div className="flex flex-1 flex-col justify-between">
        <div className="px-1">
          <p className={`mb-1 font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase ${compact ? "text-[10px]" : "text-xs"}`}>
            {device.brand.name}
          </p>
          <Link href={`/devices/${device.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            <h3
              className={`line-clamp-2 font-bold leading-snug tracking-tight text-slate-800 transition-colors dark:text-slate-100 group-hover:text-primary dark:group-hover:text-primary ${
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
