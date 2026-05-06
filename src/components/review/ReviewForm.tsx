"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ReviewForm({ deviceId }: { deviceId: string }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  async function submitReview() {
    await fetch(`/api/devices/${deviceId}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, overallRating: 4, title, content, pros: [], cons: [] }),
    });
  }

  return (
    <div className="space-y-3">
      <Input placeholder="Review title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 rounded-[1rem] border-research-border bg-white/75" />
      <Textarea placeholder="Your detailed review" value={content} onChange={(e) => setContent(e.target.value)} className="min-h-32 rounded-[1rem] border-research-border bg-white/75" />
      <Button onClick={submitReview} className="h-11 rounded-[1rem] px-5">Submit review</Button>
    </div>
  );
}

