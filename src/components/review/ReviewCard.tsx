import { Card } from "@/components/ui/card";

export function RatingStars({ rating }: { rating: number }) {
  return <span aria-label={`Rating ${rating}`} className="text-amber-500">{"★".repeat(Math.max(0, Math.min(5, Math.round(rating))))}</span>;
}

export function ReviewCard({ review }: { review: { title: string; content: string; overallRating: number; user: { name: string | null } } }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h4 className="font-display text-xl font-semibold tracking-tight text-research-text">{review.title}</h4>
        <RatingStars rating={review.overallRating} />
      </div>
      <p className="mt-3 text-sm leading-7 text-research-textMuted">{review.content}</p>
      <p className="mt-3 text-xs uppercase tracking-[0.14em] text-research-textMuted">by {review.user.name || "Anonymous"}</p>
    </Card>
  );
}

