import { prisma } from "@/lib/prisma";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const [deviceCount, reviewCount, articleCount, userCount] = await Promise.all([
      prisma.device.count(),
      prisma.review.count(),
      prisma.article.count(),
      prisma.user.count(),
    ]);
    return success({ deviceCount, reviewCount, articleCount, userCount });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }
}

