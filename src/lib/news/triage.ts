import { TechTrendSource } from "@/config/techTrendSources";

type TriageInput = {
  source: TechTrendSource;
  title: string;
  description: string;
  publishedAt: Date;
};

type TriageDecision = {
  score: number;
  confidence: "low" | "medium" | "high";
  shouldAutoPublish: boolean;
};

const HIGH_SIGNAL_KEYWORDS = [
  "launch",
  "announced",
  "release",
  "security",
  "vulnerability",
  "chip",
  "chipset",
  "android",
  "ios",
  "pixel",
  "galaxy",
  "ai",
  "model",
  "regulation",
  "policy",
];

export function scoreTrendCandidate(input: TriageInput): TriageDecision {
  const now = Date.now();
  const hoursOld = Math.max(0, (now - input.publishedAt.getTime()) / (1000 * 60 * 60));
  const freshnessScore = Math.max(0, 100 - Math.round(hoursOld * 2));

  const combinedText = `${input.title} ${input.description}`.toLowerCase();
  const keywordHits = HIGH_SIGNAL_KEYWORDS.reduce((count, keyword) => (combinedText.includes(keyword) ? count + 1 : count), 0);
  const keywordScore = Math.min(100, keywordHits * 12);

  const sourceScore = Math.min(100, Math.max(0, input.source.priority));
  const finalScore = Math.round(sourceScore * 0.45 + freshnessScore * 0.35 + keywordScore * 0.2);

  const confidence: TriageDecision["confidence"] = finalScore >= 80 ? "high" : finalScore >= 60 ? "medium" : "low";

  // Editorial policy: every imported article must be reviewed in admin before publishing.
  // Auto-publish is intentionally disabled. Flip this back on per-source via `source.queueOnly`
  // and a config change if/when you want a lights-out pipeline for a trusted source.
  const shouldAutoPublish = false;

  return { score: finalScore, confidence, shouldAutoPublish };
}
