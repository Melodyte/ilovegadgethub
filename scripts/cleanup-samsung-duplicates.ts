import { existsSync, readFileSync } from "fs";
import path from "path";

type SupabaseRow = Record<string, unknown> & { id: string };

type SamsungDevice = {
  id: string;
  name: string;
  slug: string;
  releaseDate: string | null;
  updatedAt: string | null;
};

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

function normalizeSamsungDeviceName(name: string) {
  return name
    .replace(/\s*\((?:19|20)\d{2}\)/g, "")
    .replace(/\s+(?:19|20)\d{2}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getSamsungDeviceRank(device: SamsungDevice) {
  const slug = device.slug.toLowerCase();
  const name = device.name.toLowerCase();
  const releaseYear = device.releaseDate ? Number.parseInt(device.releaseDate.slice(0, 4), 10) : 0;
  const updatedAt = device.updatedAt ? Date.parse(device.updatedAt) : 0;
  let score = Number.isFinite(releaseYear) ? releaseYear : 0;

  if (!slug.includes("page")) score += 50;
  if (!slug.includes("usa")) score += 20;
  if (!slug.includes("duos")) score += 10;
  if (!name.match(/\b(?:19|20)\d{2}\b/)) score += 5;
  score += Math.max(0, 20 - slug.length / 4);
  score += Math.max(0, Math.floor(updatedAt / 1_000_000_000));
  return score;
}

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

async function restRequest<T>(tableName: string, pathSuffix: string, init: RequestInit): Promise<T> {
  const { supabaseUrl, serviceRoleKey } = getSupabaseConfig();
  const response = await fetch(`${supabaseUrl}/rest/v1/${tableName}${pathSuffix}`, {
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
    throw new Error(`Supabase request failed for ${tableName}${pathSuffix}: ${response.status} ${response.statusText} ${text}`);
  }

  if (response.status === 204) {
    return null as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function run() {
  loadEnvLocal();

  const brandRows = await restRequest<SupabaseRow[]>("Brand", "?slug=eq.samsung&select=id,slug", {
    method: "GET",
  });

  const brandId = brandRows[0]?.id;
  if (!brandId) {
    throw new Error("Unable to resolve Samsung brand ID");
  }

  const deviceRows = await restRequest<SamsungDevice[]>(
    "Device",
    `?brandId=eq.${encodeURIComponent(brandId)}&select=id,name,slug,releaseDate,updatedAt`,
    { method: "GET" },
  );

  const groups = new Map<string, SamsungDevice[]>();
  for (const device of deviceRows) {
    const canonicalName = normalizeSamsungDeviceName(device.name);
    const list = groups.get(canonicalName) ?? [];
    list.push({ ...device, name: canonicalName });
    groups.set(canonicalName, list);
  }

  let updated = 0;
  let deleted = 0;
  const duplicateGroups: string[] = [];

  for (const [canonicalName, devices] of groups.entries()) {
    const sorted = [...devices].sort((a, b) => getSamsungDeviceRank(b) - getSamsungDeviceRank(a));
    const survivor = sorted[0];
    if (devices.length > 1) {
      duplicateGroups.push(canonicalName);
    }

    await restRequest<SupabaseRow[]>(
      "Device",
      `?id=eq.${encodeURIComponent(survivor.id)}`,
      {
        method: "PATCH",
        headers: {
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          name: canonicalName,
          metaTitle: `${canonicalName} - Full Specifications`,
          metaDescription: `${canonicalName} detailed specifications, release info, and feature breakdown.`,
        }),
      },
    );
    updated += 1;

    for (const duplicate of sorted.slice(1)) {
      await restRequest<null>("Device", `?id=eq.${encodeURIComponent(duplicate.id)}`, {
        method: "DELETE",
      });
      deleted += 1;
    }
  }

  console.log(
    `Samsung duplicate cleanup complete. Groups merged: ${duplicateGroups.length}, survivors updated: ${updated}, duplicates deleted: ${deleted}.`,
  );
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
