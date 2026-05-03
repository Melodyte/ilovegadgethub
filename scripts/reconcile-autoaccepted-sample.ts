import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

const SOURCE_URL = "internal://aggregator-import/current-device-rows";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const prisma = new PrismaClient();

  const source = await prisma.specSource.findFirst({
    where: { sourceUrl: SOURCE_URL },
    orderBy: { sourceLastSeen: "desc" },
  });
  if (!source) throw new Error("No reconciliation source row found");

  const rows = await prisma.specReconciliationDecision.findMany({
    where: {
      decidedBy: "system",
      decision: "AUTO_ACCEPTED",
      decidedAt: { gte: source.sourceLastSeen },
      candidateNormalizedValue: {
        observation: {
          sourceId: source.id,
        },
      },
    },
    orderBy: { decidedAt: "desc" },
    take: 10,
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
  });

  const sample = rows.map((row) => ({
    decisionId: row.id.toString(),
    device: `${row.deviceVariant.device.brand.name} ${row.deviceVariant.device.name}`,
    fieldKey: row.fieldKey,
    rawValue: row.candidateNormalizedValue.observation.rawValue,
    normalizedValue: row.candidateNormalizedValue.normalizedJson,
    classification: row.candidateNormalizedValue.classification,
    parseConfidence: Number(row.candidateNormalizedValue.parseConfidence.toString()),
    decision: row.decision,
    reason: row.reason,
    decidedAt: row.decidedAt,
  }));

  console.log(JSON.stringify({ sourceLastSeen: source.sourceLastSeen, autoAcceptedCount: rows.length, sample }, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

