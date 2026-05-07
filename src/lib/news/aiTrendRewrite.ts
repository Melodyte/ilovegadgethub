import { buildTrendBriefContent, rewriteTrendExcerpt, rewriteTrendTitle, stripHtml } from "@/lib/news/trendBrief";

type RewriteInput = {
  sourceName: string;
  sourceUrl: string;
  title: string;
  description: string;
};

type RewriteOutput = {
  title: string;
  excerpt: string;
  content: string;
  usedAi: boolean;
};

type OpenAIResponse = {
  output_text?: string;
};

function fallbackRewrite(input: RewriteInput): RewriteOutput {
  const title = rewriteTrendTitle(stripHtml(input.title));
  const description = stripHtml(input.description);
  const content = buildTrendBriefContent({
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    title,
    description,
  });
  const excerpt = rewriteTrendExcerpt(description);

  return { title, excerpt, content, usedAi: false };
}

function cleanupField(value: string, fallbackValue: string) {
  const cleaned = stripHtml(value || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallbackValue;
  return cleaned;
}

function parseJsonBlock(input: string) {
  const fenced = input.match(/```json\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : input;
  return JSON.parse(body) as { title?: string; excerpt?: string; content?: string };
}

export async function rewriteTrendWithOptionalAI(input: RewriteInput): Promise<RewriteOutput> {
  const fallback = fallbackRewrite(input);
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const enabled = process.env.NEWS_AI_REWRITE_ENABLED === "1" || process.env.NEWS_AI_REWRITE_ENABLED === "true";

  if (!enabled || !apiKey) return fallback;

  const model = process.env.NEWS_AI_REWRITE_MODEL?.trim() || "gpt-4.1-mini";
  const timeoutMs = Number.parseInt(process.env.NEWS_AI_REWRITE_TIMEOUT_MS || "20000", 10);

  const sourceTitle = stripHtml(input.title).slice(0, 220);
  const sourceDescription = stripHtml(input.description).slice(0, 900);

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
                text: "You rewrite tech news into concise original copy for a gadget publication. Return valid JSON only with keys: title, excerpt, content.",
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: [
                  "Rewrite this item in original wording with neutral, factual tone.",
                  "Rules:",
                  "- Do not copy the source wording.",
                  "- Keep title under 95 characters.",
                  "- Keep excerpt under 220 characters.",
                  "- Content must be 2 short sections labeled exactly: 'What happened:' and 'Why it matters:'.",
                  "- Add this final line at end of content: 'Source: <url>' using the sourceUrl provided.",
                  "",
                  `sourceName: ${input.sourceName}`,
                  `sourceUrl: ${input.sourceUrl}`,
                  `title: ${sourceTitle}`,
                  `description: ${sourceDescription}`,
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
    const title = cleanupField(parsed.title || "", fallback.title).slice(0, 95);
    const excerpt = cleanupField(parsed.excerpt || "", fallback.excerpt).slice(0, 220);
    const rawContent = cleanupField(parsed.content || "", fallback.content);
    const content = rawContent.includes("Source:")
      ? rawContent
      : `${rawContent}\n\nSource: ${input.sourceUrl}`;

    return { title, excerpt, content, usedAi: true };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
