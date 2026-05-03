import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { success } from "@/lib/api-response";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = (await req.json()) as { helpful?: boolean };
  const review = await prisma.review.update({
    where: { id: params.id },
    data: body.helpful === false ? { notHelpfulCount: { increment: 1 } } : { helpfulCount: { increment: 1 } },
  });
  return success(review);
}

