import { Card } from "@/components/ui/card";

export function RatingStars({ rating }: { rating: number }) {
  return <span aria-label={`Rating ${rating}`}>{"?".repeat(Math.max(0, Math.min(5, Math.round(rating))))}</span>;
}

export function ReviewCard({ review }: { review: { title: string; content: string; overallRating: number; user: { name: string | null } } }) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h4 className="font-semibold">{review.title}</h4>
        <RatingStars rating={review.overallRating} />
      </div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{review.content}</p>
      <p className="mt-2 text-xs text-slate-500">by {review.user.name || "Anonymous"}</p>
    </Card>
  );
}

