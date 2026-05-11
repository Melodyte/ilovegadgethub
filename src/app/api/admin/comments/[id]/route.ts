import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const body = await req.json();
    const nextStatus = body?.status;
    if (!["APPROVED", "REJECTED", "PENDING"].includes(nextStatus)) {
      return failure(400, { code: "BAD_REQUEST", message: "Invalid status" });
    }

    const comment = await prisma.articleComment.update({
      where: { id: params.id },
      data: {
        status: nextStatus,
        approvedAt: nextStatus === "APPROVED" ? new Date() : null,
        rejectedAt: nextStatus === "REJECTED" ? new Date() : null,
      },
    });
    return success(comment);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    await prisma.articleComment.delete({ where: { id: params.id } });
    return success({ deleted: true });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}
