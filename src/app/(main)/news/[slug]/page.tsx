import { getArticleBySlug } from "@/lib/db/articles";
import type { Metadata } from "next";
import { articleJsonLd, buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const article = await getArticleBySlug(params.slug);
  if (!article) {
    return buildMetadata({ title: "Article not found", description: "Requested article not found", path: `/news/${params.slug}` });
  }
  return buildMetadata({
    title: article.title,
    description: article.excerpt || "Latest gadget insights and news.",
    path: `/news/${article.slug}`,
    image: article.coverImage || "/images/placeholder.svg",
  });
}

export default async function ArticlePage({ params }: { params: { slug: string } }) {
  const article = await getArticleBySlug(params.slug);
  if (!article) return <p>Article not found.</p>;
  return (
    <article className="prose prose-slate dark:prose-invert max-w-none">
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd({ title: article.title, description: article.excerpt || "", publishedAt: article.publishedAt })) }}
      />
      <h1>{article.title}</h1>
      <p>{article.excerpt}</p>
      <div>{article.content}</div>
    </article>
  );
}


