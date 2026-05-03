import { spawn } from "child_process";
import { PrismaClient } from "@prisma/client";
import { chromium } from "@playwright/test";
import bcrypt from "bcryptjs";
import { loadEnvLocal } from "./spec-pipeline-utils";

type OpenQueueTarget = {
  id: string;
  deviceId: string;
  fieldKey: string;
};

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url: string, timeoutMs = 120_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return;
    } catch {
      // keep waiting
    }
    await sleep(1000);
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

async function main() {
  const port = 4173;
  const baseUrl = `http://127.0.0.1:${port}`;
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  const prisma = new PrismaClient();
  const passwordPlain = "Password123!";
  const passwordHash = await bcrypt.hash(passwordPlain, 12);
  await prisma.user.updateMany({
    where: { email: "admin@ilovegadgethub.com" },
    data: { password: passwordHash, role: "ADMIN" },
  });

  const queue = await prisma.specReviewQueue.findFirst({
    where: { status: { in: ["OPEN", "IN_REVIEW"] } },
    orderBy: { createdAt: "asc" },
    include: {
      deviceVariant: {
        include: {
          device: { select: { id: true } },
        },
      },
    },
  });
  if (!queue) {
    throw new Error("No OPEN/IN_REVIEW queue rows available for UI validation");
  }

  const target: OpenQueueTarget = {
    id: queue.id.toString(),
    deviceId: queue.deviceVariant.device.id,
    fieldKey: queue.fieldKey,
  };

  const appEnv = {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL,
    NEXTAUTH_URL: baseUrl,
  };

  const dev = spawn("npm", ["run", "dev", "--", "-p", String(port)], {
    cwd: process.cwd(),
    env: appEnv,
    shell: true,
    stdio: "pipe",
  });

  let serverOutput = "";
  dev.stdout?.on("data", (chunk) => {
    serverOutput += chunk.toString();
  });
  dev.stderr?.on("data", (chunk) => {
    serverOutput += chunk.toString();
  });

  try {
    await waitForServer(`${baseUrl}/auth/signin`, 180_000);

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    page.setDefaultTimeout(120_000);

    await page.goto(`${baseUrl}/auth/signin`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.fill('input[placeholder="Email"]', "admin@ilovegadgethub.com");
    await page.fill('input[type="password"]', passwordPlain);
    await page.getByRole("button", { name: "Continue" }).click();
    await sleep(3000);

    await page.goto(`${baseUrl}/admin/spec-review`, { waitUntil: "networkidle" });
    if (page.url().includes("/auth/signin")) {
      throw new Error(`UI validation failed: sign-in did not establish admin session; current URL=${page.url()}`);
    }

    const rows = page.locator("tbody tr");
    const rowCount = await rows.count();
    if (rowCount < 1) {
      throw new Error("UI validation failed: /admin/spec-review rendered with zero rows");
    }

    const targetRow = page.locator("tbody tr").filter({
      has: page.locator(`td:has-text("${target.deviceId}")`),
    }).filter({
      has: page.locator(`td:has-text("${target.fieldKey}")`),
    }).first();

    const targetExists = await targetRow.count();
    if (!targetExists) {
      throw new Error(`UI validation failed: target row not found for device=${target.deviceId} field=${target.fieldKey}`);
    }

    const acceptBtn = targetRow.getByRole("button", { name: "Accept" });
    const rejectBtn = targetRow.getByRole("button", { name: "Reject" });
    const acceptDisabled = await acceptBtn.isDisabled();
    const rejectDisabled = await rejectBtn.isDisabled();

    let action: "accept" | "reject";
    if (!acceptDisabled) {
      action = "accept";
      await acceptBtn.click();
    } else if (!rejectDisabled) {
      action = "reject";
      await rejectBtn.click();
    } else {
      throw new Error("UI validation failed: both Accept and Reject are disabled for target row");
    }

    await page.waitForLoadState("networkidle");
    await sleep(1500);

    const afterQueue = await prisma.specReviewQueue.findUnique({
      where: { id: BigInt(target.id) },
    });
    const afterDecision = await prisma.specReconciliationDecision.findFirst({
      where: {
        deviceVariantId: queue.deviceVariantId,
        fieldKey: queue.fieldKey,
        decision: action === "accept" ? "REVIEW_ACCEPTED" : "REVIEW_REJECTED",
      },
      orderBy: { decidedAt: "desc" },
    });

    if (afterQueue?.status !== "RESOLVED") {
      throw new Error(`UI validation failed: queue status expected RESOLVED, got ${afterQueue?.status ?? "null"}`);
    }
    if (!afterDecision) {
      throw new Error(`UI validation failed: no ${action === "accept" ? "REVIEW_ACCEPTED" : "REVIEW_REJECTED"} decision written`);
    }

    console.log(
      JSON.stringify(
        {
          pageLoaded: true,
          rowCount,
          target,
          action,
          dbAfter: {
            queueStatus: afterQueue.status,
            decision: {
              id: afterDecision.id.toString(),
              decision: afterDecision.decision,
              decidedAt: afterDecision.decidedAt,
            },
          },
        },
        null,
        2,
      ),
    );

    await browser.close();
  } finally {
    if (!dev.killed) {
      dev.kill("SIGTERM");
      await sleep(1000);
      if (!dev.killed) {
        dev.kill("SIGKILL");
      }
    }
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
