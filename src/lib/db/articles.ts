import { prisma } from "@/lib/prisma";

export async function listArticles() {
  return prisma.article.findMany({
    where: { published: true },
    include: { author: true },
    orderBy: { publishedAt: "desc" },
    take: 100,
  });
}

export async function getArticleBySlug(slug: string) {
  return prisma.article.findUnique({ where: { slug }, include: { author: true } });
}

