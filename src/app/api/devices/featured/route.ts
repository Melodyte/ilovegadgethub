import { prisma } from "@/lib/prisma";
import { success } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  const devices = await prisma.device.findMany({ where: { featured: true, status: "PUBLISHED" }, include: { brand: true }, take: 12 });
  return success(devices);
}
