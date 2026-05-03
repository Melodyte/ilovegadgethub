import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { spawn } from "child_process";

type BrandStatus = {
  brand: string;
  slug: string;
  status: "pending" | "completed" | "failed";
  deviceCount: number;
  error?: string;
  completedAt?: string;
};

type BatchReport = {
  generatedAt: string;
  brands: BrandStatus[];
  skipBuild: boolean;
  skipPivot: boolean;
  coreChunkSize: number;
};

const WINDOWS = process.platform === "win32";
const NPM_BIN = WINDOWS ? "npm.cmd" : "npm";
const NPX_BIN = WINDOWS ? "npx.cmd" : "npx";
const REPORT_DIR = path.resolve(process.cwd(), ".cache", "gsmarena", "batch-reports");

function parseArg(name: string): string | null {
  const prefix = `--${name}=`;
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith(prefix)) return arg.slice(prefix.length);
  }
  return null;
}

function hasFlag(name: string): boolean {
  return process.argv.slice(2).includes(`--${name}`);
}

function normalizeBrand(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.]/g, "")
    .replace(/\s+/g, "-");

  const aliases: Record<string, string> = {
    "atandt": "att",
    "at-and-t": "att",
    "at-t": "att",
    "fujitsu-siemen": "fujitsu-siemens",
    "sony-ericson": "sony-ericsson",
    "t-mobile": "tmobile",
    "telme": "tel-me",
    "vk-mobile": "vk-mobile",
  };

  return aliases[cleaned] || cleaned;
}

function scriptPathForBrand(slug: string): string {
  return path.resolve(process.cwd(), "scripts", `snapshot-${slug}-gsmarena.ts`);
}

function manifestPathForBrand(slug: string): string {
  return path.resolve(process.cwd(), ".cache", "gsmarena", slug, `${slug}-device-manifest.json`);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runCommand(command: string, args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(WINDOWS ? "cmd.exe" : command, WINDOWS ? ["/c", command, ...args] : args, {
      cwd: process.cwd(),
      stdio: "inherit",
      env: process.env,
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with code ${code ?? "null"}`));
    });
  });
}

async function runRetryable(label: string, retries: number, fn: () => Promise<void>) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      console.log(`[batch] ${label} attempt ${attempt}/${retries}`);
      await fn();
      return;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await sleep(5_000);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function readDeviceCount(slug: string): number {
  const manifestPath = manifestPathForBrand(slug);
  if (!existsSync(manifestPath)) return 0;
  const parsed = JSON.parse(readFileSync(manifestPath, "utf8")) as { deviceCount?: number };
  return parsed.deviceCount || 0;
}

function writeReport(report: BatchReport) {
  mkdirSync(REPORT_DIR, { recursive: true });
  const reportFile = path.join(REPORT_DIR, "latest-fast-batch.json");
  writeFileSync(reportFile, JSON.stringify(report, null, 2));
}

async function main() {
  const brandArg = parseArg("brands");
  if (!brandArg) {
    throw new Error("Missing required --brands=brand1,brand2,... argument");
  }

  const skipBuild = hasFlag("skip-build");
  const skipPivot = hasFlag("skip-pivot");
  const coreChunkSize = Math.max(1, Number.parseInt(parseArg("core-chunk-size") || "20", 10));
  const brands = brandArg
    .split(",")
    .map((brand) => brand.trim())
    .filter(Boolean)
    .map((brand) => ({ brand, slug: normalizeBrand(brand) }));

  const report: BatchReport = {
    generatedAt: new Date().toISOString(),
    skipBuild,
    skipPivot,
    coreChunkSize,
    brands: brands.map(({ brand, slug }) => ({
      brand,
      slug,
      status: "pending",
      deviceCount: 0,
    })),
  };
  writeReport(report);

  for (const status of report.brands) {
    if (!existsSync(scriptPathForBrand(status.slug))) {
      status.status = "failed";
      status.error = `Missing snapshot script for ${status.slug}`;
      writeReport(report);
      throw new Error(status.error);
    }

    try {
      await processBrandWithChunkSize(status, skipPivot, coreChunkSize);
      status.status = "completed";
      status.completedAt = new Date().toISOString();
      writeReport(report);
    } catch (error) {
      status.status = "failed";
      status.error = error instanceof Error ? error.message : String(error);
      writeReport(report);
      throw error;
    }
  }

  if (!skipBuild) {
    await runCommand(NPM_BIN, ["run", "build"]);
  }
}

async function processBrandWithChunkSize(status: BrandStatus, skipPivot: boolean, coreChunkSize: number) {
  console.log(`[batch] snapshot ${status.slug}`);
  await runCommand(NPM_BIN, ["run", `snapshot:${status.slug}`]);

  console.log(`[batch] details ${status.slug}`);
  await runCommand(NPX_BIN, [
    "tsx",
    "scripts/snapshot-device-details.ts",
    `--brands=${status.slug}`,
    "--min-delay-ms=0",
    "--max-delay-ms=0",
    "--max-attempts=30",
    "--rate-limit-wait-ms=10000",
    "--network-error-wait-ms=10000",
    "--no-skip-blocked",
    "--sync-on-rate-limit",
  ]);

  console.log(`[batch] parse ${status.slug}`);
  await runCommand(NPM_BIN, ["run", "specs:parse", "--", `--brands=${status.slug}`]);

  status.deviceCount = readDeviceCount(status.slug);

  for (let offset = 0; offset < status.deviceCount; offset += coreChunkSize) {
    const syncArgs = [
      "run",
      "specs:sync:snapshot-prisma",
      "--",
      `--brand=${status.slug}`,
      `--limit=${coreChunkSize}`,
      `--offset=${offset}`,
    ];
    await runRetryable(`core-sync ${status.slug} offset=${offset}`, 3, async () => {
      await runCommand(NPM_BIN, syncArgs);
    });
  }

  if (!skipPivot) {
    for (let offset = 0; offset < status.deviceCount; offset += 25) {
      try {
        await runRetryable(`pivot ${status.slug} offset=${offset}`, 3, async () => {
          await runCommand(NPM_BIN, [
            "run",
            "specs:pivot:backfill",
            "--",
            `--brand=${status.slug}`,
            "--limit=25",
            `--offset=${offset}`,
            "--sections-only",
          ]);
        });
      } catch (error) {
        console.warn(`[batch] falling back to update-pivot sync for ${status.slug} offset=${offset}: ${error instanceof Error ? error.message : String(error)}`);
        await runRetryable(`pivot-fallback ${status.slug} offset=${offset}`, 3, async () => {
          await runCommand(NPM_BIN, [
            "run",
            "specs:sync:snapshot-prisma",
            "--",
            `--brand=${status.slug}`,
            "--limit=25",
            `--offset=${offset}`,
            "--update-pivot",
            "--skip-keyfacts",
          ]);
        });
      }
    }
  }

  await runRetryable(`audit ${status.slug}`, 3, async () => {
    await runCommand(NPM_BIN, ["run", "specs:audit:snapshot-prisma", "--", `--brand=${status.slug}`]);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
