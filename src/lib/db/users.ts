import { prisma } from "@/lib/prisma";

export async function getUserProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      favorites: { include: { device: true } },
      reviews: { include: { device: true } },
    },
  });
}

