import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function readTimeEstimate(content: string): number {
  const plainText = content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const words = plainText ? plainText.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function normalizeRichTextHtml(content: string): string {
  if (!content.trim()) return "";

  let next = content;
  next = next.replace(/<div\b[^>]*>/gi, "<p>");
  next = next.replace(/<\/div>/gi, "</p>");
  next = next.replace(/<\/?(span|font)\b[^>]*>/gi, "");
  next = next.replace(/\s(?:style|class|id|dir|data-[a-z0-9_-]+)=(".*?"|'.*?'|[^\s>]+)/gi, "");
  next = next.replace(/<p>\s*<\/p>/gi, "");
  next = next.replace(/\n{3,}/g, "\n\n");
  return next.trim();
}

