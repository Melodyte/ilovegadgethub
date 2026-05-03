import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }

  const [{ acceptSpecReview }, { prisma: appPrisma }] = await Promise.all([
    import("../src/lib/spec-review"),
    import("../src/lib/prisma"),
  ]);
  const prisma = new PrismaClient();

  const queue = await prisma.specReviewQueue.findFirst({
    where: { status: { in: ["OPEN", "IN_REVIEW"] } },
    orderBy: { createdAt: "asc" },
  });
  if (!queue) {
    console.log("NO_OPEN_QUEUE_ITEMS");
    await prisma.$disconnect();
    await appPrisma.$disconnect();
    return;
  }

  const latestDeferred = await prisma.specReconciliationDecision.findFirst({
    where: {
      deviceVariantId: queue.deviceVariantId,
      fieldKey: queue.fieldKey,
      decision: "DEFERRED",
    },
    orderBy: { decidedAt: "desc" },
  });
  if (!latestDeferred) {
    console.log("NO_DEFERRED_CANDIDATE_FOR_QUEUE", queue.id.toString());
    await prisma.$disconnect();
    await appPrisma.$disconnect();
    return;
  }

  const beforeCurrent = await prisma.deviceSpecCurrent.findUnique({
    where: {
      deviceVariantId_fieldKey: {
        deviceVariantId: queue.deviceVariantId,
        fieldKey: queue.fieldKey,
      },
    },
  });

  const result = await acceptSpecReview({
    queueId: queue.id.toString(),
    candidateNormalizedValueId: latestDeferred.candidateNormalizedValueId.toString(),
    note: "action-check accept",
  });

  const afterQueue = await prisma.specReviewQueue.findUnique({ where: { id: queue.id } });
  const afterCurrent = await prisma.deviceSpecCurrent.findUnique({
    where: {
      deviceVariantId_fieldKey: {
        deviceVariantId: queue.deviceVariantId,
        fieldKey: queue.fieldKey,
      },
    },
  });
  const acceptedDecision = await prisma.specReconciliationDecision.findFirst({
    where: {
      deviceVariantId: queue.deviceVariantId,
      fieldKey: queue.fieldKey,
      candidateNormalizedValueId: latestDeferred.candidateNormalizedValueId,
      decision: "REVIEW_ACCEPTED",
    },
    orderBy: { decidedAt: "desc" },
  });

  console.log(
    JSON.stringify(
      {
        queueId: queue.id.toString(),
        fieldKey: queue.fieldKey,
        result,
        before: {
          queueStatus: queue.status,
          deviceSpecCurrent: beforeCurrent,
        },
        after: {
          queueStatus: afterQueue?.status,
          deviceSpecCurrent: afterCurrent,
          acceptedDecision,
        },
      },
      (_, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );

  await prisma.$disconnect();
  await appPrisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

