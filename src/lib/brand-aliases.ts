const BRAND_ALIASES: Record<string, string> = {
  xiomi: "xiaomi",
  xioami: "xiaomi",
  xiaomi: "xiaomi",
};

export function normalizeBrandSlug(value: string) {
  const normalized = value.trim().toLowerCase();
  return BRAND_ALIASES[normalized] || normalized;
}

export function brandSearchTerms(value: string) {
  const normalized = value.trim().toLowerCase();
  const canonical = normalizeBrandSlug(normalized);
  return Array.from(new Set([value.trim(), normalized, canonical].filter(Boolean)));
}
