import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { reviewSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole, requireVerifiedAuth } from "@/lib/auth-guards";

export async function GET() {
  const reviews = await prisma.review.findMany({ include: { device: true, user: true }, orderBy: { createdAt: "desc" }, take: 100 });
  return success(reviews);
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireVerifiedAuth();
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });
    const review = await prisma.review.create({ data: { ...parsed.data, userId: user.id, status: "PENDING", images: [] } });
    return success(review);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "EMAIL_NOT_VERIFIED") {
      return failure(403, { code: "EMAIL_NOT_VERIFIED", message: "Verify your email before posting reviews." });
    }
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const body = (await req.json()) as { id: string; status?: "PENDING" | "APPROVED" | "REJECTED" };
    if (!body.id) return failure(400, { code: "BAD_REQUEST", message: "id is required" });
    const updated = await prisma.review.update({ where: { id: body.id }, data: { status: body.status || "APPROVED" } });
    return success(updated);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return failure(400, { code: "BAD_REQUEST", message: "id query param is required" });
    await prisma.review.delete({ where: { id } });
    return success({ deleted: true });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

