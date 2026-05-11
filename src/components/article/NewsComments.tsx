"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "next-auth/react";

type Comment = {
  id: string;
  content: string;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    image: string | null;
  };
};

function formatCommentDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function NewsComments({
  articleSlug,
  comments,
}: {
  articleSlug: string;
  comments: Comment[];
}) {
  const { data: session, status } = useSession();
  const [content, setContent] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const canComment = Boolean(
    session?.user && (session.user.emailVerified || session.user.role === "ADMIN" || session.user.role === "EDITOR"),
  );

  async function submitComment() {
    if (!content.trim()) return;
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch(`/api/articles/${articleSlug}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "Could not submit comment.");
        return;
      }
      setContent("");
      setMessage("Comment submitted. It will appear after admin approval.");
    } catch {
      setMessage("Could not submit comment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-5 border-t border-research-border pt-8">
      <div className="space-y-2">
        <p className="eyebrow">Discussion</p>
        <h2 className="section-title text-research-text">Comments</h2>
      </div>

      <div className="surface-panel p-5">
        {status === "authenticated" && session?.user && canComment ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-research-text">
              Commenting as {session.user.name || session.user.email || "user"}
            </p>
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={5}
              maxLength={1500}
              className="w-full rounded-2xl border border-research-border bg-white/80 px-4 py-3 text-sm text-research-text outline-none transition focus:border-primary/40"
              placeholder="Share your thoughts on this story..."
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-research-textMuted">{content.length}/1500</p>
              <button
                type="button"
                onClick={submitComment}
                disabled={submitting || content.trim().length < 8}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit comment"}
              </button>
            </div>
            {message ? <p className="text-sm text-research-textMuted">{message}</p> : null}
          </div>
        ) : status === "authenticated" && session?.user ? (
          <div className="space-y-3">
            <p className="text-sm leading-7 text-research-textMuted">
              Verify your email before posting comments.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/profile" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
                Go to profile
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm leading-7 text-research-textMuted">
              Sign in or create an account to comment on this article.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/signin" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
                Sign in
              </Link>
              <Link href="/auth/signup" className="rounded-xl border border-research-border px-4 py-2 text-sm font-semibold text-research-text">
                Create account
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-sm text-research-textMuted">No comments yet.</p>
        ) : (
          comments.map((comment) => (
            <article key={comment.id} className="surface-muted p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-research-text">
                  {comment.user.name || "User"}
                </p>
                <p className="text-xs uppercase tracking-[0.14em] text-research-textMuted">
                  {formatCommentDate(comment.createdAt)}
                </p>
              </div>
              <p className="mt-3 text-sm leading-7 text-research-textMuted">{comment.content}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
