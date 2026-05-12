import Image from "next/image";
import Link from "next/link";
import { getArticleBySlug } from "@/lib/db/articles";
import type { Metadata } from "next";
import { articleJsonLd, buildMetadata } from "@/lib/seo";
import { getPreferredArticleImage } from "@/lib/article-images";
import { NewsComments } from "@/components/article/NewsComments";

function hasHtmlMarkup(value: string) {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const article = await getArticleBySlug(params.slug);
  if (!article) {
    return buildMetadata({ title: "Article not found", description: "Requested article not found", path: `/news/${params.slug}` });
  }
  return buildMetadata({
    title: article.title,
    description: article.excerpt || "Latest gadget insights and news.",
    path: `/news/${article.slug}`,
    image: getPreferredArticleImage(article.coverImage),
  });
}

export default async function ArticlePage({ params }: { params: { slug: string } }) {
  const article = await getArticleBySlug(params.slug);
  if (!article) return <p>Article not found.</p>;
  const blocks = article.content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const visibleBlocks = blocks.filter((block) => !/^Source note:/i.test(block));
  const heroImage = getPreferredArticleImage(article.coverImage);
  const renderedAsHtml = hasHtmlMarkup(article.content);

  const renderBlock = (block: string, index: number) => {
    const sourceMatch = block.match(/(https?:\/\/[^\s]+)$/i);
    const headingMatch = block.match(/^([A-Za-z][A-Za-z\s&-]{2,40}):\s*([\s\S]+)$/);

    if (headingMatch) {
      return (
        <p key={index} className="text-base leading-8 text-research-text sm:text-[1.08rem]">
          <strong className="font-semibold">{headingMatch[1]}:</strong> {headingMatch[2]}
        </p>
      );
    }

    if (sourceMatch) {
      const url = sourceMatch[1];
      const intro = block.replace(url, "").trim();
      return (
        <div key={index} className="space-y-2">
          {intro ? <p className="text-base leading-8 text-research-textMuted sm:text-[1.08rem]">{intro}</p> : null}
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="break-all text-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 transition hover:text-primary/80"
          >
            {url}
          </a>
        </div>
      );
    }

    return (
      <p key={index} className="text-base leading-8 text-research-textMuted sm:text-[1.08rem]">
        {block}
      </p>
    );
  };

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd({ title: article.title, description: article.excerpt || "", publishedAt: article.publishedAt })) }}
      />
      <div className="relative aspect-[16/8] overflow-hidden rounded-2xl border border-research-border bg-research-muted/30">
        <Image src={heroImage} alt={article.title} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 1024px" />
      </div>
      <div className="space-y-4">
        <p className="eyebrow">{article.category}</p>
        <h1 className="text-[1.9rem] font-semibold leading-[1.02] tracking-[-0.04em] text-research-text sm:text-[3rem]">{article.title}</h1>
        <p className="max-w-3xl text-base leading-8 text-research-text sm:text-lg">{article.excerpt}</p>
        {article.tags?.length ? (
          <div className="flex flex-wrap gap-2">
            {article.tags
              .filter((tag) => {
                if (!tag) return false;
                if (tag.startsWith("source-link:")) return false;
                if (tag.startsWith("source-id:")) return false;
                if (tag.startsWith("triage:")) return false;
                if (tag.startsWith("draft:")) return false;
                if (tag.startsWith("deleted:")) return false;
                if (tag.startsWith("queue:")) return false;
                if (tag === "manual") return false;
                return true;
              })
              .slice(0, 10)
              .map((tag) => (
                <Link
                  key={tag}
                  href={`/news/tag/${encodeURIComponent(tag)}`}
                  className="rounded-full border border-research-border bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-research-textMuted transition hover:border-primary/40 hover:text-primary"
                >
                  {tag.replace(/^topic:/, "").replace(/-/g, " ")}
                </Link>
              ))}
          </div>
        ) : null}
      </div>
      <div className="space-y-5">
        {renderedAsHtml ? (
          <div
            className="max-w-none space-y-4 font-sans text-base leading-8 text-research-textMuted sm:text-[1.08rem] [&_h1]:mt-8 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:text-research-text [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-research-text [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-research-text [&_p]:my-4 [&_p]:leading-8 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-research-border [&_blockquote]:pl-4 [&_blockquote]:italic [&_strong]:font-semibold [&_strong]:text-research-text [&_a]:text-primary [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: article.content }}
          />
        ) : (
          visibleBlocks.map((block, index) => renderBlock(block, index))
        )}
      </div>
      <NewsComments
        articleSlug={article.slug}
        comments={article.comments.map((comment) => ({
          id: comment.id,
          content: comment.content,
          createdAt: comment.createdAt.toISOString(),
          user: {
            id: comment.user.id,
            name: comment.user.name,
            image: comment.user.image,
          },
        }))}
      />
    </article>
  );
}
