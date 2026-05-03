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
    <div className="space-y-2">
      <Input placeholder="Review title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Textarea placeholder="Your detailed review" value={content} onChange={(e) => setContent(e.target.value)} />
      <Button onClick={submitReview}>Submit review</Button>
    </div>
  );
}

