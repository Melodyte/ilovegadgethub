import { readFileSync } from "fs";
import { Prisma, PrismaClient } from "@prisma/client";
import { parseCsv } from "./pivot-correction-csv";
import { hasFlag, loadEnvLocal, parseStringArg } from "./spec-pipeline-utils";

type Action = "accept" | "research" | "resolve" | "skip";

type ParsedCorrection = {
  action: Action;
  deviceId: string;
  fieldKey: string;
  value: unknown;
  note: string;
};

const FIELD_KEYS = new Set([
  "brand",
  "model_name",
  "announced_date",
  "status",
  "display_size_in",
  "display_resolution",
  "refresh_rate_hz",
  "chipset",
  "ram_options_gb",
  "storage_options_gb",
  "card_slot",
  "battery_mah",
  "nfc",
  "esim",
  "usb_type",
  "jack_3_5mm",
]);

function parseBool(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  if (["true", "yes", "y", "1", "supported"].includes(normalized)) return true;
  if (["false", "no", "n", "0", "not supported", "none"].includes(normalized)) return false;
  throw new Error(`Expected boolean value, got "${raw}"`);
}

function parseNumberList(raw: string): number[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];
  const values = cleaned.startsWith("[")
    ? JSON.parse(cleaned)
    : cleaned.split(/[\/,;]/).map((part) => part.trim()).filter(Boolean);
  if (!Array.isArray(values)) throw new Error(`Expected number list, got "${raw}"`);
  return values.map((value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) throw new Error(`Invalid numeric option "${value}" in "${raw}"`);
    return parsed;
  });
}

function parseDate(raw: string): Date {
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) throw new Error(`Expected date value, got "${raw}"`);
  return parsed;
}

function parseCorrectionValue(fieldKey: string, raw: string): unknown {
  const value = raw.trim();
  if (!value) return null;

  if (fieldKey === "announced_date") return parseDate(value);
  if (fieldKey === "display_size_in") return Number.parseFloat(value);
  if (fieldKey === "refresh_rate_hz" || fieldKey === "battery_mah") return Number.parseInt(value, 10);
  if (fieldKey === "nfc" || fieldKey === "esim" || fieldKey === "jack_3_5mm") return parseBool(value);
  if (fieldKey === "ram_options_gb" || fieldKey === "storage_options_gb") return parseNumberList(value);
  if (fieldKey === "display_resolution") {
    const match = value.replace(/,/g, "").match(/(\d{3,5})\s*x\s*(\d{3,5})/i);
    if (!match) throw new Error(`Expected resolution like 1080x2340, got "${raw}"`);
    return { w: Number.parseInt(match[1], 10), h: Number.parseInt(match[2], 10) };
  }
  return value;
}

function validateParsedValue(fieldKey: string, value: unknown) {
  if (value === null) return;
  if (fieldKey === "display_size_in" && (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 20)) {
    throw new Error(`display_size_in looks invalid: ${value}`);
  }
  if (fieldKey === "refresh_rate_hz" && (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 500)) {
    throw new Error(`refresh_rate_hz looks invalid: ${value}`);
  }
  if (fieldKey === "battery_mah" && (typeof value !== "number" || !Number.isFinite(value) || value < 100 || value > 50000)) {
    throw new Error(`battery_mah looks invalid: ${value}`);
  }
}

function toJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function keyFactUpdate(fieldKey: string, value: unknown): Prisma.DeviceKeyFactsUpdateInput {
  if (fieldKey === "brand") return { brand: value as string | null };
  if (fieldKey === "model_name") return { modelName: value as string | null };
  if (fieldKey === "announced_date") return { announcedDate: value as Date | null };
  if (fieldKey === "status") return { status: value as string | null };
  if (fieldKey === "display_size_in") return { displaySizeIn: value as number | null };
  if (fieldKey === "display_resolution") {
    const resolution = value as { w: number; h: number } | null;
    return {
      displayResolutionW: resolution?.w || null,
      displayResolutionH: resolution?.h || null,
    };
  }
  if (fieldKey === "refresh_rate_hz") return { refreshRateHz: value as number | null };
  if (fieldKey === "chipset") return { chipset: value as string | null };
  if (fieldKey === "ram_options_gb") return { ramOptionsGb: toJson(value) };
  if (fieldKey === "storage_options_gb") return { storageOptionsGb: toJson(value) };
  if (fieldKey === "card_slot") return { cardSlot: value as string | null };
  if (fieldKey === "battery_mah") return { batteryMah: value as number | null };
  if (fieldKey === "nfc") return { nfc: value as boolean | null };
  if (fieldKey === "esim") return { esim: value as boolean | null };
  if (fieldKey === "usb_type") return { usbType: value as string | null };
  if (fieldKey === "jack_3_5mm") return { jack35mm: value as boolean | null };
  throw new Error(`Unsupported fieldKey "${fieldKey}"`);
}

function normalizeAction(raw: string): Action {
  const action = raw.trim().toLowerCase();
  if (action === "") return "skip";
  if (["accept", "research", "resolve", "skip"].includes(action)) return action as Action;
  throw new Error(`Unsupported action "${raw}"`);
}

function parseCorrections(filePath: string): ParsedCorrection[] {
  const rows = parseCsv(readFileSync(filePath, "utf8"));
  return rows.map((row, index) => {
    const action = normalizeAction(row.action || "");
    const deviceId = row.deviceId || "";
    const fieldKey = row.fieldKey || "";
    if (!deviceId) throw new Error(`Row ${index + 2}: missing deviceId`);
    if (!FIELD_KEYS.has(fieldKey)) throw new Error(`Row ${index + 2}: unsupported fieldKey "${fieldKey}"`);

    const value = parseCorrectionValue(fieldKey, row.correctedValue || "");
    validateParsedValue(fieldKey, value);

    if (action === "accept" && value === null) {
      throw new Error(`Row ${index + 2}: accept requires correctedValue`);
    }

    return {
      action,
      deviceId,
      fieldKey,
      value,
      note: row.note || "",
    };
  });
}

async function applyCorrection(prisma: PrismaClient, correction: ParsedCorrection, parserVersion: string, dryRun: boolean) {
  if (correction.action === "skip") return "skipped";

  if (dryRun) {
    return `${correction.action}:dry-run`;
  }

  await prisma.$transaction(async (tx) => {
    if (correction.action === "accept") {
      await tx.deviceKeyFacts.update({
        where: { deviceId: correction.deviceId },
        data: {
          ...keyFactUpdate(correction.fieldKey, correction.value),
          updatedAt: new Date(),
        },
      });
      await tx.deviceFactIssue.updateMany({
        where: {
          deviceId: correction.deviceId,
          fieldKey: correction.fieldKey,
          parserVersion,
          status: { in: ["OPEN", "NEEDS_RESEARCH"] },
        },
        data: {
          status: "RESOLVED",
          reason: correction.note ? `Manual correction accepted: ${correction.note}` : "Manual correction accepted",
          updatedAt: new Date(),
        },
      });
      return;
    }

    if (correction.action === "research") {
      await tx.deviceFactIssue.updateMany({
        where: {
          deviceId: correction.deviceId,
          fieldKey: correction.fieldKey,
          parserVersion,
          status: { in: ["OPEN", "NEEDS_RESEARCH"] },
        },
        data: {
          status: "NEEDS_RESEARCH",
          reason: correction.note ? `Needs research: ${correction.note}` : "Needs research",
          updatedAt: new Date(),
        },
      });
      return;
    }

    await tx.deviceFactIssue.updateMany({
      where: {
        deviceId: correction.deviceId,
        fieldKey: correction.fieldKey,
        parserVersion,
        status: { in: ["OPEN", "NEEDS_RESEARCH"] },
      },
      data: {
        status: "RESOLVED",
        reason: correction.note ? `Resolved manually: ${correction.note}` : "Resolved manually",
        updatedAt: new Date(),
      },
    });
  });

  return correction.action;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const file = parseStringArg(args, "file", "");
  const parserVersion = parseStringArg(args, "parser-version", "key-facts-v1");
  const dryRun = hasFlag(args, "dry-run");
  if (!file) throw new Error("Missing --file=path/to/corrections.csv");

  const corrections = parseCorrections(file);
  const prisma = new PrismaClient();
  const counts: Record<string, number> = {};

  for (const correction of corrections) {
    const result = await applyCorrection(prisma, correction, parserVersion, dryRun);
    counts[result] = (counts[result] || 0) + 1;
  }

  console.log(
    JSON.stringify(
      {
        appliedAt: new Date().toISOString(),
        dryRun,
        file,
        parserVersion,
        rows: corrections.length,
        counts,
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
