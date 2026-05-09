import { prisma } from "@/lib/prisma";
import { NewsQueueManager } from "@/components/admin/NewsQueueManager";

export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const articles = await prisma.article.findMany({
    where: {
      NOT: {
        tags: { has: "deleted:manual" },
      },
    },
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
      <p className="text-sm text-slate-600">Review queued tech news and phone news, edit the copy, add images, and publish when ready.</p>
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

