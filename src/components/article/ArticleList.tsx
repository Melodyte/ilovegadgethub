import { prisma } from "@/lib/prisma";
import { ArticleCard } from "@/components/article/ArticleCard";
import { EmptyState } from "@/components/common/EmptyState";

export async function ArticleList() {
  try {
    const articles = await prisma.article.findMany({
      where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
      orderBy: { publishedAt: "desc" },
      take: 12,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        category: true,
        coverImage: true,
        publishedAt: true,
      },
    });

    if (articles.length === 0) {
      return <EmptyState title="No articles are available yet." />;
    }

    return <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{articles.map((a) => <ArticleCard key={a.id} article={a} />)}</div>;
  } catch {
    return <EmptyState title="Articles are temporarily unavailable." />;
  }
}

