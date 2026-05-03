import { disconnectReconciliationPrisma, verifyOnlyReconciliationSchema } from "./db-reconcile";

async function main() {
  await verifyOnlyReconciliationSchema();
  console.log("PASS: db verify complete (pivot + reconciliation)");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectReconciliationPrisma();
  });
