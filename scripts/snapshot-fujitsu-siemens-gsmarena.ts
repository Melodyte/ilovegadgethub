import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "fs";
import path from "path";
import * as cheerio from "cheerio";

type ManifestDevice = {
  name: string;
  slugBase: string;
  gsmaId: string;
  deviceUrl: string;
  sourcePage: number;
};

type CrawlCheckpoint = {
  version: 1;
  nextPage: number;
  emptyStreak: number;
  pagesSaved: number[];
  updatedAt: string;
};

const START_URL = "https://www.gsmarena.com/fujitsu_siemens-phones-50.php";
const PAGED_URL = "https://www.gsmarena.com/fujitsu_siemens-phones-f-50-0-pPAGE.php";
const MAX_PAGES = Number.parseInt(process.env.FUJITSUSIEMENS_GSMARENA_MAX_PAGES || "80", 10);
const DELAY_MS = Number.parseInt(process.env.FUJITSUSIEMENS_GSMARENA_DELAY_MS || "1500", 10);
const RESTART = process.env.FUJITSUSIEMENS_CRAWL_RESTART === "1";

const CACHE_DIR = path.resolve(process.cwd(), ".cache", "gsmarena", "fujitsu-siemens");
const PAGES_DIR = path.join(CACHE_DIR, "pages");
const CHECKPOINT_FILE = path.join(CACHE_DIR, "checkpoint.json");
const MANIFEST_FILE = path.join(CACHE_DIR, "fujitsu-siemens-device-manifest.json");
const REPORT_FILE = path.join(CACHE_DIR, "fujitsu-siemens-snapshot-report.json");

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugify(input: string) {
  const base = input
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.startsWith("fujitsu-siemens-") ? base : `fujitsu-siemens-${base}`;
}

function cleanName(input: string) {
  return input.replace(/\s+/g, " ").trim();
}

function loadCheckpoint(): CrawlCheckpoint | null {
  if (RESTART || !existsSync(CHECKPOINT_FILE)) return null;
  try {
    const parsed = JSON.parse(readFileSync(CHECKPOINT_FILE, "utf8")) as CrawlCheckpoint;
    if (parsed.version !== 1 || typeof parsed.nextPage !== "number" || typeof parsed.emptyStreak !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCheckpoint(checkpoint: CrawlCheckpoint) {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(CHECKPOINT_FILE, JSON.stringify(checkpoint, null, 2));
}

function clearCheckpoint() {
  if (existsSync(CHECKPOINT_FILE)) unlinkSync(CHECKPOINT_FILE);
}

function parseDevicesFromHtml(html: string, baseUrl: string, pageNumber: number): ManifestDevice[] {
  const $ = cheerio.load(html);
  const out = new Map<string, ManifestDevice>();

  $(".makers li a[href], ul#maker-list li a[href], .section-body li a[href]").each((_, el) => {
    const anchor = $(el);
    const href = anchor.attr("href");
    if (!href) return;

    const absolute = new URL(href, baseUrl).toString();
    const pathname = new URL(absolute).pathname;
    const idMatch = pathname.match(/-(\d+)\.php$/i);
    if (!idMatch) return;
    if (/phones(-|_)/i.test(pathname)) return;

    const nameFromImage = cleanName(anchor.find("img").attr("alt") || "");
    const nameFromText = cleanName(anchor.text());
    const rawTitle = cleanName(anchor.attr("title") || "");
    const nameFromTitle = rawTitle.replace(/\s+(specs|pictures|review|opinions).*$/i, "").trim();
    const name = nameFromImage || nameFromText || nameFromTitle;
    if (!name) return;

    const slugBase = slugify(name);
    const gsmaId = idMatch[1];
    const key = `${slugBase}-${gsmaId}`;

    out.set(key, {
      name,
      slugBase,
      gsmaId,
      deviceUrl: absolute,
      sourcePage: pageNumber,
    });
  });

  return [...out.values()];
}

function loadAllSavedPageDevices(): { devices: ManifestDevice[]; pageFiles: string[] } {
  if (!existsSync(PAGES_DIR)) return { devices: [], pageFiles: [] };

  const pageFiles = readdirSync(PAGES_DIR)
    .filter((f) => /^p\d+\.html$/i.test(f))
    .sort((a, b) => Number(a.match(/\d+/)?.[0] || 0) - Number(b.match(/\d+/)?.[0] || 0));

  const merged = new Map<string, ManifestDevice>();
  for (const file of pageFiles) {
    const pageNumber = Number(file.match(/\d+/)?.[0] || 0);
    const html = readFileSync(path.join(PAGES_DIR, file), "utf8");
    const pageUrl = pageNumber === 1 ? START_URL : PAGED_URL.replace("PAGE", String(pageNumber));
    for (const d of parseDevicesFromHtml(html, pageUrl, pageNumber)) {
      merged.set(`${d.slugBase}-${d.gsmaId}`, d);
    }
  }

  return { devices: [...merged.values()].sort((a, b) => a.name.localeCompare(b.name)), pageFiles };
}

async function main() {
  mkdirSync(PAGES_DIR, { recursive: true });

  const checkpoint = loadCheckpoint();
  let nextPage = checkpoint?.nextPage || 1;
  let emptyStreak = checkpoint?.emptyStreak || 0;
  const resumedFromPage = checkpoint ? checkpoint.nextPage : null;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
    viewport: { width: 1366, height: 768 },
    locale: "en-US",
  });
  const page = await context.newPage();

  try {
    for (let p = nextPage; p <= MAX_PAGES; p += 1) {
      const url = p === 1 ? START_URL : PAGED_URL.replace("PAGE", String(p));
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForTimeout(600);
      const html = await page.content();
      const status = response?.status() ?? 0;

      const rateLimited =
        status === 429 ||
        /too many requests/i.test(html) ||
        /attention required|cf-chl|cloudflare/i.test(html);

      if (rateLimited) {
        saveCheckpoint({
          version: 1,
          nextPage: p,
          emptyStreak,
          pagesSaved: checkpoint?.pagesSaved || [],
          updatedAt: new Date().toISOString(),
        });

        const current = loadAllSavedPageDevices();
        console.log(
          JSON.stringify(
            {
              status: "rate_limited",
              haltedAtPage: p,
              resumedFromPage,
              savedPages: current.pageFiles.length,
              cachedDeviceCount: current.devices.length,
              checkpointFile: CHECKPOINT_FILE,
              note: "Toggle flight mode, then rerun the same snapshot command to resume.",
            },
            null,
            2,
          ),
        );
        return;
      }

      writeFileSync(path.join(PAGES_DIR, `p${p}.html`), html);
      const parsed = parseDevicesFromHtml(html, url, p);

      if (parsed.length === 0) {
        emptyStreak += 1;
        if (emptyStreak >= 2 && p > 1) {
          nextPage = p + 1;
          saveCheckpoint({
            version: 1,
            nextPage,
            emptyStreak,
            pagesSaved: checkpoint?.pagesSaved || [],
            updatedAt: new Date().toISOString(),
          });
          break;
        }
      } else {
        emptyStreak = 0;
      }

      nextPage = p + 1;
      saveCheckpoint({
        version: 1,
        nextPage,
        emptyStreak,
        pagesSaved: checkpoint?.pagesSaved || [],
        updatedAt: new Date().toISOString(),
      });

      if (DELAY_MS > 0) await sleep(DELAY_MS);
    }
  } finally {
    await context.close();
    await browser.close();
  }

  const snapshot = loadAllSavedPageDevices();
  const manifest = {
    generatedAt: new Date().toISOString(),
    source: "gsmarena-fujitsu-siemens",
    resumedFromPage,
    pagesSaved: snapshot.pageFiles.length,
    deviceCount: snapshot.devices.length,
    devices: snapshot.devices,
  };
  writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2));

  const report = {
    status: "completed",
    generatedAt: manifest.generatedAt,
    resumedFromPage,
    pagesSaved: manifest.pagesSaved,
    deviceCount: manifest.deviceCount,
    firstPages: snapshot.pageFiles.slice(0, 8),
    lastPages: snapshot.pageFiles.slice(-8),
    manifestFile: MANIFEST_FILE,
  };
  writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
  clearCheckpoint();

  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});














