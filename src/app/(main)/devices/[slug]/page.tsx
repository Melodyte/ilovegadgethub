import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { getDeviceBySlug } from "@/lib/db/devices";
import { pickRelatedDevices } from "@/lib/db/relatedDevices";
import { AddToCompareButton } from "@/components/device/AddToCompareButton";
import { DeviceDetailTabs } from "@/components/device/DeviceDetailTabs";
import { FavoriteButton } from "@/components/device/FavoriteButton";
import { ImageGallery } from "@/components/device/ImageGallery";
import { SpecsTable } from "@/components/device/SpecsTable";
import { ViewTracker } from "@/components/device/ViewTracker";
import { ReviewList } from "@/components/review/ReviewList";
import { ReviewForm } from "@/components/review/ReviewForm";
import { authOptions } from "@/lib/auth";
import { buildMetadata, productJsonLd } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import {
  Battery,
  BadgeCheck,
  CreditCard,
  Camera,
  Cpu,
  HardDrive,
  MemoryStick,
  Scale,
  Ruler,
  Shield,
  ScanFace,
  Star,
  TabletSmartphone,
} from "lucide-react";

export const dynamic = "force-dynamic";

function formatGsmaDate(value: Date | null | undefined): string | null {
  if (!value) return null;
  const year = value.getUTCFullYear();
  const month = value.toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const day = value.getUTCDate();
  return `${year}, ${month} ${day}`;
}

function fullSpecsPageName(brandName: string, modelName: string): string {
  const cleanBrand = brandName.trim();
  const cleanModel = modelName.trim();
  if (!cleanBrand) return cleanModel;
  if (!cleanModel) return cleanBrand;
  return cleanModel.toLowerCase().startsWith(cleanBrand.toLowerCase()) ? cleanModel : `${cleanBrand} ${cleanModel}`;
}

function summarizeValue(value: unknown): string {
  if (value === null || value === undefined) return "-";
  const text = String(value).replace(/\s+/g, " ").trim();
  if (!text) return "-";
  return text;
}

function formatDevicePrice(price: number | null | undefined) {
  if (price == null || Number.isNaN(price)) return "Price unavailable";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(price);
}

function firstMegapixel(value: unknown): string {
  const text = summarizeValue(value);
  const match = text.match(/(\d+(?:\.\d+)?)\s*MP/i);
  return match ? `${match[1]} MP` : text;
}

function compactDisplay(value: unknown): string {
  const text = summarizeValue(value);
  return text.split(",")[0] || text;
}

function mainCameraSpec(sectionLookup: Record<string, Record<string, unknown>>): string {
  const camera = sectionLookup["Main Camera"] || {};
  const preferred = camera.Single || camera.Quad || camera.Triple || camera.Dual || camera.Setup || camera.Main;
  const text = summarizeValue(preferred);
  if (text !== "-") return text;
  const firstValue = Object.values(camera).find((value) => summarizeValue(value) !== "-");
  return firstValue ? summarizeValue(firstValue) : "-";
}

function sanitizeSpecsDescription(description: string | null | undefined, pageName: string): string {
  const text = (description || "").trim();
  if (!text) return `${pageName} full specs, ratings, and comparisons on ilovegadgethub.`;
  if (/imported from gsmarena source pages\.?/i.test(text)) {
    return `${pageName} full specifications, key features, and comparisons on ilovegadgethub.`;
  }
  return text;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const device = await getDeviceBySlug(params.slug);
  if (!device) {
    return buildMetadata({ title: "Device not found", description: "Requested device not found", path: `/devices/${params.slug}` });
  }
  const pageName = fullSpecsPageName(device.brand.name, device.name);
  const pageDescription = sanitizeSpecsDescription(device.metaDescription, pageName);
  return buildMetadata({
    title: `${pageName} Specifications and Reviews`,
    description: pageDescription,
    path: `/devices/${device.slug}`,
    image: device.mainImage || "/images/placeholder.svg",
  });
}

export default async function DeviceDetailPage({ params }: { params: { slug: string } }) {
  const device = await getDeviceBySlug(params.slug);
  if (!device) notFound();
  const session = await getServerSession(authOptions);
  const pageName = fullSpecsPageName(device.brand.name, device.name);
  const pageDescription = sanitizeSpecsDescription(device.metaDescription, pageName);
  const primaryDeviceImage = device.mainImage || device.images.find(Boolean) || "/images/placeholder.svg";
  const relatedArticles = await prisma.article.findMany({
    where: {
      published: true,
      OR: [
        { title: { contains: device.brand.name, mode: "insensitive" } },
        { title: { contains: device.name, mode: "insensitive" } },
        { excerpt: { contains: device.brand.name, mode: "insensitive" } },
      ],
    },
    orderBy: { publishedAt: "desc" },
    take: 4,
    select: { id: true, title: true, slug: true, publishedAt: true },
  });
  const relatedDevices = await pickRelatedDevices(device.id, { take: 8 });
  const savedFavorite =
    session?.user?.id
      ? await prisma.favorite.findUnique({
          where: {
            userId_deviceId: {
              userId: session.user.id,
              deviceId: device.id,
            },
          },
          select: { id: true },
        })
      : null;
  let pivotSections: Array<{ sectionName: string; items: Array<{ label: string; value: string }> }> = [];
  let pivotKeyFacts: {
    brand: string | null;
    announcedDate: Date | null;
    status: string | null;
    displaySizeIn: number | null;
    displayResolutionW: number | null;
    displayResolutionH: number | null;
    chipset: string | null;
    batteryMah: number | null;
  } | null = null;

  try {
    const [sections, keyFacts] = await Promise.all([
      prisma.deviceSpecSection.findMany({
        where: { deviceId: device.id },
        orderBy: [{ sortOrder: "asc" }, { sectionName: "asc" }],
        include: {
          items: {
            orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
            select: { label: true, value: true },
          },
        },
      }),
      prisma.deviceKeyFacts.findUnique({
        where: { deviceId: device.id },
        select: {
          brand: true,
          announcedDate: true,
          status: true,
          displaySizeIn: true,
          displayResolutionW: true,
          displayResolutionH: true,
          chipset: true,
          batteryMah: true,
        },
      }),
    ]);
    pivotSections = sections;
    pivotKeyFacts = keyFacts;
  } catch {
    // Pivot tables may not be present yet in every environment; fallback to existing JSON model.
    pivotSections = [];
    pivotKeyFacts = null;
  }

  const preferredOrder = [
    "Network",
    "Launch",
    "Body",
    "Display",
    "Platform",
    "Memory",
    "Main Camera",
    "Selfie camera",
    "Sound",
    "Comms",
    "Features",
    "Battery",
    "Misc",
  ];

  const fullSpecs = (device.fullSpecs as Record<string, Record<string, unknown>> | null) || null;
  const rowSections = pivotSections.map((section) => {
    const rows = section.items.map((item) => ({ label: item.label, value: item.value }));

    if (pivotKeyFacts) {
      const setRow = (label: string, value: string | null | undefined) => {
        if (!value) return;
        const row = rows.find((candidate) => candidate.label.toLowerCase() === label.toLowerCase());
        if (row) row.value = value;
      };

      if (section.sectionName === "Launch") {
        setRow("Announced", formatGsmaDate(pivotKeyFacts.announcedDate));
        setRow("Status", pivotKeyFacts.status);
      }

      if (section.sectionName === "Display") {
        setRow("Size", pivotKeyFacts.displaySizeIn ? `${pivotKeyFacts.displaySizeIn} inches` : null);
        setRow(
          "Resolution",
          pivotKeyFacts.displayResolutionW && pivotKeyFacts.displayResolutionH
            ? `${pivotKeyFacts.displayResolutionW} x ${pivotKeyFacts.displayResolutionH} pixels`
            : null,
        );
      }

      if (section.sectionName === "Platform") {
        setRow("Chipset", pivotKeyFacts.chipset);
      }

      if (section.sectionName === "Battery") {
        setRow("Type", pivotKeyFacts.batteryMah ? `Li-Ion ${pivotKeyFacts.batteryMah} mAh` : null);
      }
    }

    return {
      name: section.sectionName,
      rows,
      specs: Object.fromEntries(rows.map((item) => [item.label, item.value])) as Record<string, unknown>,
    };
  });
  const fallbackSections: Record<string, Record<string, unknown> | null> = {
    Display: (device.displaySpecs as Record<string, unknown> | null) || null,
    Platform: (device.performanceSpecs as Record<string, unknown> | null) || null,
    "Main Camera": (device.cameraSpecs as Record<string, unknown> | null) || null,
    Battery: (device.batterySpecs as Record<string, unknown> | null) || null,
    Comms: (device.connectivitySpecs as Record<string, unknown> | null) || null,
    Body: (device.designSpecs as Record<string, unknown> | null) || null,
    Features: (device.softwareSpecs as Record<string, unknown> | null) || null,
  };

  const sectionsToRender = (fullSpecs
    ? [
        ...preferredOrder.filter((name) => fullSpecs[name] && Object.keys(fullSpecs[name]).length > 0),
        ...Object.keys(fullSpecs).filter((name) => !preferredOrder.includes(name)),
      ].map((name) => ({ name, specs: fullSpecs[name], rows: null }))
    : rowSections.length > 0
    ? rowSections
    : Object.entries(fallbackSections)
        .filter((entry): entry is [string, Record<string, unknown>] => Boolean(entry[1] && Object.keys(entry[1]).length > 0))
        .map(([name, specs]) => ({ name, specs, rows: null }))).filter((section) => {
    const normalized = section.name.trim().toLowerCase();
    return normalized !== "tests" && normalized !== "our tests";
  });

  const sectionLookup = Object.fromEntries(sectionsToRender.map((section) => [section.name, section.specs])) as Record<string, Record<string, unknown>>;

  const launchSpecs = sectionLookup.Launch || fullSpecs?.Launch || null;
  const displaySpecs = sectionLookup.Display || fullSpecs?.Display || (device.displaySpecs as Record<string, unknown> | null);
  const platformSpecs = sectionLookup.Platform || fullSpecs?.Platform || (device.performanceSpecs as Record<string, unknown> | null);
  const batterySpecs = sectionLookup.Battery || fullSpecs?.Battery || (device.batterySpecs as Record<string, unknown> | null);
  const keyFacts = pivotKeyFacts;
  const topSpecs = [
    { label: "Display", value: summarizeValue(displaySpecs?.Size || displaySpecs?.size || displaySpecs?.Type || displaySpecs?.type) },
    { label: "Chipset", value: summarizeValue(platformSpecs?.Chipset || platformSpecs?.chipset || keyFacts?.chipset) },
    { label: "Battery", value: summarizeValue(batterySpecs?.Type || batterySpecs?.type || (keyFacts?.batteryMah ? `${keyFacts.batteryMah} mAh` : null)) },
    { label: "Status", value: summarizeValue(keyFacts?.status || launchSpecs?.Status || device.releaseDate?.toISOString().slice(0, 10) || "TBA") },
  ];
  const approvedReviewCount = device.reviews.length;
  const score = device.avgRating ? Number(device.avgRating.toFixed(1)) : 8.8;
  const ratingStars = Math.max(1, Math.min(5, Math.round(score / 2)));
  const statusLabel = String(keyFacts?.status || launchSpecs?.Status || "Official");
  const quickSpecificationRows = [
    { label: "Display", value: String([sectionLookup.Display?.Size, sectionLookup.Display?.Resolution, sectionLookup.Display?.["Refresh rate"] || sectionLookup.Display?.RefreshRate].filter(Boolean).join(", ")), icon: TabletSmartphone },
    { label: "Battery", value: String([keyFacts?.batteryMah ? `${keyFacts.batteryMah} mAh` : null, sectionLookup.Battery?.Charging].filter(Boolean).join(", ")), icon: Battery },
    { label: "Platform", value: String([sectionLookup.Platform?.OS, sectionLookup.Platform?.UI].filter(Boolean).join(", ")), icon: Cpu },
    { label: "Dimensions", value: String(sectionLookup.Body?.Dimensions || "-"), icon: Ruler },
    { label: "Chipset", value: String(sectionLookup.Platform?.Chipset || keyFacts?.chipset || "-"), icon: Cpu },
    { label: "Weight", value: String(sectionLookup.Body?.Weight || "-"), icon: Scale },
    { label: "RAM", value: String(sectionLookup.Memory?.RAM || sectionLookup.Memory?.Internal || "-"), icon: MemoryStick },
    { label: "SIM", value: String(sectionLookup.Body?.SIM || "-"), icon: CreditCard },
    { label: "Storage", value: String(sectionLookup.Memory?.Internal || "-"), icon: HardDrive },
    { label: "Build", value: String([sectionLookup.Body?.Build, sectionLookup.Body?.Protection].filter(Boolean).join(", ")), icon: Shield },
    {
      label: "Main camera",
      value: mainCameraSpec(sectionLookup),
      icon: Camera,
    },
    { label: "Water & dust", value: String(sectionLookup.Body?.["IP rating"] || sectionLookup.Body?.Protection || "-"), icon: Shield },
    {
      label: "Front camera",
      value: String(
        sectionLookup["Selfie camera"]?.Single ||
          [sectionLookup["Selfie camera"]?.Features, sectionLookup["Selfie camera"]?.Video].filter(Boolean).join(", "),
      ),
      icon: ScanFace,
    },
  ].filter((entry) => entry.value && entry.value !== "-");
  const quickSpecColumns = [
    quickSpecificationRows.filter((_, index) => index % 2 === 0),
    quickSpecificationRows.filter((_, index) => index % 2 === 1),
  ];
  const scoreDistribution = [5, 4, 3, 2, 1].map((value) => {
    const count = device.reviews.filter((review) => Math.round(review.overallRating) === value).length;
    const maxCount = Math.max(approvedReviewCount, 1);
    return {
      value,
      count,
      width: `${(count / maxCount) * 100}%`,
    };
  });

  return (
    <div className="font-specs space-y-6">
      <ViewTracker slug={device.slug} />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            productJsonLd({
              name: pageName,
              description: pageDescription,
              image: device.mainImage || "/images/placeholder.svg",
              brand: device.brand.name,
              rating: device.avgRating || undefined,
            }),
          ),
        }}
      />
      <div className="-mx-2 overflow-hidden rounded-2xl border border-research-border bg-[rgba(255,255,255,0.34)] backdrop-blur-xl shadow-[0_24px_70px_rgba(15,23,42,0.06)] sm:-mx-3 lg:mx-0">
        <section className="px-3 pt-4 pb-6 sm:px-6 lg:pb-8">
          <div className="grid gap-7 lg:grid-cols-[320px_minmax(0,1fr)]">
            <ImageGallery images={[primaryDeviceImage]} name={pageName} />

            <div className="space-y-5 pt-2">
              <div>
                <p className="text-xl font-semibold text-primary">{device.brand.name}</p>
                <h1 className="mt-2 font-sans text-[1.95rem] font-bold tracking-tight text-slate-950 sm:text-[2.25rem] md:text-[2.55rem] md:leading-[1.06]">{pageName}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-slate-500 sm:text-sm">
                  <span>{device.releaseDate ? device.releaseDate.getUTCFullYear() : "Recent"}</span>
                  <span className="h-1 w-1 rounded-full bg-slate-300" />
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                    {statusLabel}
                    <BadgeCheck className="h-4 w-4 text-primary" />
                  </span>
                  {device.views > 0 ? (
                    <>
                      <span className="h-1 w-1 rounded-full bg-slate-300" />
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                        {new Intl.NumberFormat("en-US").format(device.views)} views
                      </span>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[96px_minmax(0,1fr)] lg:grid-cols-[96px_minmax(0,1fr)_120px_160px] lg:items-center">
                <div className="px-1 py-1">
                  <div className="flex items-end gap-2">
                    <span className="text-[3rem] font-semibold leading-none text-slate-950 sm:text-[3.2rem]">{score}</span>
                    <span className="pb-1 text-xs text-slate-400 sm:text-sm">/10</span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-primary">Very good</p>
                </div>

                <div className="lg:row-start-1 xl:row-auto">
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={`h-5 w-5 ${index < ratingStars ? "fill-[#FDBA3B] text-[#FDBA3B]" : "fill-slate-200 text-slate-200"}`}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-500">{approvedReviewCount} user reviews</p>
                </div>

                <FavoriteButton deviceId={device.id} initiallySaved={Boolean(savedFavorite)} />

                <AddToCompareButton
                  deviceId={device.id}
                  className="h-11 justify-center rounded-[1rem] border-primary bg-primary px-5 text-white hover:border-primary hover:bg-primary/95 hover:text-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: "Display",
                    primary: compactDisplay(sectionLookup.Display?.Size || topSpecs[0]?.value || "-"),
                    secondary: summarizeValue(sectionLookup.Display?.Type || ""),
                    icon: TabletSmartphone,
                    tone: "text-primary",
                  },
                  {
                    label: "Main camera",
                    primary: firstMegapixel(mainCameraSpec(sectionLookup)),
                    secondary: "Main camera",
                    icon: Camera,
                    tone: "text-sky-600",
                  },
                  {
                    label: "Battery",
                    primary: keyFacts?.batteryMah ? `${keyFacts.batteryMah} mAh` : summarizeValue(sectionLookup.Battery?.Type || "Battery").split(",")[0],
                    secondary: "Battery",
                    icon: Battery,
                    tone: "text-emerald-600",
                  },
                  {
                    label: "Processor",
                    primary: summarizeValue(sectionLookup.Platform?.Chipset || keyFacts?.chipset || "Processor"),
                    secondary: "Processor",
                    icon: Cpu,
                    tone: "text-indigo-600",
                  },
                ].map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div key={fact.label} className="border-t border-research-border px-1 pt-3 sm:pt-4">
                      <div className={`flex h-9 w-9 items-center justify-center ${fact.tone}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-[1rem] font-semibold leading-tight text-slate-950 sm:text-[1.05rem]">{fact.primary}</p>
                      <p className="mt-1 text-[13px] leading-5 text-slate-500 sm:text-sm sm:leading-6">{fact.secondary}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <DeviceDetailTabs
          compareHref="/compare"
          reviewCount={approvedReviewCount}
          overview={
            <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="p-1">
                <h2 className="text-[1.25rem] font-semibold tracking-tight text-slate-950 sm:text-[1.4rem]">Quick specifications</h2>
                <div className="mt-4 grid gap-x-8 gap-y-1.5 lg:grid-cols-2">
                  {quickSpecColumns.map((column, columnIndex) => (
                    <div key={columnIndex} className="space-y-1">
                      {column.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.label} className="grid grid-cols-[24px_78px_minmax(0,1fr)] items-start gap-3 border-b border-slate-100 py-2.5 last:border-b-0 sm:grid-cols-[28px_82px_minmax(0,1fr)] sm:py-3">
                            <div className="flex h-6 w-6 items-center justify-center text-slate-500 sm:h-7 sm:w-7">
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="pt-0.5 text-[13px] font-medium text-slate-600 sm:text-sm">{item.label}</span>
                            <span className="break-words pt-0.5 text-[13px] leading-5 text-slate-500 sm:text-sm sm:leading-6">{item.value}</span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 xl:border-l xl:border-research-border xl:pl-5">
                <div>
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[1.25rem] font-semibold text-slate-950 sm:text-[1.4rem]">User score</p>
                      <div className="mt-2 flex items-center gap-3">
                        <span className="text-4xl font-semibold leading-none text-slate-950 sm:text-5xl">{score}</span>
                        <span className="text-sm font-medium text-primary sm:text-base">Very good</span>
                      </div>
                    </div>
                    <p className="text-[13px] text-slate-400 sm:text-sm">{approvedReviewCount} user reviews</p>
                  </div>
                  <div className="mt-5 space-y-3">
                    {scoreDistribution.map((row) => (
                      <div key={row.value} className="grid grid-cols-[10px_minmax(0,1fr)_28px] items-center gap-3">
                        <span className="text-sm font-medium text-slate-600">{row.value}</span>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${row.value === 5 ? "bg-primary" : row.value === 4 ? "bg-blue-400" : row.value === 3 ? "bg-amber-400" : row.value === 2 ? "bg-orange-400" : "bg-red-400"}`} style={{ width: row.width }} />
                        </div>
                        <span className="text-right text-sm text-slate-500">{row.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          }
          fullSpecs={
            <div>
              {sectionsToRender.length > 0 ? (
                sectionsToRender.map((section) => <SpecsTable key={section.name} title={section.name} specs={section.specs} rows={section.rows} />)
              ) : (
                <p className="p-4 text-sm text-research-textMuted">No specification sections available yet.</p>
              )}
            </div>
          }
          reviews={
            <div id="reviews" className="space-y-4">
              <div className="p-1">
                <h2 className="text-[1.25rem] font-semibold tracking-tight text-slate-950 sm:text-[1.4rem]">User reviews</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">Share your experience with this device.</p>
                <div className="mt-4 rounded-[1.4rem] border border-research-border bg-white/50 p-4 sm:p-5">
                  <ReviewForm deviceId={device.id} />
                </div>
              </div>
              <ReviewList reviews={device.reviews.map((r) => ({ ...r, user: { name: "User" } }))} />
            </div>
          }
          news={
            <div id="related-news" className="p-1">
              <h2 className="text-[1.35rem] font-semibold tracking-tight text-slate-950">Related news</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {relatedArticles.length > 0 ? (
                  relatedArticles.map((article) => (
                    <Link key={article.id} href={`/news/${article.slug}`} className="border-b border-research-border px-2 py-4 transition hover:text-primary">
                      <p className="font-medium leading-relaxed text-slate-900">{article.title}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.14em] text-slate-400">{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</p>
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No related articles yet.</p>
                )}
              </div>
            </div>
          }
        />

        {relatedDevices.length > 0 ? (
          <section className="mt-8 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[1.4rem] font-semibold tracking-tight text-slate-950 sm:text-[1.55rem]">Related devices</h2>
              <Link href={`/brands/${device.brand.slug}`} className="text-sm font-semibold text-primary">
                See all {device.brand.name} →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedDevices.map((related) => (
                <Link
                  key={related.id}
                  href={`/devices/${related.slug}`}
                  className="group surface-elevated flex h-full flex-col overflow-hidden p-4 transition hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <div className="relative h-40 w-full overflow-hidden rounded-xl border border-research-border bg-white">
                    {related.mainImage ? (
                      <Image src={related.mainImage} alt={related.name} fill className="object-contain p-3" sizes="(max-width: 1280px) 50vw, 25vw" />
                    ) : null}
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-research-textMuted">{related.brand.name}</p>
                      {related.releaseDate ? (
                        <p className="text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{related.releaseDate.getUTCFullYear()}</p>
                      ) : null}
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-research-text group-hover:text-primary">{related.name}</p>
                    <div className="flex items-center justify-between gap-3 pt-1 text-xs text-research-textMuted">
                      <span>{formatDevicePrice(related.price)}</span>
                      <span className="rounded-full bg-research-muted/70 px-2 py-1 uppercase tracking-[0.12em]">
                        {related.category.replace(/_/g, " ").toLowerCase()}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
