import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { articleSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";
import { readTimeEstimate } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode")?.trim();
  const take = Math.min(Number.parseInt(searchParams.get("take") || "100", 10) || 100, 300);
  const where =
    mode === "queued"
      ? { published: false, NOT: { tags: { has: "deleted:manual" } } }
      : mode === "published"
        ? { published: true, NOT: { tags: { has: "deleted:manual" } } }
        : { NOT: { tags: { has: "deleted:manual" } } };
  const articles = await prisma.article.findMany({
    where,
    include: { author: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take,
  });
  return success(articles);
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "EDITOR"]);
    const body = await req.json();
    const parsed = articleSchema.safeParse(body);
    if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });
    const article = await prisma.article.create({
      data: {
        ...parsed.data,
        authorId: user.id,
        readTime: readTimeEstimate(parsed.data.content),
        publishedAt: parsed.data.published ? new Date() : null,
      },
    });
    return success(article);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

