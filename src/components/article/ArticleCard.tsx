import Link from "next/link";
import { Card } from "@/components/ui/card";

export function ArticleCard({ article }: { article: { title: string; slug: string; excerpt: string | null; category: string } }) {
  return (
    <Card>
      <p className="text-xs uppercase text-primary">{article.category}</p>
      <Link href={`/news/${article.slug}`} className="mt-1 block text-lg font-semibold hover:text-primary">{article.title}</Link>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{article.excerpt || "Read the full article."}</p>
    </Card>
  );
}

