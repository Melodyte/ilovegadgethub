"use client";

import { Textarea } from "@/components/ui/textarea";

export function ArticleEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Textarea value={value} onChange={(e) => onChange(e.target.value)} rows={14} />;
}

