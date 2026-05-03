import { existsSync, readFileSync, readdirSync } from "fs";
import path from "path";
import * as cheerio from "cheerio";

export type JsonRecord = Record<string, unknown>;
export type SpecSections = Record<string, Record<string, string>>;

export type SnapshotDevice = {
  name: string;
  slugBase: string;
  gsmaId: string;
  deviceUrl: string;
  sourcePage: number;
};

export type SnapshotManifest = {
  generatedAt: string;
  source: string;
  resumedFromPage: number | null;
  pagesSaved: number;
  deviceCount: number;
  devices: SnapshotDevice[];
};

export type ParsedDeviceSpecs = {
  name: string;
  catalogName?: string;
  specPageName: string;
  slugBase: string;
  gsmaId: string;
  sourcePage: number;
  deviceUrl: string;
  detailHtmlFile: string;
  parsedAt: string;
  fullSpecs: SpecSections;
  displaySpecs: JsonRecord;
  performanceSpecs: JsonRecord;
  cameraSpecs: JsonRecord;
  batterySpecs: JsonRecord;
  connectivitySpecs: JsonRecord;
  designSpecs: JsonRecord;
  softwareSpecs: JsonRecord;
  announcedDate: string | null;
  releaseDate: string | null;
  keyFacts: JsonRecord;
};

export type BrandRef = { slug: string; name: string };

const BASE_URL = "https://www.gsmarena.com";

const KNOWN_BRAND_MAP: Record<string, string> = {
  "t-mobile": "T-Mobile",
  "at-t": "AT&T",
  att: "AT&T",
  "i-mate": "I-mate",
  "i-mobile": "I-mobile",
  "tel-me": "Tel.Me.",
  "vk-mobile": "VK Mobile",
  "benq-siemens": "Benq-Siemens",
  "fujitsu-siemens": "Fujitsu Siemens",
  oscal: "Oscal",
};

export function toAbsoluteUrl(href: string): string {
  if (href.startsWith("http")) return href;
  return `${BASE_URL}/${href.replace(/^\//, "")}`;
}

export function loadEnvLocal() {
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

export function parseListArg(argv: string[], key: string): string[] {
  const prefix = `--${key}=`;
  const value = argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length)?.trim();
  if (!value) return [];
  return value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function parseNumberArg(argv: string[], key: string, fallback: number): number {
  const prefix = `--${key}=`;
  const raw = argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseStringArg(argv: string[], key: string, fallback = ""): string {
  const prefix = `--${key}=`;
  return argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? fallback;
}

export function hasFlag(argv: string[], flag: string): boolean {
  return argv.includes(`--${flag}`);
}

export function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function stripBrandPrefix(deviceName: string, brandName: string): string {
  const cleanedName = deviceName.trim().replace(/\s+/g, " ");
  const cleanedBrand = brandName.trim().replace(/\s+/g, " ");
  if (!cleanedName || !cleanedBrand) return cleanedName;

  const prefix = `${cleanedBrand} `;
  return cleanedName.toLowerCase().startsWith(prefix.toLowerCase())
    ? cleanedName.slice(prefix.length).trim()
    : cleanedName;
}

export function slugToBrandName(slug: string): string {
  if (KNOWN_BRAND_MAP[slug]) return KNOWN_BRAND_MAP[slug];
  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function detectCategoryFromDeviceName(name: string): "SMARTPHONE" | "TABLET" | "SMARTWATCH" | "EARBUDS" | "ACCESSORY" {
  const normalized = name.trim().toLowerCase();

  const hasWord = (word: string) => new RegExp(`(^|[\\s-])${word}([\\s-]|$)`, "i").test(normalized);
  const includesAny = (...patterns: string[]) => patterns.some((pattern) => normalized.includes(pattern));

  if (
    hasWord("tablet") ||
    hasWord("tab") ||
    hasWord("pad") ||
    hasWord("book") ||
    includesAny(
      "tab",
      "pad",
      "book",
      "ipad",
      "matepad",
      "mediapad",
      "multipad",
      "touchpad",
      "toughpad",
      "slatepad",
      "ideatab",
      "ideapad",
      "lepad",
      "megapad",
      "xpad",
      "vivotab",
      "playbook",
      "funbook",
      "vistatab",
      "touchbook",
      "qtab"
    )
  ) {
    return "TABLET";
  }

  if (
    hasWord("watch") ||
    hasWord("gear") ||
    hasWord("fit") ||
    hasWord("band") ||
    includesAny("watch", "smartwatch", "allwatch", "magicwatch", "zenwatch", "prowatch", "watchfit")
  ) {
    return "SMARTWATCH";
  }

  if (hasWord("buds") || hasWord("earbuds") || hasWord("earbud")) {
    return "EARBUDS";
  }

  return "SMARTPHONE";
}

export function resolveBrandRefs(inputSlugs: string[]): BrandRef[] {
  const roots = path.resolve(process.cwd(), ".cache", "gsmarena");
  if (!existsSync(roots)) return [];
  const dirs = readdirSync(roots, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name.toLowerCase())
    .sort((a, b) => a.localeCompare(b));

  const requested = inputSlugs.length > 0 ? new Set(inputSlugs) : new Set(dirs);
  return dirs
    .filter((slug) => requested.has(slug))
    .map((slug) => ({ slug, name: slugToBrandName(slug) }));
}

export function manifestPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-device-manifest.json`);
}

export function detailsDirForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, "details");
}

export function detailCheckpointPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-details-checkpoint.json`);
}

export function detailsSnapshotReportPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-details-snapshot-report.json`);
}

export function parsedSpecsPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-parsed-specs.json`);
}

export function specDiffPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-spec-diff.json`);
}

export function specSyncReportPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-spec-sync-report.json`);
}

export function qualityReportPathForBrand(brandSlug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-spec-quality-report.json`);
}

export function extractSpecsSectionsFromHtml(html: string): SpecSections {
  const $ = cheerio.load(html);
  const sections: SpecSections = {};
  $("#specs-list table").each((_, table) => {
    const section = normalizeGsmaSectionName($(table).find("th").first().text().trim());
    if (!section) return;

    const entries: Record<string, string> = {};
    let previousKey: string | null = null;
    $(table)
      .find("tr")
      .each((__, row) => {
        const key = cleanSpecText($(row).find("td.ttl").first().text());
        const value = cleanSpecText($(row).find("td.nfo").first().text());
        if (!value) return;

        if (key) {
          entries[key] = entries[key] ? `${entries[key]}\n${value}` : value;
          previousKey = key;
          return;
        }

        if (previousKey) {
          entries[previousKey] = `${entries[previousKey]}\n${value}`;
        }
      });

    if (Object.keys(entries).length > 0) sections[section] = entries;
  });
  return sections;
}

export function extractSpecPageDeviceNameFromHtml(html: string): string | null {
  const $ = cheerio.load(html);
  const h1Name = cleanSpecText($(".specs-phone-name-title").first().text());
  if (h1Name) return h1Name;

  const title = cleanSpecText($("title").first().text())
    .replace(/\s+-\s+Full phone specifications.*$/i, "")
    .replace(/\s+specifications.*$/i, "")
    .trim();
  return title || null;
}

function normalizeGsmaSectionName(sectionName: string): string {
  if (sectionName.trim().toLowerCase() === "our tests") return "Tests";
  return sectionName;
}

function cleanSpecText(value: string): string {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/\s*\u00c2?\u00b7\s*/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function toDerivedSpecs(sections: SpecSections): Omit<ParsedDeviceSpecs, "name" | "specPageName" | "slugBase" | "gsmaId" | "sourcePage" | "deviceUrl" | "detailHtmlFile" | "parsedAt"> {
  const display = sections.Display || {};
  const platform = sections.Platform || {};
  const memory = sections.Memory || {};
  const mainCamera = sections["Main Camera"] || {};
  const selfieCamera = sections["Selfie camera"] || {};
  const battery = sections.Battery || {};
  const network = sections.Network || {};
  const comms = sections.Comms || {};
  const body = sections.Body || {};
  const features = sections.Features || {};
  const misc = sections.Misc || {};
  const chargingSignal = [battery.Charging, features.Charging, misc.Charging].filter(Boolean).join(", ");
  const charging = deriveChargingDetails(chargingSignal);

  return {
    fullSpecs: sections,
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
      capacityMah: parseBatteryMah(battery.Type),
      wiredCharging: charging.wiredCharging,
      wiredChargingW: charging.wiredChargingW,
      wirelessCharging: charging.wirelessCharging,
      wirelessChargingW: charging.wirelessChargingW,
      reverseWirelessCharging: charging.reverseWirelessCharging,
      reverseWiredCharging: charging.reverseWiredCharging,
      hasPowerDelivery: charging.hasPowerDelivery,
      hasQuickCharge: charging.hasQuickCharge,
      chargingStandards: charging.chargingStandards,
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
    },
    softwareSpecs: {
      os: platform.OS,
      features,
    },
    announcedDate: parseGsmaDate(sections.Launch?.Announced)?.toISOString() ?? null,
    releaseDate: parseGsmaDate(sections.Launch?.Status)?.toISOString() ?? null,
    keyFacts: {
      announcedDate: parseGsmaDate(sections.Launch?.Announced)?.toISOString() ?? null,
      status: sections.Launch?.Status,
      displaySizeIn: parseDisplaySizeIn(display.Size),
      displayResolutionW: parseGsmaResolution(display.Resolution).w,
      displayResolutionH: parseGsmaResolution(display.Resolution).h,
      refreshRateHz: extractRefreshRate(display.Type),
      chipset: platform.Chipset,
      batteryMah: parseBatteryMah(battery.Type),
      nfc: /yes/i.test(comms.NFC || ""),
      usbType: comms.USB,
      jack35mm: !/no/i.test(comms["3.5mm jack"] || "yes"),
    },
  };
}

export function parseGsmaDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^(Available\.\s*)?Released\s+/i, "").replace(/^Exp\.\s+release\s+/i, "").trim();
  if (!cleaned || cleaned.toLowerCase() === "discontinued") return null;

  if (/(\d{4}),\s*Q(\d)/i.test(cleaned)) {
    const match = cleaned.match(/(\d{4}),\s*Q(\d)/i);
    const year = parseInt(match![1], 10);
    const quarter = parseInt(match![2], 10);
    return new Date(year, (quarter - 1) * 3, 1);
  }

  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) return d;

  const yearMatch = cleaned.match(/(\d{4})/);
  if (yearMatch) return new Date(parseInt(yearMatch[1], 10), 0, 1);

  return null;
}

export function extractRefreshRate(typeValue: string | undefined): number | null {
  if (!typeValue) return null;
  const match = typeValue.match(/(\d{2,3})\s*Hz/i);
  if (!match) return null;
  return parseInt(match[1], 10);
}

export function parseDisplaySizeIn(sizeValue: string | undefined): number | null {
  if (!sizeValue) return null;
  const match = sizeValue.match(/(\d+\.?\d*)\s*inches/i);
  if (!match) return null;
  return parseFloat(match[1]);
}

export function parseGsmaResolution(resValue: string | undefined): { w: number | null; h: number | null } {
  if (!resValue) return { w: null, h: null };
  const match = resValue.replace(/,/g, "").match(/(\d{3,5})\s*x\s*(\d{3,5})/i);
  if (!match) return { w: null, h: null };
  return {
    w: parseInt(match[1], 10),
    h: parseInt(match[2], 10),
  };
}

function parseBatteryMah(typeValue: string | undefined): number | null {
  if (!typeValue) return null;
  const match = typeValue.replace(/,/g, "").match(/(\d{3,6})\s*mAh/i);
  if (!match) return null;
  return Number.parseInt(match[1], 10);
}

const CHARGING_STANDARD_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bpd\b|power delivery/i, label: "USB PD" },
  { pattern: /\bpps\b/i, label: "PPS" },
  { pattern: /\bqc\s?\d*|quick charge/i, label: "Quick Charge" },
  { pattern: /\bvooc\b|\bsupervooc\b/i, label: "VOOC" },
  { pattern: /\bwarp charge\b/i, label: "Warp Charge" },
  { pattern: /\bdash charge\b/i, label: "Dash Charge" },
  { pattern: /\bflash charge\b/i, label: "Flash Charge" },
  { pattern: /\bairvooc\b/i, label: "AirVOOC" },
  { pattern: /\bqi2?\b/i, label: "Qi/Qi2" },
  { pattern: /\bmagsafe\b/i, label: "MagSafe" },
];

function deriveChargingDetails(chargingTextRaw: string | undefined) {
  const chargingText = (chargingTextRaw || "").trim();
  if (!chargingText) {
    return {
      wiredCharging: false,
      wiredChargingW: null as number | null,
      wirelessCharging: false,
      wirelessChargingW: null as number | null,
      reverseWirelessCharging: false,
      reverseWiredCharging: false,
      hasPowerDelivery: false,
      hasQuickCharge: false,
      chargingStandards: [] as string[],
    };
  }

  const lowered = chargingText.toLowerCase();
  const standards = CHARGING_STANDARD_PATTERNS.filter((entry) => entry.pattern.test(chargingText)).map((entry) => entry.label);

  const wirelessCharging =
    /\bwireless\b|\bqi2?\b|\bmagsafe\b|\bairvooc\b/.test(lowered);
  const reverseWirelessCharging =
    /reverse wireless|wireless power share|reverse charging/.test(lowered);
  const reverseWiredCharging = /reverse wired|wired reverse/.test(lowered);
  const hasPowerDelivery = /\bpd\b|power delivery/.test(lowered);
  const hasQuickCharge = /\bqc\s?\d*|quick charge/.test(lowered);

  const wirelessWatts = extractWattsNearKeyword(chargingText, ["wireless", "qi", "qi2", "magsafe", "airvooc"]);
  const wiredWatts = extractWattsNearKeyword(chargingText, ["wired", "usb"]) ?? extractFirstWatts(chargingText);

  const wiredCharging = /\bwired\b/.test(lowered) || wiredWatts !== null;

  return {
    wiredCharging,
    wiredChargingW: wiredWatts,
    wirelessCharging,
    wirelessChargingW: wirelessWatts,
    reverseWirelessCharging,
    reverseWiredCharging,
    hasPowerDelivery,
    hasQuickCharge,
    chargingStandards: Array.from(new Set(standards)),
  };
}

function extractFirstWatts(text: string): number | null {
  const match = text.match(/(\d{1,4})\s*w\b/i);
  if (!match) return null;
  return Number.parseInt(match[1], 10);
}

function extractWattsNearKeyword(text: string, keywords: string[]): number | null {
  const parts = text.split(/[;,]/).map((part) => part.trim());
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (!keywords.some((keyword) => lower.includes(keyword))) continue;
    const watts = part.match(/(\d{1,4})\s*w\b/i);
    if (watts) return Number.parseInt(watts[1], 10);
  }
  return null;
}

export function isRateLimited(status: number, html: string): boolean {
  if (status === 429) return true;
  return /too many requests|attention required|cf-chl|challenge-platform|verify you are human|checking your browser/i.test(html);
}

export function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, stable(v)]);
    return Object.fromEntries(entries);
  }
  return value;
}

export function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value as Record<string, unknown>).length === 0;
  return false;
}

export function getSupabaseConfig() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl) throw new Error("SUPABASE_URL is missing");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return { supabaseUrl: supabaseUrl.replace(/\/$/, ""), serviceRoleKey };
}

export async function restRequest<T>(requestPath: string, init: RequestInit): Promise<T> {
  const { supabaseUrl, serviceRoleKey } = getSupabaseConfig();
  const maxAttempts = 6;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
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

    if (response.ok) {
      if (response.status === 204) return null as T;
      const text = await response.text();
      return (text ? JSON.parse(text) : null) as T;
    }

    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === maxAttempts) {
      const text = await response.text();
      throw new Error(`Supabase request failed for ${requestPath}: ${response.status} ${response.statusText} ${text}`);
    }

    await new Promise((resolve) => setTimeout(resolve, Math.min(12_000, 1000 * attempt)));
  }

  throw new Error(`Supabase request failed for ${requestPath}`);
}
