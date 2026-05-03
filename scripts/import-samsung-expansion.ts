import { randomUUID } from "crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import path from "path";
import { Category, Status } from "@prisma/client";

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
  featured?: boolean;
};

function toDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`);
  }
  const parsed = new Date(value.replace(/,/g, ""));
  if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid date value: ${value}`);
  return parsed;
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
  createArchiveTabletSeed("Samsung Galaxy View 2", "samsung-galaxy-view-2", 549, "2019-04-23", "2019-05-01", {
    dimensions: "263.4 x 161.4 x 15 mm",
    weight: "2.2 kg",
    build: "Plastic body with kickstand",
    sim: "Nano-SIM",
    displayType: "PLS TFT",
    displaySize: "17.3 inches",
    resolution: "1080 x 1920 pixels",
    os: "Android 8.1 Oreo",
    chipset: "Exynos 7885",
    cpu: "Octa-core",
    gpu: "Mali-G71 MP2",
    memory: "64GB 3GB RAM",
    mainCamera: "5 MP",
    selfieCamera: "5 MP",
    battery: "12000 mAh",
    charging: "15W wired",
    colors: "Black",
    models: "SM-T927",
    testsPerformance: "Large-screen living-room tablet",
    testsDisplay: "Huge 17.3-inch panel",
    testsBattery: "Very long battery life",
  }),
];

function getSupabaseConfig() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl) {
    throw new Error("SUPABASE_URL is missing");
  }

  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  }

  return {
    supabaseUrl: supabaseUrl.replace(/\/$/, ""),
    serviceRoleKey,
  };
}

type SupabaseRow = { id: string };

async function restRequest<T>(tableNames: string[], pathSuffix: string, init: RequestInit): Promise<T> {
  const { supabaseUrl, serviceRoleKey } = getSupabaseConfig();
  const body = typeof init.body === "string" ? init.body : init.body ? String(init.body) : undefined;
  let lastError: string | null = null;

  for (const tableName of tableNames) {
    let attempt = 0;
    let networkError: unknown = null;

    while (attempt < 4) {
      try {
        const response = await fetch(`${supabaseUrl}/rest/v1/${tableName}${pathSuffix}`, {
          ...init,
          headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(init.headers || {}),
          },
          body,
        });

        if (response.status === 404) {
          lastError = `Table path not found: ${tableName}`;
          break;
        }

        if (!response.ok) {
          const text = await response.text();
          if (response.status >= 500 || response.status === 429) {
            networkError = new Error(`Supabase request failed for ${tableName}${pathSuffix}: ${response.status} ${response.statusText} ${text}`);
            attempt += 1;
            if (attempt < 4) {
              await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
              continue;
            }
          }
          throw new Error(`Supabase request failed for ${tableName}${pathSuffix}: ${response.status} ${response.statusText} ${text}`);
        }

        if (response.status === 204) {
          return null as T;
        }

        const text = await response.text();
        return (text ? JSON.parse(text) : null) as T;
      } catch (error) {
        networkError = error;
        attempt += 1;
        if (attempt < 4) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          continue;
        }
        throw error;
      }
    }

    if (networkError) {
      lastError = networkError instanceof Error ? networkError.message : String(networkError);
      continue;
    }
  }

  throw new Error(lastError || `Unable to resolve any table path from ${tableNames.join(", ")}`);
}

async function upsertSupabaseRow<T extends SupabaseRow>(
  tableNames: string[],
  payload: Record<string, unknown>,
  conflictColumn: string,
) {
  return restRequest<T[]>(
    tableNames,
    `?on_conflict=${encodeURIComponent(conflictColumn)}`,
    {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(payload),
    },
  );
}

async function main() {
  loadEnvLocal();

  const nowIso = new Date().toISOString();
  const batchLimit = Number.parseInt(process.env.SAMSUNG_IMPORT_LIMIT || "100", 10);
  const batchSize = Number.isFinite(batchLimit) && batchLimit > 0 ? batchLimit : 100;
  const checkpointFile = process.env.SAMSUNG_IMPORT_CHECKPOINT || path.resolve(process.cwd(), ".cache", "samsung-expansion-checkpoint.json");
  const startIndexEnv = Number.parseInt(process.env.SAMSUNG_IMPORT_OFFSET || "0", 10);
  let startIndex = Number.isFinite(startIndexEnv) && startIndexEnv >= 0 ? startIndexEnv : 0;
  if (existsSync(checkpointFile)) {
    try {
      const checkpointRaw = readFileSync(checkpointFile, "utf8");
      const checkpoint = JSON.parse(checkpointRaw) as { nextIndex?: number };
      if (typeof checkpoint.nextIndex === "number" && checkpoint.nextIndex >= 0) {
        startIndex = checkpoint.nextIndex;
      }
    } catch {
      // Ignore malformed checkpoint and continue from env/default offset.
    }
  }
  const brandRows = await upsertSupabaseRow<SupabaseRow>(
    ["Brand", "brand"],
    {
      id: randomUUID(),
      name: "Samsung",
      slug: "samsung",
      website: "https://www.samsung.com",
      description: "Samsung mobile phones and smart devices catalog.",
      updatedAt: nowIso,
    },
    "slug",
  );

  const brandId = brandRows[0]?.id;
  if (!brandId) {
    throw new Error("Unable to resolve Samsung brand ID after upsert");
  }

  let upserted = 0;
  const selectedDevices = devices.slice(startIndex, startIndex + batchSize);
  for (const item of selectedDevices) {
    const displaySpecs = item.fullSpecs.Display || {};
    const performanceSpecs = item.fullSpecs.Platform || {};
    const cameraSpecs = item.fullSpecs["Main Camera"] || {};
    const batterySpecs = item.fullSpecs.Battery || {};
    const connectivitySpecs = item.fullSpecs.Comms || {};
    const designSpecs = item.fullSpecs.Body || {};
    const softwareSpecs = { OS: item.fullSpecs.Platform?.OS || "" };

    await upsertSupabaseRow(
      ["Device", "device"],
      {
        id: randomUUID(),
        name: item.name,
        slug: item.slug,
        brandId,
        category: item.category,
        releaseDate: toDate(item.releaseDate).toISOString(),
        announcedDate: toDate(item.announcedDate).toISOString(),
        price: item.price,
        images: [item.image],
        mainImage: item.image,
        displaySpecs,
        performanceSpecs,
        cameraSpecs,
        batterySpecs,
        connectivitySpecs,
        designSpecs,
        softwareSpecs,
        fullSpecs: item.fullSpecs,
        specialFeatures: item.specialFeatures,
        featured: item.featured ?? false,
        status: Status.PUBLISHED,
        metaTitle: `${item.name} - Full Specifications`,
        metaDescription: `${item.name} detailed specifications, release info, and feature breakdown.`,
        updatedAt: nowIso,
      },
      "slug",
    );
    upserted += 1;
  }

  const nextIndex = startIndex + selectedDevices.length;
  mkdirSync(path.dirname(checkpointFile), { recursive: true });
  writeFileSync(checkpointFile, JSON.stringify({ nextIndex, total: devices.length, batchSize }, null, 2));

  console.log(`Samsung expansion import complete. Upserted: ${upserted} of ${selectedDevices.length} selected devices (batch size ${batchSize}, start index ${startIndex}, next index ${nextIndex}, total queued ${devices.length})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});