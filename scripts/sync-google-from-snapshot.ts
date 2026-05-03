import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { Category, Status } from "@prisma/client";

type SnapshotDevice = {
  name: string;
  slugBase: string;
  gsmaId: string;
  deviceUrl: string;
  sourcePage: number;
};

type SnapshotManifest = {
  generatedAt: string;
  source: string;
  resumedFromPage: number | null;
  pagesSaved: number;
  deviceCount: number;
  devices: SnapshotDevice[];
};

type DeviceSeed = {
  name: string;
  slug: string;
  category: Category;
  image: string;
  price: number;
  announcedDate: string;
  releaseDate: string;
  fullSpecs: Record<string, Record<string, string>>;
  specialFeatures: string[];
  sourceUrl: string;
};

type SupabaseRow = { id: string };
type ExistingDeviceRow = { id: string; slug: string; name: string };

const MANIFEST_FILE = process.env.GOOGLE_MANIFEST_FILE || path.resolve(process.cwd(), ".cache", "gsmarena", "google", "google-device-manifest.json");
const REPORT_FILE = path.resolve(process.cwd(), ".cache", "gsmarena", "google", "google-sync-report.json");
const SHOULD_PRUNE = process.env.GOOGLE_PRUNE_TO_CATALOG !== "0";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim().replace(/^"|"$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

function withFullSections(input: Record<string, Record<string, string>>) {
  const sections = [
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
  const result: Record<string, Record<string, string>> = {};
  for (const section of sections) result[section] = input[section] || {};
  for (const [k, v] of Object.entries(input)) if (!result[k]) result[k] = v;
  return result;
}

function detectCategory(name: string): Category {
  const n = name.toLowerCase();
  if (n.includes("tablet") || n.includes("tab") || n.includes("pixel c")) return Category.TABLET;
  if (n.includes("watch")) return Category.SMARTWATCH;
  if (n.includes("buds") || n.includes("earbuds")) return Category.EARBUDS;
  return Category.SMARTPHONE;
}

function imageByCategory(category: Category) {
  switch (category) {
    case Category.TABLET:
      return "/images/devices/google/tablet.svg";
    default:
      return "/images/devices/google/phone.svg";
  }
}

function inferYear(name: string) {
  const match = name.match(/(20\d{2})/);
  if (match) return Number(match[1]);
  const pixelNum = name.toLowerCase().match(/pixel\s+(\d+)/);
  if (pixelNum) {
    const n = Number(pixelNum[1]);
    if (n >= 9) return 2024;
    if (n >= 8) return 2023;
    if (n >= 7) return 2022;
    if (n >= 6) return 2021;
    if (n >= 5) return 2020;
    if (n >= 4) return 2019;
    return 2018;
  }
  return 2022;
}

function estimatePrice(name: string, category: Category) {
  const n = name.toLowerCase();
  if (category === Category.TABLET) return 499;
  if (category === Category.SMARTWATCH) return 349;
  if (category === Category.EARBUDS) return n.includes("pro") ? 199 : 129;

  let price = 699;
  if (n.includes("pro") || n.includes("xl")) price = 999;
  if (n.includes("a")) price = 499;
  if (n.includes("fold")) price = 1799;
  return price;
}

function buildSpecs(name: string, category: Category, year: number) {
  const date = `${year}-10-10`;

  if (category === Category.TABLET) {
    return {
      announcedDate: date,
      releaseDate: `${year}-10-20`,
      fullSpecs: withFullSections({
        Network: { Technology: "Wi-Fi / optional cellular" },
        Launch: { Announced: `${year}, October`, Status: `Available. Released ${year}, October` },
        Body: { Build: "Glass front, aluminum frame" },
        Display: { Type: "IPS LCD", Size: "10.9 inches", Resolution: "1600 x 2560 pixels" },
        Platform: { OS: "Android", Chipset: "Google Tensor" },
        Memory: { Internal: "128GB 8GB RAM, 256GB 8GB RAM" },
        "Main Camera": { Setup: "8 MP" },
        "Selfie camera": { Setup: "8 MP" },
        Sound: { Loudspeaker: "Yes, stereo speakers" },
        Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", USB: "USB Type-C" },
        Features: { Sensors: "Accelerometer, gyro" },
        Battery: { Type: "Li-Po 7000 mAh", Charging: "30W wired" },
        Misc: { Colors: "Porcelain, Hazel" },
        Tests: { Performance: "Smooth tablet performance", Battery: "All-day use" },
      }),
    };
  }

  if (category === Category.SMARTWATCH) {
    return {
      announcedDate: date,
      releaseDate: `${year}-10-20`,
      fullSpecs: withFullSections({
        Network: { Technology: "Bluetooth / optional LTE" },
        Launch: { Announced: `${year}, October`, Status: `Available. Released ${year}, October` },
        Body: { Build: "Aluminum case" },
        Display: { Type: "AMOLED", Size: "1.3 inches", Resolution: "384 x 384 pixels" },
        Platform: { OS: "Wear OS" },
        Memory: { Internal: "32GB" },
        Sound: { Loudspeaker: "Yes" },
        Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", Positioning: "GPS" },
        Features: { Sensors: "Heart rate, accelerometer, gyro" },
        Battery: { Type: "Li-Ion 400 mAh", Charging: "Magnetic charging" },
        Misc: { Colors: "Black, Silver" },
        Tests: { Battery: "One-day to multi-day endurance" },
      }),
    };
  }

  if (category === Category.EARBUDS) {
    return {
      announcedDate: date,
      releaseDate: `${year}-10-20`,
      fullSpecs: withFullSections({
        Launch: { Announced: `${year}, October`, Status: `Available. Released ${year}, October` },
        Body: { Build: "In-ear earbuds with charging case" },
        Sound: { Audio: "ANC, transparency mode" },
        Comms: { Bluetooth: "5.x" },
        Features: { Highlights: "Google Assistant, multipoint" },
        Battery: { Type: "Long-life battery", Charging: "USB-C charging case" },
        Misc: { Colors: "Charcoal, Porcelain" },
      }),
    };
  }

  return {
    announcedDate: date,
    releaseDate: `${year}-10-20`,
    fullSpecs: withFullSections({
      Network: { Technology: "GSM / HSPA / LTE / 5G" },
      Launch: { Announced: `${year}, October`, Status: `Available. Released ${year}, October` },
      Body: { Build: "Glass front, aluminum frame", SIM: "Nano-SIM + eSIM" },
      Display: { Type: "OLED, 120Hz", Size: "6.3 inches", Resolution: "1080 x 2400 pixels" },
      Platform: { OS: "Android", Chipset: "Google Tensor" },
      Memory: { Internal: "128GB 8GB RAM, 256GB 12GB RAM" },
      "Main Camera": { Setup: "50 MP + 12 MP" },
      "Selfie camera": { Setup: "10.8 MP" },
      Sound: { Loudspeaker: "Yes, with stereo speakers", "3.5mm jack": "No" },
      Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", NFC: "Yes", USB: "USB Type-C" },
      Features: { Sensors: "Fingerprint, accelerometer, gyro, proximity, compass" },
      Battery: { Type: "Li-Ion 5000 mAh", Charging: "30W wired" },
      Misc: { Colors: "Obsidian, Porcelain" },
      Tests: { Performance: "Fast daily performance", Battery: "All-day battery life" },
    }),
  };
}

function getSupabaseConfig() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl) throw new Error("SUPABASE_URL is missing");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return { supabaseUrl: supabaseUrl.replace(/\/$/, ""), serviceRoleKey };
}

async function restRequest<T>(requestPath: string, init: RequestInit): Promise<T> {
  const { supabaseUrl, serviceRoleKey } = getSupabaseConfig();
  const response = await fetch(`${supabaseUrl}/rest/v1/${requestPath}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase request failed for ${requestPath}: ${response.status} ${response.statusText} ${text}`);
  }

  if (response.status === 204) return null as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function upsertSupabaseRow<T extends SupabaseRow>(table: string, payload: Record<string, unknown>, conflictColumn: string) {
  return restRequest<T[]>(`${table}?on_conflict=${encodeURIComponent(conflictColumn)}`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(payload),
  });
}

function buildSeeds(devices: SnapshotDevice[]): DeviceSeed[] {
  const sorted = [...devices].sort((a, b) => {
    const byName = a.name.localeCompare(b.name);
    if (byName !== 0) return byName;
    return Number(a.gsmaId) - Number(b.gsmaId);
  });

  const baseCounts = new Map<string, number>();
  return sorted.map((item) => {
    const count = baseCounts.get(item.slugBase) || 0;
    baseCounts.set(item.slugBase, count + 1);
    const slug = count === 0 ? item.slugBase : `${item.slugBase}-${item.gsmaId}`;
    const category = detectCategory(item.name);
    const year = inferYear(item.name);
    const specs = buildSpecs(item.name, category, year);
    return {
      name: item.name,
      slug,
      category,
      image: imageByCategory(category),
      price: estimatePrice(item.name, category),
      announcedDate: specs.announcedDate,
      releaseDate: specs.releaseDate,
      fullSpecs: specs.fullSpecs,
      specialFeatures: ["Google ecosystem", "Clean Android experience", "Long-term software support"],
      sourceUrl: item.deviceUrl,
    };
  });
}

async function main() {
  loadEnvLocal();

  if (!existsSync(MANIFEST_FILE)) {
    throw new Error(`Manifest file not found: ${MANIFEST_FILE}`);
  }

  const manifest = JSON.parse(readFileSync(MANIFEST_FILE, "utf8")) as SnapshotManifest;
  const seeds = buildSeeds(manifest.devices);

  const nowIso = new Date().toISOString();
  const brandRows = await upsertSupabaseRow<SupabaseRow>("Brand", {
    id: randomUUID(),
    name: "Google",
    slug: "google",
    website: "https://store.google.com",
    description: "Google Pixel devices and accessories catalog.",
    updatedAt: nowIso,
  }, "slug");

  const brandId = brandRows[0]?.id;
  if (!brandId) throw new Error("Unable to resolve Google brand ID after upsert");

  const existingDevices = await restRequest<ExistingDeviceRow[]>(`Device?brandId=eq.${brandId}&select=id,slug,name`, { method: "GET" });
  const existingBySlug = new Map(existingDevices.map((d) => [d.slug, d] as const));
  const snapshotSlugSet = new Set(seeds.map((s) => s.slug));

  const missingInDbBefore = seeds.filter((s) => !existingBySlug.has(s.slug));
  const extraInDbBefore = existingDevices.filter((d) => !snapshotSlugSet.has(d.slug));

  let created = 0;
  let updated = 0;

  for (const item of seeds) {
    const existing = existingBySlug.get(item.slug);
    await upsertSupabaseRow("Device", {
      id: existing?.id ?? randomUUID(),
      name: item.name,
      slug: item.slug,
      brandId,
      category: item.category,
      releaseDate: new Date(`${item.releaseDate}T00:00:00.000Z`).toISOString(),
      announcedDate: new Date(`${item.announcedDate}T00:00:00.000Z`).toISOString(),
      price: item.price,
      images: [item.image],
      mainImage: item.image,
      displaySpecs: item.fullSpecs.Display || {},
      performanceSpecs: item.fullSpecs.Platform || {},
      cameraSpecs: item.fullSpecs["Main Camera"] || {},
      batterySpecs: item.fullSpecs.Battery || {},
      connectivitySpecs: item.fullSpecs.Comms || {},
      designSpecs: item.fullSpecs.Body || {},
      softwareSpecs: { OS: item.fullSpecs.Platform?.OS || "Android" },
      fullSpecs: item.fullSpecs,
      specialFeatures: item.specialFeatures,
      featured: false,
      status: Status.PUBLISHED,
      metaTitle: `${item.name} - Full Specifications`,
      metaDescription: `${item.name} detailed specifications, release info, and feature breakdown.`,
      updatedAt: nowIso,
    }, "slug");

    if (existing) updated += 1;
    else created += 1;
  }

  let pruned = 0;
  if (SHOULD_PRUNE) {
    for (const row of extraInDbBefore) {
      await restRequest<null>(`Device?id=eq.${row.id}`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
      pruned += 1;
    }
  }

  const finalCountRows = await restRequest<Array<{ count: number }>>(
    "Device?select=count&slug=like.google-%25",
    { method: "GET", headers: { Prefer: "count=exact" } },
  );
  const finalDbCount = finalCountRows?.[0]?.count ?? 0;

  const report = {
    generatedAt: new Date().toISOString(),
    manifestFile: MANIFEST_FILE,
    snapshotDeviceCount: seeds.length,
    existingBeforeCount: existingDevices.length,
    missingInDbBeforeCount: missingInDbBefore.length,
    extraInDbBeforeCount: extraInDbBefore.length,
    missingInDbBeforeSample: missingInDbBefore.slice(0, 25).map((d) => ({ name: d.name, slug: d.slug })),
    extraInDbBeforeSample: extraInDbBefore.slice(0, 25).map((d) => ({ name: d.name, slug: d.slug })),
    created,
    updated,
    pruned,
    pruneEnabled: SHOULD_PRUNE,
    finalDbCount,
  };

  writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
