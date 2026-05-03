import { prisma } from "@/lib/prisma";
import { success } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  const devices = await prisma.device.findMany({ where: { status: "PUBLISHED" }, include: { brand: true }, orderBy: { views: "desc" }, take: 12 });
  return success(devices);
}
