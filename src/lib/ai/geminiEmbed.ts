/**
 * Thin wrapper around Google's Gemini Embedding API.
 *
 * Model: `gemini-embedding-001` (stable), 768-dim, normalized by us.
 * Task: `SEMANTIC_SIMILARITY` (symmetric — "how similar are these two things").
 *
 * Two entry points:
 *   - `embedOne(text)` for a single string.
 *   - `embedMany(texts)` for a batch; chunks into ≤100-item requests and
 *      pauses between chunks to stay within the free-tier rate limit.
 *
 * All output vectors are L2-normalized so cosine similarity reduces to a dot
 * product.
 */

const MODEL = "models/gemini-embedding-001";
const DEFAULT_DIM = 768;
const DEFAULT_TASK_TYPE = "SEMANTIC_SIMILARITY";
const BATCH_SIZE = 100;
const DEFAULT_BATCH_DELAY_MS = 6500; // Free tier: ~10 RPM ⇒ 6s buffer.

export type EmbedOptions = {
  dimensions?: number;
  taskType?:
    | "SEMANTIC_SIMILARITY"
    | "RETRIEVAL_DOCUMENT"
    | "RETRIEVAL_QUERY"
    | "CLASSIFICATION"
    | "CLUSTERING"
    | "QUESTION_ANSWERING"
    | "FACT_VERIFICATION"
    | "CODE_RETRIEVAL_QUERY";
  signal?: AbortSignal;
};

export type EmbedManyOptions = EmbedOptions & {
  batchDelayMs?: number;
  onProgress?: (done: number, total: number) => void;
};

type EmbedContentResponse = {
  embedding?: { values: number[] };
};

type BatchEmbedContentsResponse = {
  embeddings?: Array<{ values: number[] }>;
};

function getApiKey() {
  const key = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  return key;
}

function normalize(vector: number[]): number[] {
  let sumSq = 0;
  for (const value of vector) sumSq += value * value;
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return vector.slice();
  return vector.map((v) => v / norm);
}

async function sleep(ms: number) {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function embedOne(text: string, options: EmbedOptions = {}): Promise<number[]> {
  const apiKey = getApiKey();
  const dim = options.dimensions ?? DEFAULT_DIM;
  const taskType = options.taskType ?? DEFAULT_TASK_TYPE;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/${MODEL}:embedContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: options.signal,
      body: JSON.stringify({
        model: MODEL,
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: dim,
      }),
    },
  );

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Gemini embedOne failed (${response.status}): ${body.slice(0, 300)}`);
  }

  const json = (await response.json()) as EmbedContentResponse;
  const values = json.embedding?.values;
  if (!values?.length) throw new Error("Gemini returned no embedding values");
  return normalize(values);
}

export async function embedMany(texts: string[], options: EmbedManyOptions = {}): Promise<number[][]> {
  if (texts.length === 0) return [];

  const apiKey = getApiKey();
  const dim = options.dimensions ?? DEFAULT_DIM;
  const taskType = options.taskType ?? DEFAULT_TASK_TYPE;
  const batchDelay = options.batchDelayMs ?? DEFAULT_BATCH_DELAY_MS;

  const results: number[][] = new Array(texts.length);
  let done = 0;

  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const slice = texts.slice(start, start + BATCH_SIZE);
    const requests = slice.map((text) => ({
      model: MODEL,
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: dim,
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${MODEL}:batchEmbedContents?key=${apiKey}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: options.signal,
        body: JSON.stringify({ requests }),
      },
    );

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`Gemini batchEmbedContents failed (${response.status}): ${body.slice(0, 300)}`);
    }

    const json = (await response.json()) as BatchEmbedContentsResponse;
    const embeddings = json.embeddings || [];
    if (embeddings.length !== slice.length) {
      throw new Error(`Gemini returned ${embeddings.length} embeddings for ${slice.length} inputs`);
    }

    for (let i = 0; i < slice.length; i += 1) {
      const values = embeddings[i]?.values;
      if (!values?.length) throw new Error(`Gemini returned no values for index ${start + i}`);
      results[start + i] = normalize(values);
    }

    done += slice.length;
    options.onProgress?.(done, texts.length);

    if (start + BATCH_SIZE < texts.length) await sleep(batchDelay);
  }

  return results;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) dot += a[i] * b[i];
  return dot;
}

export const EMBEDDING_MODEL_ID = `gemini-embedding-001@${DEFAULT_DIM}`;
