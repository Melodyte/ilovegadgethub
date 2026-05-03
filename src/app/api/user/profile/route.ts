import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth-guards";

export async function GET() {
  try {
    const user = await requireAuth();
    const profile = await prisma.user.findUnique({ where: { id: user.id }, include: { favorites: { include: { device: true } }, reviews: true } });
    return success(profile);
  } catch {
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = (await req.json()) as { name?: string; bio?: string; website?: string; image?: string };
    const updated = await prisma.user.update({ where: { id: user.id }, data: body });
    return success(updated);
  } catch {
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }
}

