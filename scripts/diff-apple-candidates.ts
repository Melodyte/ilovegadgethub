import { existsSync, readFileSync } from "fs";
import path from "path";

type Candidate = {
  name: string;
  slug: string;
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

function extractLocalCandidates(filePath: string): Candidate[] {
  const source = readFileSync(filePath, "utf8");
  const seen = new Map<string, Candidate>();

  const helperPattern = /createApple(?:Phone|Tablet|Watch|Accessory)?Seed\(\s*"([^"]+)"\s*,\s*"([^"]+)"/g;
  for (const match of source.matchAll(helperPattern)) {
    const [, name, slug] = match;
    seen.set(slug, { name, slug });
  }

  const objectPattern = /name:\s*"([^"]+)"[\s\S]{0,500}?slug:\s*"([^"]+)"/g;
  for (const match of source.matchAll(objectPattern)) {
    const [, name, slug] = match;
    if (slug.startsWith("apple-")) {
      seen.set(slug, { name, slug });
    }
  }

  return [...seen.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

async function fetchAllAppleDbSlugs(): Promise<string[]> {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl) throw new Error("SUPABASE_URL is missing");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");

  const slugs: string[] = [];
  const pageSize = 250;

  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;
    const response = await fetch(
      `${supabaseUrl}/rest/v1/Device?select=slug&order=slug.asc&slug=like.apple-%25`,
      {
        method: "GET",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          Accept: "application/json",
          Range: `${from}-${to}`,
        },
      },
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to fetch Apple slugs: ${response.status} ${response.statusText} ${text}`);
    }

    const rows = (await response.json()) as Array<{ slug: string }>;
    slugs.push(...rows.map((row) => row.slug));

    if (rows.length < pageSize) break;
  }

  return [...new Set(slugs)].sort();
}

async function main() {
  loadEnvLocal();

  const localCandidates = extractLocalCandidates(path.resolve(process.cwd(), "scripts/import-apple-gap-batch.ts"));
  const localSlugSet = new Set(localCandidates.map((candidate) => candidate.slug));

  const dbSlugs = await fetchAllAppleDbSlugs();
  const dbSlugSet = new Set(dbSlugs);

  const localOnly = localCandidates.filter((candidate) => !dbSlugSet.has(candidate.slug));
  const dbOnly = dbSlugs.filter((slug) => !localSlugSet.has(slug));

  console.log(
    JSON.stringify(
      {
        localCandidateCount: localCandidates.length,
        dbAppleSlugCount: dbSlugs.length,
        localOnlyCount: localOnly.length,
        dbOnlyCount: dbOnly.length,
        localOnlySample: localOnly.slice(0, 25),
        dbOnlySample: dbOnly.slice(0, 25),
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
