type JsonMap = Record<string, unknown>;
type SectionMap = Record<string, Record<string, unknown>>;

export type RawSpecItem = {
  label: string;
  value: string;
  sortOrder: number;
};

export type RawSpecSection = {
  sectionName: string;
  sortOrder: number;
  items: RawSpecItem[];
};

export type KeyFactIssueDraft = {
  fieldKey: string;
  rawValue: string | null;
  parsedValue: unknown;
  confidence: number;
  reason: string;
};

export type KeyFactsDraft = {
  brand: string | null;
  modelName: string | null;
  announcedDate: Date | null;
  status: string | null;
  displaySizeIn: number | null;
  displayResolutionW: number | null;
  displayResolutionH: number | null;
  refreshRateHz: number | null;
  chipset: string | null;
  ramOptionsGb: number[];
  storageOptionsGb: number[];
  cardSlot: string | null;
  batteryMah: number | null;
  nfc: boolean | null;
  esim: boolean | null;
  usbType: string | null;
  jack35mm: boolean | null;
  confidenceByField: Record<string, number>;
};

type ExtractInput = {
  name: string;
  brandName: string;
  announcedDate?: Date | null;
  fullSpecs?: unknown;
  displaySpecs?: unknown;
  performanceSpecs?: unknown;
  cameraSpecs?: unknown;
  batterySpecs?: unknown;
  connectivitySpecs?: unknown;
  designSpecs?: unknown;
  softwareSpecs?: unknown;
};

const SECTION_ORDER = [
  "Network",
  "Launch",
  "Body",
  "Display",
  "Platform",
  "Memory",
  "Main Camera",
  "Selfie camera",
  "Sound",
  "Comms",
  "Features",
  "Battery",
  "Misc",
  "Tests",
];

const LOW_CONFIDENCE = 0.7;

export function buildRawSections(input: ExtractInput): RawSpecSection[] {
  const sectionMap = getSectionMap(input);
  const orderedSectionNames = [
    ...SECTION_ORDER.filter((name) => sectionMap[name] && Object.keys(sectionMap[name]).length > 0),
    ...Object.keys(sectionMap).filter((name) => !SECTION_ORDER.includes(name)),
  ];

  return orderedSectionNames
    .map((sectionName, sectionIndex) => {
      const rawEntries = Object.entries(sectionMap[sectionName] || {});
      const items = rawEntries
        .filter(([, value]) => value !== null && value !== undefined && String(value).trim().length > 0)
        .map(([label, value], itemIndex) => ({
          label: String(label),
          value: String(value).trim(),
          sortOrder: itemIndex,
        }));
      return {
        sectionName,
        sortOrder: sectionIndex,
        items,
      };
    })
    .filter((section) => section.items.length > 0);
}

export function extractKeyFacts(input: ExtractInput): { facts: KeyFactsDraft; issues: KeyFactIssueDraft[] } {
  const sectionMap = getSectionMap(input);
  const issues: KeyFactIssueDraft[] = [];
  const confidenceByField: Record<string, number> = {};
  const modelYear = inferModelYear(input.name);

  const display = sectionMap.Display || {};
  const launch = sectionMap.Launch || {};
  const platform = sectionMap.Platform || {};
  const memory = sectionMap.Memory || {};
  const battery = sectionMap.Battery || {};
  const comms = sectionMap.Comms || {};
  const body = sectionMap.Body || {};
  const sound = sectionMap.Sound || {};

  const announcedRaw = pickText(launch.Announced) || (input.announcedDate ? input.announcedDate.toISOString().slice(0, 10) : null);
  const announced = parseDateLoose(announcedRaw);
  const announcedValidated = validateDateAgainstModelYear(announced, modelYear);
  confidenceByField.announced_date = announcedValidated.confidence;
  maybeIssue(
    issues,
    "announced_date",
    announcedRaw,
    announcedValidated.value?.toISOString() || null,
    announcedValidated.confidence,
    announcedValidated.reason || "Could not confidently parse announced date",
  );
  const statusRaw = pickText(launch.Status);
  const statusValidated = validateStatusAgainstModelYear(statusRaw, modelYear);
  const duplicateLaunchYearConflict =
    (announcedValidated.reason || "").startsWith("Announced year") &&
    (statusValidated.reason || "").startsWith("Status year");
  const statusIssueConfidence = duplicateLaunchYearConflict ? LOW_CONFIDENCE : statusValidated.confidence;
  confidenceByField.status = statusValidated.confidence;
  maybeIssue(
    issues,
    "status",
    statusRaw,
    statusValidated.value,
    statusIssueConfidence,
    statusValidated.reason || "Missing launch status",
  );

  const displaySizeRaw = pickText(display.Size);
  const displaySize = parseDisplaySize(displaySizeRaw);
  confidenceByField.display_size_in = displaySize.confidence;
  maybeIssue(issues, "display_size_in", displaySizeRaw, displaySize.value, displaySize.confidence, "Could not parse display size");

  const resolutionRaw = pickText(display.Resolution);
  const resolution = parseResolution(resolutionRaw);
  confidenceByField.display_resolution = resolution.confidence;
  maybeIssue(issues, "display_resolution", resolutionRaw, resolution.value, resolution.confidence, "Could not parse display resolution");

  const refreshRaw = pickText(display["Refresh rate"]) || pickText(display.Features) || pickText(display.Type);
  const refresh = parseRefreshRate(refreshRaw);
  confidenceByField.refresh_rate_hz = refresh.confidence;
  maybeIssue(issues, "refresh_rate_hz", refreshRaw, refresh.value, refresh.confidence, "Could not parse refresh rate");

  const ramRaw = pickText(memory.Internal);
  const ram = parseRamValues(ramRaw);
  confidenceByField.ram_options_gb = ram.confidence;
  maybeIssue(issues, "ram_options_gb", ramRaw, ram.value, ram.confidence, "Could not parse RAM options");

  const storage = parseStorageValues(ramRaw);
  confidenceByField.storage_options_gb = storage.confidence;
  maybeIssue(issues, "storage_options_gb", ramRaw, storage.value, storage.confidence, "Could not parse storage options");

  const batteryRaw = pickText(battery.Type);
  const batteryMah = parseBatteryMah(batteryRaw);
  confidenceByField.battery_mah = batteryMah.confidence;
  maybeIssue(issues, "battery_mah", batteryRaw, batteryMah.value, batteryMah.confidence, "Could not parse battery capacity");

  const nfcRaw = pickText(comms.NFC);
  const nfc = parseBooleanSupport(nfcRaw);
  confidenceByField.nfc = nfc.confidence;
  maybeIssue(issues, "nfc", nfcRaw, nfc.value, nfc.confidence, "Could not parse NFC support");

  const simRaw = pickText(body.SIM);
  const esim = parseEsim(simRaw);
  confidenceByField.esim = esim.confidence;
  maybeIssue(issues, "esim", simRaw, esim.value, esim.confidence, "Could not parse eSIM support");

  const usbRaw = pickText(comms.USB);
  const usb = parseUsbType(usbRaw);
  confidenceByField.usb_type = usb.confidence;
  maybeIssue(issues, "usb_type", usbRaw, usb.value, usb.confidence, "Could not parse USB type");

  const jackRaw = pickText(sound["3.5mm jack"]);
  const jack = parseBooleanSupport(jackRaw);
  confidenceByField.jack_3_5mm = jack.confidence;
  maybeIssue(issues, "jack_3_5mm", jackRaw, jack.value, jack.confidence, "Could not parse 3.5mm jack support");

  const chipsetRaw = pickText(platform.Chipset);
  const chipset = parseChipset(chipsetRaw, input.brandName);
  confidenceByField.chipset = chipset.confidence;
  maybeIssue(
    issues,
    "chipset",
    chipsetRaw,
    chipset.value,
    chipset.confidence,
    chipset.reason || "Missing chipset value",
  );

  const cardSlot = pickText(memory["Card slot"]);
  confidenceByField.card_slot = cardSlot ? 0.95 : 0.6;

  return {
    facts: {
      brand: input.brandName || null,
      modelName: input.name || null,
      announcedDate: announcedValidated.value,
      status: statusValidated.value,
      displaySizeIn: displaySize.value,
      displayResolutionW: resolution.value?.w || null,
      displayResolutionH: resolution.value?.h || null,
      refreshRateHz: refresh.value,
      chipset: chipset.value,
      ramOptionsGb: ram.value,
      storageOptionsGb: storage.value,
      cardSlot,
      batteryMah: batteryMah.value,
      nfc: nfc.value,
      esim: esim.value,
      usbType: usb.value,
      jack35mm: jack.value,
      confidenceByField,
    },
    issues,
  };
}

function getSectionMap(input: ExtractInput): SectionMap {
  const fullSpecs = asSectionMap(input.fullSpecs);
  if (fullSpecs && Object.keys(fullSpecs).length > 0) return fullSpecs;

  return compactSections({
    Display: asMap(input.displaySpecs),
    Platform: asMap(input.performanceSpecs),
    "Main Camera": asMap(input.cameraSpecs),
    Battery: asMap(input.batterySpecs),
    Comms: asMap(input.connectivitySpecs),
    Body: asMap(input.designSpecs),
    Features: asMap(input.softwareSpecs),
  });
}

function asSectionMap(value: unknown): SectionMap | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: SectionMap = {};
  for (const [sectionName, sectionData] of Object.entries(value as JsonMap)) {
    const map = asMap(sectionData);
    if (map && Object.keys(map).length > 0) out[sectionName] = map;
  }
  return out;
}

function asMap(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function compactSections(value: Record<string, Record<string, unknown> | null>): SectionMap {
  return Object.fromEntries(Object.entries(value).filter(([, section]) => section && Object.keys(section).length > 0)) as SectionMap;
}

function pickText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

function maybeIssue(
  issues: KeyFactIssueDraft[],
  fieldKey: string,
  rawValue: string | null,
  parsedValue: unknown,
  confidence: number,
  reason: string,
) {
  if (!rawValue) return;
  if (confidence >= LOW_CONFIDENCE) return;
  issues.push({ fieldKey, rawValue, parsedValue, confidence, reason });
}

function parseDateLoose(raw: string | null): { value: Date | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const normalized = raw.replace(/,\s*/g, " ").replace(/\s+/g, " ").trim();
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return { value: null, confidence: 0.3 };
  return { value: parsed, confidence: 0.9 };
}

function inferModelYear(modelName: string): number | null {
  const explicit = modelName.match(/\b(20\d{2})\b/);
  if (explicit) return Number.parseInt(explicit[1], 10);
  // Restrict inferred model-year to Galaxy S-series style names only.
  const s = modelName.match(/\bGalaxy\s+S(\d{2})\b/i);
  if (s) {
    const yy = Number.parseInt(s[1], 10);
    if (yy >= 20 && yy <= 40) return 2000 + yy;
  }
  return null;
}

function validateDateAgainstModelYear(
  parsed: { value: Date | null; confidence: number },
  modelYear: number | null,
): { value: Date | null; confidence: number; reason?: string } {
  if (!parsed.value || !modelYear) return { ...parsed };
  const y = parsed.value.getUTCFullYear();
  if (Math.abs(y - modelYear) >= 2) {
    return {
      value: null,
      confidence: 0.2,
      reason: `Announced year ${y} conflicts with model generation year ${modelYear}`,
    };
  }
  return parsed;
}

function validateStatusAgainstModelYear(
  rawStatus: string | null,
  modelYear: number | null,
): { value: string | null; confidence: number; reason?: string } {
  if (!rawStatus) return { value: null, confidence: 0.2, reason: "Missing launch status" };
  if (!modelYear) return { value: rawStatus, confidence: 0.95 };
  const m = rawStatus.match(/\b(20\d{2})\b/);
  if (!m) return { value: rawStatus, confidence: 0.8 };
  const y = Number.parseInt(m[1], 10);
  if (Math.abs(y - modelYear) >= 2) {
    return {
      value: null,
      confidence: 0.2,
      reason: `Status year ${y} conflicts with model generation year ${modelYear}`,
    };
  }
  return { value: rawStatus, confidence: 0.95 };
}

function parseDisplaySize(raw: string | null): { value: number | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const m = raw.match(/(\d+(?:\.\d+)?)/);
  if (!m) return { value: null, confidence: 0.3 };
  return { value: Number.parseFloat(m[1]), confidence: 0.92 };
}

function parseResolution(raw: string | null): { value: { w: number; h: number } | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const m = raw.replace(/,/g, "").match(/(\d{3,5})\s*x\s*(\d{3,5})/i);
  if (!m) return { value: null, confidence: 0.35 };
  return {
    value: { w: Number.parseInt(m[1], 10), h: Number.parseInt(m[2], 10) },
    confidence: 0.95,
  };
}

function parseRefreshRate(raw: string | null): { value: number | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const m = raw.match(/(\d{2,3})\s*hz/i);
  if (!m) return { value: null, confidence: 0.4 };
  return { value: Number.parseInt(m[1], 10), confidence: 0.9 };
}

function parseRamValues(raw: string | null): { value: number[]; confidence: number } {
  if (!raw) return { value: [], confidence: 0.2 };
  const explicit = Array.from(raw.matchAll(/(\d{1,2})\s*gb\s*ram/gi)).map((m) => Number.parseInt(m[1], 10));
  if (explicit.length > 0) return { value: uniqSort(explicit), confidence: 0.95 };
  const generic = Array.from(raw.matchAll(/(\d{1,2})\s*gb/gi))
    .map((m) => Number.parseInt(m[1], 10))
    .filter((value) => value >= 1 && value <= 32);
  if (generic.length === 0) return { value: [], confidence: 0.35 };
  return { value: uniqSort(generic), confidence: 0.75 };
}

function parseStorageValues(raw: string | null): { value: number[]; confidence: number } {
  if (!raw) return { value: [], confidence: 0.2 };
  const values = Array.from(raw.matchAll(/(\d{2,4})\s*gb/gi))
    .map((m) => Number.parseInt(m[1], 10))
    .filter((value) => value >= 16);
  if (values.length === 0) return { value: [], confidence: 0.35 };
  return { value: uniqSort(values), confidence: 0.9 };
}

function parseBatteryMah(raw: string | null): { value: number | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const m = raw.replace(/,/g, "").match(/(\d{3,6})\s*mAh/i);
  if (!m) return { value: null, confidence: 0.35 };
  return { value: Number.parseInt(m[1], 10), confidence: 0.95 };
}

function parseBooleanSupport(raw: string | null): { value: boolean | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const v = raw.toLowerCase().trim();
  if (/^(yes|supported|available|present)\b/.test(v)) return { value: true, confidence: 0.95 };
  if (/^(no|none|not supported|-)\b/.test(v)) return { value: false, confidence: 0.95 };
  return { value: null, confidence: 0.4 };
}

function parseEsim(raw: string | null): { value: boolean | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  if (/\besim\b/i.test(raw)) return { value: true, confidence: 0.95 };
  if (/nano-sim|micro-sim|dual sim|single sim/i.test(raw) && !/\besim\b/i.test(raw)) return { value: false, confidence: 0.8 };
  return { value: null, confidence: 0.4 };
}

function parseUsbType(raw: string | null): { value: string | null; confidence: number } {
  if (!raw) return { value: null, confidence: 0.2 };
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (/usb|type-c|micro-usb|lightning/i.test(normalized)) return { value: normalized, confidence: 0.9 };
  return { value: normalized, confidence: 0.5 };
}

function parseChipset(raw: string | null, brandName: string): { value: string | null; confidence: number; reason?: string } {
  if (!raw) return { value: null, confidence: 0.2, reason: "Missing chipset value" };
  const normalized = raw.replace(/\s+/g, " ").trim();
  const isSamsung = brandName.trim().toLowerCase() === "samsung";
  if (/\s\/\s/i.test(normalized) || /\bor\b/gi.test(normalized)) {
    if (isSamsung) {
      // Samsung frequently publishes dual-region chipset text in one row.
      return { value: normalized, confidence: 0.8 };
    }
    return {
      value: null,
      confidence: 0.35,
      reason: "Ambiguous chipset text (likely regional variants)",
    };
  }
  return { value: normalized, confidence: 0.95 };
}

function uniqSort(values: number[]): number[] {
  return Array.from(new Set(values)).sort((a, b) => a - b);
}
