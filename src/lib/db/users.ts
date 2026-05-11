import { prisma } from "@/lib/prisma";

export async function getUserProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      favorites: { include: { device: { include: { brand: true } } }, orderBy: { createdAt: "desc" } },
      reviews: { include: { device: true } },
    },
  });
}

