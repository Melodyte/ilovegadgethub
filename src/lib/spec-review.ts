import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type SpecReviewListItem = {
  queueId: string;
  queueStatus: "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  priority: number;
  mismatchType: string;
  fieldKey: string;
  deviceId: string;
  brand: string;
  modelName: string;
  currentValue: unknown;
  candidateValue: unknown;
  candidateNormalizedValueId: string | null;
  confidence: number | null;
  sourceType: string | null;
  sourceUrl: string | null;
};

type ActionResult = {
  ok: boolean;
  queueId: string;
  action: "accept" | "reject" | "needs_research" | "resolve";
};

function decimalToNumber(value: Prisma.Decimal | number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return Number(value.toString());
}

function appendNotes(existing: string | null, note: string | undefined): string | null {
  const trimmed = (note || "").trim();
  if (!trimmed) return existing;
  const timestamp = new Date().toISOString();
  const next = `[${timestamp}] ${trimmed}`;
  return existing ? `${existing}\n${next}` : next;
}

function toInputJson(value: Prisma.JsonValue): Prisma.InputJsonValue {
  if (value === null) {
    return Prisma.JsonNull as unknown as Prisma.InputJsonValue;
  }
  return value as Prisma.InputJsonValue;
}

type CandidateLookupClient = Pick<typeof prisma, "specNormalizedValue" | "specReconciliationDecision">;
type QueueIdRow = { id: bigint };

function tupleKey(deviceVariantId: bigint, fieldKey: string): string {
  return `${deviceVariantId.toString()}::${fieldKey}`;
}

async function fetchOrderedQueueIds(limit: number): Promise<bigint[]> {
  const rows = await prisma.$queryRaw<QueueIdRow[]>(Prisma.sql`
    select q.id
    from spec_review_queue q
    order by
      case
        when q.status = 'OPEN' then 0
        when q.status = 'IN_REVIEW' then 1
        when q.status = 'RESOLVED' then 2
        when q.status = 'DISMISSED' then 3
        else 4
      end asc,
      q.priority desc,
      q.created_at asc,
      q.id asc
    limit ${limit}
  `);
  return rows.map((row) => row.id);
}

async function resolveCandidateForQueue(
  db: CandidateLookupClient,
  queueId: bigint,
  fieldKey: string,
  deviceVariantId: bigint,
  candidateNormalizedValueId?: string,
) {
  if (candidateNormalizedValueId) {
    const explicit = await db.specNormalizedValue.findUnique({
      where: { id: BigInt(candidateNormalizedValueId) },
      include: { observation: { include: { source: true } } },
    });
    if (!explicit || explicit.observation.fieldKey !== fieldKey || explicit.observation.deviceVariantId !== deviceVariantId) {
      throw new Error("INVALID_CANDIDATE");
    }
    return explicit;
  }

  const latest = await db.specReconciliationDecision.findFirst({
    where: {
      deviceVariantId,
      fieldKey,
      decision: "DEFERRED",
    },
    orderBy: { decidedAt: "desc" },
    include: {
      candidateNormalizedValue: {
        include: {
          observation: {
            include: { source: true },
          },
        },
      },
    },
  });

  if (!latest?.candidateNormalizedValue) {
    throw new Error(`NO_CANDIDATE_FOR_QUEUE_${queueId.toString()}`);
  }
  return latest.candidateNormalizedValue;
}

export async function listSpecReviewQueue(limit = 100): Promise<SpecReviewListItem[]> {
  const max = Math.min(Math.max(limit, 1), 500);
  const orderedIds = await fetchOrderedQueueIds(max);
  if (orderedIds.length === 0) {
    return [];
  }

  const queueRows = await prisma.specReviewQueue.findMany({
    where: { id: { in: orderedIds } },
    include: {
      deviceVariant: {
        include: {
          device: {
            include: { brand: true },
          },
        },
      },
    },
  });

  const rowById = new Map(queueRows.map((row) => [row.id.toString(), row]));
  const orderedRows = orderedIds
    .map((id) => rowById.get(id.toString()))
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const tupleWhere = orderedRows.map((row) => ({
    deviceVariantId: row.deviceVariantId,
    fieldKey: row.fieldKey,
  }));

  const [currentRows, decisionRows] = await Promise.all([
    prisma.deviceSpecCurrent.findMany({
      where: { OR: tupleWhere },
    }),
    prisma.specReconciliationDecision.findMany({
      where: { OR: tupleWhere },
      orderBy: { decidedAt: "desc" },
      include: {
        candidateNormalizedValue: {
          include: {
            observation: {
              include: { source: true },
            },
          },
        },
      },
    }),
  ]);

  const currentByTuple = new Map<string, (typeof currentRows)[number]>();
  for (const current of currentRows) {
    currentByTuple.set(tupleKey(current.deviceVariantId, current.fieldKey), current);
  }

  const latestDecisionByTuple = new Map<string, (typeof decisionRows)[number]>();
  for (const decision of decisionRows) {
    const key = tupleKey(decision.deviceVariantId, decision.fieldKey);
    if (!latestDecisionByTuple.has(key)) {
      latestDecisionByTuple.set(key, decision);
    }
  }

  return orderedRows.map((row) => {
      const key = tupleKey(row.deviceVariantId, row.fieldKey);
      const current = currentByTuple.get(key) ?? null;
      const latestDecision = latestDecisionByTuple.get(key) ?? null;

      const candidate = latestDecision?.candidateNormalizedValue || null;
      const parseConfidence = candidate ? decimalToNumber(candidate.parseConfidence) : null;
      const sourceTrust = candidate ? decimalToNumber(candidate.observation.source.sourceTrust) : null;
      const confidence = parseConfidence !== null && sourceTrust !== null
        ? Number((parseConfidence * sourceTrust).toFixed(3))
        : null;

      return {
        queueId: row.id.toString(),
        queueStatus: row.status,
        createdAt: row.createdAt.toISOString(),
        priority: row.priority,
        mismatchType: row.mismatchType,
        fieldKey: row.fieldKey,
        deviceId: row.deviceVariant.device.id,
        brand: row.deviceVariant.device.brand.name,
        modelName: row.deviceVariant.device.name,
        currentValue: current?.valueJson ?? null,
        candidateValue: candidate?.normalizedJson ?? null,
        candidateNormalizedValueId: candidate ? candidate.id.toString() : null,
        confidence,
        sourceType: candidate?.observation.source.sourceType ?? null,
        sourceUrl: candidate?.observation.source.sourceUrl ?? null,
      } satisfies SpecReviewListItem;
    });
}

export async function acceptSpecReview(params: { queueId: string; candidateNormalizedValueId?: string; note?: string }): Promise<ActionResult> {
  const queueId = BigInt(params.queueId);
  const queue = await prisma.specReviewQueue.findUnique({ where: { id: queueId } });
  if (!queue) throw new Error("QUEUE_NOT_FOUND");

  const candidate = await resolveCandidateForQueue(prisma, queue.id, queue.fieldKey, queue.deviceVariantId, params.candidateNormalizedValueId);
  const parseConfidence = decimalToNumber(candidate.parseConfidence) ?? 0;
  const sourceTrust = decimalToNumber(candidate.observation.source.sourceTrust) ?? 0;
  const confidenceScore = Number((parseConfidence * sourceTrust).toFixed(3));

  await prisma.$transaction([
    prisma.deviceSpecCurrent.upsert({
      where: {
        deviceVariantId_fieldKey: {
          deviceVariantId: queue.deviceVariantId,
          fieldKey: queue.fieldKey,
        },
      },
      create: {
        deviceVariantId: queue.deviceVariantId,
        fieldKey: queue.fieldKey,
        valueJson: toInputJson(candidate.normalizedJson),
        confidenceScore: new Prisma.Decimal(confidenceScore.toFixed(3)),
        sourceId: candidate.observation.sourceId,
        parserVersion: candidate.observation.parserVersion,
      },
      update: {
        valueJson: toInputJson(candidate.normalizedJson),
        confidenceScore: new Prisma.Decimal(confidenceScore.toFixed(3)),
        sourceId: candidate.observation.sourceId,
        parserVersion: candidate.observation.parserVersion,
        updatedAt: new Date(),
      },
    }),
    prisma.specReconciliationDecision.upsert({
      where: {
        deviceVariantId_fieldKey_candidateNormalizedValueId_decision: {
          deviceVariantId: queue.deviceVariantId,
          fieldKey: queue.fieldKey,
          candidateNormalizedValueId: candidate.id,
          decision: "REVIEW_ACCEPTED",
        },
      },
      create: {
        deviceVariantId: queue.deviceVariantId,
        fieldKey: queue.fieldKey,
        candidateNormalizedValueId: candidate.id,
        decision: "REVIEW_ACCEPTED",
        reason: params.note || "Accepted by admin workflow",
        decidedBy: "admin",
      },
      update: {
        reason: params.note || "Accepted by admin workflow",
        decidedAt: new Date(),
      },
    }),
    prisma.specReviewQueue.update({
      where: { id: queue.id },
      data: {
        status: "RESOLVED",
        notes: appendNotes(queue.notes, params.note || "Accepted candidate"),
      },
    }),
  ]);

  return { ok: true, queueId: queue.id.toString(), action: "accept" };
}

export async function rejectSpecReview(params: { queueId: string; candidateNormalizedValueId?: string; note?: string }): Promise<ActionResult> {
  const queueId = BigInt(params.queueId);
  const queue = await prisma.specReviewQueue.findUnique({ where: { id: queueId } });
  if (!queue) throw new Error("QUEUE_NOT_FOUND");

  const candidate = await resolveCandidateForQueue(prisma, queue.id, queue.fieldKey, queue.deviceVariantId, params.candidateNormalizedValueId);

  await prisma.$transaction([
    prisma.specReconciliationDecision.upsert({
      where: {
        deviceVariantId_fieldKey_candidateNormalizedValueId_decision: {
          deviceVariantId: queue.deviceVariantId,
          fieldKey: queue.fieldKey,
          candidateNormalizedValueId: candidate.id,
          decision: "REVIEW_REJECTED",
        },
      },
      create: {
        deviceVariantId: queue.deviceVariantId,
        fieldKey: queue.fieldKey,
        candidateNormalizedValueId: candidate.id,
        decision: "REVIEW_REJECTED",
        reason: params.note || "Rejected by admin workflow",
        decidedBy: "admin",
      },
      update: {
        reason: params.note || "Rejected by admin workflow",
        decidedAt: new Date(),
      },
    }),
    prisma.specReviewQueue.update({
      where: { id: queue.id },
      data: {
        status: "RESOLVED",
        notes: appendNotes(queue.notes, params.note || "Rejected candidate"),
      },
    }),
  ]);

  return { ok: true, queueId: queue.id.toString(), action: "reject" };
}

export async function markNeedsResearch(params: { queueId: string; note?: string }): Promise<ActionResult> {
  const queueId = BigInt(params.queueId);
  const queue = await prisma.specReviewQueue.findUnique({ where: { id: queueId } });
  if (!queue) throw new Error("QUEUE_NOT_FOUND");

  await prisma.$transaction([
    prisma.specReviewQueue.update({
      where: { id: queue.id },
      data: {
        status: "IN_REVIEW",
        notes: appendNotes(queue.notes, params.note || "Needs additional research"),
      },
    }),
  ]);

  return { ok: true, queueId: queue.id.toString(), action: "needs_research" };
}

export async function resolveSpecReview(params: { queueId: string; note?: string }): Promise<ActionResult> {
  const queueId = BigInt(params.queueId);
  const queue = await prisma.specReviewQueue.findUnique({ where: { id: queueId } });
  if (!queue) throw new Error("QUEUE_NOT_FOUND");

  await prisma.$transaction([
    prisma.specReviewQueue.update({
      where: { id: queue.id },
      data: {
        status: "RESOLVED",
        notes: appendNotes(queue.notes, params.note || "Resolved by admin"),
      },
    }),
  ]);

  return { ok: true, queueId: queue.id.toString(), action: "resolve" };
}
