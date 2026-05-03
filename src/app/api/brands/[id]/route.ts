import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { brandSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const brand = await prisma.brand.findUnique({ where: { id: params.id } });
  if (!brand) return failure(404, { code: "NOT_FOUND", message: "Brand not found" });
  return success(brand);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireRole(["ADMIN"]);
    const body = await req.json();
    const parsed = brandSchema.partial().safeParse(body);
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });
    const updated = await prisma.brand.update({ where: { id: params.id }, data: parsed.data });
    return success(updated);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireRole(["ADMIN"]);
    await prisma.brand.delete({ where: { id: params.id } });
    return success({ deleted: true });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

