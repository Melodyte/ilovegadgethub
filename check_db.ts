import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
prisma.device.findMany({ where: { name: { contains: 's24', mode: 'insensitive' } } }).then(d => {
  console.log(JSON.stringify(d.map(x => ({ name: x.name, mainImage: x.mainImage, images: x.images })), null, 2));
  prisma.$disconnect();
});
