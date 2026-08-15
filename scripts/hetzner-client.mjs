/**
 * Minimal client for the Hetzner OpenAI-compatible inference endpoint.
 * Usage:
 *   import { hetznerChat } from "./hetzner-client.mjs";
 *   const reply = await hetznerChat({
 *     model: "Kimi-K2.7-Code",
 *     messages: [{ role: "user", content: "hi" }],
 *     maxTokens: 1500,
 *   });
 *   // Vision:
 *   const reply = await hetznerChat({
 *     model: "Kimi-K2.7-Code",
 *     images: [{ path: "scratch/foo.jpg", mime: "image/jpeg" }],
 *     text: "Describe this image.",
 *     maxTokens: 800,
 *   });
 */

import { readFileSync } from "fs";

const BASE_URL = process.env.HETZNER_BASE_URL || "https://inference.hetzner.com/api/v1";
const API_KEY = process.env.HETZNER_API_KEY || "";
export const DEFAULT_VISION_MODEL = "Kimi-K2.7-Code";

export async function hetznerChat({ model, messages, images = [], text = "", maxTokens = 1000, thinkingDisabled = false }) {
  if (!API_KEY) throw new Error("HETZNER_API_KEY not set");

  let content;
  if (images.length) {
    content = [
      ...images.map((img) => ({
        type: "image_url",
        image_url: { url: `data:${img.mime};base64,${readFileSync(img.path).toString("base64")}` },
      })),
      { type: "text", text },
    ];
  } else {
    content = text;
  }

  const body = {
    model,
    messages: messages || [{ role: "user", content }],
    max_tokens: maxTokens,
  };
  if (thinkingDisabled) body.thinking = { type: "disabled" };

  let res;
  let attempts = 0;
  let lastError = "";
  while (attempts < 3) {
    try {
      res = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${API_KEY}` },
        body: JSON.stringify(body),
      });
      if (res.ok) break;
      lastError = await res.text();
      if (res.status !== 429 && res.status < 500 && res.status !== 504) {
        throw new Error(`Hetzner API ${res.status}: ${lastError.slice(0, 400)}`);
      }
    } catch (e) {
      if (e.message.startsWith("Hetzner API")) throw e;
      lastError = String(e);
    }
    attempts += 1;
    await new Promise((r) => setTimeout(r, 2500 * attempts));
  }
  if (!res || !res.ok) {
    throw new Error(`Hetzner API failed after retries: ${lastError.slice(0, 400)}`);
  }

  const json = await res.json();
  const msg = json?.choices?.[0]?.message || {};
  return {
    content: msg.content || "",
    reasoning: msg.reasoning || "",
    finish: json?.choices?.[0]?.finish_reason,
    usage: json?.usage,
  };
}
