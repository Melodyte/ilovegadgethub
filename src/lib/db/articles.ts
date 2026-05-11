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
  return prisma.article.findFirst({
    where: {
      slug,
      NOT: { tags: { has: "deleted:manual" } },
    },
    include: {
      author: true,
      comments: {
        where: { status: "APPROVED" },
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
      },
    },
  });
}
