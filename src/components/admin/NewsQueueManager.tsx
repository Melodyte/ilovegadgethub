"use client";

import { useMemo, useState } from "react";
import { ManualNewsComposer } from "@/components/admin/ManualNewsComposer";
import { RichTextEditor } from "@/components/admin/RichTextEditor";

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
  const [statusTab, setStatusTab] = useState<"queued" | "published">("queued");
  const [kindTab, setKindTab] = useState<"all" | "tech" | "phone">("all");
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState<string>("");
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [runningFetch, setRunningFetch] = useState(false);

  function getKind(article: AdminArticle) {
    return article.tags.includes("phone-news") ? "phone" : "tech";
  }

  function getDraftStatus(article: AdminArticle) {
    if (article.tags.includes("draft:source-native:captured")) return "Source captured";
    if (article.tags.some((tag) => tag.startsWith("draft:source-native:"))) return "Fallback draft";
    if (article.tags.includes("manual")) return "Manual";
    return "Unlabeled";
  }

  const visible = useMemo(
    () =>
      articles.filter((article) => {
        const matchesStatus = statusTab === "queued" ? !article.published : article.published;
        const matchesKind = kindTab === "all" ? true : getKind(article) === kindTab;
        return matchesStatus && matchesKind;
      }),
    [articles, kindTab, statusTab],
  );

  function updateLocal(slug: string, changes: Partial<AdminArticle>) {
    setArticles((current) => current.map((article) => (article.slug === slug ? { ...article, ...changes } : article)));
  }

  function articleBySlug(slug: string) {
    return articles.find((article) => article.slug === slug) || null;
  }

  function countBy(kind: "all" | "tech" | "phone", status: "queued" | "published") {
    return articles.filter((article) => {
      const matchesStatus = status === "queued" ? !article.published : article.published;
      const matchesKind = kind === "all" ? true : getKind(article) === kind;
      return matchesStatus && matchesKind;
    }).length;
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
      const json = await response.json();
      if (!response.ok) {
        const details = json?.error?.details?.fieldErrors as Record<string, string[] | undefined> | undefined;
        const firstDetail = details
          ? Object.values(details)
              .flat()
              .filter(Boolean)[0]
          : null;
        setMessage(firstDetail || json?.error?.message || "Could not save article.");
        return;
      }
      const data = json?.data;
      if (!data) return;
      updateLocal(slug, {
        title: data.title,
        slug: data.slug,
        excerpt: data.excerpt,
        content: data.content,
        coverImage: data.coverImage,
        published: data.published,
        publishedAt: data.publishedAt,
        category: data.category,
        tags: data.tags || [],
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
      const current = articleBySlug(slug);
      if (current) {
        await saveArticle(slug, {
          title: current.title,
          excerpt: current.excerpt || "",
          content: current.content,
          coverImage: url,
          tags: current.tags,
          published: current.published,
        });
      }
    } finally {
      setUploadingSlug(null);
    }
  }

  async function sendTestEmail() {
    setSendingTestEmail(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/email/test", { method: "POST" });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "SMTP test failed.");
        return;
      }
      const data = json?.data;
      if (!data?.sent) {
        setMessage("SMTP test skipped. Check NEWS_ALERT_EMAIL and SMTP settings.");
        return;
      }
      setMessage(`SMTP test email sent to ${data.target} via ${data.provider}.`);
    } catch {
      setMessage("SMTP test failed.");
    } finally {
      setSendingTestEmail(false);
    }
  }

  async function runFetchNow() {
    setRunningFetch(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/news/fetch-now", { method: "POST" });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "News fetch failed.");
        return;
      }

      const techQueued = Number(json?.data?.tech?.queued || 0);
      const phoneQueued = Number(json?.data?.phone?.queued || 0);
      const total = techQueued + phoneQueued;
      setMessage(
        total > 0
          ? `Fetch complete. ${techQueued} tech item(s) and ${phoneQueued} phone item(s) were queued. Refreshing...`
          : "Fetch complete. No new items were queued.",
      );

      if (total > 0) {
        window.location.reload();
      }
    } catch {
      setMessage("News fetch failed.");
    } finally {
      setRunningFetch(false);
    }
  }

  async function purgeNews(scope: "queued" | "published" | "all") {
    const label = scope === "all" ? "EVERY article (queued and published)" : `every ${scope} article`;
    const ok = window.confirm(
      `This will permanently delete ${label}. Type PURGE in the next prompt to confirm.`,
    );
    if (!ok) return;
    const typed = window.prompt("Type PURGE to continue:");
    if (typed !== "PURGE") {
      setMessage("Purge cancelled.");
      return;
    }
    setMessage("");
    try {
      const response = await fetch("/api/admin/news/purge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scope, confirm: "PURGE" }),
      });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "Purge failed.");
        return;
      }
      setMessage(`Purged ${json?.data?.deleted || 0} article(s). Refreshing...`);
      window.location.reload();
    } catch {
      setMessage("Purge failed.");
    }
  }

  function insertArticle(article: AdminArticle) {
    setArticles((current) => [article, ...current]);
    setStatusTab(article.published ? "published" : "queued");
    setKindTab("all");
    setMessage(article.published ? "Manual article published." : "Manual article created.");
  }

  return (
    <div className="space-y-4">
      <ManualNewsComposer
        onCreated={(article) =>
          insertArticle({
            ...article,
            publishedAt: article.publishedAt,
            createdAt: article.createdAt,
          })
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          className={`rounded border px-3 py-1 text-sm ${statusTab === "queued" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setStatusTab("queued")}
        >
          Queue ({countBy(kindTab, "queued")})
        </button>
        <button
          className={`rounded border px-3 py-1 text-sm ${statusTab === "published" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setStatusTab("published")}
        >
          Published ({countBy(kindTab, "published")})
        </button>
        <button
          className={`rounded border px-3 py-1 text-sm ${kindTab === "all" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setKindTab("all")}
        >
          All ({countBy("all", statusTab)})
        </button>
        <button
          className={`rounded border px-3 py-1 text-sm ${kindTab === "tech" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setKindTab("tech")}
        >
          Tech News ({countBy("tech", statusTab)})
        </button>
        <button
          className={`rounded border px-3 py-1 text-sm ${kindTab === "phone" ? "border-primary text-primary" : "border-slate-300 text-slate-700"}`}
          onClick={() => setKindTab("phone")}
        >
          Phone News ({countBy("phone", statusTab)})
        </button>
        <button
          className="rounded border border-blue-300 px-3 py-1 text-sm text-blue-700 disabled:opacity-50"
          onClick={runFetchNow}
          disabled={runningFetch}
        >
          {runningFetch ? "Fetching feeds..." : "Run fetch now"}
        </button>
        <button
          className="rounded border border-emerald-300 px-3 py-1 text-sm text-emerald-700 disabled:opacity-50"
          onClick={sendTestEmail}
          disabled={sendingTestEmail}
        >
          {sendingTestEmail ? "Sending SMTP test..." : "Send SMTP test email"}
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            className="rounded border border-amber-300 px-3 py-1 text-sm text-amber-700"
            onClick={() => purgeNews("queued")}
          >
            Clear queued
          </button>
          <button
            className="rounded border border-amber-300 px-3 py-1 text-sm text-amber-700"
            onClick={() => purgeNews("published")}
          >
            Clear published
          </button>
          <button
            className="rounded border border-red-300 px-3 py-1 text-sm text-red-700"
            onClick={() => purgeNews("all")}
          >
            Clear all news
          </button>
        </div>
      </div>

      {message ? <p className="text-sm text-slate-600">{message}</p> : null}

      <div className="space-y-4">
        {visible.map((article) => (
          <article key={article.id} className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">{article.category}</p>
                <p className="text-sm text-slate-600">{article.slug}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <p className="text-xs text-slate-500">{getKind(article) === "phone" ? "Phone News" : "Tech News"}</p>
                  <p className="text-xs text-slate-500">{getDraftStatus(article)}</p>
                </div>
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
              <RichTextEditor
                value={article.content}
                onChange={(value) => updateLocal(article.slug, { content: value })}
                placeholder="Write story content..."
                minHeightClassName="min-h-[320px]"
              />
              <input
                value={article.coverImage || ""}
                onChange={(event) => updateLocal(article.slug, { coverImage: event.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
                placeholder="Cover image URL"
              />
              <input
                value={article.tags.filter((t) => !t.startsWith("source-") && !t.startsWith("triage:") && !t.startsWith("draft:") && !t.startsWith("deleted:") && !t.startsWith("queue:") && t !== "manual" && t !== "phone-news" && t !== "tech-trend").join(", ")}
                onChange={(event) => {
                  const userTags = event.target.value.split(",").map((t) => t.trim()).filter(Boolean);
                  const systemTags = article.tags.filter((t) => t.startsWith("source-") || t.startsWith("triage:") || t.startsWith("draft:") || t.startsWith("deleted:") || t.startsWith("queue:") || t === "manual" || t === "phone-news" || t === "tech-trend");
                  updateLocal(article.slug, { tags: [...systemTags, ...userTags] });
                }}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
                placeholder="Tags (comma separated, e.g. samsung, galaxy, foldable)"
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
                      tags: article.tags,
                      published: article.published,
                    })
                  }
                  disabled={savingSlug === article.slug}
                >
                  {savingSlug === article.slug ? "Saving..." : "Save changes"}
                </button>
                <button
                  className="rounded bg-primary px-3 py-2 text-sm text-white disabled:opacity-50"
                  onClick={() =>
                    saveArticle(article.slug, {
                      title: article.title,
                      excerpt: article.excerpt || "",
                      content: article.content,
                      coverImage: article.coverImage || "",
                      tags: article.tags,
                      published: !article.published,
                    })
                  }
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
