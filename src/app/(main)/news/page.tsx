import { ArticleList } from "@/components/article/ArticleList";

export const dynamic = "force-dynamic";

export default function NewsPage() {
  return <div className="space-y-3"><h1 className="text-3xl font-bold">Latest News</h1><ArticleList /></div>;
}
