"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type CommentRow = {
  id: string;
  content: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
  rejectedAt: string | null;
  article: { id: string; title: string; slug: string };
  user: { id: string; name: string | null; email: string | null };
};

export function CommentsModeration({ initialComments }: { initialComments: CommentRow[] }) {
  const [comments, setComments] = useState(initialComments);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [message, setMessage] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const visible = useMemo(
    () => comments.filter((comment) => (filter === "ALL" ? true : comment.status === filter)),
    [comments, filter],
  );

  function updateRow(id: string, changes: Partial<CommentRow>) {
    setComments((current) => current.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  }

  async function setStatus(id: string, status: CommentRow["status"]) {
    setActiveId(id);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/comments/${id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "Could not update comment.");
        return;
      }
      updateRow(id, {
        status,
        approvedAt: status === "APPROVED" ? new Date().toISOString() : null,
        rejectedAt: status === "REJECTED" ? new Date().toISOString() : null,
      });
      setMessage(`Comment ${status.toLowerCase()}.`);
    } finally {
      setActiveId(null);
    }
  }

  async function deleteComment(id: string) {
    const ok = window.confirm("Delete this comment?");
    if (!ok) return;
    setActiveId(id);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/comments/${id}`, { method: "DELETE" });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "Could not delete comment.");
        return;
      }
      setComments((current) => current.filter((row) => row.id !== id));
      setMessage("Comment deleted.");
    } finally {
      setActiveId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`rounded border px-3 py-1 text-sm ${filter === status ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          >
            {status === "ALL" ? "All" : status.charAt(0) + status.slice(1).toLowerCase()} ({comments.filter((row) => status === "ALL" ? true : row.status === status).length})
          </button>
        ))}
      </div>

      {message ? <p className="text-sm text-slate-600">{message}</p> : null}

      <div className="space-y-4">
        {visible.map((comment) => (
          <article key={comment.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  {comment.user.name || comment.user.email || "User"}
                </p>
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                  {comment.status}
                </p>
              </div>
              <Link href={`/news/${comment.article.slug}`} className="text-sm font-medium text-primary underline underline-offset-4">
                {comment.article.title}
              </Link>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-600">{comment.content}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStatus(comment.id, "APPROVED")}
                disabled={activeId === comment.id}
                className="rounded border border-emerald-300 px-3 py-1 text-sm text-emerald-700 disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => setStatus(comment.id, "REJECTED")}
                disabled={activeId === comment.id}
                className="rounded border border-amber-300 px-3 py-1 text-sm text-amber-700 disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => setStatus(comment.id, "PENDING")}
                disabled={activeId === comment.id}
                className="rounded border border-slate-300 px-3 py-1 text-sm text-slate-700 disabled:opacity-50"
              >
                Move to pending
              </button>
              <button
                type="button"
                onClick={() => deleteComment(comment.id)}
                disabled={activeId === comment.id}
                className="rounded border border-red-300 px-3 py-1 text-sm text-red-700 disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </article>
        ))}
        {visible.length === 0 ? <p className="text-sm text-slate-600">No comments in this filter.</p> : null}
      </div>
    </div>
  );
}
