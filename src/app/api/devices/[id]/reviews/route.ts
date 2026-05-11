import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { reviewSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireVerifiedAuth } from "@/lib/auth-guards";
import { recalculateDeviceRating } from "@/lib/db/reviews";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const reviews = await prisma.review.findMany({ where: { deviceId: params.id, status: "APPROVED" }, include: { user: true }, orderBy: { createdAt: "desc" } });
  return success(reviews);
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requireVerifiedAuth();
    const body = await req.json();
    const parsed = reviewSchema.safeParse({ ...body, deviceId: params.id });
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });

    const created = await prisma.review.create({ data: { ...parsed.data, userId: user.id, status: "PENDING", images: [] } });
    await recalculateDeviceRating(params.id);
    return success(created);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "EMAIL_NOT_VERIFIED") {
      return failure(403, { code: "EMAIL_NOT_VERIFIED", message: "Verify your email before posting reviews." });
    }
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

