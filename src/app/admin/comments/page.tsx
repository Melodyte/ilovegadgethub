import { prisma } from "@/lib/prisma";
import { CommentsModeration } from "@/components/admin/CommentsModeration";

export const dynamic = "force-dynamic";

export default async function AdminCommentsPage() {
  const comments = await prisma.articleComment.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 250,
    include: {
      article: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true, email: true } },
    },
  }).catch(() => null);

  if (!comments) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Comments</h1>
        <p className="text-sm text-slate-600">
          Comments moderation will become available after the database schema is updated.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Comments</h1>
      <p className="text-sm text-slate-600">Approve or reject article comments before they go live.</p>
      <CommentsModeration
        initialComments={comments.map((comment) => ({
          ...comment,
          createdAt: comment.createdAt.toISOString(),
          updatedAt: comment.updatedAt.toISOString(),
          approvedAt: comment.approvedAt ? comment.approvedAt.toISOString() : null,
          rejectedAt: comment.rejectedAt ? comment.rejectedAt.toISOString() : null,
        }))}
      />
    </div>
  );
}
