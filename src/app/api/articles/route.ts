import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { articleSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";
import { normalizeRichTextHtml, readTimeEstimate, slugify } from "@/lib/utils";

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
    try {
      const body = await req.json();
      const generatedSlug = slugify(String(body?.title || "")).slice(0, 90) || `manual-${Date.now()}`;
      const payload = {
        ...body,
        slug: String(body?.slug || "").trim() || generatedSlug,
        content: typeof body?.content === "string" ? normalizeRichTextHtml(body.content) : body?.content,
      };
      const parsed = articleSchema.safeParse(payload);
      if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });
      const article = await prisma.article.create({
        data: {
          ...parsed.data,
          tags: parsed.data.tags ?? [],
          published: parsed.data.published ?? false,
          authorId: user.id,
          readTime: readTimeEstimate(parsed.data.content),
          publishedAt: parsed.data.published ? new Date() : null,
        },
      });
      return success(article);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return failure(409, { code: "CONFLICT", message: "An article with this slug already exists. Change the slug and try again." });
      }
      return failure(500, { code: "CREATE_FAILED", message: error instanceof Error ? error.message : "Could not create article." });
    }
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

