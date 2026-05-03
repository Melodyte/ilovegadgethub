import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const devices = await prisma.device.findMany({
    where: {
      name: {
        contains: "Galaxy Tab Pro 12.2",
      },
    },
    select: {
      id: true,
      name: true,
      category: true,
    },
  });

  console.log("Devices found:", devices.length);
  devices.forEach((d) => console.log(d.id, d.name, d.category));
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());