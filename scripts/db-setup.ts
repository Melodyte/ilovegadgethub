import { disconnectReconciliationPrisma, setupReconciliationSchema } from "./db-reconcile";

async function main() {
  await setupReconciliationSchema();
  console.log("PASS: db setup complete (pivot + reconciliation schema + custom indexes + verification)");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectReconciliationPrisma();
  });
