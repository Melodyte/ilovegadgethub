import type { Metadata } from "next";
import { BASE_URL } from "@/lib/constants";

const baseUrl = BASE_URL;

export function buildMetadata(input: { title: string; description: string; path: string; image?: string }): Metadata {
  const url = `${baseUrl}${input.path}`;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: url },
    openGraph: { title: input.title, description: input.description, url, images: input.image ? [input.image] : undefined, type: "website" },
    twitter: { card: "summary_large_image", title: input.title, description: input.description, images: input.image ? [input.image] : undefined },
  };
}

export function productJsonLd(input: { name: string; description: string; image: string; brand: string; rating?: number }) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    image: input.image,
    brand: { "@type": "Brand", name: input.brand },
    aggregateRating: input.rating
      ? { "@type": "AggregateRating", ratingValue: input.rating.toFixed(1), reviewCount: 1 }
      : undefined,
  };
}

export function articleJsonLd(input: { title: string; description: string; publishedAt?: Date | null }) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    datePublished: input.publishedAt?.toISOString(),
  };
}

