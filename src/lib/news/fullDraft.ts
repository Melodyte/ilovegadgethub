import { stripHtml } from "@/lib/news/trendBrief";
import { fetchSourceContext } from "@/lib/news/sourceContext";

type FullDraftInput = {
  title: string;
  excerpt: string;
  content: string;
  sourceUrl?: string | null;
};

function extractSourceUrl(text: string) {
  const match = text.match(/https?:\/\/\S+/i);
  return match ? match[0].trim() : null;
}

function cleanSentence(input: string) {
  return stripHtml(input).replace(/\s+/g, " ").trim();
}

function fallbackFullDraft(input: FullDraftInput) {
  const lead = cleanSentence(input.excerpt || input.title);
  const baseFacts = cleanSentence(input.content)
    .replace(/^What happened:\s*/i, "")
    .replace(/\s*Why it matters:\s*/i, " ");
  const source = input.sourceUrl || extractSourceUrl(input.content) || "";

  const draft = [
    `${input.title}`,
    "",
    `Overview`,
    `${lead}. ${baseFacts}`.trim(),
    "",
    "Key details",
    "The update points to meaningful movement in launch timelines, product strategy, or platform direction. For readers, the immediate value is understanding what changed, who is involved, and what is likely to happen next.",
    "",
    "Why this matters",
    "For gadget buyers and industry followers, these developments can influence feature expectations, timing decisions, and the competitive landscape. Tracking these shifts early helps put future device announcements into context.",
    "",
    "What to watch next",
    "Watch for official confirmations, regional rollout details, and follow-up reporting that clarifies timeline, pricing, and implementation scope. As details stabilize, this draft can be tightened into a final publication version.",
    "",
    source ? `Source: ${source}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const nextExcerpt = lead.slice(0, 220);
  return { content: draft, excerpt: nextExcerpt, usedAi: false };
}

type OpenAIResponse = { output_text?: string };

function parseJsonBlock(input: string) {
  const fenced = input.match(/```json\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : input;
  return JSON.parse(body) as { content?: string; excerpt?: string };
}

export async function generateFullDraft(input: FullDraftInput) {
  const source = input.sourceUrl || extractSourceUrl(input.content) || "";
  const sourceContext = source ? await fetchSourceContext(source) : null;
  const enrichedFallbackSeed: FullDraftInput = {
    ...input,
    excerpt: sourceContext?.description || input.excerpt,
    content: [input.content, sourceContext?.body || ""].filter(Boolean).join("\n\n"),
  };
  const fallback = fallbackFullDraft(enrichedFallbackSeed);
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const enabled = process.env.NEWS_AI_REWRITE_ENABLED === "1" || process.env.NEWS_AI_REWRITE_ENABLED === "true";
  if (!enabled || !apiKey) return fallback;

  const model = process.env.NEWS_AI_REWRITE_MODEL?.trim() || "gpt-4.1-mini";
  const timeoutMs = Number.parseInt(process.env.NEWS_AI_REWRITE_TIMEOUT_MS || "20000", 10);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number.isFinite(timeoutMs) ? timeoutMs : 20000);

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text: "Write an original medium-length tech news draft. Return JSON only with keys: excerpt, content.",
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: [
                  "Expand this short queue draft into an original article around 500 to 900 words.",
                  "Rules:",
                  "- Keep factual and neutral.",
                  "- Do not copy source wording.",
                  "- Use section headings: Overview, Key details, Why this matters, What to watch next.",
                  "- Keep excerpt under 220 characters.",
                  "- End with: Source: <url>",
                  "",
                  `title: ${cleanSentence(input.title).slice(0, 180)}`,
                  `excerpt: ${cleanSentence(input.excerpt).slice(0, 280)}`,
                  `existing content: ${cleanSentence(input.content).slice(0, 2500)}`,
                  `source page title: ${cleanSentence(sourceContext?.title || "").slice(0, 220)}`,
                  `source page description: ${cleanSentence(sourceContext?.description || "").slice(0, 500)}`,
                  `source page body excerpt: ${cleanSentence(sourceContext?.body || "").slice(0, 5000)}`,
                  `source url: ${source || "unknown"}`,
                ].join("\n"),
              },
            ],
          },
        ],
      }),
    });
    if (!response.ok) return fallback;
    const payload = (await response.json()) as OpenAIResponse;
    const raw = payload.output_text?.trim();
    if (!raw) return fallback;
    const parsed = parseJsonBlock(raw);
    const contentRaw = cleanSentence((parsed.content || "").replace(/\n/g, " "));
    if (!contentRaw) return fallback;
    const content = `${parsed.content || fallback.content}`.trim();
    const excerpt = cleanSentence(parsed.excerpt || fallback.excerpt).slice(0, 220);
    const finalContent = /Source:\s*https?:\/\//i.test(content)
      ? content
      : `${content}\n\nSource: ${source || "N/A"}`;

    return { content: finalContent, excerpt, usedAi: true };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
