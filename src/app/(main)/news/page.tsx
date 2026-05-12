import { prisma } from "@/lib/prisma";
import { ArticleCard } from "@/components/article/ArticleCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Pagination } from "@/components/common/Pagination";

export const dynamic = "force-dynamic";

const PER_PAGE = 12;

export default async function NewsPage({ searchParams }: { searchParams: { page?: string } }) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const skip = (page - 1) * PER_PAGE;

  const [articles, total] = await Promise.all([
    prisma.article.findMany({
      where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
      orderBy: { publishedAt: "desc" },
      skip,
      take: PER_PAGE,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        category: true,
        coverImage: true,
        publishedAt: true,
      },
    }),
    prisma.article.count({
      where: { published: true, NOT: { tags: { has: "deleted:manual" } } },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="eyebrow">News</p>
        <h1 className="page-title text-research-text">Latest News</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          New launches, leaks, and platform updates.
        </p>
      </div>

      {articles.length === 0 ? (
        <EmptyState title="No articles are available yet." />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            hrefForPage={(p) => `/news?page=${p}`}
          />
        </>
      )}
    </div>
  );
}
