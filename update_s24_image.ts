import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.device.update({
    where: { slug: 'samsung-galaxy-s24' },
    data: { mainImage: '/images/devices/samsung/s24-gsmarena-transparent.png' }
  });
  console.log('Updated:', result.name, result.mainImage);
}
main().catch(console.error).finally(() => prisma.$disconnect());
