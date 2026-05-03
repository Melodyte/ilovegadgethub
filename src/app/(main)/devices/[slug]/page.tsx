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
      <div className="rounded-[28px] border border-slate-200/80 bg-white shadow-[0_22px_70px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-950">
        <div className="border-b border-slate-200/80 px-4 py-4 dark:border-slate-800 sm:px-6">
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/devices", label: "Devices" }, { href: `/devices/${device.slug}`, label: pageName }]} />
        </div>

        <section className="border-b border-slate-200/80 bg-[linear-gradient(180deg,rgba(248,250,252,0.96),rgba(255,255,255,0.98))] px-4 py-6 dark:border-slate-800 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.96),rgba(2,6,23,0.98))] sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)]">
            <ImageGallery images={device.images} />
            <div className="space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                  <span>{device.brand.name}</span>
                  <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <span>{device.category.replace(/_/g, " ")}</span>
                </div>
                <div>
                  <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-slate-50 md:text-[2.4rem]">{pageName}</h1>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">{pageDescription}</p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                {topSpecs.map((fact) => (
                  <div key={fact.label} className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-950">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{fact.label}</p>
                    <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-900 dark:text-slate-100">{fact.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
                  <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-slate-900 dark:text-slate-50">Quick Highlights</h2>
                  <div className="space-y-3">
                    <QuickSpecs specs={displaySpecs} />
                    <QuickSpecs specs={platformSpecs} />
                    <QuickSpecs specs={batterySpecs} />
                  </div>
                  {device.specialFeatures.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {device.specialFeatures.map((feature) => (
                        <span key={feature} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          {feature}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/85 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/55">
                  <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-slate-900 dark:text-slate-50">Device Facts</h2>
                  <div className="space-y-2.5">
                    {quickFacts.map((fact) => (
                      <div key={fact.label} className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-2 last:border-0 last:pb-0 dark:border-slate-800">
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{fact.label}</span>
                        <span className="text-right text-sm font-semibold text-slate-900 dark:text-slate-100">{fact.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:px-8">
          <aside className="space-y-5">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/50 lg:sticky lg:top-24">
              <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-slate-900 dark:text-slate-50">Spec Index</h2>
              <div className="grid gap-2">
                {sectionLinks.map((section, index) => (
                  <a key={section.name} href={section.href} className="flex items-center justify-between rounded-xl border border-transparent bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-200 hover:text-primary dark:bg-slate-950 dark:text-slate-200 dark:hover:border-slate-700">
                    <span>{section.name}</span>
                    <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">{String(index + 1).padStart(2, "0")}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
              <h2 className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-slate-900 dark:text-slate-50">In The News</h2>
              <div className="space-y-3">
                {relatedArticles.length > 0 ? (
                  relatedArticles.map((article) => (
                    <a key={article.id} href={`/news/${article.slug}`} className="block rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-3 text-sm transition hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-950">
                      <p className="font-semibold leading-relaxed">{article.title}</p>
                      <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">{article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}</p>
                    </a>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No related articles yet.</p>
                )}
              </div>
            </div>
          </aside>

          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
              <div className="border-b border-slate-200 bg-slate-50/85 px-4 py-4 dark:border-slate-800 dark:bg-slate-900/65">
                <h2 className="text-base font-black uppercase tracking-[0.18em] text-slate-950 dark:text-slate-50">Full Specifications</h2>
              </div>
              <div className="p-3 md:p-4">
                {sectionsToRender.length > 0 ? (
                  sectionsToRender.map((section) => <SpecsTable key={section.name} title={section.name} specs={section.specs} rows={section.rows} />)
                ) : (
                  <p className="p-4 text-sm text-slate-500">No specification sections available yet.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
      <section className="space-y-3"><h2 className="text-2xl font-semibold">User Reviews</h2><ReviewForm deviceId={device.id} /><ReviewList reviews={device.reviews.map((r) => ({ ...r, user: { name: "User" } }))} /></section>
    </div>
  );
}


