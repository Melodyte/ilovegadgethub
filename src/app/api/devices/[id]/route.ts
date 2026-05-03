import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deviceSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const device = await prisma.device.findUnique({ where: { id: params.id }, include: { brand: true, keyFacts: true } });
  if (!device) return failure(404, { code: "NOT_FOUND", message: "Device not found" });
  return success(device);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireRole(["ADMIN"]);
    const body = await req.json();
    const parsed = deviceSchema.partial().safeParse(body);
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });
    const updated = await prisma.device.update({
      where: { id: params.id },
      data: { ...parsed.data } as Prisma.DeviceUncheckedUpdateInput,
    });
    return success(updated);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireRole(["ADMIN"]);
    await prisma.device.delete({ where: { id: params.id } });
    return success({ deleted: true });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}


