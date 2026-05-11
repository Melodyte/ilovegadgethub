import { prisma } from "@/lib/prisma";

export async function listArticles() {
  return prisma.article.findMany({
    where: {
      published: true,
      NOT: { tags: { has: "deleted:manual" } },
    },
    include: { author: true },
    orderBy: { publishedAt: "desc" },
    take: 100,
  });
}

export async function getArticleBySlug(slug: string) {
  const article = await prisma.article.findFirst({
    where: {
      slug,
      NOT: { tags: { has: "deleted:manual" } },
    },
    include: { author: true },
  });

  if (!article) return null;

  try {
    const comments = await prisma.articleComment.findMany({
      where: {
        articleId: article.id,
        status: "APPROVED",
      },
      orderBy: { createdAt: "asc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    return { ...article, comments };
  } catch {
    return { ...article, comments: [] };
  }
}
