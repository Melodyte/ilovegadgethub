import { PrismaClient } from "@prisma/client";
import { requireRole } from "@/lib/auth-guards";
import { failure, success } from "@/lib/api-response";
import { runPhoneNewsImport, runTechNewsWatch, sendCombinedQueueDigestIfConfigured } from "@/lib/news/jobs";

export async function POST() {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin or Editor access required" });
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
      code: "FETCH_FAILED",
      message: error instanceof Error ? error.message : "Manual news fetch failed",
    });
  } finally {
    await prisma.$disconnect();
  }
}
