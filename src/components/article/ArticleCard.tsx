import Link from "next/link";
import Image from "next/image";
import { Card } from "@/components/ui/card";
import { getPreferredArticleImage } from "@/lib/article-images";

export function ArticleCard({
  article,
}: {
  article: { title: string; slug: string; excerpt: string | null; category: string; coverImage?: string | null; publishedAt?: Date | null };
}) {
  const imageSrc = getPreferredArticleImage(article.coverImage);

  return (
    <Card className="group overflow-hidden rounded-xl p-0 transition hover:-translate-y-1 hover:border-primary/30">
      <div className="relative aspect-[16/10] border-b border-research-border bg-research-muted/40">
        <Image
          src={imageSrc}
          alt={article.title}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{article.category}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-research-textMuted">
            {article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : "Recent"}
          </p>
        </div>
        <Link href={`/news/${article.slug}`} className="mt-3 block font-display text-2xl font-semibold leading-tight tracking-tight text-research-text transition group-hover:text-primary">
          {article.title}
        </Link>
        <p className="mt-3 text-sm leading-7 text-research-textMuted">{article.excerpt || "Read the full article."}</p>
      </div>
    </Card>
  );
}

