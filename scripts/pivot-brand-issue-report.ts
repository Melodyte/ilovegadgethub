import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseNumberArg, parseStringArg } from "./spec-pipeline-utils";

type GroupCount = Record<string, number>;

function inc(map: GroupCount, key: string) {
  map[key] = (map[key] || 0) + 1;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "samsung");
  const limit = parseNumberArg(args, "limit", 20);
  const parserVersion = parseStringArg(args, "parser-version", "key-facts-v1");

  const prisma = new PrismaClient();

  const devices = await prisma.device.findMany({
    where: { brand: { slug: brand } },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true, name: true, slug: true },
  });

  const deviceIds = devices.map((d) => d.id);

  const [facts, issues, sampleRows] = await Promise.all([
    prisma.deviceKeyFacts.findMany({
      where: { deviceId: { in: deviceIds }, parserVersion },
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
      },
    }),
    prisma.deviceFactIssue.findMany({
      where: {
        deviceId: { in: deviceIds },
        parserVersion,
        status: { in: ["OPEN", "NEEDS_RESEARCH"] },
      },
      orderBy: [{ fieldKey: "asc" }, { confidence: "asc" }],
      select: {
        deviceId: true,
        fieldKey: true,
        rawValue: true,
        parsedValue: true,
        confidence: true,
        reason: true,
        status: true,
      },
    }),
    prisma.deviceSpecItem.findMany({
      where: {
        deviceId: { in: deviceIds },
        OR: [
          { sectionName: "Launch" },
          { sectionName: "Platform" },
          { sectionName: "Display" },
          { sectionName: "Battery" },
          { sectionName: "Comms" },
          { sectionName: "Body" },
          { sectionName: "Memory" },
          { sectionName: "Sound" },
        ],
      },
      select: {
        deviceId: true,
        sectionName: true,
        label: true,
        value: true,
      },
      orderBy: [{ deviceId: "asc" }, { sectionName: "asc" }, { sortOrder: "asc" }],
    }),
  ]);

  const byField: GroupCount = {};
  const byReason: GroupCount = {};
  const byFieldReason: GroupCount = {};

  for (const issue of issues) {
    inc(byField, issue.fieldKey);
    inc(byReason, issue.reason || "unknown");
    inc(byFieldReason, `${issue.fieldKey}::${issue.reason || "unknown"}`);
  }

  const nullByField: GroupCount = {};
  for (const fact of facts) {
    const entries: Array<[string, unknown]> = [
      ["announcedDate", fact.announcedDate],
      ["status", fact.status],
      ["batteryMah", fact.batteryMah],
      ["displaySizeIn", fact.displaySizeIn],
      ["displayResolutionW", fact.displayResolutionW],
      ["displayResolutionH", fact.displayResolutionH],
      ["refreshRateHz", fact.refreshRateHz],
      ["chipset", fact.chipset],
      ["nfc", fact.nfc],
      ["esim", fact.esim],
      ["usbType", fact.usbType],
      ["jack35mm", fact.jack35mm],
    ];
    for (const [field, value] of entries) {
      if (value === null) inc(nullByField, field);
    }
  }

  const rowsByDevice = new Map<string, typeof sampleRows>();
  for (const row of sampleRows) {
    const list = rowsByDevice.get(row.deviceId) || [];
    list.push(row);
    rowsByDevice.set(row.deviceId, list);
  }

  const sampleIssues = issues.slice(0, 12).map((issue) => ({
    ...issue,
    confidence: Number(issue.confidence.toString()),
    sourceRows: (rowsByDevice.get(issue.deviceId) || []).filter((row) => {
      if (issue.fieldKey === "announced_date" || issue.fieldKey === "status") return row.sectionName === "Launch";
      if (issue.fieldKey === "chipset") return row.sectionName === "Platform";
      if (issue.fieldKey.includes("display")) return row.sectionName === "Display";
      if (issue.fieldKey.includes("battery")) return row.sectionName === "Battery";
      if (issue.fieldKey === "nfc" || issue.fieldKey === "usb_type") return row.sectionName === "Comms";
      if (issue.fieldKey === "esim") return row.sectionName === "Body";
      if (issue.fieldKey.includes("ram") || issue.fieldKey.includes("storage")) return row.sectionName === "Memory";
      return false;
    }),
  }));

  console.log(
    JSON.stringify(
      {
        brand,
        limit,
        parserVersion,
        totals: {
          devices: devices.length,
          keyFactsRows: facts.length,
          openIssues: issues.length,
        },
        topIssueFields: Object.entries(byField).sort((a, b) => b[1] - a[1]).slice(0, 20),
        topIssueReasons: Object.entries(byReason).sort((a, b) => b[1] - a[1]).slice(0, 20),
        topIssueFieldReason: Object.entries(byFieldReason).sort((a, b) => b[1] - a[1]).slice(0, 20),
        nullFactsByField: Object.entries(nullByField).sort((a, b) => b[1] - a[1]),
        sampleIssues,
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
