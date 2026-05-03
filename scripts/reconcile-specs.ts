import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { performance } from "perf_hooks";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  Candidate,
  classifyMismatch,
  computeConfidenceScore,
  hashNormalized,
  normalizeField,
  queuePolicy,
  shouldAutoAccept,
  SourceType,
} from "./spec-reconcile-core";
import { hasFlag, loadEnvLocal, parseNumberArg, parseStringArg } from "./spec-pipeline-utils";

type DeviceRow = {
  id: string;
  name: string;
  slug: string;
  brandId: string;
  releaseDate: Date | null;
  announcedDate: Date | null;
  displaySpecs: Record<string, unknown> | null;
  performanceSpecs: Record<string, unknown> | null;
  cameraSpecs: Record<string, unknown> | null;
  batterySpecs: Record<string, unknown> | null;
  connectivitySpecs: Record<string, unknown> | null;
  designSpecs: Record<string, unknown> | null;
  softwareSpecs: Record<string, unknown> | null;
  fullSpecs: Record<string, Record<string, string>> | null;
  brand: { name: string; slug: string };
};

type VariantRow = { id: bigint; modelNumber: string | null; region: string | null; sku: string | null };
type CurrentRow = { id: bigint; valueJson: unknown; confidenceScore: number; sourceType: SourceType };
type DecisionType = "AUTO_ACCEPTED" | "AUTO_REJECTED" | "REVIEW_ACCEPTED" | "REVIEW_REJECTED" | "DEFERRED";
type PreloadedState = {
  observationIdByKey: Map<string, bigint>;
  normalizedByKey: Map<string, { id: bigint; parseConfidence: number; normalizedJson: unknown }>;
  decisionByKey: Map<string, { id: bigint; reason: string | null }>;
  queueByKey: Map<string, { id: bigint; priority: number; notes: string | null; status: string }>;
};
const QUEUE_MISMATCH_TYPES = new Set([
  "FORMAT_ONLY_DIFFERENCE",
  "POSSIBLE_VARIANT_DIFFERENCE",
  "SOURCE_CONFLICT",
  "MISSING",
  "LOW_CONFIDENCE_PARSE",
  "NEEDS_MANUAL_REVIEW",
]);

const PARSER_VERSION = "spec-reconcile-v1";
const SOURCE_TYPE: SourceType = "aggregator_import";
const SOURCE_URL = "internal://aggregator-import/current-device-rows";
const SOURCE_PUBLISHER = "ilovegadgethub";
let prisma: PrismaClient;
type TimerBuckets = {
  fetchDevicesMs: number;
  preloadCurrentValuesMs: number;
  normalizationMs: number;
  dbWritesMs: number;
  queueWritesMs: number;
};

function measureSync<T>(timers: TimerBuckets, key: keyof TimerBuckets, fn: () => T): T {
  const start = performance.now();
  try {
    return fn();
  } finally {
    timers[key] += performance.now() - start;
  }
}

async function measureAsync<T>(timers: TimerBuckets, key: keyof TimerBuckets, fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await fn();
  } finally {
    timers[key] += performance.now() - start;
  }
}

function prepareDbEnv() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing");
  }
}

function observationMapKey(fieldKey: string, rawValueKey: string): string {
  return `${fieldKey}::${rawValueKey}`;
}

function normalizedMapKey(observationId: bigint, normalizedHash: string, classification: string): string {
  return `${observationId.toString()}::${normalizedHash}::${classification}`;
}

function decisionMapKey(fieldKey: string, candidateNormalizedValueId: bigint, decision: DecisionType): string {
  return `${fieldKey}::${candidateNormalizedValueId.toString()}::${decision}`;
}

function queueMapKey(fieldKey: string, mismatchType: string): string {
  return `${fieldKey}::${mismatchType}`;
}

function asNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  if (value && typeof value === "object" && "toString" in (value as Record<string, unknown>)) {
    return Number((value as { toString(): string }).toString());
  }
  return 0;
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asSpecsSections(value: unknown): Record<string, Record<string, string>> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, Record<string, string>>;
}

function dateToText(value: Date | null): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

function toInputJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

async function upsertSource(): Promise<bigint> {
  const row = await prisma.specSource.upsert({
    where: { sourceUrl: SOURCE_URL },
    create: {
      sourceUrl: SOURCE_URL,
      sourceType: SOURCE_TYPE,
      sourceTrust: new Prisma.Decimal("0.60"),
      publisher: SOURCE_PUBLISHER,
      sourceLastSeen: new Date(),
    },
    update: {
      sourceType: SOURCE_TYPE,
      sourceTrust: new Prisma.Decimal("0.60"),
      publisher: SOURCE_PUBLISHER,
      sourceLastSeen: new Date(),
    },
    select: { id: true },
  });
  return row.id;
}

async function getOrCreatePrimaryVariant(device: DeviceRow, modelNumber: string | null): Promise<VariantRow> {
  const existing = await prisma.deviceVariant.findFirst({
    where: {
      deviceId: device.id,
      modelNumber,
      region: null,
      sku: null,
    },
    select: {
      id: true,
      modelNumber: true,
      region: true,
      sku: true,
    },
  });
  if (existing) return existing;

  try {
    return await prisma.deviceVariant.create({
      data: {
        deviceId: device.id,
        modelNumber,
        region: null,
        sku: null,
        isPrimary: true,
      },
      select: {
        id: true,
        modelNumber: true,
        region: true,
        sku: true,
      },
    });
  } catch (error) {
    const raced = await prisma.deviceVariant.findFirst({
      where: {
        deviceId: device.id,
        modelNumber,
        region: null,
        sku: null,
      },
      select: {
        id: true,
        modelNumber: true,
        region: true,
        sku: true,
      },
    });
    if (raced) return raced;
    throw error;
  }
}

async function getCurrentValue(deviceVariantId: bigint, fieldKey: string): Promise<CurrentRow | null> {
  const row = await prisma.deviceSpecCurrent.findUnique({
    where: {
      deviceVariantId_fieldKey: {
        deviceVariantId,
        fieldKey,
      },
    },
    include: {
      source: {
        select: { sourceType: true },
      },
    },
  });

  if (!row) return null;
  return {
    id: row.id,
    valueJson: row.valueJson,
    confidenceScore: Number(row.confidenceScore.toString()),
    sourceType: row.source.sourceType,
  };
}

async function getCurrentValuesMap(deviceVariantId: bigint): Promise<Map<string, CurrentRow>> {
  const rows = await prisma.deviceSpecCurrent.findMany({
    where: { deviceVariantId },
    include: {
      source: {
        select: { sourceType: true },
      },
    },
  });

  const map = new Map<string, CurrentRow>();
  for (const row of rows) {
    map.set(row.fieldKey, {
      id: row.id,
      valueJson: row.valueJson,
      confidenceScore: Number(row.confidenceScore.toString()),
      sourceType: row.source.sourceType,
    });
  }
  return map;
}

async function preloadState(
  deviceVariantId: bigint,
  sourceId: bigint,
  fieldKeys: string[],
): Promise<PreloadedState> {
  const [observations, normalizedValues, decisions, queueRows] = await Promise.all([
    prisma.specObservation.findMany({
      where: {
        deviceVariantId,
        sourceId,
        parserVersion: PARSER_VERSION,
        fieldKey: { in: fieldKeys },
      },
      select: {
        id: true,
        fieldKey: true,
        rawValueKey: true,
      },
    }),
    prisma.specNormalizedValue.findMany({
      where: {
        observation: {
          deviceVariantId,
          sourceId,
          parserVersion: PARSER_VERSION,
          fieldKey: { in: fieldKeys },
        },
      },
      select: {
        id: true,
        observationId: true,
        normalizedHash: true,
        classification: true,
        parseConfidence: true,
        normalizedJson: true,
      },
    }),
    prisma.specReconciliationDecision.findMany({
      where: {
        deviceVariantId,
        fieldKey: { in: fieldKeys },
      },
      select: {
        id: true,
        fieldKey: true,
        candidateNormalizedValueId: true,
        decision: true,
        reason: true,
      },
    }),
    prisma.specReviewQueue.findMany({
      where: {
        deviceVariantId,
        fieldKey: { in: fieldKeys },
        status: { in: ["OPEN", "IN_REVIEW"] },
      },
      select: {
        id: true,
        fieldKey: true,
        mismatchType: true,
        priority: true,
        notes: true,
        status: true,
      },
    }),
  ]);

  const observationIdByKey = new Map<string, bigint>();
  for (const row of observations) {
    observationIdByKey.set(observationMapKey(row.fieldKey, row.rawValueKey), row.id);
  }

  const normalizedByKey = new Map<string, { id: bigint; parseConfidence: number; normalizedJson: unknown }>();
  for (const row of normalizedValues) {
    normalizedByKey.set(
      normalizedMapKey(row.observationId, row.normalizedHash, row.classification),
      {
        id: row.id,
        parseConfidence: asNumber(row.parseConfidence),
        normalizedJson: row.normalizedJson,
      },
    );
  }

  const decisionByKey = new Map<string, { id: bigint; reason: string | null }>();
  for (const row of decisions) {
    decisionByKey.set(
      decisionMapKey(row.fieldKey, row.candidateNormalizedValueId, row.decision as DecisionType),
      {
        id: row.id,
        reason: row.reason,
      },
    );
  }

  const queueByKey = new Map<string, { id: bigint; priority: number; notes: string | null; status: string }>();
  for (const row of queueRows) {
    queueByKey.set(queueMapKey(row.fieldKey, row.mismatchType), {
      id: row.id,
      priority: row.priority,
      notes: row.notes,
      status: row.status,
    });
  }

  return { observationIdByKey, normalizedByKey, decisionByKey, queueByKey };
}

async function insertObservation(deviceVariantId: bigint, fieldKey: string, rawValue: string | null, sourceId: bigint): Promise<bigint> {
  const rawValueKey = (rawValue || "").trim();
  const row = await prisma.specObservation.upsert({
    where: {
      deviceVariantId_fieldKey_parserVersion_sourceId_rawValueKey: {
        deviceVariantId,
        fieldKey,
        parserVersion: PARSER_VERSION,
        sourceId,
        rawValueKey,
      },
    },
    create: {
      deviceVariantId,
      fieldKey,
      rawValue,
      rawValueKey,
      parserVersion: PARSER_VERSION,
      sourceId,
    },
    update: {
      rawValue,
      observedAt: new Date(),
    },
    select: { id: true },
  });
  return row.id;
}

async function insertNormalizedValue(
  observationId: bigint,
  normalized: unknown,
  parseConfidence: number,
  classification: string,
): Promise<bigint> {
  const normalizedHash = hashNormalized(normalized);
  const row = await prisma.specNormalizedValue.upsert({
    where: {
      observationId_normalizedHash_classification: {
        observationId,
        normalizedHash,
        classification: classification as Prisma.SpecMismatchClassification,
      },
    },
    create: {
      observationId,
      normalizedJson: toInputJson(normalized),
      normalizedHash,
      parseConfidence: new Prisma.Decimal(parseConfidence.toFixed(3)),
      classification: classification as Prisma.SpecMismatchClassification,
    },
    update: {
      normalizedJson: toInputJson(normalized),
      parseConfidence: new Prisma.Decimal(parseConfidence.toFixed(3)),
    },
    select: { id: true },
  });
  return row.id;
}

async function upsertCurrentValue(
  deviceVariantId: bigint,
  fieldKey: string,
  normalized: unknown,
  confidenceScore: number,
  sourceId: bigint,
) {
  await prisma.deviceSpecCurrent.upsert({
    where: {
      deviceVariantId_fieldKey: {
        deviceVariantId,
        fieldKey,
      },
    },
    create: {
      deviceVariantId,
      fieldKey,
      valueJson: toInputJson(normalized),
      confidenceScore: new Prisma.Decimal(confidenceScore.toFixed(3)),
      sourceId,
      parserVersion: PARSER_VERSION,
    },
    update: {
      valueJson: toInputJson(normalized),
      confidenceScore: new Prisma.Decimal(confidenceScore.toFixed(3)),
      sourceId,
      parserVersion: PARSER_VERSION,
      updatedAt: new Date(),
    },
  });
}

async function insertDecision(
  deviceVariantId: bigint,
  fieldKey: string,
  candidateNormalizedValueId: bigint,
  decision: DecisionType,
  reason: string,
) {
  await prisma.specReconciliationDecision.upsert({
    where: {
      deviceVariantId_fieldKey_candidateNormalizedValueId_decision: {
        deviceVariantId,
        fieldKey,
        candidateNormalizedValueId,
        decision: decision as Prisma.SpecDecision,
      },
    },
    create: {
      deviceVariantId,
      fieldKey,
      candidateNormalizedValueId,
      decision: decision as Prisma.SpecDecision,
      reason,
      decidedBy: "system",
    },
    update: {
      reason,
      decidedAt: new Date(),
    },
  });
}

async function upsertReviewQueue(deviceVariantId: bigint, fieldKey: string, mismatchType: string, priority: number, notes: string) {
  const mismatch = mismatchType as Prisma.SpecReviewMismatchType;
  const updated = await prisma.specReviewQueue.updateMany({
    where: {
      deviceVariantId,
      fieldKey,
      mismatchType: mismatch,
      status: { in: ["OPEN", "IN_REVIEW"] },
    },
    data: {
      priority,
      notes,
      updatedAt: new Date(),
    },
  });
  if (updated.count > 0) return;

  try {
    await prisma.specReviewQueue.create({
      data: {
        deviceVariantId,
        fieldKey,
        priority,
        status: "OPEN",
        mismatchType: mismatch,
        notes,
      },
    });
    return;
  } catch (error) {
    // Handle concurrent creator race against partial unique index on OPEN/IN_REVIEW.
    await prisma.specReviewQueue.updateMany({
      where: {
        deviceVariantId,
        fieldKey,
        mismatchType: mismatch,
        status: { in: ["OPEN", "IN_REVIEW"] },
      },
      data: {
        priority,
        notes,
        updatedAt: new Date(),
      },
    });
    return;
  }
}

async function dismissReviewQueue(deviceVariantId: bigint, fieldKey: string, mismatchType: string, reason: string) {
  if (!QUEUE_MISMATCH_TYPES.has(mismatchType)) return;
  await prisma.specReviewQueue.updateMany({
    where: {
      deviceVariantId,
      fieldKey,
      mismatchType: mismatchType as Prisma.SpecReviewMismatchType,
      status: { in: ["OPEN", "IN_REVIEW"] },
    },
    data: {
      status: "DISMISSED",
      notes: `${reason}`,
      updatedAt: new Date(),
    },
  });
}

function extractCanonicalRawFields(device: DeviceRow): Record<string, string | null> {
  const full = device.fullSpecs || {};
  const launch = full.Launch || {};
  const body = full.Body || {};
  const display = full.Display || {};
  const platform = full.Platform || {};
  const memory = full.Memory || {};
  const mainCam = full["Main Camera"] || {};
  const selfie = full["Selfie camera"] || {};
  const battery = full.Battery || {};
  const sound = full.Sound || {};
  const comms = full.Comms || {};
  const network = full.Network || {};
  const misc = full.Misc || {};

  const displaySpecs = device.displaySpecs || {};
  const performance = device.performanceSpecs || {};
  const camera = device.cameraSpecs || {};
  const batterySpecs = device.batterySpecs || {};
  const conn = device.connectivitySpecs || {};
  const design = device.designSpecs || {};

  const modelNumber = coalesceText(misc.Models);
  const sim = coalesceText(body.SIM, asText(design.sim));
  const esimSignal = sim && /esim/i.test(sim) ? "yes" : null;

  return {
    brand: device.brand?.name || null,
    model_name: device.name,
    model_number: modelNumber,
    device_family: inferDeviceFamily(device.name),
    region: inferRegion(modelNumber),
    announced_date: coalesceText(launch.Announced, dateToText(device.announcedDate)),
    released_date: coalesceText(launch.Status, dateToText(device.releaseDate)),
    status: coalesceText(launch.Status),
    body_dimensions_mm: coalesceText(body.Dimensions, asText(design.dimensions)),
    body_weight_g: coalesceText(body.Weight, asText(design.weight)),
    display_type: coalesceText(display.Type, asText(displaySpecs.type)),
    display_size_in: coalesceText(display.Size, asText(displaySpecs.size)),
    display_resolution_w: coalesceText(display.Resolution, asText(displaySpecs.resolution)),
    display_resolution_h: coalesceText(display.Resolution, asText(displaySpecs.resolution)),
    refresh_rate_hz: coalesceText(asText(displaySpecs.refreshRate), display.Features, display.Type),
    chipset: coalesceText(platform.Chipset, asText(performance.chipset)),
    cpu: coalesceText(platform.CPU, asText(performance.cpu)),
    gpu: coalesceText(platform.GPU, asText(performance.gpu)),
    os: coalesceText(platform.OS, asText(performance.os)),
    ram_options_gb: coalesceText(asText(performance.memory), memory.Internal),
    storage_options_gb: coalesceText(memory.Internal, asText(performance.memory)),
    card_slot: coalesceText(memory["Card slot"]),
    rear_camera_modules: coalesceText(mainCam.Single, mainCam.Dual, mainCam.Triple, mainCam.Quad, asText(camera.main)),
    front_camera_modules: coalesceText(selfie.Single, selfie.Dual, asText(camera.selfie)),
    battery_mah: coalesceText(battery.Type, asText(batterySpecs.type)),
    charging_wired_w: coalesceText(battery.Charging, asText(batterySpecs.charging)),
    charging_wireless_w: coalesceText(battery.Charging, asText(batterySpecs.charging)),
    sim_type: sim,
    esim: coalesceText(esimSignal),
    nfc: coalesceText(comms.NFC, asText(conn.nfc)),
    usb_type: coalesceText(comms.USB, asText(conn.usb)),
    jack_3_5mm: coalesceText(sound["3.5mm jack"]),
    wlan: coalesceText(comms.WLAN, asText(conn.wlan)),
    bluetooth: coalesceText(comms.Bluetooth, asText(conn.bluetooth)),
    positioning: coalesceText(comms.Positioning, asText(conn.gps)),
    bands_2g: coalesceText(network["2G bands"], asText(conn.bands2g)),
    bands_3g: coalesceText(network["3G bands"], asText(conn.bands3g)),
    bands_4g: coalesceText(network["4G bands"], asText(conn.bands4g)),
    bands_5g: coalesceText(network["5G bands"], asText(conn.bands5g)),
  };
}

function inferDeviceFamily(name: string): string | null {
  const normalized = name.replace(/\s+/g, " ").trim();
  const familyMatch = normalized.match(/^([A-Za-z]+(?:\s+[A-Za-z]+)?)/);
  return familyMatch?.[1] || null;
}

function inferRegion(modelNumber: string | null): string | null {
  if (!modelNumber) return null;
  const lower = modelNumber.toLowerCase();
  if (/\beu\b/.test(lower)) return "EU";
  if (/\bus\b/.test(lower)) return "US";
  if (/\bcn\b/.test(lower)) return "CN";
  if (/\bin\b/.test(lower)) return "IN";
  return null;
}

function asText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return null;
}

function coalesceText(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (value && value.trim().length > 0) return value.trim();
  }
  return null;
}

async function fetchDevices(brandSlug: string, limit: number): Promise<DeviceRow[]> {
  const rows = await prisma.device.findMany({
    where: brandSlug ? { brand: { slug: brandSlug } } : undefined,
    include: {
      brand: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    brandId: row.brandId,
    releaseDate: row.releaseDate,
    announcedDate: row.announcedDate,
    displaySpecs: asObject(row.displaySpecs),
    performanceSpecs: asObject(row.performanceSpecs),
    cameraSpecs: asObject(row.cameraSpecs),
    batterySpecs: asObject(row.batterySpecs),
    connectivitySpecs: asObject(row.connectivitySpecs),
    designSpecs: asObject(row.designSpecs),
    softwareSpecs: asObject(row.softwareSpecs),
    fullSpecs: asSpecsSections(row.fullSpecs),
    brand: {
      name: row.brand.name,
      slug: row.brand.slug,
    },
  }));
}

async function main() {
  prepareDbEnv();
  prisma = new PrismaClient();
  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "");
  const limit = parseNumberArg(args, "limit", 300);
  const dryRun = hasFlag(args, "dry-run");

  const sourceId = dryRun ? null : await upsertSource();
  const timers: TimerBuckets = {
    fetchDevicesMs: 0,
    preloadCurrentValuesMs: 0,
    normalizationMs: 0,
    dbWritesMs: 0,
    queueWritesMs: 0,
  };

  const devices = await measureAsync(timers, "fetchDevicesMs", async () => fetchDevices(brand, limit));

  const counters = {
    devices: devices.length,
    observed: 0,
    normalized: 0,
    autoAccepted: 0,
    deferred: 0,
    queued: 0,
    queueSuppressed: 0,
    matched: 0,
  };

  for (const device of devices) {
    const rawFields = extractCanonicalRawFields(device);
    const fieldKeys = Object.keys(rawFields);
    const modelNumber = rawFields.model_number;
    const variant = dryRun ? null : await getOrCreatePrimaryVariant(device, modelNumber);
    const currentByField = dryRun || !variant
      ? null
      : await measureAsync(timers, "preloadCurrentValuesMs", async () => getCurrentValuesMap(variant.id));
    const preloaded = dryRun || !variant || !sourceId
      ? null
      : await measureAsync(timers, "preloadCurrentValuesMs", async () => preloadState(variant.id, sourceId, fieldKeys));
    const variantTag = `${modelNumber || "unknown"}_${rawFields.region || "global"}`;

    for (const [fieldKey, rawValue] of Object.entries(rawFields)) {
      const normalization = measureSync(timers, "normalizationMs", () => normalizeField(fieldKey, rawValue));
      const current = dryRun || !currentByField ? null : (currentByField.get(fieldKey) ?? null);
      const currentSourceType = dryRun || !current ? "community" : current.sourceType;

      const candidate: Candidate = {
        fieldKey,
        rawValue,
        normalized: normalization.normalized,
        parserConfidence: normalization.parserConfidence,
        sourceType: SOURCE_TYPE,
        variantTag,
        sourceLastSeen: new Date(),
      };

      const mismatch = classifyMismatch(
        {
          normalized: current?.valueJson ?? null,
          confidenceScore: Number(current?.confidenceScore || 0),
          sourceType: currentSourceType,
          variantTag,
        },
        candidate,
      );

      const score = computeConfidenceScore(candidate);
      const autoAccept = shouldAutoAccept(
        {
          normalized: current?.valueJson ?? null,
          confidenceScore: Number(current?.confidenceScore || 0),
          sourceType: currentSourceType,
          variantTag,
        },
        candidate,
        mismatch,
      );

      if (mismatch === "MATCH") counters.matched += 1;
      if (dryRun) {
        counters.normalized += 1;
        continue;
      }

      if (!variant || !sourceId) continue;
      const rawValueKey = (rawValue || "").trim();
      const obsKey = observationMapKey(fieldKey, rawValueKey);
      let observationId = preloaded?.observationIdByKey.get(obsKey) ?? null;
      if (!observationId) {
        observationId = await measureAsync(timers, "dbWritesMs", async () => insertObservation(variant.id, fieldKey, rawValue, sourceId));
        preloaded?.observationIdByKey.set(obsKey, observationId);
      }
      counters.observed += 1;
      const normalizedHash = hashNormalized(normalization.normalized);
      const normKey = normalizedMapKey(observationId, normalizedHash, mismatch);
      let normalizedId = preloaded?.normalizedByKey.get(normKey)?.id ?? null;
      if (!normalizedId) {
        normalizedId = await measureAsync(
          timers,
          "dbWritesMs",
          async () => insertNormalizedValue(observationId, normalization.normalized, normalization.parserConfidence, mismatch),
        );
        preloaded?.normalizedByKey.set(normKey, {
          id: normalizedId,
          parseConfidence: normalization.parserConfidence,
          normalizedJson: normalization.normalized,
        });
      } else {
        const existingNorm = preloaded?.normalizedByKey.get(normKey);
        const confidenceChanged = Math.abs((existingNorm?.parseConfidence ?? 0) - normalization.parserConfidence) > 0.0001;
        const jsonChanged = !sameJson(existingNorm?.normalizedJson, normalization.normalized);
        if (existingNorm && (confidenceChanged || jsonChanged)) {
          await measureAsync(timers, "dbWritesMs", async () =>
            prisma.specNormalizedValue.update({
              where: { id: normalizedId! },
              data: {
                normalizedJson: toInputJson(normalization.normalized),
                parseConfidence: new Prisma.Decimal(normalization.parserConfidence.toFixed(3)),
              },
            }),
          );
          preloaded?.normalizedByKey.set(normKey, {
            id: normalizedId,
            parseConfidence: normalization.parserConfidence,
            normalizedJson: normalization.normalized,
          });
        }
      }
      counters.normalized += 1;

      if (autoAccept) {
        await measureAsync(
          timers,
          "dbWritesMs",
          async () => upsertCurrentValue(variant.id, fieldKey, normalization.normalized, score, sourceId),
        );
        await measureAsync(
          timers,
          "dbWritesMs",
          async () => {
            const reason = `Auto-accepted with score=${score}`;
            const key = decisionMapKey(fieldKey, normalizedId!, "AUTO_ACCEPTED");
            const existing = preloaded?.decisionByKey.get(key);
            if (!existing) {
              await insertDecision(variant.id, fieldKey, normalizedId!, "AUTO_ACCEPTED", reason);
              return;
            }
            if ((existing.reason || "") !== reason) {
              await prisma.specReconciliationDecision.update({
                where: { id: existing.id },
                data: { reason, decidedAt: new Date() },
              });
            }
          },
        );
        counters.autoAccepted += 1;
      } else {
        const qp = queuePolicy(fieldKey, mismatch, normalization.normalized, normalization.parserConfidence, rawValue);
        await measureAsync(
          timers,
          "dbWritesMs",
          async () => {
            const reason = `Deferred due to classification=${mismatch} score=${score} queuePolicy=${qp.reason}`;
            const key = decisionMapKey(fieldKey, normalizedId!, "DEFERRED");
            const existing = preloaded?.decisionByKey.get(key);
            if (!existing) {
              await insertDecision(
                variant.id,
                fieldKey,
                normalizedId!,
                "DEFERRED",
                reason,
              );
              return;
            }
            if ((existing.reason || "") !== reason) {
              await prisma.specReconciliationDecision.update({
                where: { id: existing.id },
                data: { reason, decidedAt: new Date() },
              });
            }
          },
        );
        counters.deferred += 1;
        if (qp.enqueue) {
          const queueKey = queueMapKey(fieldKey, mismatch);
          const queueNotes = `Review required: ${mismatch}; raw="${rawValue || ""}"`;
          const existingQueue = preloaded?.queueByKey.get(queueKey);
          await measureAsync(
            timers,
            "queueWritesMs",
            async () => {
              if (existingQueue && existingQueue.priority === qp.priority && (existingQueue.notes || "") === queueNotes) {
                return;
              }
              if (existingQueue) {
                await prisma.specReviewQueue.update({
                  where: { id: existingQueue.id },
                  data: { priority: qp.priority, notes: queueNotes, updatedAt: new Date() },
                });
                preloaded?.queueByKey.set(queueKey, {
                  ...existingQueue,
                  priority: qp.priority,
                  notes: queueNotes,
                });
                return;
              }
              await upsertReviewQueue(
                variant.id,
                fieldKey,
                mismatch,
                qp.priority,
                queueNotes,
              );
            },
          );
          counters.queued += 1;
        } else {
          const queueKey = queueMapKey(fieldKey, mismatch);
          const existingQueue = preloaded?.queueByKey.get(queueKey);
          await measureAsync(
            timers,
            "queueWritesMs",
            async () => {
              if (!existingQueue) return;
              await dismissReviewQueue(
                variant.id,
                fieldKey,
                mismatch,
                `Dismissed by policy ${qp.reason}; raw="${rawValue || ""}"`,
              );
              preloaded?.queueByKey.delete(queueKey);
            },
          );
          counters.queueSuppressed += 1;
        }
      }
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    parserVersion: PARSER_VERSION,
    sourceType: SOURCE_TYPE,
    brand: brand || "all",
    limit,
    dryRun,
    ...counters,
    timingsMs: {
      fetchDevices: Number(timers.fetchDevicesMs.toFixed(1)),
      preloadCurrentValues: Number(timers.preloadCurrentValuesMs.toFixed(1)),
      normalization: Number(timers.normalizationMs.toFixed(1)),
      dbWrites: Number(timers.dbWritesMs.toFixed(1)),
      queueWrites: Number(timers.queueWritesMs.toFixed(1)),
    },
  };
  const reportDir = path.resolve(process.cwd(), ".cache", "reconcile");
  mkdirSync(reportDir, { recursive: true });
  const reportFile = path.join(reportDir, `spec-reconcile-${brand || "all"}.json`);
  writeFileSync(reportFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, reportFile }, null, 2));

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
}).finally(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }
});
