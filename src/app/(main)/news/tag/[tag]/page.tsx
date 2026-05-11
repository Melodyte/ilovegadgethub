import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ArticleCard } from "@/components/article/ArticleCard";
import { EmptyState } from "@/components/common/EmptyState";

export const dynamic = "force-dynamic";

type Props = { params: { tag: string } };

function prettyTag(tag: string) {
  return decodeURIComponent(tag).replace(/^topic:/, "").replace(/-/g, " ");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const label = prettyTag(params.tag);
  return {
    title: `News tagged "${label}" | ilovegadgethub`,
    description: `Latest articles tagged ${label}.`,
  };
}

export default async function TaggedNewsPage({ params }: Props) {
  const tag = decodeURIComponent(params.tag).trim();
  if (!tag) return notFound();

  const articles = await prisma.article.findMany({
    where: {
      published: true,
      tags: { has: tag },
      NOT: { tags: { has: "deleted:manual" } },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 48,
    select: { id: true, title: true, slug: true, excerpt: true, category: true, coverImage: true, publishedAt: true },
  });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="eyebrow">News tag</p>
        <h1 className="page-title text-research-text">{prettyTag(tag)}</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          Every published article tagged <code className="font-specs">{tag}</code>.
        </p>
      </div>
      {articles.length === 0 ? (
        <EmptyState title="No articles under this tag yet." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
