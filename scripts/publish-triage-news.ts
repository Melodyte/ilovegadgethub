import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function readIntArg(args: string[], name: string, fallback: number) {
  const match = args.find((arg) => arg.startsWith(`--${name}=`));
  if (!match) return fallback;
  const value = Number.parseInt(match.split("=")[1] || "", 10);
  return Number.isFinite(value) ? value : fallback;
}

function extractScore(tags: string[]) {
  const scoreTag = tags.find((tag) => tag.startsWith("triage:score:"));
  if (!scoreTag) return 0;
  const score = Number.parseInt(scoreTag.split(":")[2] || "0", 10);
  return Number.isFinite(score) ? score : 0;
}

async function main() {
  const args = process.argv.slice(2);
  const limit = readIntArg(args, "limit", 12);
  const minScore = readIntArg(args, "min-score", 75);
  const dryRun = args.includes("--dry-run");

  const pending = await prisma.article.findMany({
    where: {
      published: false,
      tags: {
        has: "triage:pending",
      },
    },
    orderBy: { createdAt: "desc" },
    take: 400,
  });

  const candidates = pending
    .map((article) => ({ article, score: extractScore(article.tags) }))
    .filter((row) => row.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  let published = 0;
  for (const row of candidates) {
    if (!dryRun) {
      const nextTags = row.article.tags
        .filter((tag) => tag !== "triage:pending")
        .concat("triage:published:review");
      await prisma.article.update({
        where: { id: row.article.id },
        data: {
          published: true,
          publishedAt: row.article.publishedAt ?? new Date(),
          tags: nextTags,
        },
      });
    }
    published += 1;
  }

  console.log(
    JSON.stringify(
      {
        dryRun,
        minScore,
        limit,
        pending: pending.length,
        published,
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
