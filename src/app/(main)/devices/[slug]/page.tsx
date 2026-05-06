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
  Camera,
  ChevronRight,
  Cpu,
  Database,
  Gauge,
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

function normalizeSectionTitle(title: string): string {
  const normalized = title.trim().toLowerCase();
  if (normalized === "platform") return "Performance";
  if (normalized === "body") return "Design";
  if (normalized === "main camera") return "Rear camera";
  if (normalized === "selfie camera") return "Front camera";
  if (normalized === "comms") return "Wireless & ports";
  if (normalized === "misc") return "Model info";
  if (normalized === "launch") return "Availability";
  if (normalized === "memory") return "Memory & storage";
  if (normalized === "features") return "Sensors & extras";
  return title;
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
  const quickFacts = [
    { label: "Brand", value: keyFacts?.brand || device.brand.name },
    { label: "Category", value: device.category.replace(/_/g, " ") },
    { label: "Announced", value: String(formatGsmaDate(keyFacts?.announcedDate) || launchSpecs?.Announced || formatGsmaDate(device.announcedDate) || "TBA") },
    { label: "Status", value: String(keyFacts?.status || launchSpecs?.Status || device.releaseDate?.toISOString().slice(0, 10) || "TBA") },
  ];
  const sectionLinks = sectionsToRender.map((section) => ({
    name: normalizeSectionTitle(section.name),
    href: `#specs-${section.name.toLowerCase().replace(/\s+/g, "-")}`,
  }));
  const heroMetrics = [
    { label: "Display", value: topSpecs[0]?.value || "-", icon: Star },
    { label: "Camera", value: topSpecs[1]?.label === "Chipset" ? summarizeValue(sectionLookup["Main Camera"]?.Setup || sectionLookup["Main Camera"]?.Single || sectionLookup["Main Camera"]?.Dual || sectionLookup["Main Camera"]?.Triple || sectionLookup["Main Camera"]?.Quad) : topSpecs[1]?.value || "-", icon: Camera },
    { label: "Battery", value: topSpecs[2]?.value || "-", icon: BatteryCharging },
    { label: "Platform", value: topSpecs[1]?.value || "-", icon: Cpu },
  ];
  const approvedReviewCount = device.reviews.length;
  const categoryLabel = device.category === "SMARTWATCH" ? "Smartwatch" : "Mobile devices";
  const score = device.avgRating ? Number(device.avgRating.toFixed(1)) : 8.8;
  const comparisonLinks = relatedDevices.map((related) => ({
    label: `${device.name} vs ${related.name}`,
    href: `/compare?seed=${encodeURIComponent(`${device.id},${related.id}`)}`,
    meta: related.releaseDate ? related.releaseDate.getUTCFullYear() : null,
  }));
  const overviewSpecs = [
    {
      label: "Display",
      value: summarizeValue(
        sectionLookup.Display?.Type ||
          [sectionLookup.Display?.Size, sectionLookup.Display?.Resolution].filter(Boolean).join(" · "),
      ),
      icon: TabletSmartphone,
    },
    {
      label: "Performance",
      value: summarizeValue(
        sectionLookup.Platform?.Chipset || [sectionLookup.Platform?.OS, sectionLookup.Platform?.CPU].filter(Boolean).join(" · "),
      ),
      icon: Cpu,
    },
    {
      label: "Memory",
      value: summarizeValue(
        sectionLookup.Memory?.Internal || [sectionLookup.Memory?.RAM, sectionLookup.Memory?.CardSlot || sectionLookup.Memory?.["Card slot"]].filter(Boolean).join(" · "),
      ),
      icon: Database,
    },
    {
      label: "Rear camera",
      value: summarizeValue(
        sectionLookup["Main Camera"]?.Setup ||
          sectionLookup["Main Camera"]?.Triple ||
          sectionLookup["Main Camera"]?.Dual ||
          sectionLookup["Main Camera"]?.Single,
      ),
      icon: Camera,
    },
    {
      label: "Front camera",
      value: summarizeValue(
        sectionLookup["Selfie camera"]?.Single ||
          sectionLookup["Selfie camera"]?.Dual ||
          sectionLookup["Selfie camera"]?.Setup,
      ),
      icon: ScanFace,
    },
    {
      label: "Battery",
      value: summarizeValue(
        [sectionLookup.Battery?.Type, sectionLookup.Battery?.Charging].filter(Boolean).join(" · "),
      ),
      icon: BatteryCharging,
    },
    {
      label: "Design",
      value: summarizeValue(
        [sectionLookup.Body?.Dimensions, sectionLookup.Body?.Weight].filter(Boolean).join(" · "),
      ),
      icon: Ruler,
    },
    {
      label: "Connectivity",
      value: summarizeValue(
        [sectionLookup.Comms?.WLAN || sectionLookup.Comms?.WiFi, sectionLookup.Comms?.Bluetooth, sectionLookup.Comms?.USB].filter(Boolean).join(" · "),
      ),
      icon: Gauge,
    },
  ].filter((entry) => entry.value !== "-");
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
      <div className="surface-panel overflow-hidden">
        <div className="border-b border-research-border px-4 py-4 sm:px-6">
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/devices", label: categoryLabel }, { href: `/brands/${device.brand.slug}`, label: device.brand.name }, { href: `/devices/${device.slug}`, label: pageName }]} />
        </div>

        <section className="border-b border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.56),rgba(255,255,255,0.08))] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="grid gap-8 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
            <ImageGallery images={device.images} name={pageName} />

            <div className="space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-research-textMuted">
                  <span>{device.releaseDate ? device.releaseDate.getUTCFullYear() : "Recent"}</span>
                  <span className="h-1 w-1 rounded-full bg-research-borderStrong" />
                  <span>{categoryLabel}</span>
                  <span className="h-1 w-1 rounded-full bg-research-borderStrong" />
                  <span>{device.brand.name}</span>
                </div>

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_200px]">
                  <div>
                    <h1 className="font-display text-4xl font-semibold tracking-tight text-research-text md:text-[3rem]">{pageName}</h1>
                    <p className="mt-3 max-w-3xl text-sm leading-7 text-research-textMuted">{pageDescription}</p>
                  </div>
                  <div className="surface-elevated flex flex-col justify-between p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-3xl font-semibold leading-none text-research-text">{score}</p>
                        <p className="mt-1 text-[10px] font-black uppercase tracking-[0.18em] text-primary">Very good</p>
                      </div>
                      <Star className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-xs text-research-textMuted">{approvedReviewCount} user reviews</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <AddToCompareButton deviceId={device.id} />
                  <Link href="#reviews" className="inline-flex items-center gap-2 rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">
                    <MessageSquare className="h-4 w-4" />
                    Read reviews
                  </Link>
                  <Link href="#related-news" className="inline-flex items-center gap-2 rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">
                    <Newspaper className="h-4 w-4" />
                    Related news
                  </Link>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {heroMetrics.map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div key={fact.label} className="surface-elevated px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-research-textMuted">{fact.label}</p>
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <p className="mt-2 text-sm font-semibold leading-relaxed text-research-text">{fact.value}</p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-5 border-b border-research-border/80 pb-1">
                <a href="#overview" className="border-b-2 border-primary pb-3 text-sm font-semibold text-primary">Overview</a>
                <a href="#full-specs" className="border-b-2 border-transparent pb-3 text-sm font-semibold text-research-textMuted transition hover:text-primary">Full specs</a>
                <a href="#reviews" className="border-b-2 border-transparent pb-3 text-sm font-semibold text-research-textMuted transition hover:text-primary">Reviews ({approvedReviewCount})</a>
                <Link href="/compare" className="border-b-2 border-transparent pb-3 text-sm font-semibold text-research-textMuted transition hover:text-primary">Compare</Link>
              </div>
            </div>
          </div>
        </section>

        <div id="overview" className="grid gap-6 px-4 py-6 sm:px-6 xl:grid-cols-[minmax(0,1fr)_320px] lg:px-8 lg:py-8">
          <div className="space-y-6">
            <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_250px]">
              <div className="surface-elevated p-5">
                <div className="flex items-start justify-between gap-4 border-b border-research-border pb-4">
                  <div>
                    <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">Overview</h2>
                    <p className="mt-1 text-sm text-research-textMuted">Refined from the full spec archive into a cleaner device snapshot.</p>
                  </div>
                  <div className="rounded-full border border-primary/20 bg-research-highlightSoft/70 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-primary">
                    {categoryLabel}
                  </div>
                </div>
                <div className="mt-5 grid gap-3">
                  {overviewSpecs.length > 0 ? (
                    overviewSpecs.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.label} className="grid gap-3 rounded-[1.25rem] border border-research-border bg-research-muted/35 px-4 py-4 sm:grid-cols-[56px_minmax(0,1fr)] sm:items-center">
                          <div className="flex h-12 w-12 items-center justify-center rounded-[1rem] border border-primary/20 bg-white/80 text-primary shadow-[0_12px_30px_rgba(47,112,227,0.1)]">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-research-textMuted">{item.label}</p>
                            <p className="mt-1 text-sm font-medium leading-relaxed text-research-text">{item.value}</p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-sm text-research-textMuted">Overview highlights are not available yet.</p>
                  )}
                </div>
              </div>

              <div className="surface-muted p-5">
                <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">Device facts</h2>
                <div className="mt-4 space-y-3">
                  {quickFacts.map((fact) => (
                    <div key={fact.label} className="flex items-start justify-between gap-3 border-b border-research-border pb-3 last:border-0 last:pb-0">
                      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-research-textMuted">{fact.label}</span>
                      <span className="text-right text-sm font-semibold text-research-text">{fact.value}</span>
                    </div>
                  ))}
                </div>
                {device.specialFeatures.length > 0 ? (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {device.specialFeatures.slice(0, 8).map((feature) => (
                      <span key={feature} className="inline-flex items-center gap-1 rounded-full border border-research-border bg-white/70 px-3 py-1 text-[11px] font-semibold text-research-text">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        {feature}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>

            <section id="full-specs" className="overflow-hidden rounded-[1.6rem] border border-research-border bg-research-elevated shadow-card">
              <div className="border-b border-research-border bg-research-muted/65 px-4 py-4">
                <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">Full specifications</h2>
              </div>
              <div className="p-3 md:p-4">
                {sectionsToRender.length > 0 ? (
                  sectionsToRender.map((section) => <SpecsTable key={section.name} title={section.name} specs={section.specs} rows={section.rows} />)
                ) : (
                  <p className="p-4 text-sm text-research-textMuted">No specification sections available yet.</p>
                )}
              </div>
            </section>
          </div>

          <aside className="space-y-5">
            <div className="surface-muted p-5 xl:sticky xl:top-24">
              <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">User score</h2>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-4xl font-semibold tracking-tight text-research-text">{score}</p>
                  <p className="mt-1 text-xs text-research-textMuted">Based on {approvedReviewCount} reviews</p>
                </div>
                <div className="rounded-full border border-primary/25 bg-research-highlightSoft/75 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-primary">
                  Very good
                </div>
              </div>
              <div className="mt-5 space-y-2.5">
                {scoreDistribution.map((row) => (
                  <div key={row.value} className="grid grid-cols-[16px_minmax(0,1fr)_24px] items-center gap-2">
                    <span className="text-xs font-semibold text-research-textMuted">{row.value}</span>
                    <div className="h-1.5 overflow-hidden rounded-full bg-research-border">
                      <div className="h-full rounded-full bg-primary" style={{ width: row.width }} />
                    </div>
                    <span className="text-right text-xs font-medium text-research-textMuted">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-elevated p-5">
              <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">Popular comparisons</h2>
              <div className="mt-4 space-y-3">
                {comparisonLinks.length > 0 ? (
                  comparisonLinks.map((item) => (
                    <Link key={item.href} href={item.href} className="flex items-center justify-between gap-3 rounded-[1rem] border border-research-border bg-research-muted/35 px-3 py-3 text-sm transition hover:border-primary/25 hover:bg-white/70">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-research-text">{item.label}</p>
                        <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-research-textMuted">{item.meta ? item.meta : "Compare now"}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-primary" />
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-research-textMuted">More same-brand comparisons will appear here as the archive grows.</p>
                )}
              </div>
            </div>

            <div id="related-news" className="surface-elevated p-5">
              <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">In the news</h2>
              <div className="mt-4 space-y-3">
                {relatedArticles.length > 0 ? (
                  relatedArticles.map((article) => (
                    <Link key={article.id} href={`/news/${article.slug}`} className="block rounded-[1rem] border border-research-border bg-research-muted/35 px-3 py-3 text-sm transition hover:border-primary/25 hover:bg-white/70">
                      <p className="font-semibold leading-relaxed text-research-text">{article.title}</p>
                      <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-research-textMuted">{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</p>
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-research-textMuted">No related articles yet.</p>
                )}
              </div>
            </div>

            <div className="surface-elevated p-5">
              <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">Spec index</h2>
              <div className="mt-4 grid gap-2">
                {sectionLinks.map((section, index) => (
                  <a key={section.name} href={section.href} className="flex items-center justify-between rounded-[1rem] border border-transparent bg-research-muted/35 px-3 py-2.5 text-sm font-semibold text-research-text transition hover:border-primary/25 hover:bg-white/70 hover:text-primary">
                    <span>{section.name}</span>
                    <span className="text-[10px] font-black uppercase tracking-[0.14em] text-research-textMuted">{String(index + 1).padStart(2, "0")}</span>
                  </a>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
      <section id="reviews" className="space-y-3">
        <h2 className="section-title text-research-text">User Reviews</h2>
        <ReviewForm deviceId={device.id} />
        <ReviewList reviews={device.reviews.map((r) => ({ ...r, user: { name: "User" } }))} />
      </section>
    </div>
  );
}


