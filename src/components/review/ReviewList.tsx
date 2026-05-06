import { ReviewCard } from "@/components/review/ReviewCard";

export function ReviewList({ reviews }: { reviews: Array<{ id: string; title: string; content: string; overallRating: number; user: { name: string | null } }> }) {
  if (!reviews.length) return <p className="text-sm text-research-textMuted">No reviews yet.</p>;
  return <div className="space-y-3">{reviews.map((r) => <ReviewCard key={r.id} review={r} />)}</div>;
}

