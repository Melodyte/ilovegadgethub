/**
 * Full audit: Compare EVERY Samsung device in the DB against parsed HTML specs.
 * Reports all discrepancies field by field.
 */
import { readFileSync } from "fs";
import {
  loadEnvLocal,
  parsedSpecsPathForBrand,
  restRequest,
  parseGsmaDate,
} from "./spec-pipeline-utils";

type DbDevice = {
  id: string;
  name: string;
  slug: string;
  releaseDate: string | null;
  announcedDate: string | null;
  batterySpecs: any;
  displaySpecs: any;
};

type DbKeyFact = {
  device_id: string;
  battery_mah: number | null;
  refresh_rate_hz: number | null;
  display_size_in: number | null;
  announced_date: string | null;
  status: string | null;
  chipset: string | null;
};

async function main() {
  loadEnvLocal();

  // 1. Load ALL DB devices
  console.log("Fetching all Samsung devices from DB...");
  const brandRows = await restRequest<Array<{ id: string }>>(
    `Brand?slug=eq.samsung&select=id&limit=1`,
    { method: "GET" }
  );
  const brandId = brandRows[0]?.id;
  if (!brandId) throw new Error("Samsung brand not found");

  const allDevices: DbDevice[] = [];
  let offset = 0;
  while (true) {
    const chunk = await restRequest<DbDevice[]>(
      `Device?brandId=eq.${brandId}&select=id,name,slug,releaseDate,announcedDate,batterySpecs,displaySpecs&limit=1000&offset=${offset}`,
      { method: "GET" }
    );
    allDevices.push(...chunk);
    if (chunk.length < 1000) break;
    offset += 1000;
  }
  console.log(`Total DB devices: ${allDevices.length}`);

  // 2. Load ALL key facts
  const allKeyFacts: DbKeyFact[] = [];
  offset = 0;
  while (true) {
    const chunk = await restRequest<DbKeyFact[]>(
      `device_key_facts?select=device_id,battery_mah,refresh_rate_hz,display_size_in,announced_date,status,chipset&limit=1000&offset=${offset}`,
      { method: "GET" }
    );
    allKeyFacts.push(...chunk);
    if (chunk.length < 1000) break;
    offset += 1000;
  }
  const kfByDeviceId = new Map(allKeyFacts.map((kf) => [kf.device_id, kf]));
  console.log(`Total key facts rows: ${allKeyFacts.length}`);

  // 3. Load parsed specs
  const parsedPath = parsedSpecsPathForBrand("samsung");
  const parsedReport = JSON.parse(readFileSync(parsedPath, "utf8"));
  const parsedBySlug = new Map<string, any>();
  for (const p of parsedReport.parsed) {
    const slug1 = `${p.slugBase}-${p.gsmaId}`;
    const slug2 = p.slugBase;
    parsedBySlug.set(slug1, p);
    parsedBySlug.set(slug2, p);
  }
  console.log(`Total parsed specs: ${parsedReport.parsed.length}`);

  // 4. Audit every device
  const issues: Array<{
    slug: string;
    name: string;
    field: string;
    dbValue: any;
    expectedValue: any;
  }> = [];
  let devicesWithIssues = 0;
  let missingKeyFacts = 0;
  let missingParsed = 0;

  for (const device of allDevices) {
    const parsed = parsedBySlug.get(device.slug);
    if (!parsed) {
      missingParsed++;
      continue;
    }

    const deviceIssues: typeof issues = [];
    const kf = kfByDeviceId.get(device.id);

    // Check release date
    const expectedRelease = parseGsmaDate(parsed.fullSpecs?.Launch?.Status);
    if (expectedRelease) {
      const dbDate = device.releaseDate
        ? new Date(device.releaseDate).toISOString().split("T")[0]
        : null;
      const expDate = expectedRelease.toISOString().split("T")[0];
      if (dbDate !== expDate) {
        deviceIssues.push({
          slug: device.slug,
          name: device.name,
          field: "releaseDate",
          dbValue: dbDate,
          expectedValue: expDate,
        });
      }
    }

    // Check announced date
    const expectedAnnounced = parseGsmaDate(
      parsed.fullSpecs?.Launch?.Announced
    );
    if (expectedAnnounced) {
      const dbDate = device.announcedDate
        ? new Date(device.announcedDate).toISOString().split("T")[0]
        : null;
      const expDate = expectedAnnounced.toISOString().split("T")[0];
      if (dbDate !== expDate) {
        deviceIssues.push({
          slug: device.slug,
          name: device.name,
          field: "announcedDate",
          dbValue: dbDate,
          expectedValue: expDate,
        });
      }
    }

    // Check battery mAh from batterySpecs
    const expectedBatteryMah = parsed.batterySpecs?.capacityMah;
    const dbBatteryMah = device.batterySpecs?.capacityMah;
    if (expectedBatteryMah && dbBatteryMah !== expectedBatteryMah) {
      deviceIssues.push({
        slug: device.slug,
        name: device.name,
        field: "batterySpecs.capacityMah",
        dbValue: dbBatteryMah,
        expectedValue: expectedBatteryMah,
      });
    }

    // Check key facts exist
    if (!kf) {
      missingKeyFacts++;
      deviceIssues.push({
        slug: device.slug,
        name: device.name,
        field: "keyFacts",
        dbValue: "MISSING",
        expectedValue: "should exist",
      });
    } else {
      // Check key fact battery_mah
      if (expectedBatteryMah && kf.battery_mah !== expectedBatteryMah) {
        deviceIssues.push({
          slug: device.slug,
          name: device.name,
          field: "keyFacts.battery_mah",
          dbValue: kf.battery_mah,
          expectedValue: expectedBatteryMah,
        });
      }

      // Check key fact refresh_rate_hz
      const expectedHz = parsed.keyFacts?.refreshRateHz;
      if (expectedHz && kf.refresh_rate_hz !== expectedHz) {
        deviceIssues.push({
          slug: device.slug,
          name: device.name,
          field: "keyFacts.refresh_rate_hz",
          dbValue: kf.refresh_rate_hz,
          expectedValue: expectedHz,
        });
      }
    }

    if (deviceIssues.length > 0) {
      devicesWithIssues++;
      issues.push(...deviceIssues);
    }
  }

  // 5. Report
  console.log("\n========== AUDIT REPORT ==========");
  console.log(`Total devices in DB: ${allDevices.length}`);
  console.log(`Devices with parsed HTML: ${allDevices.length - missingParsed}`);
  console.log(`Devices missing parsed HTML: ${missingParsed}`);
  console.log(`Devices with key facts: ${allKeyFacts.length}`);
  console.log(`Devices MISSING key facts: ${missingKeyFacts}`);
  console.log(`Devices with issues: ${devicesWithIssues}`);
  console.log(`Total issues found: ${issues.length}`);

  if (issues.length > 0) {
    console.log("\n--- Issues by field ---");
    const byField = new Map<string, number>();
    for (const issue of issues) {
      byField.set(issue.field, (byField.get(issue.field) || 0) + 1);
    }
    for (const [field, count] of byField) {
      console.log(`  ${field}: ${count} discrepancies`);
    }

    console.log("\n--- Sample issues (first 30) ---");
    for (const issue of issues.slice(0, 30)) {
      console.log(
        `  [${issue.slug}] ${issue.field}: DB="${issue.dbValue}" => Expected="${issue.expectedValue}"`
      );
    }
  }
}

main().catch(console.error);
