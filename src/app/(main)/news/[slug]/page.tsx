import Image from "next/image";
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
  const paragraphs = article.content.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean);
  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd({ title: article.title, description: article.excerpt || "", publishedAt: article.publishedAt })) }}
      />
      {article.coverImage ? (
        <div className="relative aspect-[16/8] overflow-hidden rounded-2xl border border-research-border bg-research-muted/30">
          <Image src={article.coverImage} alt={article.title} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 1024px" />
        </div>
      ) : null}
      <div className="space-y-4">
        <p className="eyebrow">{article.category}</p>
        <h1 className="text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.04em] text-research-text sm:text-[3.2rem]">{article.title}</h1>
        <p className="max-w-3xl text-base leading-8 text-research-textMuted sm:text-lg">{article.excerpt}</p>
      </div>
      <div className="space-y-5 text-base leading-8 text-research-textMuted">
        {paragraphs.map((paragraph, index) =>
          index === 0 ? (
            <h2 key={index} className="text-xl font-semibold leading-snug tracking-[-0.02em] text-research-text">
              {paragraph}
            </h2>
          ) : (
            <p key={index}>{paragraph}</p>
          ),
        )}
      </div>
    </article>
  );
}


