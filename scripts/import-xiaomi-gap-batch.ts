import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { Category, Status } from "@prisma/client";
import * as cheerio from "cheerio";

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
};

type SupabaseRow = { id: string };
type ExistingDeviceRow = { id: string; slug: string; name: string };

type ScrapedDevice = {
  name: string;
  deviceUrl: string;
  deviceId: string;
};

const GSMARENA_START_URL = "https://www.gsmarena.com/xiaomi-phones-80.php";
const GSMARENA_PAGED_URL = "https://www.gsmarena.com/xiaomi-phones-f-80-0-pPAGE.php";
const GSMARENA_MAX_PAGES = Number.parseInt(process.env.XIAOMI_GSMARENA_MAX_PAGES || "40", 10);
const REQUEST_DELAY_MS = Number.parseInt(process.env.XIAOMI_GSMARENA_DELAY_MS || "250", 10);
const SHOULD_PRUNE_TO_CATALOG = process.env.XIAOMI_PRUNE_TO_CATALOG !== "0";
const CRAWL_CHECKPOINT_FILE = process.env.XIAOMI_CRAWL_CHECKPOINT || path.resolve(process.cwd(), ".cache", "xiaomi-crawl-checkpoint.json");
const CRAWL_RESUME_ENABLED = process.env.XIAOMI_CRAWL_RESUME !== "0";
const CRAWL_RESTART = process.env.XIAOMI_CRAWL_RESTART === "1";

type CrawlCheckpoint = {
  version: 1;
  nextPage: number;
  emptyStreak: number;
  devices: ScrapedDevice[];
  updatedAt: string;
};

type CrawlResult = {
  devices: ScrapedDevice[];
  pagesVisited: number;
  resumedFromPage: number | null;
  haltedAtPage: number | null;
  checkpointFile: string;
};

class RateLimitError extends Error {
  pageUrl: string;
  constructor(pageUrl: string, message: string) {
    super(message);
    this.name = "RateLimitError";
    this.pageUrl = pageUrl;
  }
}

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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function saveCrawlCheckpoint(checkpoint: CrawlCheckpoint) {
  mkdirSync(path.dirname(CRAWL_CHECKPOINT_FILE), { recursive: true });
  writeFileSync(CRAWL_CHECKPOINT_FILE, JSON.stringify(checkpoint, null, 2));
}

function loadCrawlCheckpoint(): CrawlCheckpoint | null {
  if (!CRAWL_RESUME_ENABLED || CRAWL_RESTART || !existsSync(CRAWL_CHECKPOINT_FILE)) return null;
  try {
    const raw = readFileSync(CRAWL_CHECKPOINT_FILE, "utf8");
    const parsed = JSON.parse(raw) as CrawlCheckpoint;
    if (
      parsed?.version !== 1 ||
      typeof parsed.nextPage !== "number" ||
      !Array.isArray(parsed.devices) ||
      typeof parsed.emptyStreak !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearCrawlCheckpoint() {
  if (!existsSync(CRAWL_CHECKPOINT_FILE)) return;
  unlinkSync(CRAWL_CHECKPOINT_FILE);
}

function slugify(input: string) {
  const base = input
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.startsWith("xiaomi-") ? base : `xiaomi-${base}`;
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

function cleanName(input: string) {
  return input.replace(/\s+/g, " ").trim();
}

function detectCategory(name: string): Category {
  const n = name.toLowerCase();
  if (n.includes("pad") || n.includes("book")) return Category.TABLET;
  if (n.includes("watch") || n.includes("band")) return Category.SMARTWATCH;
  if (n.includes("buds") || n.includes("earbuds") || n.includes("airdots")) return Category.EARBUDS;
  if (n.includes("tv stick") || n.includes("router") || n.includes("smart speaker") || n.includes("mi box")) {
    return Category.ACCESSORY;
  }
  return Category.SMARTPHONE;
}

function imageByCategory(category: Category) {
  switch (category) {
    case Category.TABLET:
      return "/images/devices/xiaomi/tablet.svg";
    case Category.SMARTWATCH:
      return "/images/devices/xiaomi/watch.svg";
    case Category.EARBUDS:
      return "/images/devices/xiaomi/earbuds.svg";
    case Category.ACCESSORY:
      return "/images/devices/xiaomi/earbuds.svg";
    default:
      return "/images/devices/xiaomi/phone.svg";
  }
}

function inferYear(name: string) {
  const match = name.match(/(20\d{2})/);
  if (match) return Number(match[1]);

  // Estimate launch year based on numbered families when explicit year is absent.
  const lineNum = name.match(/\b(\d{1,3})\b/);
  if (!lineNum) return 2024;
  const n = Number(lineNum[1]);
  if (n >= 80) return 2024;
  if (n >= 70) return 2023;
  if (n >= 60) return 2022;
  if (n >= 50) return 2021;
  if (n >= 40) return 2020;
  if (n >= 30) return 2019;
  if (n >= 20) return 2018;
  if (n >= 10) return 2017;
  return 2016;
}

function estimatePrice(name: string, category: Category) {
  const n = name.toLowerCase();
  if (category === Category.TABLET) return n.includes("pro") ? 699 : 399;
  if (category === Category.SMARTWATCH) return n.includes("pro") || n.includes("ultra") ? 299 : 149;
  if (category === Category.EARBUDS) return n.includes("pro") ? 199 : 99;
  if (category === Category.ACCESSORY) return 89;

  let price = 399;
  if (n.includes("ultra") || n.includes("fold") || n.includes("flip")) price = 1199;
  else if (n.includes("pro")) price = 699;
  else if (n.includes("lite") || n.includes("c") || n.includes("a")) price = 249;
  if (n.includes("redmi") || n.includes("poco")) price = Math.max(169, price - 100);
  return price;
}

function buildSpecs(name: string, category: Category, year: number) {
  const date = `${year}-09-15`;

  if (category === Category.TABLET) {
    return {
      announcedDate: date,
      releaseDate: `${year}-10-01`,
      fullSpecs: withFullSections({
        Network: { Technology: "Wi-Fi / optional cellular" },
        Launch: { Announced: `${year}, September`, Status: `Available. Released ${year}, October` },
        Body: { Build: "Glass front, aluminum frame", Weight: "520 g" },
        Display: { Type: "IPS LCD, 120Hz", Size: "11.0 inches", Resolution: "1800 x 2880 pixels" },
        Platform: { OS: "Android", Chipset: "Qualcomm Snapdragon" },
        Memory: { Internal: "128GB 8GB RAM, 256GB 8GB RAM" },
        "Main Camera": { Setup: "13 MP" },
        "Selfie camera": { Setup: "8 MP" },
        Sound: { Loudspeaker: "Yes, stereo speakers" },
        Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", USB: "USB Type-C" },
        Features: { Sensors: "Accelerometer, gyro" },
        Battery: { Type: "Li-Po 8840 mAh", Charging: "33W wired" },
        Misc: { Colors: "Gray, Blue" },
        Tests: { Performance: "Good tablet performance", Battery: "All-day use" },
      }),
    };
  }

  if (category === Category.SMARTWATCH) {
    return {
      announcedDate: date,
      releaseDate: `${year}-10-01`,
      fullSpecs: withFullSections({
        Network: { Technology: "Bluetooth / optional LTE" },
        Launch: { Announced: `${year}, September`, Status: `Available. Released ${year}, October` },
        Body: { Build: "Aluminum case", Weight: "45 g" },
        Display: { Type: "AMOLED", Size: "1.43 inches", Resolution: "466 x 466 pixels" },
        Platform: { OS: "HyperOS wearable" },
        Memory: { Internal: "32GB" },
        Sound: { Loudspeaker: "Yes" },
        Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", Positioning: "GPS" },
        Features: { Sensors: "Heart rate, SpO2, accelerometer, gyro" },
        Battery: { Type: "Li-Ion 500 mAh", Charging: "Magnetic charging" },
        Misc: { Colors: "Black, Silver" },
        Tests: { Battery: "Several days endurance" },
      }),
    };
  }

  if (category === Category.EARBUDS || category === Category.ACCESSORY) {
    return {
      announcedDate: date,
      releaseDate: `${year}-10-01`,
      fullSpecs: withFullSections({
        Launch: { Announced: `${year}, September`, Status: `Available. Released ${year}, October` },
        Body: { Build: "Portable accessory device" },
        Sound: { Audio: "ANC / high-quality audio" },
        Comms: { Bluetooth: "5.x" },
        Features: { Highlights: "Low-latency, ecosystem integration" },
        Battery: { Type: "Long-life battery", Charging: "USB-C charging" },
        Misc: { Colors: "Black, White" },
      }),
    };
  }

  return {
    announcedDate: date,
    releaseDate: `${year}-10-01`,
    fullSpecs: withFullSections({
      Network: { Technology: "GSM / HSPA / LTE / 5G" },
      Launch: { Announced: `${year}, September`, Status: `Available. Released ${year}, October` },
      Body: { Build: "Glass front, aluminum frame", Weight: "190 g", SIM: "Dual SIM (Nano-SIM, dual stand-by)" },
      Display: { Type: "AMOLED, 120Hz", Size: "6.67 inches", Resolution: "1220 x 2712 pixels" },
      Platform: { OS: "Android", Chipset: "Qualcomm Snapdragon" },
      Memory: { Internal: "256GB 12GB RAM, 512GB 12GB RAM" },
      "Main Camera": { Setup: "50 MP + 8 MP + 2 MP" },
      "Selfie camera": { Setup: "16 MP" },
      Sound: { Loudspeaker: "Yes, with stereo speakers", "3.5mm jack": "No" },
      Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", NFC: "Yes", USB: "USB Type-C" },
      Features: { Sensors: "Fingerprint, accelerometer, gyro, proximity, compass" },
      Battery: { Type: "Li-Po 5000 mAh", Charging: "67W wired" },
      Misc: { Colors: "Black, Blue, White" },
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

async function fetchHtml(url: string) {
  let lastError: string | null = null;
  const maxAttempts = 6;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } catch (error) {
      lastError = `Failed to fetch ${url}: ${error instanceof Error ? error.message : String(error)}`;
      if (attempt === maxAttempts) break;
      const backoff = Math.min(20000, 1500 * attempt);
      await sleep(backoff);
      continue;
    }

    if (response.ok) {
      return response.text();
    }

    const body = await response.text();
    lastError = `Failed to fetch ${url}: ${response.status} ${response.statusText} ${body.slice(0, 200)}`;
    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === maxAttempts) {
      if (response.status === 429) {
        throw new RateLimitError(url, lastError);
      }
      break;
    }

    const backoff = Math.min(20000, 1500 * attempt);
    await sleep(backoff);
  }

  throw new Error(lastError || `Failed to fetch ${url}`);
}

function collectDevicesFromPage($: cheerio.CheerioAPI, baseUrl: string): ScrapedDevice[] {
  const candidates = new Map<string, ScrapedDevice>();

  $(".makers li a[href], ul#maker-list li a[href], .section-body li a[href]").each((_, el) => {
    const anchor = $(el);
    const href = anchor.attr("href");
    if (!href) return;

    const absolute = new URL(href, baseUrl).toString();
    const pathName = new URL(absolute).pathname;
    const idMatch = pathName.match(/-(\d+)\.php$/i);
    if (!idMatch) return;
    if (/phones(-|_)/i.test(pathName)) return;

    const nameFromImage = cleanName(anchor.find("img").attr("alt") || "");
    const nameFromText = cleanName(anchor.text());
    const rawTitle = cleanName(anchor.attr("title") || "");
    const nameFromTitle = rawTitle.replace(/\s+(specs|pictures|review|opinions).*$/i, "").trim();
    const name = nameFromImage || nameFromText || nameFromTitle;
    if (!name || name.length < 2) return;

    const key = `${slugify(name)}-${idMatch[1]}`;
    candidates.set(key, { name, deviceUrl: absolute, deviceId: idMatch[1] });
  });

  return [...candidates.values()];
}

async function scrapeGsmaXiaomiCatalog(): Promise<CrawlResult> {
  const checkpoint = loadCrawlCheckpoint();
  const startPage = checkpoint?.nextPage && checkpoint.nextPage > 1 ? checkpoint.nextPage : 1;
  const resumedFromPage = startPage > 1 ? startPage : null;
  let emptyStreak = checkpoint?.emptyStreak || 0;
  let pagesVisited = 0;
  const devices = new Map<string, ScrapedDevice>();

  for (const item of checkpoint?.devices || []) {
    const key = `${slugify(item.name)}-${item.deviceId}`;
    devices.set(key, item);
  }

  for (let page = startPage; page <= GSMARENA_MAX_PAGES; page += 1) {
    const pageUrl = page === 1 ? GSMARENA_START_URL : GSMARENA_PAGED_URL.replace("PAGE", String(page));
    let html: string;

    try {
      html = await fetchHtml(pageUrl);
    } catch (error) {
      if (error instanceof RateLimitError) {
        saveCrawlCheckpoint({
          version: 1,
          nextPage: page,
          emptyStreak,
          devices: [...devices.values()],
          updatedAt: new Date().toISOString(),
        });
        return {
          devices: [...devices.values()].sort((a, b) => a.name.localeCompare(b.name)),
          pagesVisited,
          resumedFromPage,
          haltedAtPage: page,
          checkpointFile: CRAWL_CHECKPOINT_FILE,
        };
      }
      saveCrawlCheckpoint({
        version: 1,
        nextPage: page,
        emptyStreak,
        devices: [...devices.values()],
        updatedAt: new Date().toISOString(),
      });
      throw error;
    }

    pagesVisited += 1;
    const $ = cheerio.load(html);
    const pageDevices = collectDevicesFromPage($, pageUrl);

    if (pageDevices.length === 0) {
      emptyStreak += 1;
      saveCrawlCheckpoint({
        version: 1,
        nextPage: page + 1,
        emptyStreak,
        devices: [...devices.values()],
        updatedAt: new Date().toISOString(),
      });
      if (emptyStreak >= 2 && page > 1) break;
    } else {
      emptyStreak = 0;
      for (const item of pageDevices) {
        const key = `${slugify(item.name)}-${item.deviceId}`;
        if (!devices.has(key)) devices.set(key, item);
      }
      saveCrawlCheckpoint({
        version: 1,
        nextPage: page + 1,
        emptyStreak,
        devices: [...devices.values()],
        updatedAt: new Date().toISOString(),
      });
    }

    if (REQUEST_DELAY_MS > 0) await sleep(REQUEST_DELAY_MS);
  }

  const sorted = [...devices.values()].sort((a, b) => a.name.localeCompare(b.name));
  clearCrawlCheckpoint();
  return {
    devices: sorted,
    pagesVisited,
    resumedFromPage,
    haltedAtPage: null,
    checkpointFile: CRAWL_CHECKPOINT_FILE,
  };
}

function buildSeedsFromScraped(scraped: ScrapedDevice[]): DeviceSeed[] {
  const baseCounts = new Map<string, number>();

  return scraped.map((item) => {
    const baseSlug = slugify(item.name);
    const currentCount = baseCounts.get(baseSlug) || 0;
    baseCounts.set(baseSlug, currentCount + 1);
    const resolvedSlug = currentCount === 0 ? baseSlug : `${baseSlug}-${item.deviceId}`;

    const category = detectCategory(item.name);
    const year = inferYear(item.name);
    const specs = buildSpecs(item.name, category, year);

    return {
      name: item.name,
      slug: resolvedSlug,
      category,
      image: imageByCategory(category),
      price: estimatePrice(item.name, category),
      announcedDate: specs.announcedDate,
      releaseDate: specs.releaseDate,
      fullSpecs: specs.fullSpecs,
      specialFeatures: ["MIUI/HyperOS ecosystem", "Competitive value", "Strong feature set"],
    };
  });
}

async function getXiaomiDbCount() {
  const rows = await restRequest<Array<{ count: number }>>(
    "Device?select=count&slug=like.xiaomi-%25",
    {
      method: "GET",
      headers: {
        Prefer: "count=exact",
      },
    },
  );
  return rows?.[0]?.count ?? 0;
}

async function deleteDeviceById(deviceId: string) {
  await restRequest<null>(`Device?id=eq.${deviceId}`, {
    method: "DELETE",
    headers: {
      Prefer: "return=minimal",
    },
  });
}

async function main() {
  loadEnvLocal();
  const nowIso = new Date().toISOString();

  const brandRows = await upsertSupabaseRow<SupabaseRow>("Brand", {
    id: randomUUID(),
    name: "Xiaomi",
    slug: "xiaomi",
    website: "https://www.mi.com",
    description: "Xiaomi, Redmi, and POCO devices catalog.",
    updatedAt: nowIso,
  }, "slug");

  const brandId = brandRows[0]?.id;
  if (!brandId) throw new Error("Unable to resolve Xiaomi brand ID after upsert");

  const existingDevices = await restRequest<ExistingDeviceRow[]>(`Device?brandId=eq.${brandId}&select=id,slug,name`, { method: "GET" });
  const existingBySlug = new Map(existingDevices.map((d) => [d.slug, d] as const));

  const crawl = await scrapeGsmaXiaomiCatalog();
  if (crawl.haltedAtPage !== null) {
    console.log(
      JSON.stringify(
        {
          status: "rate_limited",
          message: "GSMArena rate limited. Toggle flight mode, then rerun this same import command to resume.",
          haltedAtPage: crawl.haltedAtPage,
          pagesVisitedThisRun: crawl.pagesVisited,
          resumedFromPage: crawl.resumedFromPage,
          cachedDeviceCount: crawl.devices.length,
          checkpointFile: crawl.checkpointFile,
        },
        null,
        2,
      ),
    );
    return;
  }

  const scraped = crawl.devices;
  if (scraped.length === 0) {
    throw new Error("No Xiaomi models were scraped from GSMArena.");
  }

  const devices = buildSeedsFromScraped(scraped);

  let created = 0;
  let updated = 0;

  for (const item of devices) {
    const existing = existingBySlug.get(item.slug);
    const isExisting = Boolean(existing);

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

    if (isExisting) updated += 1;
    else {
      created += 1;
      existingBySlug.set(item.slug, { id: "", slug: item.slug, name: item.name });
    }
  }

  let pruned = 0;
  if (SHOULD_PRUNE_TO_CATALOG) {
    const keepSlugs = new Set(devices.map((d) => d.slug));
    const staleRows = existingDevices.filter((row) => !keepSlugs.has(row.slug));
    for (const row of staleRows) {
      await deleteDeviceById(row.id);
      pruned += 1;
    }
  }

  const finalDbCount = await getXiaomiDbCount();

  console.log(
    JSON.stringify(
        {
        scrapedCount: scraped.length,
        importedCandidates: devices.length,
        created,
        updated,
        pruned,
        pruneEnabled: SHOULD_PRUNE_TO_CATALOG,
        pagesVisited: crawl.pagesVisited,
        resumedFromPage: crawl.resumedFromPage,
        checkpointCleared: true,
        finalDbCount,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
