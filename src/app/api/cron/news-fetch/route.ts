import type { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";
import { failure, success } from "@/lib/api-response";
import { runPhoneNewsImport, runTechNewsWatch, sendCombinedQueueDigestIfConfigured } from "@/lib/news/jobs";

export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return failure(401, { code: "UNAUTHORIZED", message: "Invalid cron authorization" });
  }

  const prisma = new PrismaClient();

  try {
    const tech = await runTechNewsWatch(prisma, { limitPerSource: 6 });
    const phone = await runPhoneNewsImport(prisma, { limitPerSource: 8 });
    const digest = await sendCombinedQueueDigestIfConfigured({
      techQueued: tech.queued,
      phoneQueued: phone.queued,
      sampleTitles: [...tech.queuedTitles, ...phone.queuedTitles].slice(0, 8),
    });

    return success({
      tech,
      phone,
      digest,
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    return failure(500, {
      code: "CRON_FAILED",
      message: error instanceof Error ? error.message : "News fetch failed",
    });
  } finally {
    await prisma.$disconnect();
  }
}
