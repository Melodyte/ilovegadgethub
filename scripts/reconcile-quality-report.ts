import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

const SOURCE_URL = "internal://aggregator-import/current-device-rows";

function bucket(conf: number): string {
  if (conf < 0.25) return "0.00-0.24";
  if (conf < 0.5) return "0.25-0.49";
  if (conf < 0.75) return "0.50-0.74";
  if (conf < 0.9) return "0.75-0.89";
  return "0.90-1.00";
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const prisma = new PrismaClient();

  const source = await prisma.specSource.findFirst({
    where: { sourceUrl: SOURCE_URL },
    orderBy: { sourceLastSeen: "desc" },
  });
  if (!source) {
    throw new Error("No reconciliation source row found");
  }

  const decisions = await prisma.specReconciliationDecision.findMany({
    where: {
      decidedBy: "system",
      decidedAt: { gte: source.sourceLastSeen },
      candidateNormalizedValue: {
        observation: {
          sourceId: source.id,
        },
      },
    },
    include: {
      deviceVariant: {
        include: {
          device: {
            include: { brand: true },
          },
        },
      },
      candidateNormalizedValue: {
        include: {
          observation: true,
        },
      },
    },
    orderBy: { decidedAt: "desc" },
  });

  const byField = new Map<string, number>();
  const byClassification = new Map<string, number>();
  const byDecision = new Map<string, number>();
  const byBucket = new Map<string, number>();
  const byFieldDeferred = new Map<string, { deferred: number; queuedLike: number }>();

  for (const row of decisions) {
    const fieldKey = row.fieldKey;
    const cls = row.candidateNormalizedValue.classification;
    const dec = row.decision;
    const conf = Number(row.candidateNormalizedValue.parseConfidence.toString());

    byField.set(fieldKey, (byField.get(fieldKey) || 0) + 1);
    byClassification.set(cls, (byClassification.get(cls) || 0) + 1);
    byDecision.set(dec, (byDecision.get(dec) || 0) + 1);
    byBucket.set(bucket(conf), (byBucket.get(bucket(conf)) || 0) + 1);

    const agg = byFieldDeferred.get(fieldKey) || { deferred: 0, queuedLike: 0 };
    if (dec === "DEFERRED") agg.deferred += 1;
    if (dec === "DEFERRED" && cls !== "MATCH") agg.queuedLike += 1;
    byFieldDeferred.set(fieldKey, agg);
  }

  const top20 = Array.from(byFieldDeferred.entries())
    .map(([fieldKey, counts]) => ({ fieldKey, ...counts }))
    .sort((a, b) => (b.queuedLike - a.queuedLike) || (b.deferred - a.deferred) || a.fieldKey.localeCompare(b.fieldKey))
    .slice(0, 20);

  const examples = decisions.slice(0, 200).slice(0, 200);
  const seen = new Set<string>();
  const sample: Array<Record<string, unknown>> = [];
  for (const row of examples) {
    const key = row.fieldKey;
    if (seen.has(key)) continue;
    seen.add(key);
    sample.push({
      brand: row.deviceVariant.device.brand.name,
      model: row.deviceVariant.device.name,
      fieldKey: row.fieldKey,
      rawValue: row.candidateNormalizedValue.observation.rawValue,
      normalizedValue: row.candidateNormalizedValue.normalizedJson,
      classification: row.candidateNormalizedValue.classification,
      parseConfidence: Number(row.candidateNormalizedValue.parseConfidence.toString()),
      decision: row.decision,
      reason: row.reason,
      decidedAt: row.decidedAt,
    });
    if (sample.length >= 10) break;
  }

  console.log(
    JSON.stringify(
      {
        source: {
          id: source.id.toString(),
          sourceUrl: source.sourceUrl,
          sourceLastSeen: source.sourceLastSeen,
        },
        totals: {
          decisions: decisions.length,
        },
        grouped: {
          byField: Object.fromEntries(Array.from(byField.entries()).sort((a, b) => b[1] - a[1])),
          byClassification: Object.fromEntries(Array.from(byClassification.entries()).sort((a, b) => b[1] - a[1])),
          byParseConfidenceBucket: Object.fromEntries(Array.from(byBucket.entries()).sort((a, b) => b[0].localeCompare(a[0]))),
          byDecision: Object.fromEntries(Array.from(byDecision.entries()).sort((a, b) => b[1] - a[1])),
        },
        top20WorstFieldKeys: top20,
        sampleExamples: sample,
      },
      (_, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
