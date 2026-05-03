import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  const prisma = new PrismaClient();

  const [queueCount, currentCount, decisionCount] = await Promise.all([
    prisma.specReviewQueue.count(),
    prisma.deviceSpecCurrent.count(),
    prisma.specReconciliationDecision.count(),
  ]);

  const [queueRow, currentRow, decisionRow] = await Promise.all([
    prisma.specReviewQueue.findFirst({ orderBy: { createdAt: "desc" } }),
    prisma.deviceSpecCurrent.findFirst({ orderBy: { updatedAt: "desc" } }),
    prisma.specReconciliationDecision.findFirst({ orderBy: { decidedAt: "desc" } }),
  ]);

  console.log(
    JSON.stringify(
      {
        counts: {
          spec_review_queue: queueCount,
          device_spec_current: currentCount,
          spec_reconciliation_decision: decisionCount,
        },
        sample: {
          spec_review_queue: queueRow,
          device_spec_current: currentRow,
          spec_reconciliation_decision: decisionRow,
        },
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
