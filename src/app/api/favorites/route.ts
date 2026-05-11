import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { requireAuth, requireVerifiedAuth } from "@/lib/auth-guards";

export async function GET() {
  try {
    const user = await requireAuth();
    const favorites = await prisma.favorite.findMany({ where: { userId: user.id }, include: { device: true } });
    return success(favorites);
  } catch {
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireVerifiedAuth();
    const body = (await req.json()) as { deviceId: string; listName?: string };
    if (!body.deviceId) return failure(400, { code: "BAD_REQUEST", message: "deviceId is required" });
    const favorite = await prisma.favorite.upsert({
      where: { userId_deviceId: { userId: user.id, deviceId: body.deviceId } },
      update: { listName: body.listName },
      create: { userId: user.id, deviceId: body.deviceId, listName: body.listName },
    });
    return success(favorite);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "EMAIL_NOT_VERIFIED") {
      return failure(403, { code: "EMAIL_NOT_VERIFIED", message: "Verify your email before saving devices." });
    }
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireVerifiedAuth();
    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get("deviceId");
    if (!deviceId) return failure(400, { code: "BAD_REQUEST", message: "deviceId query param required" });
    await prisma.favorite.delete({ where: { userId_deviceId: { userId: user.id, deviceId } } });
    return success({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "EMAIL_NOT_VERIFIED") {
      return failure(403, { code: "EMAIL_NOT_VERIFIED", message: "Verify your email before saving devices." });
    }
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

