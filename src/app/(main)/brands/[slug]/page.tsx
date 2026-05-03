import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Category, Prisma, Status } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeBrandSlug } from "@/lib/brand-aliases";
import { deviceCardSelect } from "@/lib/db/devices";
import { DeviceCard } from "@/components/device/DeviceCard";
import { Pagination } from "@/components/common/Pagination";
import { SearchBar } from "@/components/search/SearchBar";

const PAGE_SIZE = 24;
const CATEGORY_ORDER: Category[] = [
  Category.SMARTPHONE,
  Category.SMARTWATCH,
  Category.TABLET,
  Category.EARBUDS,
  Category.ACCESSORY,
];

const brandPageDeviceSelect = {
  ...deviceCardSelect,
  releaseDate: true,
  featured: true,
  category: true,
} satisfies Prisma.DeviceSelect;

type BrandPageDevice = Prisma.DeviceGetPayload<{ select: typeof brandPageDeviceSelect }>;

function categoryLabel(category: Category) {
  switch (category) {
    case Category.SMARTPHONE:
      return "Phones";
    case Category.SMARTWATCH:
      return "Watches";
    case Category.TABLET:
      return "Tablets";
    case Category.EARBUDS:
      return "Buds";
    case Category.ACCESSORY:
      return "Accessories";
    default:
      return "Other";
  }
}

function parseCategory(value: string | string[] | undefined) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return (Object.values(Category) as string[]).includes(normalized) ? (normalized as Category) : null;
}

function groupByCategory(devices: BrandPageDevice[]) {
  return CATEGORY_ORDER.map((category) => ({
    category,
    label: categoryLabel(category),
    devices: devices.filter((device) => device.category === category),
  })).filter((group) => group.devices.length > 0);
}

function getSamsungPriority(device: BrandPageDevice) {
  const name = device.name.toLowerCase();

  const exactOrder = [
    "galaxy s26 ultra",
    "galaxy s26+",
    "galaxy s26",
    "galaxy s25 ultra",
    "galaxy s25+",
    "galaxy s25",
    "galaxy s25 edge",
    "galaxy s25 fe",
    "galaxy z fold7",
    "galaxy z flip7 fe",
    "galaxy z flip7",
    "galaxy z trifold",
    "galaxy z fold6",
    "galaxy z flip6",
    "galaxy z fold5",
    "galaxy z flip5",
    "galaxy z fold4",
    "galaxy z flip4",
    "galaxy s24 ultra",
    "galaxy s24+",
    "galaxy s24",
    "galaxy s24 fe",
    "galaxy s23 ultra",
    "galaxy s23+",
    "galaxy s23",
    "galaxy s23 fe",
    "galaxy s22 ultra",
    "galaxy s22+",
    "galaxy s22",
    "galaxy s21 ultra",
    "galaxy s21+",
    "galaxy s21",
    "galaxy s21 fe",
    "galaxy s20 ultra",
    "galaxy s20+",
    "galaxy s20",
    "galaxy note20 ultra",
    "galaxy note20",
    "galaxy a57",
    "galaxy a56",
    "galaxy a55",
    "galaxy a54",
    "galaxy a42",
    "galaxy a37",
    "galaxy a36",
    "galaxy a35",
    "galaxy a34",
    "galaxy a32",
    "galaxy a26",
    "galaxy a25",
    "galaxy a24",
    "galaxy a22",
    "galaxy a21s",
    "galaxy a20s",
    "galaxy a17",
    "galaxy a16",
    "galaxy a15",
    "galaxy a14",
    "galaxy a10s",
    "galaxy a07",
    "galaxy a06",
    "galaxy m62",
    "galaxy m56",
    "galaxy m55",
    "galaxy m54",
    "galaxy m53",
    "galaxy m52",
    "galaxy m42",
    "galaxy m36",
    "galaxy m35",
    "galaxy m34",
    "galaxy m33",
    "galaxy m32",
    "galaxy m31",
    "galaxy m21",
    "galaxy m17e",
    "galaxy m17",
    "galaxy m15",
    "galaxy m14",
    "galaxy m12",
    "galaxy m07",
    "galaxy m05",
    "galaxy m04",
    "galaxy f70e",
    "galaxy f62",
    "galaxy f56",
    "galaxy f55",
    "galaxy f54",
    "galaxy f52",
    "galaxy f42",
    "galaxy f41",
    "galaxy f36",
    "galaxy f34",
    "galaxy f23",
    "galaxy f22",
    "galaxy f17",
    "galaxy f16",
    "galaxy f15",
    "galaxy f14",
    "galaxy f13",
    "galaxy f07",
    "galaxy f05",
    "galaxy f04",
    "galaxy xcover7 pro",
    "galaxy xcover7",
    "galaxy xcover6 pro",
    "galaxy xcover5",
    "galaxy note10+",
    "galaxy note10",
    "galaxy note9",
    "galaxy note8",
    "galaxy s10+",
    "galaxy s10",
    "galaxy s10e",
    "galaxy s9+",
    "galaxy s9",
    "galaxy s8+",
    "galaxy s8",
  ];

  const exactIndex = exactOrder.findIndex((entry) => name.includes(entry));
  if (exactIndex !== -1) return exactIndex;

  if (name.includes("z fold")) return 200;
  if (name.includes("z flip")) return 210;
  if (name.includes("galaxy s")) return 300;
  if (name.includes("galaxy a")) return 400;
  if (name.includes("galaxy m")) return 500;
  if (name.includes("galaxy f")) return 600;
  if (name.includes("xcover")) return 700;
  if (name.includes("note")) return 800;
  return 999;
}

function sortSamsungDevices(devices: BrandPageDevice[]) {
  return [...devices].sort((a, b) => {
    const featuredDelta = Number(b.featured) - Number(a.featured);
    if (featuredDelta !== 0) return featuredDelta;

    const priorityDelta = getSamsungPriority(a) - getSamsungPriority(b);
    if (priorityDelta !== 0) return priorityDelta;

    const releaseDelta = (b.releaseDate?.getTime() ?? 0) - (a.releaseDate?.getTime() ?? 0);
    if (releaseDelta !== 0) return releaseDelta;

    const priceDelta = (b.price ?? 0) - (a.price ?? 0);
    if (priceDelta !== 0) return priceDelta;

    return a.name.localeCompare(b.name);
  });
}

function buildHref(brandSlug: string, params: Record<string, string | undefined>) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) searchParams.set(key, value);
  }
  const query = searchParams.toString();
  return query ? `/brands/${brandSlug}?${query}` : `/brands/${brandSlug}`;
}

export default async function BrandPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const currentPageRaw = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;
  const page = Number.isFinite(currentPageRaw) && currentPageRaw > 0 ? Math.floor(currentPageRaw) : 1;
  const searchQuery = typeof searchParams.q === "string" ? searchParams.q.trim() : "";
  const categoryFilter = parseCategory(searchParams.category);
  const requestedSlug = params.slug.trim().toLowerCase();
  const canonicalSlug = normalizeBrandSlug(requestedSlug);

  if (canonicalSlug !== requestedSlug) {
    redirect(buildHref(canonicalSlug, {
      page: page > 1 ? String(page) : undefined,
      q: searchQuery || undefined,
      category: categoryFilter || undefined,
    }));
  }

  const brand = await prisma.brand.findUnique({
    where: { slug: canonicalSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      website: true,
    },
  });

  if (!brand) notFound();

  const deviceWhere: Prisma.DeviceWhereInput = {
    brandId: brand.id,
    status: Status.PUBLISHED,
    ...(categoryFilter ? { category: categoryFilter } : {}),
    ...(searchQuery
      ? {
          OR: [
            { name: { contains: searchQuery, mode: "insensitive" } },
            { slug: { contains: searchQuery, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const totalDevices = await prisma.device.count({ where: deviceWhere });
  const allDevices = await prisma.device.findMany({
    where: deviceWhere,
    select: brandPageDeviceSelect,
  });

  const sortedDevices = brand.slug === "samsung"
    ? sortSamsungDevices(allDevices)
    : [...allDevices].sort((a, b) => {
        const featuredDelta = Number(b.featured) - Number(a.featured);
        if (featuredDelta !== 0) return featuredDelta;
        const releaseDelta = (b.releaseDate?.getTime() ?? 0) - (a.releaseDate?.getTime() ?? 0);
        if (releaseDelta !== 0) return releaseDelta;
        const priceDelta = (b.price ?? 0) - (a.price ?? 0);
        if (priceDelta !== 0) return priceDelta;
        return a.name.localeCompare(b.name);
      });

  const isBrandLanding = !searchQuery && !categoryFilter && page === 1;
  const archiveDevices = sortedDevices;

  const totalPages = Math.max(1, Math.ceil(archiveDevices.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const devices = isBrandLanding ? [] : archiveDevices.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const groupedDevices = isBrandLanding ? groupByCategory(archiveDevices) : [];
  const visibleCount = isBrandLanding ? totalDevices : devices.length;

  const hrefForPage = (targetPage: number) => buildHref(brand.slug, { page: String(targetPage), q: searchQuery || undefined, category: categoryFilter || undefined });
  const hrefForCategory = (category: Category) => buildHref(brand.slug, { category, page: "1" });

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">{brand.name}</h1>
        <p className="max-w-3xl text-slate-500">{brand.description || `${brand.name} phone catalog and archive.`}</p>
        <p className="text-sm text-slate-500">
          {isBrandLanding
            ? `Showing ${totalDevices} ${brand.name} devices across ${groupedDevices.length} categories.`
            : `Showing ${visibleCount} devices on page ${safePage} of ${totalPages} (${totalDevices} total).`}
        </p>
      </div>

      <div className="max-w-2xl">
        <SearchBar
          scope="brand"
          brandSlug={brand.slug}
          placeholder={`Search ${brand.name} devices`}
          className="relative"
        />
      </div>

      {isBrandLanding ? (
        <div className="space-y-5">
          {groupedDevices.map((group) => {
            const railDevices = group.devices.slice(0, 8);
            return (
              <section key={group.label} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{group.label}</h3>
                    <p className="text-xs text-slate-400">{group.devices.length} total devices</p>
                  </div>
                  <Link
                    href={hrefForCategory(group.category)}
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-primary hover:text-primary dark:border-slate-800 dark:text-slate-200"
                  >
                    More devices
                  </Link>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
                  {railDevices.map((device) => (
                    <div key={device.id} className="w-36 shrink-0">
                      <DeviceCard device={device} compact />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8">
          {devices.map((device) => (
            <DeviceCard key={device.id} device={device} compact />
          ))}
        </div>
      )}

      {!isBrandLanding ? <Pagination page={safePage} totalPages={totalPages} hrefForPage={hrefForPage} /> : null}
    </div>
  );
}





