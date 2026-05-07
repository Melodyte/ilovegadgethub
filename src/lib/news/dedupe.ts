type RecentArticle = {
  title: string;
  content: string;
  tags: string[];
};

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "to",
  "for",
  "with",
  "in",
  "on",
  "of",
  "at",
  "from",
  "by",
  "is",
  "are",
  "was",
  "were",
  "will",
  "new",
]);

export function normalizeHeadline(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(input: string) {
  return normalizeHeadline(input)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

function jaccardSimilarity(a: string[], b: string[]) {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size === 0 || right.size === 0) return 0;

  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) intersection += 1;
  }
  const union = left.size + right.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function sourceLinkHash(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return `h${Math.abs(hash)}`;
}

export function isLikelyDuplicate(
  candidateTitle: string,
  candidateLinkHash: string,
  recentArticles: RecentArticle[],
  threshold = 0.85,
) {
  const candidateTokens = tokenize(candidateTitle);
  if (candidateTokens.length === 0) return false;

  for (const article of recentArticles) {
    if (article.tags.some((tag) => tag === `source-link:${candidateLinkHash}`)) {
      return true;
    }
    const score = jaccardSimilarity(candidateTokens, tokenize(article.title));
    if (score >= threshold) return true;
  }

  return false;
}

