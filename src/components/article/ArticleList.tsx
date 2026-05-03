import { prisma } from "@/lib/prisma";
import { ArticleCard } from "@/components/article/ArticleCard";
import { EmptyState } from "@/components/common/EmptyState";

export async function ArticleList() {
  try {
    const articles = await prisma.article.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" }, take: 6 });

    if (articles.length === 0) {
      return <EmptyState title="No articles are available yet." />;
    }

    return <div className="grid gap-4 md:grid-cols-2">{articles.map((a) => <ArticleCard key={a.id} article={a} />)}</div>;
  } catch {
    return <EmptyState title="Articles are temporarily unavailable." />;
  }
}

