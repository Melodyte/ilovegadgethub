import { PrismaClient } from "@prisma/client";
import { runPhoneNewsImport, sendCombinedQueueDigestIfConfigured } from "@/lib/news/jobs";

const prisma = new PrismaClient();

async function main() {
  const limitPerSource = Number(process.argv[2] ?? "8");
  const summary = await runPhoneNewsImport(prisma, { limitPerSource });
  const emailDigest = await sendCombinedQueueDigestIfConfigured({
    techQueued: 0,
    phoneQueued: summary.queued,
    sampleTitles: summary.queuedTitles,
  });

  console.log(
    JSON.stringify(
      {
        dryRun: summary.dryRun,
        scanned: summary.scanned,
        queued: summary.queued,
        sourceNativeCaptured: summary.sourceNativeCaptured,
        skippedMissingSourceBody: summary.skippedMissingSourceBody,
        duplicates: summary.duplicates,
        sourceErrors: summary.sourceErrors,
        emailDigestSent: emailDigest.sent,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
