import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-guards";
import { failure, success } from "@/lib/api-response";
import { generateFullDraft } from "@/lib/news/fullDraft";
import { readTimeEstimate } from "@/lib/utils";

function extractSourceUrl(tags: string[], content: string) {
  const sourceTag = tags.find((tag) => tag.startsWith("source-url:"));
  if (sourceTag) return sourceTag.replace("source-url:", "").trim();
  const match = content.match(/https?:\/\/\S+/i);
  return match ? match[0] : null;
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "EDITOR"]);
    const body = (await req.json()) as { slug?: string };
    const slug = body.slug?.trim();
    if (!slug) return failure(400, { code: "BAD_REQUEST", message: "slug is required" });

    const article = await prisma.article.findUnique({ where: { slug } });
    if (!article) return failure(404, { code: "NOT_FOUND", message: "Article not found" });

    const sourceUrl = extractSourceUrl(article.tags, article.content);
    const expanded = await generateFullDraft({
      title: article.title,
      excerpt: article.excerpt || "",
      content: article.content,
      sourceUrl,
    });

    const updated = await prisma.article.update({
      where: { slug },
      data: {
        content: expanded.content,
        excerpt: expanded.excerpt,
        readTime: readTimeEstimate(expanded.content),
        tags: article.tags.includes("draft:expanded")
          ? article.tags
          : [...article.tags, `draft:expanded`, `draft:expanded:${expanded.usedAi ? "ai" : "fallback"}`],
      },
    });

    return success({ article: updated, usedAi: expanded.usedAi });
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Editor/Admin required" });
  }
}
