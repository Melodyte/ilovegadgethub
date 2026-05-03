import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import path from "path";
import { execSync } from "child_process";
import { chromium, type Page } from "playwright";
import {
  detailCheckpointPathForBrand,
  detailsDirForBrand,
  detailsSnapshotReportPathForBrand,
  hasFlag,
  isRateLimited,
  loadEnvLocal,
  manifestPathForBrand,
  parseListArg,
  parseNumberArg,
  parseStringArg,
  qualityReportPathForBrand,
  resolveBrandRefs,
  SnapshotManifest,
} from "./spec-pipeline-utils";

process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
});

type DetailCheckpoint = {
  version: 1;
  nextIndex: number;
  fetched: number;
  blockedCount: number;
  updatedAt: string;
};

type FailedFetch = {
  index: number;
  name: string;
  gsmaId: string;
  url: string;
  error: string;
};

type RunResult = {
  status: "completed" | "rate_limited";
};

type FetchAttemptResult =
  | { ok: true; html: string; status: number }
  | { ok: false; reason: "rate_limited" | "missing_specs_list" | "bad_status" | "network_error"; status: number; error?: string };

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function loadCheckpoint(checkpointFile: string): DetailCheckpoint | null {
  if (!existsSync(checkpointFile)) return null;
  try {
    const parsed = JSON.parse(readFileSync(checkpointFile, "utf8")) as DetailCheckpoint;
    if (parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCheckpoint(checkpointFile: string, checkpoint: DetailCheckpoint) {
  writeFileSync(checkpointFile, JSON.stringify(checkpoint, null, 2));
}

function randomBetween(min: number, max: number): number {
  const low = Math.max(0, Math.min(min, max));
  const high = Math.max(low, Math.max(min, max));
  return Math.floor(low + Math.random() * (high - low + 1));
}

function runNpmScript(scriptName: string, args: string[]) {
  const quotedArgs = args.map((arg) => JSON.stringify(arg)).join(" ");
  execSync(`npm run ${scriptName} -- ${quotedArgs}`, {
    cwd: process.cwd(),
    stdio: "inherit",
    env: process.env,
  });
}

function syncCapturedSpecs(brandSlug: string) {
  const detailsDir = detailsDirForBrand(brandSlug);
  const capturedCount = existsSync(detailsDir) ? readdirSync(detailsDir).filter((name) => name.endsWith(".html")).length : 0;
  if (capturedCount === 0) {
    console.log(`[${brandSlug}] no captured detail pages yet; skipping parse/sync`);
    return;
  }
  console.log(`[${brandSlug}] applying captured specs before stopping...`);
  runNpmScript("specs:parse", [`--brands=${brandSlug}`]);
  runNpmScript("specs:sync:snapshot-prisma", [`--brand=${brandSlug}`, "--skip-keyfacts"]);
}

function hasSpecsList(html: string): boolean {
  return /id=["']specs-list["']/i.test(html);
}

function shouldRetry(reason: string, attempt: number, maxAttemptsPerDevice: number): boolean {
  if (attempt >= maxAttemptsPerDevice) return false;
  return reason === "rate_limited" || reason === "missing_specs_list" || reason === "network_error";
}

async function fetchSpecsPage(page: Page, url: string): Promise<FetchAttemptResult> {
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(700);
    const html = await page.content();
    const status = response?.status() ?? 0;
    const hasSpecs = hasSpecsList(html);
    const rateLimited = !hasSpecs && isRateLimited(status, html);
    if (hasSpecs && status >= 200 && status < 300) return { ok: true, html, status };
    return {
      ok: false,
      reason: rateLimited ? "rate_limited" : !hasSpecs ? "missing_specs_list" : "bad_status",
      status,
    };
  } catch (error) {
    return {
      ok: false,
      reason: "network_error",
      status: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function runBrand(
  brandSlug: string,
  delayMs: number,
  minDelayMs: number,
  maxDelayMs: number,
  maxDevices: number,
  restart: boolean,
  maxAttemptsPerDevice: number,
  onlyMissingQuality: boolean,
  targetsFile: string,
  skipBlocked: boolean,
  batchSize: number,
  batchPauseMs: number,
  syncOnRateLimit: boolean,
  rateLimitWaitMs: number,
  networkErrorWaitMs: number,
): Promise<RunResult> {
  const manifestFile = manifestPathForBrand(brandSlug);
  if (!existsSync(manifestFile)) {
    console.log(`[skip:${brandSlug}] Manifest missing: ${manifestFile}`);
    return { status: "completed" };
  }

  const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as SnapshotManifest;
  const detailsDir = detailsDirForBrand(brandSlug);
  const checkpointFile = detailCheckpointPathForBrand(brandSlug);
  const reportFile = detailsSnapshotReportPathForBrand(brandSlug);
  mkdirSync(detailsDir, { recursive: true });

  const checkpoint = !restart ? loadCheckpoint(checkpointFile) : null;
  const filteredManifestDevices = filterManifestDevices({
    manifest,
    brandSlug,
    onlyMissingQuality,
    targetsFile,
  });
  const capped = maxDevices > 0 ? filteredManifestDevices.slice(0, maxDevices) : filteredManifestDevices;
  const checkpointOutOfRange = Boolean(!restart && checkpoint && checkpoint.nextIndex >= capped.length);
  const startIndex = checkpointOutOfRange ? 0 : checkpoint?.nextIndex || 0;
  const failedFetches: FailedFetch[] = [];
  let fetched = checkpointOutOfRange ? 0 : checkpoint?.fetched || 0;
  let runFetched = 0;
  let blockedCount = checkpointOutOfRange ? 0 : checkpoint?.blockedCount || 0;
  const startedAt = new Date().toISOString();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
    viewport: { width: 1366, height: 768 },
    locale: "en-US",
  });
  const page = await context.newPage();

  try {
    for (let i = startIndex; i < capped.length; i += 1) {
      const device = capped[i];
      const fileName = `${device.slugBase}-${device.gsmaId}.html`;
      const filePath = path.join(detailsDir, fileName);
      if (existsSync(filePath)) {
        saveCheckpoint(checkpointFile, {
          version: 1,
          nextIndex: i + 1,
          fetched,
          blockedCount,
          updatedAt: new Date().toISOString(),
        });
        continue;
      }

      let success = false;
      let lastError: unknown = null;
      let lastReason = "";
      for (let attempt = 1; attempt <= maxAttemptsPerDevice; attempt += 1) {
        console.log(`[${brandSlug}] fetching ${i + 1}/${capped.length}: ${device.name} (${device.gsmaId}) attempt ${attempt}`);
        const result = await fetchSpecsPage(page, device.deviceUrl);
        if (result.ok) {
          writeFileSync(filePath, result.html);
          fetched += 1;
          runFetched += 1;
          blockedCount = 0;
          success = true;
          console.log(`[${brandSlug}] saved ${device.name} -> ${fileName}`);
          break;
        }

        lastReason = result.reason;
        if (result.reason === "rate_limited") blockedCount += 1;
        lastError = `${result.reason} status=${result.status} attempt=${attempt}${result.error ? ` error=${result.error}` : ""}`;
        if (shouldRetry(result.reason, attempt, maxAttemptsPerDevice)) {
          const backoff = result.reason === "rate_limited"
            ? rateLimitWaitMs
            : result.reason === "network_error"
              ? networkErrorWaitMs
              : Math.min(30_000, 10_000 * attempt);
          console.log(`[${brandSlug}] ${result.reason} for ${device.name}; waiting ${Math.round(backoff / 1000)}s before retry`);
          await sleep(backoff);
          continue;
        }
      }

      if (!success) {
        const fail: FailedFetch = {
          index: i,
          name: device.name,
          gsmaId: device.gsmaId,
          url: device.deviceUrl,
          error: lastError instanceof Error ? lastError.message : String(lastError),
        };
        failedFetches.push(fail);
        saveCheckpoint(checkpointFile, {
          version: 1,
          nextIndex: lastReason === "rate_limited" && !skipBlocked ? i : i + 1,
          fetched,
          blockedCount,
          updatedAt: new Date().toISOString(),
        });
        if (skipBlocked || lastReason !== "rate_limited") {
          console.log(`[${brandSlug}] ${lastReason || "fetch_failed"} for ${device.name}; recorded failure and continuing`);
          continue;
        }
        if (syncOnRateLimit) {
          try {
            syncCapturedSpecs(brandSlug);
          } catch (error) {
            console.error(`[${brandSlug}] failed to apply captured specs after rate limit`, error);
          }
        }
        const report = {
          status: "rate_limited",
          brand: brandSlug,
          startedAt,
          haltedAtIndex: i,
          totalPlanned: capped.length,
          fetched,
          blockedCount,
          failedFetchesCount: failedFetches.length,
          failedFetchesSample: failedFetches.slice(0, 50),
          checkpointFile,
          resumeMessage: "After your network is available again, rerun the same snapshot command. The checkpoint keeps this device queued for retry.",
        };
        writeFileSync(reportFile, JSON.stringify(report, null, 2));
        console.log(JSON.stringify(report, null, 2));
        return { status: "rate_limited" };
      }

      saveCheckpoint(checkpointFile, {
        version: 1,
        nextIndex: i + 1,
        fetched,
        blockedCount,
        updatedAt: new Date().toISOString(),
      });

      if (fetched % 25 === 0 || i === capped.length - 1) {
        console.log(`[${brandSlug}] detail pages fetched ${fetched}/${capped.length}`);
      }

      if (batchSize > 0 && batchPauseMs > 0 && runFetched > 0 && runFetched % batchSize === 0 && i < capped.length - 1) {
        console.log(`[${brandSlug}] pause: fetched ${runFetched} new devices in this run; waiting ${Math.round(batchPauseMs / 1000)}s before resuming`);
        await sleep(batchPauseMs);
        console.log(`[${brandSlug}] pause complete; resuming detail fetch`);
      }

      const waitMs =
        minDelayMs === 0 && maxDelayMs === 0
          ? 0
          : maxDelayMs > 0 || minDelayMs > 0
            ? randomBetween(minDelayMs, maxDelayMs)
            : Math.max(400, delayMs + Math.floor((Math.random() * 700) - 350));
      console.log(`[${brandSlug}] waiting ${waitMs}ms before next fetch`);
      if (waitMs > 0) await sleep(waitMs);
    }
  } finally {
    await context.close();
    await browser.close();
  }

  const report = {
    status: "completed",
    brand: brandSlug,
    startedAt,
    finishedAt: new Date().toISOString(),
    totalPlanned: capped.length,
    fetched,
    blockedCount,
    failedFetchesCount: failedFetches.length,
    failedFetchesSample: failedFetches.slice(0, 80),
    detailsDir,
    checkpointFile,
  };
  writeFileSync(reportFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  return { status: "completed" };
}

async function main() {
  loadEnvLocal();

  const args = process.argv.slice(2);
  const requested = parseListArg(args, "brands");
  const delayMs = parseNumberArg(args, "delay-ms", 2300);
  const minDelayMs = parseNumberArg(args, "min-delay-ms", 0);
  const maxDelayMs = parseNumberArg(args, "max-delay-ms", 0);
  const maxDevices = parseNumberArg(args, "max-devices", 0);
  const loopCooldownMs = parseNumberArg(args, "loop-cooldown-ms", 300000);
  const maxAttemptsPerDevice = parseNumberArg(args, "max-attempts", 4);
  const rateLimitWaitMs = parseNumberArg(args, "rate-limit-wait-ms", 40000);
  const networkErrorWaitMs = parseNumberArg(args, "network-error-wait-ms", 10000);
  const batchSize = parseNumberArg(args, "batch-size", 0);
  const batchPauseMs = parseNumberArg(args, "batch-pause-ms", 0);
  const onlyMissingQuality = hasFlag(args, "only-missing-quality");
  const targetsFile = parseStringArg(args, "targets-file", "");
  const skipBlocked = !args.includes("--no-skip-blocked");
  const syncOnRateLimit = hasFlag(args, "sync-on-rate-limit");
  const restart = hasFlag(args, "restart");
  const loop = hasFlag(args, "loop");
  const brands = resolveBrandRefs(requested);
  if (brands.length === 0) {
    throw new Error("No brands resolved. Use --brands=samsung,apple or ensure .cache/gsmarena/<brand> exists.");
  }

  for (const brand of brands) {
    if (!loop) {
      await runBrand(
        brand.slug,
        delayMs,
        minDelayMs,
        maxDelayMs,
        maxDevices,
        restart,
        maxAttemptsPerDevice,
        onlyMissingQuality,
        targetsFile,
        skipBlocked,
        batchSize,
      batchPauseMs,
      syncOnRateLimit,
      rateLimitWaitMs,
      networkErrorWaitMs,
    );
      continue;
    }

    let isFirstRun = true;
    while (true) {
      const result = await runBrand(
        brand.slug,
        delayMs,
        minDelayMs,
        maxDelayMs,
        maxDevices,
        isFirstRun ? restart : false,
        maxAttemptsPerDevice,
        onlyMissingQuality,
        targetsFile,
        skipBlocked,
        batchSize,
        batchPauseMs,
        syncOnRateLimit,
        rateLimitWaitMs,
      );
      isFirstRun = false;
      if (result.status === "completed") break;
      await sleep(Math.max(10_000, loopCooldownMs));
    }
  }
}

function filterManifestDevices(input: {
  manifest: SnapshotManifest;
  brandSlug: string;
  onlyMissingQuality: boolean;
  targetsFile: string;
}) {
  const { manifest, brandSlug, onlyMissingQuality, targetsFile } = input;

  const explicitTargets = loadTargetsFromFile(targetsFile);
  const qualityTargets = onlyMissingQuality ? loadTargetsFromQualityReport(brandSlug) : new Set<string>();
  const targetSlugs = new Set<string>([...explicitTargets, ...qualityTargets].map((item) => item.toLowerCase().trim()).filter(Boolean));

  if (targetSlugs.size === 0) return manifest.devices;

  const filtered = manifest.devices.filter((device) => {
    const fullSlug = `${device.slugBase}-${device.gsmaId}`.toLowerCase();
    const shortSlug = device.slugBase.toLowerCase();
    return targetSlugs.has(fullSlug) || targetSlugs.has(shortSlug);
  });

  console.log(`[${brandSlug}] using target filter: ${filtered.length}/${manifest.devices.length} devices selected`);
  return filtered;
}

function loadTargetsFromQualityReport(brandSlug: string): Set<string> {
  const qualityFile = qualityReportPathForBrand(brandSlug);
  if (!existsSync(qualityFile)) return new Set<string>();
  try {
    const report = JSON.parse(readFileSync(qualityFile, "utf8")) as {
      missingHighlights?: Array<{ slug?: string }>;
    };
    const targets = (report.missingHighlights || []).map((entry) => (entry.slug || "").trim()).filter(Boolean);
    return new Set<string>(targets);
  } catch {
    return new Set<string>();
  }
}

function loadTargetsFromFile(targetsFile: string): Set<string> {
  if (!targetsFile) return new Set<string>();
  const absolute = path.resolve(process.cwd(), targetsFile);
  if (!existsSync(absolute)) return new Set<string>();
  try {
    const parsed = JSON.parse(readFileSync(absolute, "utf8")) as string[] | { slugs?: string[] };
    const values = Array.isArray(parsed) ? parsed : parsed.slugs || [];
    return new Set<string>(values.map((item) => item.trim()).filter(Boolean));
  } catch {
    return new Set<string>();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
