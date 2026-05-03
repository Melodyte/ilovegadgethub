import axios, { AxiosInstance } from "axios";
import * as cheerio from "cheerio";
import pLimit from "p-limit";
import Papa from "papaparse";
import { promises as fs } from "fs";
import { existsSync, readFileSync } from "fs";
import path from "path";
import { Category, Prisma, PrismaClient, Status } from "@prisma/client";
import { detectCategoryFromDeviceName } from "./spec-pipeline-utils";

type CliOptions = {
  mode: "gsmarena" | "csv";
  maxDevices: number;
  maxBrands: number;
  concurrency: number;
  delayMs: number;
  maxRetries: number;
  dryRun: boolean;
  resume: boolean;
  checkpointFile: string;
  brand?: string;
  startIndex: number;
  file?: string;
};

type BrandLink = {
  name: string;
  slug: string;
  href: string;
};

type DeviceLink = {
  brandName: string;
  brandSlug: string;
  name: string;
  href: string;
  gsmArenaId: string;
};

type DeviceSections = Record<string, Record<string, string>>;

type ParsedDevice = DeviceLink & {
  image: string | null;
  images: string[];
  sections: DeviceSections;
};

type CsvDeviceRow = {
  name?: string;
  brand?: string;
  slug?: string;
  image?: string;
  price?: string;
  category?: string;
};

type ImportCheckpoint = {
  brandIndex: number;
  deviceIndex: number;
  imported: number;
  failedSlugs: string[];
  updatedAt: string;
};

let prisma: PrismaClient;
const BASE_URL = "https://www.gsmarena.com";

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

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function parseNumber(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.replace(/,/g, "").match(/\d+/);
  return match ? Number(match[0]) : null;
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const cleaned = value
    .replace(/Available\.?/gi, "")
    .replace(/Released\.?/gi, "")
    .replace(/Exp\.? release\.?/gi, "")
    .trim();
  const parsed = Date.parse(cleaned);
  if (!Number.isNaN(parsed)) return new Date(parsed);

  const yearMatch = cleaned.match(/(19|20)\d{2}/);
  if (!yearMatch) return null;
  return new Date(`${yearMatch[0]}-01-01T00:00:00.000Z`);
}

function toAbsoluteUrl(href: string): string {
  if (href.startsWith("http")) return href;
  return `${BASE_URL}/${href.replace(/^\//, "")}`;
}

function parseArgs(argv: string[]): CliOptions {
  const mode = (argv[2] || "gsmarena") as "gsmarena" | "csv";

  const options: CliOptions = {
    mode,
    maxDevices: 400,
    maxBrands: 999,
    concurrency: 4,
    delayMs: 900,
    maxRetries: 8,
    dryRun: false,
    resume: false,
    checkpointFile: ".cache/gsmarena-import-checkpoint.json",
    startIndex: 0,
  };

  for (const arg of argv.slice(3)) {
    if (arg === "--dry-run") options.dryRun = true;
    if (arg === "--resume") options.resume = true;
    if (arg.startsWith("--max-devices=")) options.maxDevices = Number(arg.split("=")[1]);
    if (arg.startsWith("--max-brands=")) options.maxBrands = Number(arg.split("=")[1]);
    if (arg.startsWith("--concurrency=")) options.concurrency = Number(arg.split("=")[1]);
    if (arg.startsWith("--delay-ms=")) options.delayMs = Number(arg.split("=")[1]);
    if (arg.startsWith("--max-retries=")) options.maxRetries = Number(arg.split("=")[1]);
    if (arg.startsWith("--checkpoint-file=")) options.checkpointFile = arg.split("=")[1];
    if (arg.startsWith("--brand=")) options.brand = arg.split("=")[1];
    if (arg.startsWith("--start-index=")) options.startIndex = Number(arg.split("=")[1]);
    if (arg.startsWith("--file=")) options.file = arg.split("=")[1];
  }

  if (!["gsmarena", "csv"].includes(options.mode)) {
    throw new Error(`Unsupported mode: ${options.mode}`);
  }

  if (options.mode === "csv" && !options.file) {
    throw new Error("CSV mode requires --file=<path>");
  }

  return options;
}

class GsmarenaImporter {
  private readonly client: AxiosInstance;
  private readonly delayMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryWaitMs = 60_000;

  constructor(delayMs: number, maxRetries: number) {
    this.delayMs = delayMs;
    this.maxRetries = maxRetries;
    this.client = axios.create({
      timeout: 30_000,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ilovegadgethub-bot/1.0)",
      },
    });
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async fetchHtml(url: string): Promise<string> {
    let attempt = 0;
    while (attempt <= this.maxRetries) {
      try {
        const response = await this.client.get<string>(url);
        await this.sleep(this.delayMs);
        return response.data;
      } catch (error) {
        attempt += 1;
        if (!axios.isAxiosError(error)) {
          throw error;
        }

        const status = error.response?.status;
        const retryAfterHeader = error.response?.headers?.["retry-after"];
        const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : Number.NaN;
        const retryAfterMs = Number.isFinite(retryAfterSeconds)
          ? Math.min(retryAfterSeconds * 1000, this.maxRetryWaitMs)
          : 0;
        const backoffMs = Math.min(120_000, this.delayMs * 2 ** attempt);
        const waitMs = Math.max(retryAfterMs, backoffMs);

        const isRetriable = status === 429 || (status !== undefined && status >= 500);
        if (!isRetriable || attempt > this.maxRetries) {
          throw error;
        }

        console.log(
          `[retry] ${url} failed with ${status}. attempt=${attempt}/${this.maxRetries}, waiting ${Math.round(waitMs / 1000)}s`,
        );
        await this.sleep(waitMs);
      }
    }

    throw new Error(`Unable to fetch ${url}`);
  }

  async getBrands(maxBrands: number): Promise<BrandLink[]> {
    const html = await this.fetchHtml(`${BASE_URL}/makers.php3`);
    const $ = cheerio.load(html);

    const brands: BrandLink[] = [];
    $(".st-text table a").each((_, element) => {
      const anchor = $(element);
      const nameRaw = anchor.text().trim();
      const href = anchor.attr("href");
      if (!href) return;

      const name = nameRaw.replace(/\s*\d+\s*devices?$/i, "").trim();
      brands.push({ name, slug: slugify(name), href: toAbsoluteUrl(href) });
    });

    return brands.slice(0, maxBrands);
  }

  async getBrandDeviceLinks(brand: BrandLink): Promise<DeviceLink[]> {
    const collected: DeviceLink[] = [];
    const visited = new Set<string>();
    const queue: string[] = [brand.href];

    while (queue.length) {
      const pageUrl = queue.shift();
      if (!pageUrl || visited.has(pageUrl)) continue;
      visited.add(pageUrl);

      const html = await this.fetchHtml(pageUrl);
      const $ = cheerio.load(html);

      $(".makers li a").each((_, element) => {
        const anchor = $(element);
        const href = anchor.attr("href");
        const name = anchor.find("strong span").text().trim() || anchor.find("strong").text().trim();
        if (!href || !name) return;

        const idMatch = href.match(/-(\d+)\.php$/);
        if (!idMatch) return;

        collected.push({
          brandName: brand.name,
          brandSlug: brand.slug,
          name,
          href: toAbsoluteUrl(href),
          gsmArenaId: idMatch[1],
        });
      });

      $(".nav-pages a").each((_, element) => {
        const href = $(element).attr("href");
        if (!href) return;
        const nextUrl = toAbsoluteUrl(href);
        if (!visited.has(nextUrl)) queue.push(nextUrl);
      });
    }

    return collected;
  }

  async parseDevice(link: DeviceLink): Promise<ParsedDevice> {
    const html = await this.fetchHtml(link.href);
    const $ = cheerio.load(html);

    const mainImage = $(".specs-photo-main img").first().attr("src") || $(".specs-photo-main img").first().attr("data-src") || null;

    const galleryImages = new Set<string>();
    $(".specs-photo-main img, .article-info-meta img, .article-info-line img").each((_, element) => {
      const src = $(element).attr("src") || $(element).attr("data-src");
      if (src) galleryImages.add(toAbsoluteUrl(src));
    });

    const sections: DeviceSections = {};
    $("#specs-list table").each((_, table) => {
      const section = $(table).find("th").first().text().trim();
      if (!section) return;

      const entries: Record<string, string> = {};
      $(table)
        .find("tr")
        .each((__, row) => {
          const key = $(row).find("td.ttl").first().text().trim();
          const value = $(row).find("td.nfo").first().text().trim();
          if (key && value) entries[key] = value;
        });

      if (Object.keys(entries).length > 0) {
        sections[section] = entries;
      }
    });

    return {
      ...link,
      image: mainImage ? toAbsoluteUrl(mainImage) : null,
      images: Array.from(galleryImages),
      sections,
    };
  }
}

async function ensureDirForFile(filePath: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
}

async function loadCheckpoint(filePath: string): Promise<ImportCheckpoint | null> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as ImportCheckpoint;
    return parsed;
  } catch {
    return null;
  }
}

async function saveCheckpoint(filePath: string, checkpoint: ImportCheckpoint): Promise<void> {
  await ensureDirForFile(filePath);
  await fs.writeFile(filePath, JSON.stringify(checkpoint, null, 2), "utf8");
}

function buildDeviceData(input: ParsedDevice, brandId: string): Prisma.DeviceUncheckedCreateInput {
  const launch = input.sections.Launch || {};
  const display = input.sections.Display || {};
  const platform = input.sections.Platform || {};
  const memory = input.sections.Memory || {};
  const mainCamera = input.sections["Main Camera"] || {};
  const selfieCamera = input.sections["Selfie camera"] || {};
  const battery = input.sections.Battery || {};
  const network = input.sections.Network || {};
  const comms = input.sections.Comms || {};
  const body = input.sections.Body || {};
  const features = input.sections.Features || {};
  const misc = input.sections.Misc || {};

  const images = input.images.length > 0 ? input.images : [input.image || "/images/placeholder.svg"];

  const releaseDate = parseDate(launch.Announced || launch.Status);
  const announcedDate = parseDate(launch.Announced);

  const slug = `${slugify(input.name)}-${input.gsmArenaId}`;

  return {
    name: input.name,
    slug,
    brandId,
    category: Category[detectCategoryFromDeviceName(input.name)],
    releaseDate,
    announcedDate,
    price: parseNumber(misc.Price),
    priceHistory: [],
    images,
    mainImage: images[0],
    displaySpecs: {
      size: display.Size,
      resolution: display.Resolution,
      type: display.Type,
      protection: display.Protection,
      refreshRate: display["Refresh rate"] || display.Features,
    },
    performanceSpecs: {
      chipset: platform.Chipset,
      cpu: platform.CPU,
      gpu: platform.GPU,
      os: platform.OS,
      memory: memory.Internal,
    },
    cameraSpecs: {
      main: mainCamera.Single || mainCamera.Dual || mainCamera.Triple || mainCamera.Quad,
      mainFeatures: mainCamera.Features,
      mainVideo: mainCamera.Video,
      selfie: selfieCamera.Single || selfieCamera.Dual,
      selfieVideo: selfieCamera.Video,
    },
    batterySpecs: {
      type: battery.Type,
      charging: battery.Charging,
    },
    connectivitySpecs: {
      networkTechnology: network.Technology,
      bands2g: network["2G bands"],
      bands3g: network["3G bands"],
      bands4g: network["4G bands"],
      bands5g: network["5G bands"],
      wlan: comms.WLAN,
      bluetooth: comms.Bluetooth,
      gps: comms.Positioning,
      nfc: comms.NFC,
      usb: comms.USB,
    },
    designSpecs: {
      dimensions: body.Dimensions,
      weight: body.Weight,
      build: body.Build,
      sim: body.SIM,
      ip: body["IP rating"] || body.Protection,
      colors: misc.Colors,
    },
    softwareSpecs: {
      os: platform.OS,
      features,
    },
    fullSpecs: input.sections,
    specialFeatures: Object.values(features)
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter((value) => value.length > 0)
      .slice(0, 25),
    views: 0,
    status: Status.PUBLISHED,
    featured: false,
    metaTitle: `${input.name} specifications and review | ilovegadgethub`,
    metaDescription: `${input.name} complete specifications, key features, and comparisons on ilovegadgethub.`,
  };
}

async function runGsmarenaImport(options: CliOptions): Promise<void> {
  const importer = new GsmarenaImporter(options.delayMs, options.maxRetries);
  let brands = await importer.getBrands(options.maxBrands);
  if (options.brand) {
    const target = slugify(options.brand);
    brands = brands.filter((brand) => brand.slug === target || brand.name.toLowerCase().includes(options.brand!.toLowerCase()));
  }
  console.log(`Found ${brands.length} brands.`);

  const allDeviceLinks: DeviceLink[] = [];
  let brandStartIndex = 0;
  const checkpointPath = path.resolve(process.cwd(), options.checkpointFile);
  const checkpoint = options.resume ? await loadCheckpoint(checkpointPath) : null;
  if (checkpoint) {
    brandStartIndex = checkpoint.brandIndex;
    console.log(
      `Resuming from checkpoint: brandIndex=${checkpoint.brandIndex}, deviceIndex=${checkpoint.deviceIndex}, imported=${checkpoint.imported}`,
    );
  }

  for (let i = brandStartIndex; i < brands.length; i += 1) {
    const brand = brands[i];
    const links = await importer.getBrandDeviceLinks(brand);
    allDeviceLinks.push(...links);
    console.log(`Collected ${links.length} devices for ${brand.name}. Running total: ${allDeviceLinks.length}`);
    await saveCheckpoint(checkpointPath, {
      brandIndex: i,
      deviceIndex: 0,
      imported: checkpoint?.imported ?? 0,
      failedSlugs: checkpoint?.failedSlugs ?? [],
      updatedAt: new Date().toISOString(),
    });
    if (allDeviceLinks.length >= options.maxDevices) break;
  }

  const trimmedLinks = allDeviceLinks.slice(0, options.maxDevices);
  console.log(`Preparing to import ${trimmedLinks.length} devices.`);
  if (options.dryRun) {
    const sample = trimmedLinks.slice(0, Math.min(10, trimmedLinks.length));
    const limit = pLimit(Math.max(1, options.concurrency));
    const parsed = await Promise.all(sample.map((link) => limit(async () => importer.parseDevice(link))));
    console.log(`Dry run complete. Parsed ${parsed.length} devices (sample from ${trimmedLinks.length} total queued).`);
    return;
  }

  const startIndex = checkpoint ? checkpoint.deviceIndex : Math.max(0, options.startIndex);
  let imported = checkpoint?.imported ?? 0;
  const failedSlugs = checkpoint?.failedSlugs ?? [];

  for (let i = startIndex; i < trimmedLinks.length; i += 1) {
    const link = trimmedLinks[i];

    try {
      const parsed = await importer.parseDevice(link);

      const brand = await prisma.brand.upsert({
        where: { slug: parsed.brandSlug },
        update: { name: parsed.brandName },
        create: {
          name: parsed.brandName,
          slug: parsed.brandSlug,
          logo: `/images/brands/${parsed.brandSlug}.svg`,
          description: `${parsed.brandName} devices imported from GSMArena sources.`,
        },
        select: { id: true },
      });

      const data = buildDeviceData(parsed, brand.id);
      await prisma.device.upsert({
        where: { slug: data.slug },
        update: {
          ...data,
          updatedAt: new Date(),
        },
        create: data,
      });

      imported += 1;
      if (imported % 10 === 0 || i === trimmedLinks.length - 1) {
        console.log(`Imported ${imported} devices. Progress: ${i + 1}/${trimmedLinks.length}`);
      }
    } catch (error) {
      failedSlugs.push(link.gsmArenaId);
      console.error(`[device-failed] ${link.name} (${link.href})`, error);
    }

    await saveCheckpoint(checkpointPath, {
      brandIndex: brands.length - 1,
      deviceIndex: i + 1,
      imported,
      failedSlugs,
      updatedAt: new Date().toISOString(),
    });
  }

  console.log(`GSMArena import complete. Imported ${imported} devices. Failed: ${failedSlugs.length}.`);
}

async function runCsvImport(options: CliOptions): Promise<void> {
  const filePath = path.resolve(process.cwd(), options.file || "");
  const raw = await fs.readFile(filePath, "utf8");
  const parsed = Papa.parse<CsvDeviceRow>(raw, { header: true, skipEmptyLines: true });

  if (parsed.errors.length > 0) {
    throw new Error(`CSV parse errors: ${parsed.errors.map((err) => err.message).join(", ")}`);
  }

  let imported = 0;
  for (const row of parsed.data) {
    if (!row.name || !row.brand) continue;
    const brandSlug = slugify(row.brand);
    const brand = await prisma.brand.upsert({
      where: { slug: brandSlug },
      update: { name: row.brand },
      create: { name: row.brand, slug: brandSlug },
      select: { id: true },
    });

    const category = row.category && row.category in Category ? (row.category as Category) : Category.SMARTPHONE;
    const slug = row.slug ? slugify(row.slug) : slugify(`${row.name}-${brandSlug}`);

    const data: Prisma.DeviceUncheckedCreateInput = {
      name: row.name,
      slug,
      brandId: brand.id,
      category,
      price: parseNumber(row.price),
      images: [row.image || "/images/placeholder.svg"],
      mainImage: row.image || "/images/placeholder.svg",
      specialFeatures: [],
      status: Status.PUBLISHED,
      featured: false,
    };

    if (!options.dryRun) {
      await prisma.device.upsert({
        where: { slug: data.slug },
        update: data,
        create: data,
      });
    }

    imported += 1;
  }

  console.log(`${options.dryRun ? "CSV dry run complete" : "CSV import complete"}. Processed ${imported} rows.`);
}

async function main() {
  loadEnvLocal();
  prisma = new PrismaClient();
  const options = parseArgs(process.argv);
  if (options.mode === "gsmarena") {
    await runGsmarenaImport(options);
  } else {
    await runCsvImport(options);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    if (prisma) await prisma.$disconnect();
  });
