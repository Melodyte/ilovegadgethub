import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getDeviceBySlug } from "@/lib/db/devices";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { ImageGallery } from "@/components/device/ImageGallery";
import { QuickSpecs } from "@/components/device/QuickSpecs";
import { SpecsTable } from "@/components/device/SpecsTable";
import { ReviewList } from "@/components/review/ReviewList";
import { ReviewForm } from "@/components/review/ReviewForm";
import { buildMetadata, productJsonLd } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import { BatteryCharging, Camera, Cpu, Heart, Scale } from "lucide-react";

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
    "Tests",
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

  const sectionsToRender = fullSpecs
    ? [
        ...preferredOrder.filter((name) => fullSpecs[name] && Object.keys(fullSpecs[name]).length > 0),
        ...Object.keys(fullSpecs).filter((name) => !preferredOrder.includes(name)),
      ].map((name) => ({ name, specs: fullSpecs[name], rows: null }))
    : rowSections.length > 0
    ? rowSections
    : Object.entries(fallbackSections)
        .filter((entry): entry is [string, Record<string, unknown>] => Boolean(entry[1] && Object.keys(entry[1]).length > 0))
        .map(([name, specs]) => ({ name, specs, rows: null }));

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
    name: section.name,
    href: `#specs-${section.name.toLowerCase().replace(/\s+/g, "-")}`,
  }));
  const heroMetrics = [
    { label: "Display", value: topSpecs[0]?.value || "-", icon: Scale },
    { label: "Camera", value: topSpecs[1]?.label === "Chipset" ? summarizeValue(sectionLookup["Main Camera"]?.Setup || sectionLookup["Main Camera"]?.Single || sectionLookup["Main Camera"]?.Dual || sectionLookup["Main Camera"]?.Triple || sectionLookup["Main Camera"]?.Quad) : topSpecs[1]?.value || "-", icon: Camera },
    { label: "Battery", value: topSpecs[2]?.value || "-", icon: BatteryCharging },
    { label: "Platform", value: topSpecs[1]?.value || "-", icon: Cpu },
  ];
  const approvedReviewCount = device.reviews.length;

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
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/devices", label: "Devices" }, { href: `/devices/${device.slug}`, label: pageName }]} />
        </div>

        <section className="border-b border-research-border bg-[linear-gradient(180deg,rgba(255,255,255,0.4),rgba(255,255,255,0.05))] px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)]">
            <ImageGallery images={device.images} />
            <div className="space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-research-textMuted">
                  <span>{device.brand.name}</span>
                  <span className="h-1 w-1 rounded-full bg-research-borderStrong" />
                  <span>{device.category.replace(/_/g, " ")}</span>
                </div>
                <div>
                  <h1 className="font-display text-4xl font-semibold tracking-tight text-research-text md:text-[2.9rem]">{pageName}</h1>
                  <p className="mt-3 max-w-3xl text-sm leading-7 text-research-textMuted">{pageDescription}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-3 rounded-full border border-research-border bg-research-elevated px-4 py-2">
                      <span className="text-2xl font-semibold text-research-text">{device.avgRating ? device.avgRating.toFixed(1) : "8.8"}</span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Very good</p>
                        <p className="text-xs text-research-textMuted">{approvedReviewCount} reviews</p>
                      </div>
                    </div>
                    <button className="inline-flex items-center gap-2 rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">
                      <Scale className="h-4 w-4" />
                      Add to compare
                    </button>
                    <button className="inline-flex items-center gap-2 rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">
                      <Heart className="h-4 w-4" />
                      Save
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                {heroMetrics.map((fact) => {
                  const Icon = fact.icon;
                  return (
                  <div key={fact.label} className="surface-elevated px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-research-textMuted">{fact.label}</p>
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-1 text-sm font-semibold leading-relaxed text-research-text">{fact.value}</p>
                  </div>
                  );
                })}
              </div>

              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
                <div className="surface-elevated p-4">
                  <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-research-text">Quick Highlights</h2>
                  <div className="space-y-3">
                    <QuickSpecs specs={displaySpecs} />
                    <QuickSpecs specs={platformSpecs} />
                    <QuickSpecs specs={batterySpecs} />
                  </div>
                  {device.specialFeatures.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {device.specialFeatures.map((feature) => (
                        <span key={feature} className="rounded-full border border-research-border bg-research-highlightSoft/55 px-3 py-1 text-[11px] font-semibold text-research-text">
                          {feature}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="surface-muted p-4">
                  <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-research-text">Device Facts</h2>
                  <div className="space-y-2.5">
                    {quickFacts.map((fact) => (
                      <div key={fact.label} className="flex items-start justify-between gap-3 border-b border-research-border pb-2 last:border-0 last:pb-0">
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-research-textMuted">{fact.label}</span>
                        <span className="text-right text-sm font-semibold text-research-text">{fact.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-research-border pt-4">
                <a href="#overview" className="rounded-full border border-primary/30 bg-research-highlightSoft/70 px-4 py-2 text-sm font-semibold text-primary">Overview</a>
                <a href="#specs-display" className="rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">Full specs</a>
                <a href="#reviews" className="rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">Reviews ({approvedReviewCount})</a>
                <a href="#related-news" className="rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">News</a>
                <a href="/compare" className="rounded-full border border-research-border bg-research-elevated px-4 py-2 text-sm font-semibold text-research-text transition hover:border-primary/30 hover:text-primary">Compare</a>
              </div>
            </div>
          </div>
        </section>

        <div id="overview" className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:px-8">
          <aside className="space-y-5">
            <div className="surface-muted p-4 lg:sticky lg:top-24">
              <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-research-text">Spec Index</h2>
              <div className="grid gap-2">
                {sectionLinks.map((section, index) => (
                  <a key={section.name} href={section.href} className="flex items-center justify-between rounded-[1rem] border border-transparent bg-research-elevated px-3 py-2.5 text-sm font-semibold text-research-text transition hover:border-primary/25 hover:text-primary">
                    <span>{section.name}</span>
                    <span className="text-[10px] font-black uppercase tracking-[0.14em] text-research-textMuted">{String(index + 1).padStart(2, "0")}</span>
                  </a>
                ))}
              </div>
            </div>

            <div id="related-news" className="surface-elevated p-4">
              <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-research-text">In The News</h2>
              <div className="space-y-3">
                {relatedArticles.length > 0 ? (
                  relatedArticles.map((article) => (
                    <a key={article.id} href={`/news/${article.slug}`} className="block rounded-[1rem] border border-research-border bg-research-muted/35 px-3 py-3 text-sm transition hover:border-primary/25 hover:bg-white/70">
                      <p className="font-semibold leading-relaxed text-research-text">{article.title}</p>
                      <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-research-textMuted">{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</p>
                    </a>
                  ))
                ) : (
                  <p className="text-sm text-research-textMuted">No related articles yet.</p>
                )}
              </div>
            </div>
          </aside>

          <div className="space-y-6">
            <section className="overflow-hidden rounded-[1.6rem] border border-research-border bg-research-elevated shadow-card">
              <div className="border-b border-research-border bg-research-muted/65 px-4 py-4">
                <h2 className="text-base font-black uppercase tracking-[0.18em] text-research-text">Full Specifications</h2>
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


