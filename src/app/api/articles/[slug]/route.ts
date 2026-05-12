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

      // Only include fields that were actually sent in the request.
      // This prevents undefined values from accidentally resetting DB fields.
      const updateData: Record<string, unknown> = {};
      if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
      if (parsed.data.content !== undefined) updateData.content = parsed.data.content;
      if (parsed.data.excerpt !== undefined) updateData.excerpt = parsed.data.excerpt;
      if (parsed.data.coverImage !== undefined) updateData.coverImage = parsed.data.coverImage === "" ? null : parsed.data.coverImage;
      if (parsed.data.category !== undefined) updateData.category = parsed.data.category;
      if (parsed.data.tags !== undefined) updateData.tags = parsed.data.tags;
      if (parsed.data.metaTitle !== undefined) updateData.metaTitle = parsed.data.metaTitle;
      if (parsed.data.metaDescription !== undefined) updateData.metaDescription = parsed.data.metaDescription;
      if (parsed.data.published !== undefined) updateData.published = parsed.data.published;

      const article = await prisma.article.update({
        where: { slug: params.slug },
        data: {
          ...updateData,
          slug: nextSlug,
          readTime: readTimeEstimate(nextContent),
          publishedAt:
            parsed.data.published === true && !existing.published
              ? new Date()
              : parsed.data.published === false
                ? null
                : nextPublished
                  ? existing.publishedAt ?? new Date()
                  : existing.publishedAt,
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

