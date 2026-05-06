import { ArticleList } from "@/components/article/ArticleList";

export const dynamic = "force-dynamic";

export default function NewsPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="eyebrow">Editorial</p>
        <h1 className="page-title text-research-text">Latest News</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          Fresh reporting, launch briefs, and platform updates shaped around the same brands and devices already living in the archive.
        </p>
      </div>
      <ArticleList />
    </div>
  );
}
