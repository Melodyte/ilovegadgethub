"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ReviewForm({ deviceId }: { deviceId: string }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const canAct = Boolean(session?.user && (session.user.emailVerified || session.user.role === "ADMIN" || session.user.role === "EDITOR"));

  async function submitReview() {
    setSubmitting(true);
    const response = await fetch(`/api/devices/${deviceId}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, overallRating: 4, title, content, pros: [], cons: [] }),
    });
    const json = await response.json().catch(() => null);
    setSubmitting(false);

    if (!response.ok) {
      const fieldMessage = json?.error?.details?.fieldErrors
        ? Object.values(json.error.details.fieldErrors).flat().find(Boolean)
        : null;
      toast.error(fieldMessage || json?.error?.message || "Could not submit review.");
      return;
    }

    setTitle("");
    setContent("");
    toast.success("Review submitted for approval.");
  }

  if (status !== "authenticated" || !session?.user) {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-7 text-research-textMuted">Sign in before posting a review for this device.</p>
        <div className="flex flex-wrap gap-3">
          <Link href={`/auth/signin?callbackUrl=${encodeURIComponent(pathname || "/devices")}`} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
            Sign in
          </Link>
          <Link href={`/auth/signup?callbackUrl=${encodeURIComponent(pathname || "/devices")}`} className="rounded-xl border border-research-border px-4 py-2 text-sm font-semibold text-research-text">
            Create account
          </Link>
        </div>
      </div>
    );
  }

  if (!canAct) {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-7 text-research-textMuted">
          Verify your email before posting a review.
        </p>
        <Link href="/profile" className="inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
          Go to profile
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Input
        placeholder="Review title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="h-12 rounded-[1rem] border-research-border bg-white/75"
      />
      <Textarea
        placeholder="Your detailed review"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="min-h-32 rounded-[1rem] border-research-border bg-white/75"
      />
      <Button onClick={submitReview} disabled={submitting} className="h-11 rounded-[1rem] px-5">
        {submitting ? "Submitting..." : "Submit review"}
      </Button>
    </div>
  );
}
