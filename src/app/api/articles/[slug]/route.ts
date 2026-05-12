import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { articleSchema } from "@/lib/validations";
import { failure, success } from "@/lib/api-response";
import { requireRole } from "@/lib/auth-guards";
import { normalizeRichTextHtml, readTimeEstimate, slugify } from "@/lib/utils";

export async function GET(_: NextRequest, { params }: { params: { slug: string } }) {
  const article = await prisma.article.findUnique({ where: { slug: params.slug }, include: { author: true } });
  if (article?.tags.includes("deleted:manual")) return failure(404, { code: "NOT_FOUND", message: "Article not found" });
  if (!article) return failure(404, { code: "NOT_FOUND", message: "Article not found" });
  return success(article);
}

export async function PUT(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    try {
      const body = await req.json();
      const existing = await prisma.article.findUnique({ where: { slug: params.slug } });
      if (!existing) return failure(404, { code: "NOT_FOUND", message: "Article not found" });

      const nextTitle = typeof body?.title === "string" && body.title.trim() ? body.title.trim() : undefined;
      const normalizedExistingTitle = existing.title.trim();
      const shouldRegenerateSlug =
        Boolean(nextTitle && nextTitle !== normalizedExistingTitle) ||
        (body?.published === true && !existing.published);
      const nextSlug =
        shouldRegenerateSlug && nextTitle ? slugify(nextTitle).slice(0, 90) || `news-${Date.now()}` : existing.slug;
      const parsed = articleSchema.partial().safeParse({
        ...body,
        title: nextTitle ?? body?.title,
        slug: nextSlug,
        content: typeof body?.content === "string" ? normalizeRichTextHtml(body.content) : body?.content,
        excerpt: typeof body?.excerpt === "string" ? body.excerpt.trim() : body?.excerpt,
        metaTitle: typeof body?.metaTitle === "string" ? body.metaTitle.trim() : body?.metaTitle,
        metaDescription: typeof body?.metaDescription === "string" ? body.metaDescription.trim() : body?.metaDescription,
      });
      if (!parsed.success) return failure(400, { code: "BAD_REQUEST", message: "Invalid payload", details: parsed.error.flatten() });

      const nextPublished = parsed.data.published ?? existing.published;
      const nextContent = parsed.data.content ?? existing.content;
      const article = await prisma.article.update({
        where: { slug: params.slug },
        data: {
          ...parsed.data,
          slug: nextSlug,
          coverImage: parsed.data.coverImage === "" ? null : parsed.data.coverImage,
          readTime: readTimeEstimate(nextContent),
          publishedAt:
            parsed.data.published === true && !existing.published
              ? new Date()
              : parsed.data.published === false
                ? null
                : nextPublished
                  ? existing.publishedAt ?? new Date()
                  : null,
        },
      });
      return success(article);
    } catch (error) {
      return failure(500, { code: "UPDATE_FAILED", message: error instanceof Error ? error.message : "Could not update article." });
    }
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: { slug: string } }) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const article = await prisma.article.findUnique({ where: { slug: params.slug } });
    if (!article) return failure(404, { code: "NOT_FOUND", message: "Article not found" });
    const tombstoneTags = article.tags
      .filter((tag) => tag !== "triage:pending")
      .filter((tag) => tag !== "triage:published:auto");
    if (!tombstoneTags.includes("deleted:manual")) tombstoneTags.push("deleted:manual");
    tombstoneTags.push(`deleted:at:${new Date().toISOString()}`);

    await prisma.article.update({
      where: { slug: params.slug },
      data: {
        published: false,
        publishedAt: null,
        tags: tombstoneTags,
      },
    });
    return success({ deleted: true });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}

