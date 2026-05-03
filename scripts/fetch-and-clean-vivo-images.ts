import { mkdirSync } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { loadEnvLocal } from "./spec-pipeline-utils";
import { PrismaClient } from "@prisma/client";

type DeviceImageTask = {
  name: string;
  slug: string;
  sourceUrl: string;
  sourceFile: string;
  cleanFile: string;
};

const tasks: DeviceImageTask[] = [
  {
    name: "Y500s",
    slug: "vivo-y500s-14631",
    sourceUrl: "https://fdn2.gsmarena.com/vv/bigpic/vivo-y500i.jpg",
    sourceFile: "vivo-y500s-14631.jpg",
    cleanFile: "vivo-y500s-14631-clean.png",
  },
  {
    name: "Y6",
    slug: "vivo-y6-14632",
    sourceUrl: "https://fdn2.gsmarena.com/vv/bigpic/vivo-y500i.jpg",
    sourceFile: "vivo-y6-14632.jpg",
    cleanFile: "vivo-y6-14632-clean.png",
  },
  {
    name: "T5 Pro",
    slug: "vivo-t5-pro-14599",
    sourceUrl: "https://fdn2.gsmarena.com/vv/bigpic/vivo-t5-pro.jpg",
    sourceFile: "vivo-t5-pro-14599.jpg",
    cleanFile: "vivo-t5-pro-14599-clean.png",
  },
  {
    name: "Y60",
    slug: "vivo-y60-14633",
    sourceUrl: "https://fdn2.gsmarena.com/vv/bigpic/vivo-y60.jpg",
    sourceFile: "vivo-y60-14633.jpg",
    cleanFile: "vivo-y60-14633-clean.png",
  },
  {
    name: "X300 Ultra",
    slug: "vivo-x300-ultra",
    sourceUrl: "https://fdn2.gsmarena.com/vv/bigpic/vivo-x300-ultra.jpg",
    sourceFile: "vivo-x300-ultra-14388.jpg",
    cleanFile: "vivo-x300-ultra-14388-clean.png",
  },
];

function runPowerShell(command: string) {
  const result = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-Command", command],
    { cwd: process.cwd(), stdio: "inherit" },
  );
  if (result.status !== 0) {
    throw new Error(`PowerShell command failed with exit code ${result.status ?? "null"}`);
  }
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const deviceDir = path.resolve(process.cwd(), "public/images/devices/vivo");
  mkdirSync(deviceDir, { recursive: true });

  for (const task of tasks) {
    const sourcePath = path.join(deviceDir, task.sourceFile);
    const cleanPath = path.join(deviceDir, task.cleanFile);

    runPowerShell(`Invoke-WebRequest -Uri "${task.sourceUrl}" -OutFile "${sourcePath}"`);
    runPowerShell(`npx tsx scripts/remove-white-background.ts --input="${sourcePath}" --output="${cleanPath}"`);
  }

  const prisma = new PrismaClient();

  for (const task of tasks) {
    const imagePath = `/images/devices/vivo/${task.cleanFile}`;
    const devices = await prisma.device.findMany({
      where: {
        brand: { slug: "vivo" },
        slug: task.slug,
      },
      select: { id: true, slug: true, name: true, images: true },
    });

    for (const device of devices) {
      const nextImages = Array.from(new Set([imagePath, ...device.images.filter((value) => value !== imagePath)]));
      await prisma.device.update({
        where: { id: device.id },
        data: {
          mainImage: imagePath,
          images: nextImages,
        },
      });
    }
  }

  const updated = await prisma.device.findMany({
    where: {
      brand: { slug: "vivo" },
      slug: { in: tasks.map((task) => task.slug) },
    },
    select: { name: true, slug: true, mainImage: true },
    orderBy: { name: "asc" },
  });

  console.log(JSON.stringify({ updated }, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
