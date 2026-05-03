import { NextRequest } from "next/server";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";
import {
  acceptSpecReview,
  listSpecReviewQueue,
  markNeedsResearch,
  rejectSpecReview,
  resolveSpecReview,
} from "@/lib/spec-review";

export async function GET(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const limitRaw = req.nextUrl.searchParams.get("limit");
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 100;
    const rows = await listSpecReviewQueue(Number.isFinite(limit) ? limit : 100);
    return success({ items: rows, count: rows.length });
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
    }
    return failure(500, { code: "INTERNAL_ERROR", message: "Failed to load spec review queue" });
  }
}

type ActionBody = {
  action: "accept" | "reject" | "needs_research" | "resolve";
  queueId: string;
  candidateNormalizedValueId?: string;
  note?: string;
};

export async function POST(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const body = (await req.json()) as ActionBody;
    if (!body?.queueId || !body?.action) {
      return failure(400, { code: "BAD_REQUEST", message: "queueId and action are required" });
    }

    if (body.action === "accept") {
      const result = await acceptSpecReview({
        queueId: body.queueId,
        candidateNormalizedValueId: body.candidateNormalizedValueId,
        note: body.note,
      });
      return success(result);
    }

    if (body.action === "reject") {
      const result = await rejectSpecReview({
        queueId: body.queueId,
        candidateNormalizedValueId: body.candidateNormalizedValueId,
        note: body.note,
      });
      return success(result);
    }

    if (body.action === "needs_research") {
      const result = await markNeedsResearch({
        queueId: body.queueId,
        note: body.note,
      });
      return success(result);
    }

    if (body.action === "resolve") {
      const result = await resolveSpecReview({
        queueId: body.queueId,
        note: body.note,
      });
      return success(result);
    }

    return failure(400, { code: "BAD_REQUEST", message: `Unknown action: ${body.action}` });
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
    }
    if (error instanceof Error && error.message.includes("QUEUE_NOT_FOUND")) {
      return failure(404, { code: "NOT_FOUND", message: "Queue item not found" });
    }
    if (error instanceof Error && error.message.includes("NO_CANDIDATE")) {
      return failure(400, { code: "BAD_REQUEST", message: "No candidate available for this queue item" });
    }
    if (error instanceof Error && error.message.includes("INVALID_CANDIDATE")) {
      return failure(400, { code: "BAD_REQUEST", message: "Invalid candidate for this queue item" });
    }
    return failure(500, { code: "INTERNAL_ERROR", message: "Spec review action failed" });
  }
}
