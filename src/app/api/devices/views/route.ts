import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";

export const dynamic = "force-dynamic";

/**
 * Fire-and-forget view ping. Client calls it once per session per device slug.
 * Always returns 200 even if the device doesn't exist.
 */
export async function POST(req: NextRequest) {
  let slug = "";
  try {
    const body = (await req.json().catch(() => ({}))) as { slug?: string };
    slug = body.slug?.trim() || "";
  } catch {
    return failure(400, { code: "BAD_REQUEST", message: "Invalid payload" });
  }
  if (!slug) return failure(400, { code: "BAD_REQUEST", message: "Missing slug" });

  try {
    await prisma.device.updateMany({
      where: { slug },
      data: { views: { increment: 1 } },
    });
  } catch {
    // swallow — not user-facing
  }
  return success({ ok: true });
}
