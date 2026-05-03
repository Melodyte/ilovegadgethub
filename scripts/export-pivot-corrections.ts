import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { csvEscape, toCsv, type CsvRow } from "./pivot-correction-csv";
import { loadEnvLocal, parseNumberArg, parseStringArg } from "./spec-pipeline-utils";

const HEADERS = [
  "action",
  "deviceId",
  "modelName",
  "fieldKey",
  "currentValue",
  "rawValue",
  "reason",
  "confidence",
  "correctedValue",
  "note",
  "sourceRows",
];

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function currentValueForField(fact: Record<string, unknown> | null, fieldKey: string): string {
  if (!fact) return "";
  const fieldMap: Record<string, string> = {
    brand: "brand",
    model_name: "modelName",
    announced_date: "announcedDate",
    status: "status",
    display_size_in: "displaySizeIn",
    display_resolution: "displayResolution",
    refresh_rate_hz: "refreshRateHz",
    chipset: "chipset",
    ram_options_gb: "ramOptionsGb",
    storage_options_gb: "storageOptionsGb",
    card_slot: "cardSlot",
    battery_mah: "batteryMah",
    nfc: "nfc",
    esim: "esim",
    usb_type: "usbType",
    jack_3_5mm: "jack35mm",
  };

  if (fieldKey === "display_resolution") {
    const w = fact.displayResolutionW;
    const h = fact.displayResolutionH;
    return w && h ? `${w}x${h}` : "";
  }

  return stringifyValue(fact[fieldMap[fieldKey] || fieldKey]);
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "samsung");
  const limit = parseNumberArg(args, "limit", 100);
  const parserVersion = parseStringArg(args, "parser-version", "key-facts-v1");
  const output = parseStringArg(args, "out", path.join("data", "manual-corrections", `${brand}-pivot-corrections.csv`));

  const prisma = new PrismaClient();

  const issues = await prisma.deviceFactIssue.findMany({
    where: {
      parserVersion,
      status: { in: ["OPEN", "NEEDS_RESEARCH"] },
      device: { brand: { slug: brand } },
    },
    orderBy: [{ fieldKey: "asc" }, { createdAt: "asc" }],
    take: limit,
    select: {
      deviceId: true,
      fieldKey: true,
      rawValue: true,
      confidence: true,
      reason: true,
      device: {
        select: {
          name: true,
          keyFacts: true,
          specItems: {
            where: {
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
            orderBy: [{ sectionName: "asc" }, { sortOrder: "asc" }],
            select: { sectionName: true, label: true, value: true },
          },
        },
      },
    },
  });

  const rows: CsvRow[] = issues.map((issue) => {
    const fact = issue.device.keyFacts as unknown as Record<string, unknown> | null;
    const sourceRows = issue.device.specItems
      .filter((row) => {
        if (issue.fieldKey === "announced_date" || issue.fieldKey === "status") return row.sectionName === "Launch";
        if (issue.fieldKey === "chipset") return row.sectionName === "Platform";
        if (issue.fieldKey.startsWith("display") || issue.fieldKey === "refresh_rate_hz") return row.sectionName === "Display";
        if (issue.fieldKey === "battery_mah") return row.sectionName === "Battery";
        if (issue.fieldKey === "nfc" || issue.fieldKey === "usb_type") return row.sectionName === "Comms";
        if (issue.fieldKey === "esim") return row.sectionName === "Body";
        if (issue.fieldKey.includes("ram") || issue.fieldKey.includes("storage") || issue.fieldKey === "card_slot") return row.sectionName === "Memory";
        return true;
      })
      .map((row) => `${row.sectionName} / ${row.label}: ${row.value}`)
      .join(" | ");

    return {
      action: "",
      deviceId: issue.deviceId,
      modelName: issue.device.name,
      fieldKey: issue.fieldKey,
      currentValue: currentValueForField(fact, issue.fieldKey),
      rawValue: issue.rawValue || "",
      reason: issue.reason || "",
      confidence: issue.confidence.toString(),
      correctedValue: "",
      note: "",
      sourceRows,
    };
  });

  mkdirSync(path.dirname(output), { recursive: true });
  writeFileSync(output, toCsv(rows, HEADERS), "utf8");

  console.log(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        brand,
        parserVersion,
        rows: rows.length,
        output,
        actions: ["accept", "research", "resolve", "skip"],
        csvHeaders: HEADERS.map(csvEscape),
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
