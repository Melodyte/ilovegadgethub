import { existsSync, readFileSync } from "fs";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  loadEnvLocal,
  parseListArg,
  parsedSpecsPathForBrand,
  resolveBrandRefs,
} from "./spec-pipeline-utils";

type ParsedRow = {
  name: string;
  slugBase: string;
  gsmaId: string;
  specPageName?: string;
};

const BULK_UPDATE_SIZE = 250;

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

async function bulkUpdateNames(prisma: PrismaClient, updates: Array<{ id: string; to: string }>) {
  let updatedDevices = 0;
  let updatedKeyFacts = 0;

  for (const group of chunk(updates, BULK_UPDATE_SIZE)) {
    const values = Prisma.join(group.map((entry) => Prisma.sql`(${entry.id}, ${entry.to})`));

    updatedDevices += await prisma.$executeRaw`
      UPDATE "Device" AS d
      SET "name" = v.name
      FROM (VALUES ${values}) AS v(id, name)
      WHERE d.id = v.id
        AND d.name IS DISTINCT FROM v.name
    `;

    updatedKeyFacts += await prisma.$executeRaw`
      UPDATE device_key_facts AS k
      SET model_name = v.name,
          updated_at = NOW()
      FROM (VALUES ${values}) AS v(device_id, name)
      WHERE k.device_id = v.device_id
        AND k.model_name IS DISTINCT FROM v.name
    `;
  }

  return { updatedDevices, updatedKeyFacts };
}

async function syncBrandNames(prisma: PrismaClient, brandSlug: string) {
  const parsedPath = parsedSpecsPathForBrand(brandSlug);
  if (!existsSync(parsedPath)) {
    return { brand: brandSlug, skipped: true, reason: `Parsed specs file not found: ${parsedPath}` };
  }

  const parsedReport = JSON.parse(readFileSync(parsedPath, "utf8")) as { parsed: ParsedRow[] };
  const parsedBySlug = new Map<string, ParsedRow>();
  for (const parsed of parsedReport.parsed) {
    parsedBySlug.set(`${parsed.slugBase}-${parsed.gsmaId}`, parsed);
    parsedBySlug.set(parsed.slugBase, parsed);
  }

  const devices = await prisma.device.findMany({
    where: { brand: { slug: brandSlug } },
    select: {
      id: true,
      slug: true,
      name: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const updates = devices
    .map((device) => {
      const parsed = parsedBySlug.get(device.slug);
      const exactName = parsed?.specPageName || parsed?.name;
      if (!parsed || !exactName) return null;
      return {
        id: device.id,
        slug: device.slug,
        from: device.name,
        to: exactName,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .filter((entry) => entry.from !== entry.to);

  const { updatedDevices, updatedKeyFacts } = await bulkUpdateNames(prisma, updates);

  return {
    brand: brandSlug,
    skipped: false,
    devices: devices.length,
    parsedRows: parsedReport.parsed.length,
    updatedDevices,
    updatedKeyFacts,
    sampleUpdates: updates.slice(0, 10).map((entry) => ({ slug: entry.slug, from: entry.from, to: entry.to })),
  };
}

async function main() {
  loadEnvLocal();
  const requested = parseListArg(process.argv.slice(2), "brands");
  const brands = resolveBrandRefs(requested);
  if (brands.length === 0) throw new Error("No brands resolved. Use --brands=xiaomi,apple,samsung.");

  const prisma = new PrismaClient();
  const results = [];
  for (const brand of brands) {
    results.push(await syncBrandNames(prisma, brand.slug));
  }
  await prisma.$disconnect();

  console.log(JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
