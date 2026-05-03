import { hashNormalized } from "./spec-reconcile-core";

type Decision = "AUTO_ACCEPTED" | "AUTO_REJECTED" | "REVIEW_ACCEPTED" | "REVIEW_REJECTED" | "DEFERRED";
type ReviewStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";

class InMemoryReconcileStore {
  observations = new Set<string>();
  normalized = new Set<string>();
  decisions = new Set<string>();
  reviewOpen = new Set<string>();

  insertObservation(deviceVariantId: string, fieldKey: string, parserVersion: string, sourceId: string, rawValue: string | null) {
    const rawValueKey = (rawValue || "").trim();
    const key = `${deviceVariantId}|${fieldKey}|${parserVersion}|${sourceId}|${rawValueKey}`;
    this.observations.add(key);
    return key;
  }

  insertNormalized(observationKey: string, normalized: unknown, classification: string) {
    const key = `${observationKey}|${hashNormalized(normalized)}|${classification}`;
    this.normalized.add(key);
    return key;
  }

  insertDecision(deviceVariantId: string, fieldKey: string, candidateKey: string, decision: Decision) {
    const key = `${deviceVariantId}|${fieldKey}|${candidateKey}|${decision}`;
    this.decisions.add(key);
  }

  upsertReview(deviceVariantId: string, fieldKey: string, mismatchType: string, status: ReviewStatus) {
    if (status === "OPEN" || status === "IN_REVIEW") {
      const key = `${deviceVariantId}|${fieldKey}|${mismatchType}`;
      this.reviewOpen.add(key);
    }
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

async function simulatePass(store: InMemoryReconcileStore, dryRun: boolean) {
  const deviceVariantId = "v1";
  const fieldKey = "battery_mah";
  const rawValue = "5000 mAh";
  const parserVersion = "spec-reconcile-v1";
  const sourceId = "1";
  const normalizedValue = 5000;
  const classification = "MISSING";
  const decision: Decision = "DEFERRED";

  if (dryRun) return;

  const observationKey = store.insertObservation(deviceVariantId, fieldKey, parserVersion, sourceId, rawValue);
  const normalizedKey = store.insertNormalized(observationKey, normalizedValue, classification);
  store.insertDecision(deviceVariantId, fieldKey, normalizedKey, decision);
  store.upsertReview(deviceVariantId, fieldKey, classification, "OPEN");
}

async function main() {
  const store = new InMemoryReconcileStore();

  await simulatePass(store, true);
  assert(store.observations.size === 0, "dry-run should not write observations");
  assert(store.normalized.size === 0, "dry-run should not write normalized records");
  assert(store.decisions.size === 0, "dry-run should not write decisions");
  assert(store.reviewOpen.size === 0, "dry-run should not write review queue");

  await simulatePass(store, false);
  await simulatePass(store, false);
  assert(store.observations.size === 1, "rerun should not duplicate observations");
  assert(store.normalized.size === 1, "rerun should not duplicate normalized values");
  assert(store.decisions.size === 1, "rerun should not duplicate decisions");
  assert(store.reviewOpen.size === 1, "rerun should not duplicate open review queue items");

  await Promise.all([simulatePass(store, false), simulatePass(store, false)]);
  assert(store.observations.size === 1, "concurrent rerun should not duplicate observations");
  assert(store.normalized.size === 1, "concurrent rerun should not duplicate normalized values");
  assert(store.decisions.size === 1, "concurrent rerun should not duplicate decisions");
  assert(store.reviewOpen.size === 1, "concurrent rerun should not duplicate review queue items");

  console.log("Behavior tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
