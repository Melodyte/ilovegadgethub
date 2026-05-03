import crypto from "crypto";

export type SourceType =
  | "manufacturer"
  | "official_pdf"
  | "retailer_carrier"
  | "aggregator_import"
  | "community";

export const SOURCE_TRUST: Record<SourceType, number> = {
  manufacturer: 1.0,
  official_pdf: 0.95,
  retailer_carrier: 0.75,
  aggregator_import: 0.60,
  community: 0.30,
};

export type MismatchClass =
  | "MATCH"
  | "FORMAT_ONLY_DIFFERENCE"
  | "POSSIBLE_VARIANT_DIFFERENCE"
  | "SOURCE_CONFLICT"
  | "MISSING"
  | "LOW_CONFIDENCE_PARSE"
  | "NEEDS_MANUAL_REVIEW";

export type QueuePolicyResult = {
  enqueue: boolean;
  priority: number;
  reason: string;
};

export type Candidate = {
  fieldKey: string;
  rawValue: string | null;
  normalized: unknown;
  parserConfidence: number;
  sourceType: SourceType;
  variantTag?: string;
  sourceLastSeen?: Date;
};

export type CurrentValue = {
  normalized: unknown | null;
  confidenceScore: number;
  sourceType: SourceType;
  variantTag?: string;
};

type NormalizeResult = {
  normalized: unknown;
  parserConfidence: number;
};

const REGION_TOKENS = /\b(global|intl|international|eu|europe|usa|us|china|cn|india|in|latam|jp|japan|kr|korea)\b/i;

const VARIANT_SENSITIVE_KEYS = new Set([
  "chipset",
  "nfc",
  "esim",
  "bands_4g",
  "bands_5g",
  "ram_options_gb",
  "storage_options_gb",
  "sim_type",
]);

const LOW_VALUE_QUEUE_FIELDS = new Set([
  "bands_2g",
  "bands_3g",
  "bands_4g",
  "bands_5g",
  "positioning",
  "wlan",
]);

const SAFE_MISSING_AUTO_ACCEPT_FIELDS = new Set([
  "brand",
  "model_name",
  "battery_mah",
  "display_size_in",
  "display_resolution_w",
  "display_resolution_h",
  "refresh_rate_hz",
  "nfc",
  "esim",
  "usb_type",
  "bluetooth",
  "ram_options_gb",
  "storage_options_gb",
  "jack_3_5mm",
  "card_slot",
]);

const SAFE_FIELD_MIN_CONFIDENCE: Record<string, number> = {
  brand: 0.95,
  model_name: 0.95,
  battery_mah: 0.9,
  display_size_in: 0.85,
  display_resolution_w: 0.9,
  display_resolution_h: 0.9,
  refresh_rate_hz: 0.85,
  nfc: 0.9,
  esim: 0.9,
  usb_type: 0.8,
  bluetooth: 0.8,
  ram_options_gb: 0.8,
  storage_options_gb: 0.8,
  jack_3_5mm: 0.9,
  card_slot: 0.9,
};

export function normalizeField(fieldKey: string, raw: string | null): NormalizeResult {
  const value = (raw || "").trim();
  if (!value) return { normalized: null, parserConfidence: 0.1 };

  switch (fieldKey) {
    case "battery_mah": {
      const parsed = parseBatteryMah(value);
      return { normalized: parsed.value, parserConfidence: parsed.confidence };
    }
    case "display_size_in": {
      const parsed = parseFloatFromText(value);
      return { normalized: parsed.value, parserConfidence: parsed.confidence };
    }
    case "refresh_rate_hz": {
      const parsed = parseHz(value);
      return { normalized: parsed.value, parserConfidence: parsed.confidence };
    }
    case "display_resolution_w":
    case "display_resolution_h": {
      const parsed = parseResolution(value);
      const target = fieldKey.endsWith("_w") ? parsed.width : parsed.height;
      return { normalized: target, parserConfidence: parsed.confidence };
    }
    case "esim":
    case "nfc":
    case "jack_3_5mm":
    case "card_slot": {
      return parseBoolean(value);
    }
    case "ram_options_gb":
      {
      const parsed = parseRamOptionsGb(value);
      return { normalized: parsed.values, parserConfidence: parsed.confidence };
    }
    case "storage_options_gb": {
      const parsed = parseStorageOptionsGb(value);
      return { normalized: parsed.values, parserConfidence: parsed.confidence };
    }
    case "charging_wired_w":
    case "charging_wireless_w": {
      const watts = parseWattage(value);
      return { normalized: watts.value, parserConfidence: watts.confidence };
    }
    case "rear_camera_modules":
    case "front_camera_modules": {
      const modules = parseCameraModules(value);
      return { normalized: modules.values, parserConfidence: modules.confidence };
    }
    case "bands_2g":
    case "bands_3g":
    case "bands_4g":
    case "bands_5g": {
      const bands = parseBands(value);
      return { normalized: bands.values, parserConfidence: bands.confidence };
    }
    case "brand":
    case "model_name": {
      return { normalized: normalizeText(value), parserConfidence: 0.99 };
    }
    case "bluetooth": {
      if (/^\s*(yes|no|n\/a|na|-)\s*$/i.test(value)) return { normalized: null, parserConfidence: 0.2 };
      return { normalized: normalizeText(value), parserConfidence: 0.85 };
    }
    case "usb_type": {
      const lowered = value.toLowerCase();
      if (lowered.includes("usb") || lowered.includes("type-c") || lowered.includes("micro-usb") || lowered.includes("lightning")) {
        return { normalized: normalizeText(value), parserConfidence: 0.9 };
      }
      return { normalized: normalizeText(value), parserConfidence: 0.6 };
    }
    default: {
      return { normalized: normalizeText(value), parserConfidence: 0.6 };
    }
  }
}

export function classifyMismatch(current: CurrentValue, candidate: Candidate): MismatchClass {
  if (candidate.parserConfidence < 0.5) return "LOW_CONFIDENCE_PARSE";
  if (isMissing(current.normalized) && !isMissing(candidate.normalized)) return "MISSING";
  if (deepEqualSemantic(current.normalized, candidate.normalized)) return "MATCH";

  const normalizedCurrent = normalizeComparableString(current.normalized);
  const normalizedCandidate = normalizeComparableString(candidate.normalized);
  if (normalizedCurrent && normalizedCandidate && normalizedCurrent === normalizedCandidate) {
    return "FORMAT_ONLY_DIFFERENCE";
  }

  if (isPossibleVariantDifference(current, candidate)) return "POSSIBLE_VARIANT_DIFFERENCE";
  if (SOURCE_TRUST[candidate.sourceType] >= 0.95 && SOURCE_TRUST[current.sourceType] >= 0.95) return "SOURCE_CONFLICT";
  return "NEEDS_MANUAL_REVIEW";
}

export function computeConfidenceScore(candidate: Candidate, consistencyFactor = 1, variantMatchFactor = 1): number {
  const recencyFactor = candidate.sourceLastSeen
    ? (Date.now() - candidate.sourceLastSeen.getTime() <= 1000 * 60 * 60 * 24 * 365 * 2 ? 1 : 0.9)
    : 0.95;
  const score =
    SOURCE_TRUST[candidate.sourceType] *
    clamp(candidate.parserConfidence, 0, 1) *
    clamp(consistencyFactor, 0, 1) *
    clamp(recencyFactor, 0, 1) *
    clamp(variantMatchFactor, 0, 1);
  return Number(score.toFixed(3));
}

export function shouldAutoAccept(current: CurrentValue, candidate: Candidate, mismatch: MismatchClass): boolean {
  if (["SOURCE_CONFLICT", "POSSIBLE_VARIANT_DIFFERENCE", "LOW_CONFIDENCE_PARSE", "NEEDS_MANUAL_REVIEW"].includes(mismatch)) return false;
  const candidateScore = computeConfidenceScore(candidate);
  const trustDelta = SOURCE_TRUST[candidate.sourceType] - SOURCE_TRUST[current.sourceType];
  if (
    mismatch === "MISSING" &&
    SAFE_MISSING_AUTO_ACCEPT_FIELDS.has(candidate.fieldKey) &&
    !isMissing(candidate.normalized) &&
    candidate.parserConfidence >= (SAFE_FIELD_MIN_CONFIDENCE[candidate.fieldKey] ?? 0.9) &&
    candidateScore >= 0.35
  ) {
    return true;
  }
  return candidateScore >= 0.85 && trustDelta >= 0.15;
}

export function hashNormalized(normalized: unknown): string {
  const stable = stableJson(normalized);
  return crypto.createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

export function reviewPriority(fieldKey: string, mismatch: MismatchClass): number {
  const highImpact =
    fieldKey.startsWith("chipset") ||
    fieldKey.startsWith("display_") ||
    fieldKey.startsWith("battery_") ||
    fieldKey.startsWith("charging_") ||
    fieldKey.includes("camera") ||
    fieldKey.includes("dimensions") ||
    fieldKey.includes("weight") ||
    fieldKey.includes("connectivity") ||
    fieldKey.startsWith("bands_");

  let score = highImpact ? 90 : 60;
  if (mismatch === "SOURCE_CONFLICT") score += 10;
  if (mismatch === "LOW_CONFIDENCE_PARSE") score -= 15;
  return clamp(score, 1, 100);
}

export function queuePolicy(
  fieldKey: string,
  mismatch: MismatchClass,
  normalized: unknown,
  parseConfidence: number,
  rawValue: string | null,
): QueuePolicyResult {
  if (mismatch === "MATCH") {
    return { enqueue: false, priority: 0, reason: "MATCH" };
  }

  const rawMissing = !rawValue || rawValue.trim().length === 0;
  const normalizedMissing = isMissing(normalized);
  const basePriority = reviewPriority(fieldKey, mismatch);

  if (LOW_VALUE_QUEUE_FIELDS.has(fieldKey)) {
    if (mismatch === "LOW_CONFIDENCE_PARSE" && (rawMissing || normalizedMissing || parseConfidence < 0.5)) {
      return {
        enqueue: false,
        priority: 0,
        reason: "SUPPRESS_LOW_VALUE_LOW_SIGNAL",
      };
    }

    // Keep low-value fields reviewable when signal is meaningful, but push them down.
    return {
      enqueue: true,
      priority: Math.max(5, Math.min(35, basePriority - 35)),
      reason: "KEEP_LOW_PRIORITY_LOW_VALUE_FIELD",
    };
  }

  return {
    enqueue: true,
    priority: basePriority,
    reason: "KEEP_DEFAULT_PRIORITY",
  };
}

function parseBatteryMah(raw: string): { value: number | null; confidence: number } {
  const match = raw.replace(/,/g, "").match(/(\d{3,6})\s*mAh/i);
  if (!match) return { value: null, confidence: 0.2 };
  return { value: Number.parseInt(match[1], 10), confidence: 0.98 };
}

function parseFloatFromText(raw: string): { value: number | null; confidence: number } {
  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (!match) return { value: null, confidence: 0.2 };
  return { value: Number.parseFloat(match[1]), confidence: 0.9 };
}

function parseHz(raw: string): { value: number | null; confidence: number } {
  const match = raw.match(/(\d{2,4})\s*hz/i);
  if (!match) return { value: null, confidence: 0.3 };
  return { value: Number.parseInt(match[1], 10), confidence: 0.95 };
}

function parseResolution(raw: string): { width: number | null; height: number | null; confidence: number } {
  const match = raw.replace(/,/g, "").match(/(\d{3,5})\s*x\s*(\d{3,5})/i);
  if (!match) return { width: null, height: null, confidence: 0.2 };
  return {
    width: Number.parseInt(match[1], 10),
    height: Number.parseInt(match[2], 10),
    confidence: 0.95,
  };
}

function parseBoolean(raw: string): NormalizeResult {
  const value = raw.trim().toLowerCase();
  if (!value) return { normalized: null, parserConfidence: 0.1 };
  if (/^(yes|supported|available|y|present)\b/.test(value) || /\b(has|with)\b/.test(value)) return { normalized: true, parserConfidence: 0.95 };
  if (/^(no|not supported|none|n|absent|-|na|n\/a)\b/.test(value) || /\bwithout\b/.test(value)) return { normalized: false, parserConfidence: 0.95 };
  return { normalized: null, parserConfidence: 0.25 };
}

function parseRamOptionsGb(raw: string): { values: number[]; confidence: number } {
  const explicit = Array.from(raw.replace(/,/g, "").matchAll(/(\d{1,2})\s*gb\s*ram/gi)).map((m) => Number.parseInt(m[1], 10));
  if (explicit.length > 0) {
    const unique = Array.from(new Set(explicit)).sort((a, b) => a - b);
    return { values: unique, confidence: 0.95 };
  }

  const generic = Array.from(raw.replace(/,/g, "").matchAll(/(\d{1,4})\s*gb/gi))
    .map((m) => Number.parseInt(m[1], 10))
    .filter((n) => n >= 1 && n <= 32);
  const unique = Array.from(new Set(generic)).sort((a, b) => a - b);
  if (unique.length === 0) return { values: [], confidence: 0.3 };
  return { values: unique, confidence: 0.8 };
}

function parseStorageOptionsGb(raw: string): { values: number[]; confidence: number } {
  const explicit = Array.from(raw.replace(/,/g, "").matchAll(/(\d{2,4})\s*gb(?:\s*(?:rom|storage|internal))?/gi))
    .map((m) => Number.parseInt(m[1], 10))
    .filter((n) => n >= 16);
  const unique = Array.from(new Set(explicit)).sort((a, b) => a - b);
  if (unique.length === 0) return { values: [], confidence: 0.3 };
  return { values: unique, confidence: 0.9 };
}

function parseWattage(raw: string): { value: number | null; confidence: number } {
  const match = raw.match(/(\d{1,4})\s*w\b/i);
  if (!match) return { value: null, confidence: 0.3 };
  return { value: Number.parseInt(match[1], 10), confidence: 0.95 };
}

function parseCameraModules(raw: string): { values: Array<Record<string, unknown>>; confidence: number } {
  const segments = raw.split(/,\s*/).map((segment) => segment.trim()).filter(Boolean);
  const modules = segments
    .map((segment) => {
      const mp = segment.match(/(\d+(?:\.\d+)?)\s*mp/i);
      if (!mp) return null;
      const lower = segment.toLowerCase();
      const type = lower.includes("ultrawide")
        ? "ultrawide"
        : lower.includes("tele")
          ? "telephoto"
          : lower.includes("periscope")
            ? "periscope"
            : lower.includes("macro")
              ? "macro"
              : lower.includes("depth")
                ? "depth"
                : "wide";

      return {
        type,
        megapixels: Number.parseFloat(mp[1]),
        raw: normalizeText(segment),
      };
    })
    .filter((value): value is Record<string, unknown> => value !== null);
  return { values: modules, confidence: modules.length ? 0.8 : 0.3 };
}

function parseBands(raw: string): { values: string[]; confidence: number } {
  const values = raw
    .split(/[,/;|]/)
    .map((entry) => normalizeText(entry))
    .filter(Boolean)
    .map((entry) => entry.toUpperCase());
  const unique = Array.from(new Set(values));
  return { values: unique, confidence: unique.length ? 0.85 : 0.3 };
}

function normalizeText(raw: string): string {
  return raw.replace(/\s+/g, " ").replace(/\s*([,:;\/x])\s*/g, "$1").trim();
}

function normalizeComparableString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return normalizeText(value).toLowerCase();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map((item) => normalizeComparableString(item)).join("|");
  if (typeof value === "object") return normalizeText(JSON.stringify(stableJson(value))).toLowerCase();
  return String(value);
}

function isPossibleVariantDifference(current: CurrentValue, candidate: Candidate): boolean {
  if (!VARIANT_SENSITIVE_KEYS.has(candidate.fieldKey)) return false;
  if (current.variantTag && candidate.variantTag && current.variantTag !== candidate.variantTag) return true;
  const signal = `${candidate.rawValue || ""} ${candidate.variantTag || ""}`;
  return REGION_TOKENS.test(signal);
}

function isMissing(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value as Record<string, unknown>).length === 0;
  return false;
}

function deepEqualSemantic(a: unknown, b: unknown): boolean {
  return JSON.stringify(stableJson(a)) === JSON.stringify(stableJson(b));
}

function stableJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, stableJson(v)]),
    );
  }
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
