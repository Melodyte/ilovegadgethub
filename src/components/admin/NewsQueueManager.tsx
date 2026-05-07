"use client";

import { useMemo, useState } from "react";

type AdminArticle = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: string | null;
  category: "NEWS" | "REVIEW" | "RUMOR" | "GUIDE" | "COMPARISON" | "LAUNCH_EVENT";
  tags: string[];
  createdAt: string;
};

type Props = {
  initialArticles: AdminArticle[];
};

function formatDate(value: string | null) {
  if (!value) return "Not published";
  return new Date(value).toLocaleString();
}

export function NewsQueueManager({ initialArticles }: Props) {
  const [articles, setArticles] = useState<AdminArticle[]>(initialArticles);
  const [tab, setTab] = useState<"queued" | "published">("queued");
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState<string>("");
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [expandingSlug, setExpandingSlug] = useState<string | null>(null);

  const visible = useMemo(
    () => articles.filter((article) => (tab === "queued" ? !article.published : article.published)),
    [articles, tab],
  );

  function updateLocal(slug: string, changes: Partial<AdminArticle>) {
    setArticles((current) => current.map((article) => (article.slug === slug ? { ...article, ...changes } : article)));
  }

  async function saveArticle(slug: string, payload: Partial<AdminArticle>) {
    setSavingSlug(slug);
    setMessage("");
    try {
      const response = await fetch(`/api/articles/${slug}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setMessage("Could not save article.");
        return;
      }
      const result = await response.json();
      const data = result?.data;
      if (!data) return;
      updateLocal(slug, {
        title: data.title,
        excerpt: data.excerpt,
        content: data.content,
        coverImage: data.coverImage,
        published: data.published,
        publishedAt: data.publishedAt,
        category: data.category,
      });
      setMessage("Saved.");
    } finally {
      setSavingSlug(null);
    }
  }

  async function deleteArticle(slug: string) {
    const confirmed = window.confirm("Delete this article?");
    if (!confirmed) return;
    const response = await fetch(`/api/articles/${slug}`, { method: "DELETE" });
    if (!response.ok) {
      setMessage("Delete failed.");
      return;
    }
    setArticles((current) => current.filter((article) => article.slug !== slug));
    setMessage("Deleted.");
  }

  async function uploadCover(slug: string, file: File) {
    setUploadingSlug(slug);
    setMessage("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body: form });
      if (!response.ok) {
        setMessage("Image upload failed.");
        return;
      }
      const json = await response.json();
      const url = json?.data?.url as string | undefined;
      if (!url) {
        setMessage("Image upload failed.");
        return;
      }
      updateLocal(slug, { coverImage: url });
      await saveArticle(slug, { coverImage: url });
    } finally {
      setUploadingSlug(null);
    }
  }

  async function generateFullDraft(slug: string) {
    setExpandingSlug(slug);
    setMessage("");
    try {
      const response = await fetch("/api/admin/articles/expand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      if (!response.ok) {
        setMessage("Could not generate full draft.");
        return;
      }
      const result = await response.json();
      const article = result?.data?.article;
      const usedAi = result?.data?.usedAi;
      if (!article) return;
      updateLocal(slug, {
        content: article.content,
        excerpt: article.excerpt,
      });
      setMessage(usedAi ? "Full draft generated with AI." : "Full draft generated with fallback template.");
    } finally {
      setExpandingSlug(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          className={`rounded border px-3 py-1 text-sm ${tab === "queued" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setTab("queued")}
        >
          Queue ({articles.filter((a) => !a.published).length})
        </button>
        <button
          className={`rounded border px-3 py-1 text-sm ${tab === "published" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setTab("published")}
        >
          Published ({articles.filter((a) => a.published).length})
        </button>
      </div>

      {message ? <p className="text-sm text-slate-600">{message}</p> : null}

      <div className="space-y-4">
        {visible.map((article) => (
          <article key={article.id} className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">{article.category}</p>
                <p className="text-sm text-slate-600">{article.slug}</p>
              </div>
              <p className="text-xs text-slate-500">Published: {formatDate(article.publishedAt)}</p>
            </div>

            <div className="grid gap-3">
              <input
                value={article.title}
                onChange={(event) => updateLocal(article.slug, { title: event.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
                placeholder="Title"
              />
              <input
                value={article.excerpt || ""}
                onChange={(event) => updateLocal(article.slug, { excerpt: event.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
                placeholder="Excerpt"
              />
              <textarea
                value={article.content}
                onChange={(event) => updateLocal(article.slug, { content: event.target.value })}
                className="min-h-[180px] rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={article.coverImage || ""}
                onChange={(event) => updateLocal(article.slug, { coverImage: event.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
                placeholder="Cover image URL"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="rounded border border-slate-300 px-3 py-2 text-sm">
                  {uploadingSlug === article.slug ? "Uploading..." : "Upload image"}
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      void uploadCover(article.slug, file);
                    }}
                  />
                </label>

                <button
                  className="rounded bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-50"
                  onClick={() =>
                    saveArticle(article.slug, {
                      title: article.title,
                      excerpt: article.excerpt || "",
                      content: article.content,
                      coverImage: article.coverImage || "",
                    })
                  }
                  disabled={savingSlug === article.slug}
                >
                  {savingSlug === article.slug ? "Saving..." : "Save changes"}
                </button>
                <button
                  className="rounded border border-indigo-300 px-3 py-2 text-sm text-indigo-700 disabled:opacity-50"
                  onClick={() => generateFullDraft(article.slug)}
                  disabled={expandingSlug === article.slug}
                >
                  {expandingSlug === article.slug ? "Generating..." : "Generate full draft"}
                </button>
                <button
                  className="rounded bg-primary px-3 py-2 text-sm text-white disabled:opacity-50"
                  onClick={() => saveArticle(article.slug, { published: !article.published })}
                  disabled={savingSlug === article.slug}
                >
                  {article.published ? "Unpublish" : "Publish"}
                </button>
                <button className="rounded border border-red-300 px-3 py-2 text-sm text-red-700" onClick={() => deleteArticle(article.slug)}>
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
