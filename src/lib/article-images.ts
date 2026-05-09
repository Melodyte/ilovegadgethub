export const DEFAULT_NEWS_COVER = "/images/editorial/home-news-hero-v1.png";

export function getPreferredArticleImage(image: string | null | undefined, fallback = DEFAULT_NEWS_COVER) {
  return image || fallback;
}
