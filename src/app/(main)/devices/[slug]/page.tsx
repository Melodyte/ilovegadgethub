import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getDeviceBySlug } from "@/lib/db/devices";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { AddToCompareButton } from "@/components/device/AddToCompareButton";
import { ImageGallery } from "@/components/device/ImageGallery";
import { SpecsTable } from "@/components/device/SpecsTable";
import { ReviewList } from "@/components/review/ReviewList";
import { ReviewForm } from "@/components/review/ReviewForm";
import { buildMetadata, productJsonLd } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import {
  BatteryCharging,
  BadgeCheck,
  Camera,
  ChevronRight,
  Cpu,
  Database,
  Gauge,
  Heart,
  LayoutGrid,
  List,
  MessageSquare,
  Newspaper,
  Ruler,
  ScanFace,
  Sparkles,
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
  return text.length > 72 ? `${text.slice(0, 69)}...` : text;
}

function sanitizeSpecsDescription(description: string | null | undefined, pageName: string): string {
  const text = (description || "").trim();
  if (!text) return `${pageName} full specs, ratings, and comparisons on ilovegadgethub.`;
  if (/imported from gsmarena source pages\.?/i.test(text)) {
    return `${pageName} full specifications, key features, and comparisons on ilovegadgethub.`;
  }
  return text;
}

function swatchColor(label: string): string {
  const value = label.toLowerCase();
  if (value.includes("black") || value.includes("graphite")) return "#3A3A3A";
  if (value.includes("gray") || value.includes("grey") || value.includes("silver") || value.includes("titanium")) return "#9A948D";
  if (value.includes("white") || value.includes("cream")) return "#E8E1D2";
  if (value.includes("blue")) return "#7D89B8";
  if (value.includes("green")) return "#80937C";
  if (value.includes("gold") || value.includes("yellow")) return "#C7AE6B";
  if (value.includes("purple") || value.includes("violet")) return "#8A79A8";
  if (value.includes("red")) return "#AE5D5D";
  return "#6B7280";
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
  const pageName = fullSpecsPageName(device.brand.name, device.name);
  const pageDescription = sanitizeSpecsDescription(device.metaDescription, pageName);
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
  const relatedDevices = await prisma.device.findMany({
    where: {
      id: { not: device.id },
      brandId: device.brand.id,
      category: device.category,
    },
    orderBy: [{ releaseDate: "desc" }, { announcedDate: "desc" }],
    take: 3,
    select: {
      id: true,
      name: true,
      slug: true,
      releaseDate: true,
    },
  });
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
  const heroMetrics = [
    { label: "Display", value: topSpecs[0]?.value || "-", icon: Star },
    { label: "Camera", value: topSpecs[1]?.label === "Chipset" ? summarizeValue(sectionLookup["Main Camera"]?.Setup || sectionLookup["Main Camera"]?.Single || sectionLookup["Main Camera"]?.Dual || sectionLookup["Main Camera"]?.Triple || sectionLookup["Main Camera"]?.Quad) : topSpecs[1]?.value || "-", icon: Camera },
    { label: "Battery", value: topSpecs[2]?.value || "-", icon: BatteryCharging },
    { label: "Platform", value: topSpecs[1]?.value || "-", icon: Cpu },
  ];
  const approvedReviewCount = device.reviews.length;
  const categoryLabel = device.category === "SMARTWATCH" ? "Smartwatch" : "Mobile devices";
  const score = device.avgRating ? Number(device.avgRating.toFixed(1)) : 8.8;
  const ratingStars = Math.max(1, Math.min(5, Math.round(score / 2)));
  const statusLabel = String(keyFacts?.status || launchSpecs?.Status || "Official");
  const comparisonLinks = relatedDevices.map((related) => ({
    label: `${device.name} vs ${related.name}`,
    href: `/compare?seed=${encodeURIComponent(`${device.id},${related.id}`)}`,
    meta: related.releaseDate ? related.releaseDate.getUTCFullYear() : null,
  }));
  const quickSpecificationRows = [
    { label: "Display", value: summarizeValue([sectionLookup.Display?.Size, sectionLookup.Display?.Resolution, sectionLookup.Display?.["Refresh rate"] || sectionLookup.Display?.RefreshRate].filter(Boolean).join(", ")), icon: TabletSmartphone },
    { label: "Battery", value: summarizeValue([keyFacts?.batteryMah ? `${keyFacts.batteryMah} mAh` : null, sectionLookup.Battery?.Charging].filter(Boolean).join(", ")), icon: BatteryCharging },
    { label: "Platform", value: summarizeValue([sectionLookup.Platform?.OS, sectionLookup.Platform?.UI].filter(Boolean).join(", ")), icon: Sparkles },
    { label: "Dimensions", value: summarizeValue(sectionLookup.Body?.Dimensions), icon: Ruler },
    { label: "Chipset", value: summarizeValue(sectionLookup.Platform?.Chipset || keyFacts?.chipset), icon: Cpu },
    { label: "Weight", value: summarizeValue(sectionLookup.Body?.Weight), icon: Gauge },
    { label: "RAM", value: summarizeValue(sectionLookup.Memory?.RAM || sectionLookup.Memory?.Internal), icon: Database },
    { label: "SIM", value: summarizeValue(sectionLookup.Body?.SIM), icon: BadgeCheck },
    { label: "Storage", value: summarizeValue(sectionLookup.Memory?.Internal), icon: Database },
    { label: "Build", value: summarizeValue([sectionLookup.Body?.Build, sectionLookup.Body?.Protection].filter(Boolean).join(", ")), icon: Sparkles },
    {
      label: "Main camera",
      value: summarizeValue(
        sectionLookup["Main Camera"]?.Setup ||
          [sectionLookup["Main Camera"]?.Single, sectionLookup["Main Camera"]?.Features].filter(Boolean).join(", "),
      ),
      icon: Camera,
    },
    { label: "Water & dust", value: summarizeValue(sectionLookup.Body?.["IP rating"] || sectionLookup.Body?.Protection), icon: BadgeCheck },
    {
      label: "Front camera",
      value: summarizeValue(
        sectionLookup["Selfie camera"]?.Single ||
          [sectionLookup["Selfie camera"]?.Features, sectionLookup["Selfie camera"]?.Video].filter(Boolean).join(", "),
      ),
      icon: ScanFace,
    },
    { label: "Colors", value: summarizeValue(sectionLookup.Misc?.Colors), icon: Sparkles },
  ].filter((entry) => entry.value !== "-");
  const quickSpecColumns = [
    quickSpecificationRows.filter((_, index) => index % 2 === 0),
    quickSpecificationRows.filter((_, index) => index % 2 === 1),
  ];
  const colorTokens = String(sectionLookup.Misc?.Colors || "")
    .split(/[;,/]/)
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 4);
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
    <div className="space-y-6">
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
      <div className="overflow-hidden rounded-[2rem] border border-research-border bg-white shadow-[0_28px_80px_rgba(15,23,42,0.08)]">
        <div className="px-5 py-5 sm:px-8">
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/devices", label: categoryLabel }, { href: `/brands/${device.brand.slug}`, label: device.brand.name }, { href: `/devices/${device.slug}`, label: pageName }]} />
        </div>

        <section className="px-5 pb-6 sm:px-8 lg:pb-8">
          <div className="grid gap-8 xl:grid-cols-[520px_minmax(0,1fr)]">
            <ImageGallery images={device.images} name={pageName} />

            <div className="space-y-6 pt-2">
              <div>
                <p className="text-xl font-semibold text-primary">{device.brand.name}</p>
                <h1 className="mt-2 font-sans text-4xl font-bold tracking-tight text-slate-950 md:text-[3.5rem] md:leading-[1.02]">{pageName}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
                  <span>{device.releaseDate ? device.releaseDate.getUTCFullYear() : "Recent"}</span>
                  <span className="h-1 w-1 rounded-full bg-slate-300" />
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                    {statusLabel}
                    <BadgeCheck className="h-4 w-4 text-primary" />
                  </span>
                </div>
              </div>

              <div className="grid gap-4 xl:grid-cols-[118px_minmax(0,1fr)_122px_168px] xl:items-center">
                <div className="rounded-[1rem] border border-research-border bg-slate-50 px-5 py-4">
                  <div className="flex items-end gap-2">
                    <span className="text-5xl font-semibold leading-none text-slate-950">{score}</span>
                    <span className="pb-1 text-sm text-slate-400">/10</span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-primary">Very good</p>
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={`h-5 w-5 ${index < ratingStars ? "fill-[#FDBA3B] text-[#FDBA3B]" : "fill-slate-200 text-slate-200"}`}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-slate-500">{approvedReviewCount} user reviews</p>
                </div>

                <button
                  type="button"
                  className="inline-flex h-14 items-center justify-center gap-2 rounded-[1rem] border border-research-border bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-primary/30 hover:text-primary"
                >
                  <Heart className="h-4 w-4" />
                  Save
                </button>

                <AddToCompareButton
                  deviceId={device.id}
                  className="h-14 justify-center rounded-[1rem] border-primary bg-primary px-5 text-white hover:border-primary hover:bg-primary/95 hover:text-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {heroMetrics.map((fact, index) => {
                  const Icon = fact.icon;
                  const iconStyles = [
                    "border-blue-100 bg-blue-50 text-primary",
                    "border-sky-100 bg-sky-50 text-sky-600",
                    "border-emerald-100 bg-emerald-50 text-emerald-600",
                    "border-indigo-100 bg-indigo-50 text-indigo-600",
                  ];
                  return (
                    <div key={fact.label} className="rounded-[1.25rem] border border-research-border bg-white px-4 py-4 shadow-[0_10px_26px_rgba(15,23,42,0.04)]">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${iconStyles[index % iconStyles.length]}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <p className="mt-5 text-[2rem] font-semibold leading-none text-slate-950">{fact.label === "Display" ? topSpecs[0]?.value?.split(" ")[0] || fact.value : fact.label === "Camera" ? String(fact.value).split(" ")[0] : fact.label === "Battery" ? String(fact.value).split(" ")[0] : fact.value}</p>
                      <p className="mt-3 text-sm font-medium text-slate-500">{fact.value}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="overview" className="px-5 pb-8 sm:px-8">
          <div className="overflow-hidden rounded-[1.6rem] border border-research-border bg-white">
            <div className="flex flex-wrap items-center gap-6 border-b border-research-border px-5 pt-2">
              <a href="#overview" className="inline-flex items-center gap-2 border-b-2 border-primary px-1 py-4 text-sm font-semibold text-primary">
                <LayoutGrid className="h-4 w-4" />
                Overview
              </a>
              <a href="#full-specs" className="inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-4 text-sm font-medium text-slate-500 transition hover:text-primary">
                <List className="h-4 w-4" />
                Full specs
              </a>
              <a href="#reviews" className="inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-4 text-sm font-medium text-slate-500 transition hover:text-primary">
                <MessageSquare className="h-4 w-4" />
                Reviews ({approvedReviewCount})
              </a>
              <a href="#related-news" className="inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-4 text-sm font-medium text-slate-500 transition hover:text-primary">
                <Newspaper className="h-4 w-4" />
                News
              </a>
              <Link href="/compare" className="inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-4 text-sm font-medium text-slate-500 transition hover:text-primary">
                <Gauge className="h-4 w-4" />
                Compare
              </Link>
            </div>

            <div className="grid gap-6 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="rounded-[1.4rem] border border-research-border bg-white p-5">
                <h2 className="text-[1.45rem] font-semibold tracking-tight text-slate-950">Quick specifications</h2>
                <div className="mt-5 grid gap-x-10 gap-y-2 lg:grid-cols-2">
                  {quickSpecColumns.map((column, columnIndex) => (
                    <div key={columnIndex} className="space-y-1">
                      {column.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.label} className="grid grid-cols-[28px_82px_minmax(0,1fr)] items-start gap-3 border-b border-slate-100 py-3 last:border-b-0">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="pt-0.5 text-sm font-medium text-slate-600">{item.label}</span>
                            {item.label === "Colors" && colorTokens.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                {colorTokens.map((token) => (
                                  <span
                                    key={token}
                                    className="h-4 w-4 rounded-full border border-slate-200"
                                    style={{ backgroundColor: swatchColor(token) }}
                                    title={token}
                                  />
                                ))}
                              </div>
                            ) : (
                              <span className="pt-0.5 text-sm leading-6 text-slate-500">{item.value}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-[1.4rem] border border-research-border bg-white p-5">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[1.55rem] font-semibold text-slate-950">User score</p>
                      <div className="mt-2 flex items-center gap-3">
                        <span className="text-5xl font-semibold leading-none text-slate-950">{score}</span>
                        <span className="text-base font-medium text-primary">Very good</span>
                      </div>
                    </div>
                    <p className="text-sm text-slate-400">{approvedReviewCount} user reviews</p>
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

                <div className="rounded-[1.4rem] border border-research-border bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-[1.35rem] font-semibold tracking-tight text-slate-950">Popular comparisons</h2>
                    <Link href="/compare" className="text-sm font-medium text-primary">View all</Link>
                  </div>
                  <div className="mt-4 space-y-2">
                    {comparisonLinks.length > 0 ? (
                      comparisonLinks.map((item, index) => (
                        <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-[1rem] px-2 py-2 transition hover:bg-slate-50">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{index + 1}</span>
                          <span className="text-sm text-slate-500">vs</span>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">{item.label.replace(`${device.name} vs `, "")}</span>
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </Link>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">Popular comparisons will appear here as more related devices are available.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="full-specs" className="px-5 pb-8 sm:px-8">
          <div className="overflow-hidden rounded-[1.6rem] border border-research-border bg-white">
            <div className="border-b border-research-border px-5 py-4">
              <h2 className="text-[1.35rem] font-semibold tracking-tight text-slate-950">Full specifications</h2>
            </div>
            <div className="p-3 md:p-4">
              {sectionsToRender.length > 0 ? (
                sectionsToRender.map((section) => <SpecsTable key={section.name} title={section.name} specs={section.specs} rows={section.rows} />)
              ) : (
                <p className="p-4 text-sm text-research-textMuted">No specification sections available yet.</p>
              )}
            </div>
          </div>
        </section>

        <section id="related-news" className="px-5 pb-8 sm:px-8">
          <div className="rounded-[1.6rem] border border-research-border bg-white p-5">
            <h2 className="text-[1.35rem] font-semibold tracking-tight text-slate-950">Related news</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {relatedArticles.length > 0 ? (
                relatedArticles.map((article) => (
                  <Link key={article.id} href={`/news/${article.slug}`} className="rounded-[1rem] border border-research-border bg-slate-50 px-4 py-4 transition hover:border-primary/25 hover:bg-white">
                    <p className="font-medium leading-relaxed text-slate-900">{article.title}</p>
                    <p className="mt-2 text-xs uppercase tracking-[0.14em] text-slate-400">{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</p>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-slate-500">No related articles yet.</p>
              )}
            </div>
          </div>
        </section>
      </div>
      <section id="reviews" className="space-y-3">
        <h2 className="section-title text-research-text">User Reviews</h2>
        <ReviewForm deviceId={device.id} />
        <ReviewList reviews={device.reviews.map((r) => ({ ...r, user: { name: "User" } }))} />
      </section>
    </div>
  );
}


