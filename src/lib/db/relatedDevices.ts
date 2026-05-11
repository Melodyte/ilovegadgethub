import { prisma } from "@/lib/prisma";
import { buildDeviceEmbeddingText } from "@/lib/ai/deviceEmbeddingText";
import { cosineSimilarity, embedMany, embedOne } from "@/lib/ai/geminiEmbed";

type RelatedSource = {
  id: string;
  brandId: string;
  category: "MOBILE_DEVICES" | "SMARTPHONE" | "TABLET" | "SMARTWATCH" | "LAPTOP" | "EARBUDS" | "CAMERA" | "GAMING_CONSOLE" | "ACCESSORY";
  price: number | null;
  releaseDate: Date | null;
  announcedDate: Date | null;
  specialFeatures: string[];
  views: number;
  name?: string;
  brand?: { name: string; slug: string };
  fullSpecs?: unknown;
  keyFacts?: {
    displaySizeIn: number | null;
    displayResolutionW?: number | null;
    displayResolutionH?: number | null;
    refreshRateHz?: number | null;
    chipset: string | null;
    ramOptionsGb?: unknown;
    storageOptionsGb?: unknown;
    batteryMah?: number | null;
    usbType?: string | null;
    jack35mm?: boolean | null;
    nfc?: boolean | null;
    esim?: boolean | null;
  } | null;
};

export type RelatedDevice = {
  id: string;
  name: string;
  slug: string;
  mainImage: string | null;
  releaseDate: Date | null;
  price: number | null;
  category: RelatedSource["category"];
  brand: { name: string; slug: string };
  score: number;
};

const SCORE = {
  sameBrand: 18,
  sameSeriesKey: 34,
  strongNameOverlap: 24,
  mediumNameOverlap: 12,
  sameGeneration: 10,
  sameTier: 7,
  yearSame: 20,
  yearOff1: 12,
  yearOff2: 5,
  priceSameBucket: 15,
  priceOneBucketOff: 6,
  displaySameBucket: 10,
  displayOneBucketOff: 4,
  chipsetSameFamily: 10,
  specialFeatureOverlap: 10,
  popularityMax: 10,
};

const NAME_STOPWORDS = new Set([
  "5g",
  "4g",
  "lte",
  "uw",
  "mmwave",
  "edition",
  "dual",
  "sim",
  "single",
  "global",
  "version",
  "model",
  "phone",
  "smartphone",
  "tablet",
  "watch",
  "wifi",
]);

const VARIANT_TOKENS = new Set([
  "ultra",
  "max",
  "pro",
  "plus",
  "lite",
  "core",
  "mini",
  "fe",
  "fan",
  "edition",
  "se",
  "ce",
  "neo",
  "air",
  "fold",
  "flip",
]);

type NameFingerprint = {
  tokens: string[];
  coreTokens: string[];
  seriesKey: string | null;
  generationTokens: string[];
  tier: "premium" | "entry" | "standard";
};

function hasEmbeddingKey() {
  return Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim());
}

function priceBucket(price: number | null) {
  if (price == null) return null;
  if (price < 200) return "budget";
  if (price < 500) return "midrange";
  if (price < 900) return "upper-mid";
  if (price < 1400) return "flagship";
  return "ultra";
}

function displayBucket(size: number | null | undefined) {
  if (size == null) return null;
  if (size < 5) return "tiny";
  if (size < 6) return "small";
  if (size < 6.5) return "standard";
  if (size < 6.9) return "large";
  return "huge";
}

const CHIPSET_FAMILIES: Array<{ family: string; markers: string[] }> = [
  { family: "apple-a", markers: ["apple a15", "apple a16", "apple a17", "apple a18", "apple a19", "bionic"] },
  { family: "apple-m", markers: ["apple m1", "apple m2", "apple m3", "apple m4"] },
  { family: "snapdragon-8-gen-1", markers: ["snapdragon 8 gen 1", "snapdragon 8+"] },
  { family: "snapdragon-8-gen-2", markers: ["snapdragon 8 gen 2"] },
  { family: "snapdragon-8-gen-3", markers: ["snapdragon 8 gen 3"] },
  { family: "snapdragon-8-elite", markers: ["snapdragon 8 elite", "snapdragon 8 gen 4"] },
  { family: "snapdragon-7", markers: ["snapdragon 7", "snapdragon 780g", "snapdragon 778g"] },
  { family: "snapdragon-6", markers: ["snapdragon 6"] },
  { family: "dimensity-9000", markers: ["dimensity 9000", "dimensity 9200", "dimensity 9300", "dimensity 9400"] },
  { family: "dimensity-8000", markers: ["dimensity 8000", "dimensity 8100", "dimensity 8200", "dimensity 8300"] },
  { family: "dimensity-7000", markers: ["dimensity 7000", "dimensity 7050", "dimensity 7200"] },
  { family: "exynos", markers: ["exynos"] },
  { family: "google-tensor", markers: ["tensor g1", "tensor g2", "tensor g3", "tensor g4"] },
  { family: "kirin", markers: ["kirin"] },
  { family: "helio", markers: ["helio"] },
];

function chipsetFamily(chipset: string | null | undefined) {
  if (!chipset) return null;
  const normalized = chipset.toLowerCase();
  for (const entry of CHIPSET_FAMILIES) {
    if (entry.markers.some((marker) => normalized.includes(marker))) return entry.family;
  }
  return null;
}

function tokenizeName(name: string, brand?: string) {
  const brandTokens = new Set(
    (brand || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  );

  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[^a-z0-9+]+/)
    .filter(Boolean)
    .filter((token) => !brandTokens.has(token))
    .filter((token) => !NAME_STOPWORDS.has(token))
    .filter((token) => !/^\d+(gb|tb|mah|mp|w|hz)$/.test(token));
}

function inferTier(tokens: string[]): NameFingerprint["tier"] {
  if (tokens.some((token) => ["ultra", "max", "pro", "plus", "fold", "flip"].includes(token))) return "premium";
  if (tokens.some((token) => ["lite", "core", "mini", "fe", "se", "ce"].includes(token))) return "entry";
  return "standard";
}

function buildNameFingerprint(name: string | undefined, brandName: string | undefined): NameFingerprint {
  const tokens = tokenizeName(name || "", brandName);
  const coreTokens = tokens.filter((token) => !VARIANT_TOKENS.has(token)).slice(0, 3);
  const generationTokens = tokens.filter((token) => /\d/.test(token));
  return {
    tokens,
    coreTokens,
    seriesKey: coreTokens.length >= 2 ? coreTokens.slice(0, 2).join(" ") : coreTokens[0] || null,
    generationTokens,
    tier: inferTier(tokens),
  };
}

function jaccardOverlap(a: string[], b: string[]) {
  if (a.length === 0 || b.length === 0) return 0;
  const left = new Set(a);
  const right = new Set(b);
  let overlap = 0;
  for (const token of left) {
    if (right.has(token)) overlap += 1;
  }
  return overlap / new Set([...a, ...b]).size;
}

function scoreNameAffinity(ref: RelatedSource, candidate: RelatedSource) {
  const refPrint = buildNameFingerprint(ref.name, ref.brand?.name);
  const candidatePrint = buildNameFingerprint(candidate.name, candidate.brand?.name);

  let score = 0;
  if (refPrint.seriesKey && candidatePrint.seriesKey && refPrint.seriesKey === candidatePrint.seriesKey) {
    score += SCORE.sameSeriesKey;
  }

  const overlap = jaccardOverlap(refPrint.coreTokens, candidatePrint.coreTokens);
  if (overlap >= 0.66) score += SCORE.strongNameOverlap;
  else if (overlap >= 0.34) score += SCORE.mediumNameOverlap;

  if (
    refPrint.generationTokens.length > 0 &&
    candidatePrint.generationTokens.some((token) => refPrint.generationTokens.includes(token))
  ) {
    score += SCORE.sameGeneration;
  }

  if (refPrint.tier === candidatePrint.tier) score += SCORE.sameTier;
  if (
    (refPrint.tier === "premium" && candidatePrint.tier === "entry") ||
    (refPrint.tier === "entry" && candidatePrint.tier === "premium")
  ) {
    score -= 16;
  }

  if (ref.brandId === candidate.brandId && overlap === 0 && refPrint.seriesKey !== candidatePrint.seriesKey) {
    score -= 10;
  }

  return score;
}

function priceDistancePenalty(refPrice: number | null, candidatePrice: number | null) {
  if (refPrice == null || candidatePrice == null || refPrice <= 0 || candidatePrice <= 0) return 0;
  const ratio = Math.abs(refPrice - candidatePrice) / Math.max(refPrice, candidatePrice);
  if (ratio > 0.7) return -14;
  if (ratio > 0.45) return -8;
  if (ratio > 0.25) return -3;
  return 0;
}

function scoreCandidate(ref: RelatedSource, candidate: RelatedSource): number {
  let score = 0;

  if (ref.brandId === candidate.brandId) score += SCORE.sameBrand;
  score += scoreNameAffinity(ref, candidate);

  const refYear = (ref.releaseDate || ref.announcedDate)?.getUTCFullYear();
  const candYear = (candidate.releaseDate || candidate.announcedDate)?.getUTCFullYear();
  if (refYear && candYear) {
    const diff = Math.abs(refYear - candYear);
    if (diff === 0) score += SCORE.yearSame;
    else if (diff === 1) score += SCORE.yearOff1;
    else if (diff === 2) score += SCORE.yearOff2;
    else if (diff >= 5) score -= 10;
  } else if (refYear && !candYear) {
    score -= 10;
  }

  const refBucket = priceBucket(ref.price);
  const candBucket = priceBucket(candidate.price);
  if (refBucket && candBucket) {
    if (refBucket === candBucket) score += SCORE.priceSameBucket;
    else if (
      Math.abs(
        ["budget", "midrange", "upper-mid", "flagship", "ultra"].indexOf(refBucket) -
          ["budget", "midrange", "upper-mid", "flagship", "ultra"].indexOf(candBucket),
      ) === 1
    ) {
      score += SCORE.priceOneBucketOff;
    }
  }
  score += priceDistancePenalty(ref.price, candidate.price);

  const refDisplay = displayBucket(ref.keyFacts?.displaySizeIn);
  const candDisplay = displayBucket(candidate.keyFacts?.displaySizeIn);
  if (refDisplay && candDisplay) {
    if (refDisplay === candDisplay) score += SCORE.displaySameBucket;
    else {
      const order = ["tiny", "small", "standard", "large", "huge"];
      if (Math.abs(order.indexOf(refDisplay) - order.indexOf(candDisplay)) === 1) {
        score += SCORE.displayOneBucketOff;
      }
    }
  }

  const refChip = chipsetFamily(ref.keyFacts?.chipset);
  const candChip = chipsetFamily(candidate.keyFacts?.chipset);
  if (refChip && candChip && refChip === candChip) score += SCORE.chipsetSameFamily;

  const refTags = new Set(ref.specialFeatures.map((t) => t.toLowerCase()));
  const overlap = candidate.specialFeatures.filter((t) => refTags.has(t.toLowerCase())).length;
  if (overlap > 0) score += Math.min(overlap, 3) * (SCORE.specialFeatureOverlap / 3);

  if (candidate.views > 0) {
    const normalized = Math.min(1, Math.log10(candidate.views + 1) / 4);
    score += normalized * SCORE.popularityMax;
  }

  return score;
}

function rerankedScore(heuristicScore: number, similarity: number) {
  return heuristicScore * 0.58 + similarity * 100 * 0.42;
}

function toEmbeddingTextInput(device: RelatedSource) {
  return {
    brandName: device.brand?.name || "",
    name: device.name || "",
    category: device.category,
    price: device.price,
    releaseDate: device.releaseDate,
    announcedDate: device.announcedDate,
    specialFeatures: device.specialFeatures,
    keyFacts: device.keyFacts || null,
    fullSpecs: device.fullSpecs,
  };
}

type Options = {
  take?: number;
  poolSize?: number;
};

export async function pickRelatedDevices(deviceId: string, options: Options = {}): Promise<RelatedDevice[]> {
  const take = options.take ?? 8;
  const poolSize = options.poolSize ?? 260;

  const reference = await prisma.device.findUnique({
    where: { id: deviceId },
    select: {
      id: true,
      name: true,
      brandId: true,
      category: true,
      price: true,
      releaseDate: true,
      announcedDate: true,
      specialFeatures: true,
      views: true,
      fullSpecs: true,
      brand: { select: { name: true, slug: true } },
      keyFacts: {
        select: {
          displaySizeIn: true,
          displayResolutionW: true,
          displayResolutionH: true,
          refreshRateHz: true,
          chipset: true,
          ramOptionsGb: true,
          storageOptionsGb: true,
          batteryMah: true,
          usbType: true,
          jack35mm: true,
          nfc: true,
          esim: true,
        },
      },
    },
  });
  if (!reference) return [];

  const candidates = await prisma.device.findMany({
    where: {
      status: "PUBLISHED",
      category: reference.category,
      NOT: { id: reference.id },
    },
    orderBy: [{ releaseDate: "desc" }, { views: "desc" }],
    take: poolSize,
    select: {
      id: true,
      name: true,
      slug: true,
      mainImage: true,
      brandId: true,
      category: true,
      price: true,
      releaseDate: true,
      announcedDate: true,
      specialFeatures: true,
      views: true,
      fullSpecs: true,
      brand: { select: { name: true, slug: true } },
      keyFacts: {
        select: {
          displaySizeIn: true,
          displayResolutionW: true,
          displayResolutionH: true,
          refreshRateHz: true,
          chipset: true,
          ramOptionsGb: true,
          storageOptionsGb: true,
          batteryMah: true,
          usbType: true,
          jack35mm: true,
          nfc: true,
          esim: true,
        },
      },
    },
  });

  let allScored = candidates
    .map((candidate) => ({
      candidate,
      score: scoreCandidate(reference as RelatedSource, candidate as RelatedSource),
    }))
    .sort((a, b) => b.score - a.score);

  if (hasEmbeddingKey()) {
    try {
      const shortlist = allScored.slice(0, 32);
      const referenceText = buildDeviceEmbeddingText(toEmbeddingTextInput(reference));
      const candidateTexts = shortlist.map((row) => buildDeviceEmbeddingText(toEmbeddingTextInput(row.candidate)));
      const [referenceEmbedding, candidateEmbeddings] = await Promise.all([
        embedOne(referenceText),
        embedMany(candidateTexts, { batchDelayMs: 0 }),
      ]);

      allScored = shortlist
        .map((row, index) => ({
          candidate: row.candidate,
          score: rerankedScore(row.score, cosineSimilarity(referenceEmbedding, candidateEmbeddings[index] || [])),
        }))
        .sort((a, b) => b.score - a.score)
        .concat(allScored.slice(32));
    } catch {
      // Keep heuristic ordering if embedding rerank fails or rate-limits.
    }
  }

  const confident = allScored.filter((row) => row.score >= 20);
  const scored = confident.length >= 3 ? confident : allScored.filter((row) => row.score > 0);

  const perBrand = new Map<string, number>();
  const referencePrint = buildNameFingerprint(reference.name, reference.brand?.name);
  const picked: RelatedDevice[] = [];
  for (const row of scored) {
    const candidatePrint = buildNameFingerprint(row.candidate.name, row.candidate.brand?.name);
    const isSameBrand = row.candidate.brandId === reference.brandId;
    const sameSeries =
      referencePrint.seriesKey &&
      candidatePrint.seriesKey &&
      referencePrint.seriesKey === candidatePrint.seriesKey;
    const cap = sameSeries ? Math.max(4, Math.min(take, 6)) : isSameBrand ? Math.max(3, Math.ceil(take / 2)) : 2;
    const count = perBrand.get(row.candidate.brandId) || 0;
    if (count >= cap) continue;
    perBrand.set(row.candidate.brandId, count + 1);
    picked.push({
      id: row.candidate.id,
      name: row.candidate.name,
      slug: row.candidate.slug,
      mainImage: row.candidate.mainImage,
      releaseDate: row.candidate.releaseDate,
      price: row.candidate.price,
      category: row.candidate.category,
      brand: row.candidate.brand,
      score: row.score,
    });
    if (picked.length >= take) break;
  }

  return picked;
}
