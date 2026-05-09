"use client";

import { useState } from "react";
import { slugify } from "@/lib/utils";

type ManualArticle = {
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  category: "NEWS" | "REVIEW" | "RUMOR" | "GUIDE" | "COMPARISON" | "LAUNCH_EVENT";
  tags?: string[];
  published?: boolean;
  coverImage?: string;
  metaTitle?: string;
  metaDescription?: string;
};

type Props = {
  onCreated: (article: {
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
  }) => void;
};

const emptyForm: ManualArticle = {
  title: "",
  slug: "",
  content: "",
  excerpt: "",
  category: "NEWS",
  tags: [],
  published: false,
  coverImage: "",
  metaTitle: "",
  metaDescription: "",
};

export function ManualNewsComposer({ onCreated }: Props) {
  const [form, setForm] = useState<ManualArticle>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string>("");

  async function uploadCover(file: File) {
    setUploading(true);
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      const json = await response.json();
      if (!response.ok) {
        setMessage(json?.error?.message || "Image upload failed.");
        return;
      }
      const url = json?.data?.url as string | undefined;
      if (!url) {
        setMessage("Image upload failed.");
        return;
      }
      setForm((current) => ({ ...current, coverImage: url }));
      setMessage("Image uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setSaving(true);
    setMessage("");
    try {
      const finalSlug = form.slug.trim() || slugify(form.title).slice(0, 90);
      if (!form.title.trim() || form.title.trim().length < 5) {
        setMessage("Title must be at least 5 characters.");
        return;
      }
      if (!finalSlug || finalSlug.length < 3) {
        setMessage("Slug could not be generated. Add a clearer title or enter a slug manually.");
        return;
      }
      if (!form.content.trim() || form.content.trim().length < 20) {
        setMessage("Content must be at least 20 characters.");
        return;
      }

      const response = await fetch("/api/articles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...form,
          slug: finalSlug,
          tags: [...(form.tags || []), "manual"],
          title: form.title.trim(),
          content: form.content.trim(),
          excerpt: form.excerpt?.trim() || undefined,
          coverImage: form.coverImage?.trim() || undefined,
          metaTitle: form.metaTitle?.trim() || undefined,
          metaDescription: form.metaDescription?.trim() || undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        const details = json?.error?.details?.fieldErrors as Record<string, string[] | undefined> | undefined;
        const firstDetail = details
          ? Object.values(details)
              .flat()
              .filter(Boolean)[0]
          : null;
        setMessage(firstDetail || json?.error?.message || "Could not create article.");
        return;
      }
      const created = json?.data;
      if (!created) return;
      onCreated({
        id: created.id,
        title: created.title,
        slug: created.slug,
        excerpt: created.excerpt || null,
        content: created.content,
        coverImage: created.coverImage || null,
        published: created.published,
        publishedAt: created.publishedAt || null,
        category: created.category,
        tags: created.tags || [],
        createdAt: created.createdAt || new Date().toISOString(),
      });
      setForm(emptyForm);
      setMessage("Manual article created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Create Manual News</h2>
        <p className="text-sm text-slate-600">Write or paste a news story manually, then save it into the queue or publish it immediately.</p>
      </div>

      {message ? <p className="text-sm text-slate-600">{message}</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Title"
          value={form.title}
          onChange={(event) =>
            setForm((current) => {
              const title = event.target.value;
              const next = { ...current, title };
              if (!current.slug.trim()) {
                next.slug = slugify(title).slice(0, 90);
              }
              return next;
            })
          }
        />
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Slug"
          value={form.slug}
          onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))}
        />
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm md:col-span-2"
          placeholder="Excerpt"
          value={form.excerpt}
          onChange={(event) => setForm((current) => ({ ...current, excerpt: event.target.value }))}
        />
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Cover image URL"
          value={form.coverImage}
          onChange={(event) => setForm((current) => ({ ...current, coverImage: event.target.value }))}
        />
        <label className="flex items-center justify-center rounded border border-slate-300 px-3 py-2 text-sm">
          {uploading ? "Uploading image..." : "Upload image"}
          <input
            type="file"
            className="hidden"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void uploadCover(file);
            }}
          />
        </label>
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Tags comma separated"
          value={(form.tags || []).join(", ")}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              tags: event.target.value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            }))
          }
        />
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Meta title"
          value={form.metaTitle}
          onChange={(event) => setForm((current) => ({ ...current, metaTitle: event.target.value }))}
        />
        <input
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          placeholder="Meta description"
          value={form.metaDescription}
          onChange={(event) => setForm((current) => ({ ...current, metaDescription: event.target.value }))}
        />
        <select
          className="rounded border border-slate-300 px-3 py-2 text-sm"
          value={form.category}
          onChange={(event) => setForm((current) => ({ ...current, category: event.target.value as ManualArticle["category"] }))}
        >
          <option value="NEWS">News</option>
          <option value="REVIEW">Review</option>
          <option value="RUMOR">Rumor</option>
          <option value="GUIDE">Guide</option>
          <option value="COMPARISON">Comparison</option>
          <option value="LAUNCH_EVENT">Launch Event</option>
        </select>
        <label className="flex items-center gap-2 rounded border border-slate-300 px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(event) => setForm((current) => ({ ...current, published: event.target.checked }))}
          />
          Publish immediately
        </label>
        <textarea
          className="min-h-[180px] rounded border border-slate-300 px-3 py-2 text-sm md:col-span-2"
          placeholder="Content"
          value={form.content}
          onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
        />
      </div>

      <button
        className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
        onClick={submit}
        disabled={saving || !form.title || !form.slug || !form.content}
      >
        {saving ? "Saving..." : "Save manual news"}
      </button>
    </section>
  );
}
