import { spawn } from "child_process";
import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseListArg, parseNumberArg, parseStringArg } from "./spec-pipeline-utils";

type AuditJson = {
  scanned: number;
  offset: number;
  mismatch: number;
  queueWritten: number;
};

type ApplyJson = {
  scannedQueueRows: number;
  eligibleCandidates: number;
  attempted: number;
  applied: number;
  failed: number;
};

function runCommand(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("node", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) return resolve(stdout.trim());
      reject(new Error((stderr || stdout || `Command failed: ${args.join(" ")}`).trim()));
    });
  });
}

function parseJson<T>(text: string): T {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0 || end <= start) {
    throw new Error(`Could not parse JSON output: ${text.slice(0, 300)}`);
  }
  return JSON.parse(text.slice(start, end + 1)) as T;
}

async function retry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  let lastError: unknown = null;
  for (let i = 1; i <= attempts; i += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < attempts) {
        await new Promise((resolve) => setTimeout(resolve, i * 1000));
      }
    }
  }
  throw lastError;
}

async function runBrand(brand: string, totalDevices: number, batchSize: number) {
  let offset = 0;
  let totalScanned = 0;
  let totalMismatches = 0;
  let totalApplied = 0;

  console.log(`\n=== BRAND ${brand} (${totalDevices} devices) ===`);

  while (offset < totalDevices) {
    const auditOut = await retry(() =>
      runCommand([
        "--import",
        "tsx",
        "scripts/audit-gsmarena-images.ts",
        `--brands=${brand}`,
        `--offset=${offset}`,
        `--max-devices=${batchSize}`,
        "--queue",
      ]),
    );

    const audit = parseJson<AuditJson>(auditOut);
    totalScanned += audit.scanned;
    totalMismatches += audit.mismatch;

    const applyOut = await retry(() =>
      runCommand([
        "--import",
        "tsx",
        "scripts/apply-image-queue-fixes.ts",
        `--brands=${brand}`,
        `--limit=${Math.max(20, batchSize * 2)}`,
      ]),
    );
    const apply = parseJson<ApplyJson>(applyOut);
    totalApplied += apply.applied;

    console.log(
      JSON.stringify(
        {
          brand,
          offset,
          scanned: audit.scanned,
          mismatches: audit.mismatch,
          queueWritten: audit.queueWritten,
          applied: apply.applied,
          failed: apply.failed,
        },
        null,
        2,
      ),
    );

    if (audit.scanned < batchSize) break;
    offset += batchSize;
  }

  console.log(
    JSON.stringify(
      {
        brand,
        done: true,
        totalScanned,
        totalMismatches,
        totalApplied,
      },
      null,
      2,
    ),
  );
}

async function main() {
  loadEnvLocal();

  const args = process.argv.slice(2);
  const batchSize = parseNumberArg(args, "batch-size", 200);
  const startBrand = parseStringArg(args, "start-brand", "").trim().toLowerCase();
  const onlyBrands = parseListArg(args, "brands");
  const exclude = new Set(parseListArg(args, "exclude"));

  const prisma = new PrismaClient();
  const all = await prisma.brand.findMany({
    select: { slug: true, _count: { select: { devices: true } } },
    orderBy: { slug: "asc" },
  });
  await prisma.$disconnect();

  let brands = all
    .filter((b) => b._count.devices > 0)
    .map((b) => ({ slug: b.slug, count: b._count.devices }));

  if (onlyBrands.length > 0) {
    const set = new Set(onlyBrands);
    brands = brands.filter((b) => set.has(b.slug));
  }

  if (startBrand) {
    const index = brands.findIndex((b) => b.slug === startBrand);
    if (index >= 0) brands = brands.slice(index);
  }

  brands = brands.filter((b) => !exclude.has(b.slug));

  console.log(
    JSON.stringify(
      {
        runAt: new Date().toISOString(),
        totalBrands: brands.length,
        batchSize,
        startBrand: startBrand || null,
        firstBrands: brands.slice(0, 12),
      },
      null,
      2,
    ),
  );

  for (const brand of brands) {
    await runBrand(brand.slug, brand.count, batchSize);
  }

  console.log(JSON.stringify({ completedAt: new Date().toISOString(), status: "done" }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
