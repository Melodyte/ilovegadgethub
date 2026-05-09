import { PrismaClient } from "@prisma/client";
import { runTechNewsWatch, sendCombinedQueueDigestIfConfigured } from "@/lib/news/jobs";

const prisma = new PrismaClient();

function hasFlag(args: string[], name: string) {
  return args.includes(`--${name}`);
}

function readIntArg(args: string[], name: string, fallback: number) {
  const match = args.find((arg) => arg.startsWith(`--${name}=`));
  if (!match) return fallback;
  const value = Number.parseInt(match.split("=")[1] || "", 10);
  return Number.isFinite(value) ? value : fallback;
}

async function main() {
  const args = process.argv.slice(2);
  const limitPerSource = readIntArg(args, "limit-per-source", 6);
  const dryRun = hasFlag(args, "dry-run");

  const summary = await runTechNewsWatch(prisma, { dryRun, limitPerSource });
  const emailDigest = dryRun
    ? { sent: false }
    : await sendCombinedQueueDigestIfConfigured({
        techQueued: summary.queued,
        phoneQueued: 0,
        sampleTitles: summary.queuedTitles,
      });

  console.log(
    JSON.stringify(
      {
        dryRun: summary.dryRun,
        scanned: summary.scanned,
        queued: summary.queued,
        autoPublished: summary.autoPublished,
        aiRewritten: summary.aiRewritten,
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
