import Link from "next/link";
import { Card } from "@/components/ui/card";

export function ArticleCard({ article }: { article: { title: string; slug: string; excerpt: string | null; category: string } }) {
  return (
    <Card className="group p-5 transition hover:-translate-y-1 hover:border-primary/30">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{article.category}</p>
      <Link href={`/news/${article.slug}`} className="mt-3 block font-display text-2xl font-semibold leading-tight tracking-tight text-research-text transition group-hover:text-primary">
        {article.title}
      </Link>
      <p className="mt-3 text-sm leading-7 text-research-textMuted">{article.excerpt || "Read the full article."}</p>
    </Card>
  );
}

