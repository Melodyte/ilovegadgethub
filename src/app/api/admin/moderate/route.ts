import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const pendingReviews = await prisma.review.findMany({ where: { status: "PENDING" }, include: { device: true, user: true }, orderBy: { createdAt: "asc" }, take: 100 });
    return success({ pendingReviews });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(["ADMIN"]);
    const body = (await req.json()) as { reviewId: string; action: "APPROVE" | "REJECT" };
    if (!body.reviewId) return failure(400, { code: "BAD_REQUEST", message: "reviewId is required" });
    const updated = await prisma.review.update({ where: { id: body.reviewId }, data: { status: body.action === "REJECT" ? "REJECTED" : "APPROVED" } });
    return success(updated);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

