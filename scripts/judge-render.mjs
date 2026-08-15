import { existsSync } from "fs";
import { hetznerChat } from "./hetzner-client.mjs";

function parseArgs(argv) {
  const values = new Map();
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const [key, ...rest] = arg.slice(2).split("=");
    values.set(key, rest.join("="));
  }
  return {
    render: values.get("render"),
    reference: values.get("reference"),
    model: values.get("model") || "Kimi-K2.7-Code",
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.render) {
    throw new Error("Usage: node scripts/judge-render.mjs --render=<png> [--reference=<jpg>] [--model=Kimi-K2.7-Code]");
  }
  if (!existsSync(args.render)) throw new Error(`render not found: ${args.render}`);

  const images = [{ path: args.render, mime: "image/png" }];
  let text = `Evaluate this smartphone product render critically (score 1-10):
1. Background: clean white? any halos, artifacts, dark fringes around the phone?
2. Phone edges: any clipped/eroded parts, rough masking?
3. Shadow: natural soft ground shadow, or hard/floating/unnatural?
4. Overall: does it look like a clean professional device render?
Give the score and top 3 issues, most impactful first. Be blunt.`;

  if (args.reference && existsSync(args.reference)) {
    images.unshift({ path: args.reference, mime: "image/jpeg" });
    text = `Two images. Image 1 = a GSMarena-style reference render (the target look). Image 2 = our pipeline output.
Compare them critically (score 1-10):
1. Background: does ours look clean and professional? Any leftover artifacts, halos, or dirt?
2. Shadow: natural soft drop shadow, or hard/floating/unnatural?
3. Phone edges: any rough edges, clipping, or cut-off parts?
4. Overall: would a user trust this as a product render?
Give the score and the top 3 things to fix, most impactful first. Be blunt.`;
  }

  const maxTokens = args.model.includes("Qwen") ? 3000 : 900;
  const result = await hetznerChat({ model: args.model, images, text, maxTokens });
  console.log(result.content.trim() || "(no content returned)");
}

main().catch((e) => console.error(e)).finally(() => process.exit(0));
