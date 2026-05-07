import { prisma } from "@/lib/prisma";
import { NewsQueueManager } from "@/components/admin/NewsQueueManager";

export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const articles = await prisma.article.findMany({
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 250,
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      coverImage: true,
      published: true,
      publishedAt: true,
      category: true,
      tags: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">News Queue</h1>
      <p className="text-sm text-slate-600">Edit, add image, and publish queued tech news from external sources.</p>
      <NewsQueueManager
        initialArticles={articles.map((article) => ({
          ...article,
          publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
          createdAt: article.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}

