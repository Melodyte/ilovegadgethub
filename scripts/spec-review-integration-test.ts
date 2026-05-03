import crypto from "crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  disconnectReconciliationPrisma,
  prepareReconciliationEnv,
} from "./db-reconcile";

let prisma!: PrismaClient;
let acceptSpecReview!: (params: { queueId: string; candidateNormalizedValueId?: string; note?: string }) => Promise<unknown>;

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

type Fixture = {
  brandId: string;
  deviceId: string;
  variantId: bigint;
  sourceId: bigint;
  sourceId2: bigint;
};

async function createFixture(seed: string): Promise<Fixture> {
  const tag = seed.toLowerCase();
  const brand = await prisma.brand.create({
    data: {
      name: `SpecReview Test Brand ${seed}`,
      slug: `spec-review-test-brand-${tag}`,
    },
  });

  const device = await prisma.device.create({
    data: {
      name: `SpecReview Test Device ${seed}`,
      slug: `spec-review-test-device-${tag}`,
      brandId: brand.id,
      category: "SMARTPHONE",
      status: "PUBLISHED",
      images: [],
      specialFeatures: [],
    },
  });

  const variant = await prisma.deviceVariant.create({
    data: {
      deviceId: device.id,
      modelNumber: `TEST-${seed}`,
      region: null,
      sku: null,
      isPrimary: true,
    },
  });

  const source = await prisma.specSource.create({
    data: {
      sourceUrl: `internal://spec-review-test-source-${tag}`,
      sourceType: "manufacturer",
      sourceTrust: new Prisma.Decimal("1.00"),
      publisher: "integration-test",
    },
  });

  const source2 = await prisma.specSource.create({
    data: {
      sourceUrl: `internal://spec-review-test-source2-${tag}`,
      sourceType: "aggregator_import",
      sourceTrust: new Prisma.Decimal("0.60"),
      publisher: "integration-test",
    },
  });

  return {
    brandId: brand.id,
    deviceId: device.id,
    variantId: variant.id,
    sourceId: source.id,
    sourceId2: source2.id,
  };
}

async function cleanupFixture(fixture: Fixture) {
  await prisma.specReviewQueue.deleteMany({ where: { deviceVariantId: fixture.variantId } });
  await prisma.specReconciliationDecision.deleteMany({ where: { deviceVariantId: fixture.variantId } });
  await prisma.deviceSpecCurrent.deleteMany({ where: { deviceVariantId: fixture.variantId } });
  await prisma.specNormalizedValue.deleteMany({
    where: {
      observation: {
        deviceVariantId: fixture.variantId,
      },
    },
  });
  await prisma.specObservation.deleteMany({ where: { deviceVariantId: fixture.variantId } });
  await prisma.deviceVariant.deleteMany({ where: { id: fixture.variantId } });
  await prisma.device.deleteMany({ where: { id: fixture.deviceId } });
  await prisma.brand.deleteMany({ where: { id: fixture.brandId } });
  await prisma.specSource.deleteMany({ where: { id: { in: [fixture.sourceId, fixture.sourceId2] } } });
}

async function testDuplicateOpenInReviewPrevention() {
  const seed = crypto.randomUUID().slice(0, 12);
  const fixture = await createFixture(seed);
  try {
    await prisma.specReviewQueue.create({
      data: {
        deviceVariantId: fixture.variantId,
        fieldKey: "battery_mah",
        priority: 90,
        status: "OPEN",
        mismatchType: "MISSING",
        notes: "first pass",
      },
    });

    let duplicateBlocked = false;
    try {
      await prisma.specReviewQueue.create({
        data: {
          deviceVariantId: fixture.variantId,
          fieldKey: "battery_mah",
          priority: 80,
          status: "IN_REVIEW",
          mismatchType: "MISSING",
          notes: "second pass",
        },
      });
    } catch (error) {
      duplicateBlocked = true;
    }

    assert(
      duplicateBlocked,
      "Expected DB-level duplicate prevention for OPEN/IN_REVIEW queue item, but duplicate insert succeeded. Apply idx_spec_review_queue_open_unique.",
    );

    const openCount = await prisma.specReviewQueue.count({
      where: {
        deviceVariantId: fixture.variantId,
        fieldKey: "battery_mah",
        mismatchType: "MISSING",
        status: { in: ["OPEN", "IN_REVIEW"] },
      },
    });
    assert(openCount === 1, `Expected exactly 1 open/in_review queue item, found ${openCount}`);
  } finally {
    await cleanupFixture(fixture);
  }
}

async function testAcceptActionUpdatesCurrentAndResolvesQueue() {
  const seed = crypto.randomUUID().slice(0, 12);
  const fixture = await createFixture(seed);
  try {
    await prisma.deviceSpecCurrent.create({
      data: {
        deviceVariantId: fixture.variantId,
        fieldKey: "battery_mah",
        valueJson: 4000,
        confidenceScore: new Prisma.Decimal("0.600"),
        sourceId: fixture.sourceId2,
        parserVersion: "test-v1",
      },
    });

    const observation = await prisma.specObservation.create({
      data: {
        deviceVariantId: fixture.variantId,
        fieldKey: "battery_mah",
        rawValue: "5000 mAh",
        rawValueKey: "5000 mAh",
        parserVersion: "test-v1",
        sourceId: fixture.sourceId,
      },
    });

    const normalized = await prisma.specNormalizedValue.create({
      data: {
        observationId: observation.id,
        normalizedJson: 5000,
        normalizedHash: "test-hash-5000",
        parseConfidence: new Prisma.Decimal("0.980"),
        classification: "MISSING",
      },
    });

    const queue = await prisma.specReviewQueue.create({
      data: {
        deviceVariantId: fixture.variantId,
        fieldKey: "battery_mah",
        priority: 95,
        status: "OPEN",
        mismatchType: "MISSING",
        notes: "needs review",
      },
    });

    await acceptSpecReview({
      queueId: queue.id.toString(),
      candidateNormalizedValueId: normalized.id.toString(),
      note: "integration test accept",
    });

    const [current, updatedQueue, acceptedDecision] = await Promise.all([
      prisma.deviceSpecCurrent.findUnique({
        where: {
          deviceVariantId_fieldKey: {
            deviceVariantId: fixture.variantId,
            fieldKey: "battery_mah",
          },
        },
      }),
      prisma.specReviewQueue.findUnique({ where: { id: queue.id } }),
      prisma.specReconciliationDecision.findFirst({
        where: {
          deviceVariantId: fixture.variantId,
          fieldKey: "battery_mah",
          candidateNormalizedValueId: normalized.id,
          decision: "REVIEW_ACCEPTED",
        },
      }),
    ]);

    assert(current !== null, "Expected device_spec_current row after accept");
    assert(current?.valueJson === 5000, `Expected device_spec_current.value_json = 5000, got ${JSON.stringify(current?.valueJson)}`);
    assert(updatedQueue?.status === "RESOLVED", `Expected queue status RESOLVED, got ${updatedQueue?.status || "null"}`);
    assert(acceptedDecision !== null, "Expected REVIEW_ACCEPTED decision row to exist");
  } finally {
    await cleanupFixture(fixture);
  }
}

async function main() {
  prepareReconciliationEnv();
  const [{ prisma: runtimePrisma }, { acceptSpecReview: acceptFn }] = await Promise.all([
    import("../src/lib/prisma"),
    import("../src/lib/spec-review"),
  ]);
  prisma = runtimePrisma;
  acceptSpecReview = acceptFn;

  await testDuplicateOpenInReviewPrevention();
  console.log("[PASS] duplicate OPEN/IN_REVIEW queue prevention");

  await testAcceptActionUpdatesCurrentAndResolvesQueue();
  console.log("[PASS] accept action updates device_spec_current and resolves queue");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
    await disconnectReconciliationPrisma();
  });
