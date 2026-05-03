import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  const prisma = new PrismaClient();

  const decisions = await prisma.specReconciliationDecision.findMany({
    where: {
      decidedBy: "system",
      reason: { contains: "Deferred due to classification=" },
    },
    orderBy: { decidedAt: "desc" },
    take: 2,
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

  const samples = decisions.map((row) => ({
    decisionId: row.id.toString(),
    decidedAt: row.decidedAt,
    device: `${row.deviceVariant.device.brand.name} ${row.deviceVariant.device.name}`,
    fieldKey: row.fieldKey,
    decision: row.decision,
    reason: row.reason,
    normalized: row.candidateNormalizedValue.normalizedJson,
    parseConfidence: row.candidateNormalizedValue.parseConfidence.toString(),
    classification: row.candidateNormalizedValue.classification,
  }));

  console.log(JSON.stringify({ samples }, (_, value) => (typeof value === "bigint" ? value.toString() : value), 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

