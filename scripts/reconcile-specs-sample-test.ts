import { Candidate, classifyMismatch, computeConfidenceScore, normalizeField, shouldAutoAccept } from "./spec-reconcile-core";

type TestCase = {
  name: string;
  run: () => { ok: boolean; details: string };
};

function assert(condition: boolean, details: string) {
  return { ok: condition, details };
}

const tests: TestCase[] = [
  {
    name: "Format-only battery normalization",
    run: () => {
      const current = { normalized: 5000, confidenceScore: 0.8, sourceType: "aggregator_import" as const };
      const normalized = normalizeField("battery_mah", "5000mAh");
      const candidate: Candidate = {
        fieldKey: "battery_mah",
        rawValue: "5000mAh",
        normalized: normalized.normalized,
        parserConfidence: normalized.parserConfidence,
        sourceType: "aggregator_import",
      };
      const mismatch = classifyMismatch(current, candidate);
      return assert(mismatch === "MATCH", `expected MATCH, got ${mismatch}`);
    },
  },
  {
    name: "Missing fill classification",
    run: () => {
      const current = { normalized: null, confidenceScore: 0, sourceType: "community" as const };
      const normalized = normalizeField("battery_mah", "5000 mAh");
      const candidate: Candidate = {
        fieldKey: "battery_mah",
        rawValue: "5000 mAh",
        normalized: normalized.normalized,
        parserConfidence: normalized.parserConfidence,
        sourceType: "manufacturer",
      };
      const mismatch = classifyMismatch(current, candidate);
      return assert(mismatch === "MISSING", `expected MISSING, got ${mismatch}`);
    },
  },
  {
    name: "Variant difference detection",
    run: () => {
      const current = { normalized: true, confidenceScore: 0.9, sourceType: "manufacturer" as const, variantTag: "SM-S928U_US" };
      const candidate: Candidate = {
        fieldKey: "esim",
        rawValue: "No",
        normalized: false,
        parserConfidence: 0.95,
        sourceType: "manufacturer",
        variantTag: "SM-S928B_EU",
      };
      const mismatch = classifyMismatch(current, candidate);
      return assert(mismatch === "POSSIBLE_VARIANT_DIFFERENCE", `expected POSSIBLE_VARIANT_DIFFERENCE, got ${mismatch}`);
    },
  },
  {
    name: "Source conflict at high trust",
    run: () => {
      const current = { normalized: "Snapdragon 8 Gen 3", confidenceScore: 0.9, sourceType: "manufacturer" as const };
      const candidate: Candidate = {
        fieldKey: "chipset",
        rawValue: "Exynos 2500",
        normalized: "Exynos 2500",
        parserConfidence: 0.95,
        sourceType: "official_pdf",
      };
      const mismatch = classifyMismatch(current, candidate);
      return assert(mismatch === "SOURCE_CONFLICT", `expected SOURCE_CONFLICT, got ${mismatch}`);
    },
  },
  {
    name: "Low-confidence parse",
    run: () => {
      const current = { normalized: null, confidenceScore: 0, sourceType: "community" as const };
      const normalized = normalizeField("battery_mah", "large battery");
      const candidate: Candidate = {
        fieldKey: "battery_mah",
        rawValue: "large battery",
        normalized: normalized.normalized,
        parserConfidence: normalized.parserConfidence,
        sourceType: "retailer_carrier",
      };
      const mismatch = classifyMismatch(current, candidate);
      return assert(mismatch === "LOW_CONFIDENCE_PARSE", `expected LOW_CONFIDENCE_PARSE, got ${mismatch}`);
    },
  },
  {
    name: "Auto-accept threshold check",
    run: () => {
      const current = { normalized: null, confidenceScore: 0, sourceType: "aggregator_import" as const };
      const candidate: Candidate = {
        fieldKey: "battery_mah",
        rawValue: "5000 mAh",
        normalized: 5000,
        parserConfidence: 0.98,
        sourceType: "manufacturer",
      };
      const mismatch = classifyMismatch(current, candidate);
      const score = computeConfidenceScore(candidate);
      const accept = shouldAutoAccept(current, candidate, mismatch);
      return assert(accept && score >= 0.85, `expected auto accept true with score>=0.85, got accept=${accept}, score=${score}`);
    },
  },
  {
    name: "Auto-accept blocked when source trust is not higher",
    run: () => {
      const current = { normalized: null, confidenceScore: 0, sourceType: "manufacturer" as const };
      const candidate: Candidate = {
        fieldKey: "battery_mah",
        rawValue: "5000 mAh",
        normalized: 5000,
        parserConfidence: 0.98,
        sourceType: "aggregator_import",
      };
      const mismatch = classifyMismatch(current, candidate);
      const accept = shouldAutoAccept(current, candidate, mismatch);
      return assert(!accept, `expected auto accept false when candidate source trust is lower, got ${accept}`);
    },
  },
];

function main() {
  let passed = 0;
  for (const test of tests) {
    const result = test.run();
    if (result.ok) {
      passed += 1;
      console.log(`[PASS] ${test.name}`);
    } else {
      console.log(`[FAIL] ${test.name}: ${result.details}`);
    }
  }

  console.log(`\n${passed}/${tests.length} tests passed`);
  if (passed !== tests.length) process.exit(1);
}

main();
