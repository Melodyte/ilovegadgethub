import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { articleCommentSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth-guards";

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const user = await requireAuth();
    const article = await prisma.article.findFirst({
      where: {
        slug: params.slug,
        NOT: { tags: { has: "deleted:manual" } },
      },
      select: { id: true, published: true },
    });
    if (!article || !article.published) {
      return failure(404, { code: "NOT_FOUND", message: "Article not found" });
    }

    const body = await req.json();
    const parsed = articleCommentSchema.safeParse(body);
    if (!parsed.success) {
      return failure(400, { code: "BAD_REQUEST", message: "Invalid comment", details: parsed.error.flatten() });
    }

    const comment = await prisma.articleComment.create({
      data: {
        articleId: article.id,
        userId: user.id,
        content: parsed.data.content,
        status: "PENDING",
      },
    });

    return success({ id: comment.id, status: comment.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED") {
      return failure(401, { code: "UNAUTHORIZED", message: "Sign in required to comment" });
    }
    return failure(500, { code: "CREATE_FAILED", message: "Could not submit comment" });
  }
}
