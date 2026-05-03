import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function listReviews(deviceId?: string) {
  const where: Prisma.ReviewWhereInput = {
    ...(deviceId ? { deviceId } : {}),
    status: ReviewStatus.APPROVED,
  };

  return prisma.review.findMany({
    where,
    include: { user: true, device: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function recalculateDeviceRating(deviceId: string) {
  const result = await prisma.review.aggregate({
    where: { deviceId, status: ReviewStatus.APPROVED },
    _avg: { overallRating: true },
    _count: { id: true },
  });

  await prisma.device.update({
    where: { id: deviceId },
    data: {
      avgRating: result._avg.overallRating ?? null,
      reviewCount: result._count.id,
    },
  });
}

