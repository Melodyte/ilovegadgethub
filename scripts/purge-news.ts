import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function readArg(args: string[], name: string, fallback: string) {
  const hit = args.find((arg) => arg.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : fallback;
}

async function main() {
  const args = process.argv.slice(2);
  const scope = readArg(args, "scope", "all"); // queued | published | all
  const confirm = args.includes("--confirm");
  const dryRun = args.includes("--dry-run");

  const where =
    scope === "queued"
      ? { published: false }
      : scope === "published"
        ? { published: true }
        : {};

  const total = await prisma.article.count({ where });

  if (!confirm || dryRun) {
    console.log(
      JSON.stringify({ scope, matched: total, deleted: 0, dryRun: true, note: "Pass --confirm to actually delete." }, null, 2),
    );
    return;
  }

  const result = await prisma.article.deleteMany({ where });
  console.log(JSON.stringify({ scope, matched: total, deleted: result.count, at: new Date().toISOString() }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
