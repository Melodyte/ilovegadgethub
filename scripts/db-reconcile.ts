import { spawnSync } from "child_process";
import { Prisma, PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

type TableRow = { table_name: string };
type IndexRow = { tablename: string; indexname: string; indexdef: string };
type ConnectionRow = {
  database_name: string;
  schema_name: string;
  user_name: string;
};

const REQUIRED_TABLES = [
  // Pivot architecture tables
  "device_spec_sections",
  "device_spec_items",
  "device_key_facts",
  "device_fact_issues",
  // Reconciliation tables (still supported)
  "device_variant",
  "spec_source",
  "spec_observation",
  "spec_normalized_value",
  "device_spec_current",
  "spec_reconciliation_decision",
  "spec_review_queue",
] as const;

const CRITICAL_UNIQUE_INDEX_CHECKS = [
  { table: "device_spec_sections", columns: ["device_id", "section_name"] },
  { table: "device_spec_items", columns: ["section_id", "label"] },
  { table: "device_key_facts", columns: ["device_id"] },
  { table: "device_fact_issues", columns: ["device_id", "field_key", "raw_value_key", "parser_version"] },
  { table: "device_variant", columns: ["device_id", "model_number", "region", "sku"] },
  { table: "spec_observation", columns: ["device_variant_id", "field_key", "parser_version", "source_id", "raw_value_key"] },
  { table: "spec_normalized_value", columns: ["observation_id", "normalized_hash", "classification"] },
  { table: "device_spec_current", columns: ["device_variant_id", "field_key"] },
  { table: "spec_reconciliation_decision", columns: ["device_variant_id", "field_key", "candidate_normalized_value_id", "decision"] },
] as const;

const PARTIAL_UNIQUE_QUEUE_INDEX_NAME = "idx_spec_review_queue_open_unique";
let prismaClient: PrismaClient | null = null;

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

export function prepareReconciliationEnv() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  assert(Boolean(process.env.DATABASE_URL), "FAIL: DATABASE_URL is missing");
}

function getPrisma() {
  if (!prismaClient) {
    prismaClient = new PrismaClient();
  }
  return prismaClient;
}

export async function disconnectReconciliationPrisma() {
  if (prismaClient) {
    await prismaClient.$disconnect();
    prismaClient = null;
  }
}

function runCommand(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
  });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${command} ${args.join(" ")}`);
  }
}

function compactSql(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}

function hasColumns(indexDef: string, columns: readonly string[]): boolean {
  const compactDef = compactSql(indexDef).toLowerCase();
  const compactCols = columns.map((column) => column.toLowerCase());
  return compactCols.every((column) => compactDef.includes(column));
}

async function fetchTables(): Promise<Set<string>> {
  const prisma = getPrisma();
  const rows = await prisma.$queryRaw<TableRow[]>(Prisma.sql`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
  `);
  return new Set(rows.map((row) => row.table_name));
}

async function fetchIndexes(): Promise<IndexRow[]> {
  const prisma = getPrisma();
  return prisma.$queryRaw<IndexRow[]>(Prisma.sql`
    select tablename, indexname, indexdef
    from pg_indexes
    where schemaname = 'public'
  `);
}

async function fetchConnectionInfo(): Promise<ConnectionRow> {
  const prisma = getPrisma();
  const rows = await prisma.$queryRaw<ConnectionRow[]>(Prisma.sql`
    select
      current_database() as database_name,
      current_schema() as schema_name,
      current_user as user_name
  `);
  return rows[0];
}

export async function applyCustomIndexes() {
  const prisma = getPrisma();
  await prisma.$executeRawUnsafe(`
    create unique index if not exists idx_spec_review_queue_open_unique
      on spec_review_queue(device_variant_id, field_key, mismatch_type)
      where status in ('OPEN', 'IN_REVIEW');
  `);

  await prisma.$executeRawUnsafe(`
    drop index if exists idx_device_variant_unique_strict;
  `);
}

export async function verifyReconciliationSchema() {
  const connection = await fetchConnectionInfo();
  console.log(
    `DB target: database=${connection.database_name} schema=${connection.schema_name} user=${connection.user_name}`,
  );

  const tables = await fetchTables();
  const indexes = await fetchIndexes();

  const missingTables = REQUIRED_TABLES.filter((table) => !tables.has(table));
  assert(
    missingTables.length === 0,
    `FAIL: Missing reconciliation tables: ${missingTables.join(", ")}`,
  );

  const queuePartial = indexes.find((index) => index.indexname === PARTIAL_UNIQUE_QUEUE_INDEX_NAME);
  assert(Boolean(queuePartial), `FAIL: Missing partial unique index ${PARTIAL_UNIQUE_QUEUE_INDEX_NAME}`);
  assert(
    Boolean(queuePartial && /where/i.test(queuePartial.indexdef) && /status/i.test(queuePartial.indexdef) && /OPEN/i.test(queuePartial.indexdef) && /IN_REVIEW/i.test(queuePartial.indexdef)),
    `FAIL: Index ${PARTIAL_UNIQUE_QUEUE_INDEX_NAME} exists but predicate is unexpected`,
  );

  const missingCritical = CRITICAL_UNIQUE_INDEX_CHECKS.filter((check) => {
    const tableIndexes = indexes.filter((index) => index.tablename === check.table && /create unique index/i.test(index.indexdef));
    return !tableIndexes.some((index) => hasColumns(index.indexdef, check.columns));
  });
  assert(
    missingCritical.length === 0,
    `FAIL: Missing critical unique index coverage for: ${missingCritical.map((item) => `${item.table}(${item.columns.join(", ")})`).join("; ")}`,
  );
}

export async function setupReconciliationSchema() {
  prepareReconciliationEnv();

  runCommand("npx", ["prisma", "db", "push"]);
  await applyCustomIndexes();
  await verifyReconciliationSchema();
}

export async function verifyOnlyReconciliationSchema() {
  prepareReconciliationEnv();
  await verifyReconciliationSchema();
}
