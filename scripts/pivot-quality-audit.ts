import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseNumberArg, parseStringArg } from "./spec-pipeline-utils";

type Suspicious = {
  deviceId: string;
  modelName: string | null;
  field: string;
  factValue: unknown;
  rawRows: Array<{ section: string; label: string; value: string }>;
  why: string;
};

const KEY_SOURCE_ROWS: Record<string, Array<{ section: string; label: string }>> = {
  announcedDate: [{ section: "Launch", label: "Announced" }],
  status: [{ section: "Launch", label: "Status" }],
  batteryMah: [{ section: "Battery", label: "Type" }],
  displaySizeIn: [{ section: "Display", label: "Size" }],
  displayResolution: [{ section: "Display", label: "Resolution" }],
  refreshRateHz: [{ section: "Display", label: "Refresh rate" }, { section: "Display", label: "Features" }, { section: "Display", label: "Type" }],
  nfc: [{ section: "Comms", label: "NFC" }],
  esim: [{ section: "Body", label: "SIM" }],
  chipset: [{ section: "Platform", label: "Chipset" }],
  usbType: [{ section: "Comms", label: "USB" }],
  jack35mm: [{ section: "Sound", label: "3.5mm jack" }],
  memory: [{ section: "Memory", label: "Internal" }, { section: "Memory", label: "Card slot" }],
};

function yearFromModel(modelName: string | null): number | null {
  if (!modelName) return null;
  const m = modelName.match(/\b(20\d{2})\b/);
  if (m) return Number.parseInt(m[1], 10);
  const s = modelName.match(/\bGalaxy\s+S(\d{2})\b/i);
  if (s) {
    const yy = Number.parseInt(s[1], 10);
    if (yy >= 20 && yy <= 40) return 2000 + yy;
  }
  return null;
}

function isSuspicious(modelName: string | null, fact: { announcedDate: Date | null; status: string | null; batteryMah: number | null; displaySizeIn: number | null; displayResolutionW: number | null; displayResolutionH: number | null; refreshRateHz: number | null; chipset: string | null; nfc: boolean | null; esim: boolean | null; }): Array<{ field: string; why: string }> {
  const issues: Array<{ field: string; why: string }> = [];
  const expectedYear = yearFromModel(modelName);
  if (expectedYear && fact.announcedDate) {
    const y = fact.announcedDate.getUTCFullYear();
    if (Math.abs(y - expectedYear) >= 2) {
      issues.push({ field: "announcedDate", why: `Model-implied year ${expectedYear} is far from announced year ${y}` });
    }
  }
  if (fact.batteryMah !== null && (fact.batteryMah < 1000 || fact.batteryMah > 10000)) {
    issues.push({ field: "batteryMah", why: `batteryMah out of expected phone range: ${fact.batteryMah}` });
  }
  if (fact.displaySizeIn !== null && (fact.displaySizeIn < 3 || fact.displaySizeIn > 9)) {
    issues.push({ field: "displaySizeIn", why: `displaySizeIn out of expected phone range: ${fact.displaySizeIn}` });
  }
  if ((fact.displayResolutionW && !fact.displayResolutionH) || (!fact.displayResolutionW && fact.displayResolutionH)) {
    issues.push({ field: "displayResolution", why: "resolution width/height incomplete" });
  }
  if (fact.refreshRateHz !== null && ![60, 90, 120, 144, 165].includes(fact.refreshRateHz)) {
    issues.push({ field: "refreshRateHz", why: `refreshRateHz unusual: ${fact.refreshRateHz}` });
  }
  if (fact.chipset && /snapdragon\s*\/\s*exynos/i.test(fact.chipset)) {
    issues.push({ field: "chipset", why: "chipset is ambiguous combined text (Snapdragon / Exynos)" });
  }
  if (expectedYear && fact.status) {
    const statusYear = fact.status.match(/\b(20\d{2})\b/);
    if (statusYear && Math.abs(Number.parseInt(statusYear[1], 10) - expectedYear) >= 2) {
      issues.push({ field: "status", why: "status year appears inconsistent with S-series generation naming" });
    }
  }
  return issues;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "samsung");
  const limit = parseNumberArg(args, "limit", 3);

  const prisma = new PrismaClient();

  const facts = await prisma.deviceKeyFacts.findMany({
    where: { device: { brand: { slug: brand } } },
    orderBy: [{ updatedAt: "desc" }],
    take: limit,
    select: {
      deviceId: true,
      modelName: true,
      announcedDate: true,
      status: true,
      batteryMah: true,
      displaySizeIn: true,
      displayResolutionW: true,
      displayResolutionH: true,
      refreshRateHz: true,
      chipset: true,
      nfc: true,
      esim: true,
      usbType: true,
      jack35mm: true,
      updatedAt: true,
    },
  });

  const deviceIds = facts.map((f) => f.deviceId);
  const specRows = await prisma.deviceSpecItem.findMany({
    where: {
      deviceId: { in: deviceIds },
      OR: [
        { sectionName: "Launch" },
        { sectionName: "Battery" },
        { sectionName: "Display" },
        { sectionName: "Platform" },
        { sectionName: "Comms" },
        { sectionName: "Body" },
        { sectionName: "Sound" },
        { sectionName: "Memory" },
      ],
    },
    select: { deviceId: true, sectionName: true, label: true, value: true, sortOrder: true },
    orderBy: [{ deviceId: "asc" }, { sectionName: "asc" }, { sortOrder: "asc" }],
  });

  const rowsByDevice = new Map<string, typeof specRows>();
  for (const row of specRows) {
    const list = rowsByDevice.get(row.deviceId) || [];
    list.push(row);
    rowsByDevice.set(row.deviceId, list);
  }

  const suspicious: Suspicious[] = [];
  for (const fact of facts) {
    const findings = isSuspicious(fact.modelName, fact);
    for (const finding of findings) {
      const lookup = KEY_SOURCE_ROWS[finding.field] || [];
      const rawRows = (rowsByDevice.get(fact.deviceId) || [])
        .filter((row) =>
          lookup.some((key) => row.sectionName === key.section && row.label.toLowerCase() === key.label.toLowerCase()),
        )
        .map((row) => ({ section: row.sectionName, label: row.label, value: row.value }));

      suspicious.push({
        deviceId: fact.deviceId,
        modelName: fact.modelName,
        field: finding.field,
        factValue: (fact as Record<string, unknown>)[finding.field],
        rawRows,
        why: finding.why,
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        devicesAudited: facts,
        suspicious,
      },
      (_, v) => (typeof v === "bigint" ? v.toString() : v),
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
