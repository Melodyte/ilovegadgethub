import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

const SOURCE_URL = "internal://aggregator-import/current-device-rows";

type GroupKey = {
  fieldKey: string;
  mismatchType: string;
  classification: string;
  priority: number | null;
};

function keyString(k: GroupKey): string {
  return `${k.fieldKey}||${k.mismatchType}||${k.classification}||${k.priority ?? "null"}`;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const prisma = new PrismaClient();

  const source = await prisma.specSource.findFirst({
    where: { sourceUrl: SOURCE_URL },
    orderBy: { sourceLastSeen: "desc" },
  });
  if (!source) throw new Error("No reconciliation source row found");

  const deferred = await prisma.specReconciliationDecision.findMany({
    where: {
      decidedBy: "system",
      decision: "DEFERRED",
      decidedAt: { gte: source.sourceLastSeen },
      candidateNormalizedValue: {
        observation: { sourceId: source.id },
      },
    },
    include: {
      candidateNormalizedValue: {
        select: { classification: true },
      },
    },
  });

  const queueRows = await prisma.specReviewQueue.findMany({
    where: {
      OR: deferred.map((d) => ({
        deviceVariantId: d.deviceVariantId,
        fieldKey: d.fieldKey,
      })),
    },
    select: {
      deviceVariantId: true,
      fieldKey: true,
      mismatchType: true,
      priority: true,
      status: true,
    },
  });

  const queueByTuple = new Map<string, (typeof queueRows)[number][]>();
  for (const q of queueRows) {
    const key = `${q.deviceVariantId.toString()}::${q.fieldKey}`;
    const rows = queueByTuple.get(key) || [];
    rows.push(q);
    queueByTuple.set(key, rows);
  }

  const grouped = new Map<string, { key: GroupKey; count: number }>();
  for (const d of deferred) {
    const tuple = `${d.deviceVariantId.toString()}::${d.fieldKey}`;
    const q = (queueByTuple.get(tuple) || []).find((row) => row.mismatchType === d.candidateNormalizedValue.classification) || null;
    const key: GroupKey = {
      fieldKey: d.fieldKey,
      mismatchType: q?.mismatchType ?? d.candidateNormalizedValue.classification,
      classification: d.candidateNormalizedValue.classification,
      priority: q?.priority ?? null,
    };
    const sk = keyString(key);
    const agg = grouped.get(sk) || { key, count: 0 };
    agg.count += 1;
    grouped.set(sk, agg);
  }

  const top20 = Array.from(grouped.values())
    .sort((a, b) => b.count - a.count || a.key.fieldKey.localeCompare(b.key.fieldKey))
    .slice(0, 20);

  const byField = new Map<string, number>();
  const byMismatch = new Map<string, number>();
  const byClassification = new Map<string, number>();
  const byPriority = new Map<string, number>();
  for (const g of grouped.values()) {
    byField.set(g.key.fieldKey, (byField.get(g.key.fieldKey) || 0) + g.count);
    byMismatch.set(g.key.mismatchType, (byMismatch.get(g.key.mismatchType) || 0) + g.count);
    byClassification.set(g.key.classification, (byClassification.get(g.key.classification) || 0) + g.count);
    byPriority.set(String(g.key.priority ?? "null"), (byPriority.get(String(g.key.priority ?? "null")) || 0) + g.count);
  }

  console.log(JSON.stringify({
    sourceLastSeen: source.sourceLastSeen,
    totals: {
      deferred: deferred.length,
      queueRowsConsidered: queueRows.length,
    },
    grouped: {
      fieldKey: Object.fromEntries(Array.from(byField.entries()).sort((a, b) => b[1] - a[1])),
      mismatchType: Object.fromEntries(Array.from(byMismatch.entries()).sort((a, b) => b[1] - a[1])),
      classification: Object.fromEntries(Array.from(byClassification.entries()).sort((a, b) => b[1] - a[1])),
      priority: Object.fromEntries(Array.from(byPriority.entries()).sort((a, b) => Number(b[0]) - Number(a[0]))),
    },
    top20Groups: top20,
  }, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

