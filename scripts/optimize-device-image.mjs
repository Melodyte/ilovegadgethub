import { mkdirSync } from "fs";
import path from "path";
import sharp from "sharp";

function parseArgs(argv) {
  const values = new Map();
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const [key, ...rest] = arg.slice(2).split("=");
    values.set(key, rest.join("="));
  }
  const input = values.get("input");
  const output = values.get("output");
  if (!input || !output) {
    throw new Error(
      "Usage: node scripts/optimize-device-image.mjs --input=<path> --output=<dir> [--scale=4] [--shadow] [--bg=#ffffff]",
    );
  }
  return {
    input: path.resolve(process.cwd(), input),
    outputDir: path.resolve(process.cwd(), output),
    scale: Number(values.get("scale") ?? "4"),
    withShadow: values.has("shadow"),
    bg: values.get("bg") ?? null,
  };
}

/**
 * Remove a light/white background: luminance flood-fill from borders + largest
 * foreground component + edge cleanup. Works for the site's near-white JPGs.
 */
async function removeLightBackground(buffer, tolerance = 30) {
  const base = sharp(buffer).ensureAlpha();
  const { data, info } = await base.raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  const lum = new Float32Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    lum[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }

  // Border luminance
  const samples = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1],
    [Math.floor(width / 2), 0], [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)], [width - 1, Math.floor(height / 2)]];
  let borderLum = 0;
  for (const [x, y] of samples) borderLum += lum[y * width + x];
  borderLum /= samples.length;
  const isBg = (p) => lum[p] >= borderLum - tolerance;

  const visited = new Uint8Array(width * height);
  const queue = [];
  const enqueue = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p] || !isBg(p)) return;
    visited[p] = 1;
    queue.push(p);
  };
  for (let x = 0; x < width; x++) { enqueue(x, 0); enqueue(x, height - 1); }
  for (let y = 0; y < height; y++) { enqueue(0, y); enqueue(width - 1, y); }
  while (queue.length) {
    const p = queue.pop();
    const x = p % width;
    const y = Math.floor(p / width);
    data[p * 4 + 3] = 0;
    enqueue(x + 1, y); enqueue(x - 1, y); enqueue(x, y + 1); enqueue(x, y - 1);
  }

  // Keep largest foreground component
  const fgVisited = new Uint8Array(width * height);
  let best = [];
  for (let start = 0; start < width * height; start++) {
    if (fgVisited[start] || data[start * 4 + 3] === 0) continue;
    const comp = [];
    const fq = [start];
    fgVisited[start] = 1;
    while (fq.length) {
      const p = fq.pop();
      comp.push(p);
      const x = p % width;
      const y = Math.floor(p / width);
      const nbs = [x + 1 < width ? p + 1 : -1, x > 0 ? p - 1 : -1, y + 1 < height ? p + width : -1, y > 0 ? p - width : -1];
      for (const n of nbs) {
        if (n < 0 || fgVisited[n] || data[n * 4 + 3] === 0) continue;
        fgVisited[n] = 1;
        fq.push(n);
      }
    }
    if (comp.length > best.length) best = comp;
  }
  const keep = new Set(best);
  for (let p = 0; p < width * height; p++) {
    if (data[p * 4 + 3] !== 0 && !keep.has(p)) data[p * 4 + 3] = 0;
  }

  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  mkdirSync(options.outputDir, { recursive: true });

  const src = sharp(options.input).toColorspace("srgb").ensureAlpha();
  const { data, info } = await src.raw().toBuffer({ resolveWithObject: true });

  // Upscale first with lanczos, then background removal runs at the larger size
  const upscaled = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize({ width: Math.round(info.width * options.scale), height: Math.round(info.height * options.scale), kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  const transparent = await removeLightBackground(upscaled);

  // Variant A: transparent, tight-trimmed (phone floats on site bg)
  const trimmed = await sharp(transparent).trim().png().toBuffer();
  const trimmedMeta = await sharp(trimmed).metadata();

  // Variant B: white background kept but trimmed tight (for white containers)
  const white = await sharp(transparent).flatten({ background: "#ffffff" }).trim().png().toBuffer();

  // Variant C (if --shadow): transparent + soft elliptical shadow (premium look)
  let shadowed = null;
  if (options.withShadow) {
    const canvasW = Math.round(trimmedMeta.width * 1.15);
    const canvasH = Math.round(trimmedMeta.height * 1.08);
    const ellipseW = Math.round(trimmedMeta.width * 1.2);
    const ellipseH = Math.round(trimmedMeta.height * 0.1);
    const cx = Math.round(canvasW / 2);
    const cy = Math.round(canvasH - trimmedMeta.height * 0.06);
    const svg = Buffer.from(
      `<svg width="${canvasW}" height="${canvasH}" xmlns="http://www.w3.org/2000/svg">` +
        `<ellipse cx="${cx}" cy="${cy}" rx="${ellipseW / 2}" ry="${ellipseH / 2}" fill="rgba(0,0,0,0.18)" filter="url(#b)"/>` +
        `<defs><filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="10"/></filter></defs></svg>`,
    );
    const shadowLayer = await sharp(svg).png().toBuffer();
    const phoneW = trimmedMeta.width;
    const phoneH = trimmedMeta.height;
    const left = Math.round((canvasW - phoneW) / 2);
    const top = Math.round(canvasH - phoneH);
    shadowed = await sharp({ create: { width: canvasW, height: canvasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([
        { input: shadowLayer, left: 0, top: 0 },
        { input: trimmed, left, top },
      ])
      .png()
      .toBuffer();
  }

  const base = path.basename(options.input).replace(/\.[^.]+$/, "");
  const outA = path.join(options.outputDir, `${base}-transparent.png`);
  const outB = path.join(options.outputDir, `${base}-white.png`);
  const outC = options.withShadow ? path.join(options.outputDir, `${base}-shadow.png`) : null;

  await sharp(trimmed).png({ compressionLevel: 9 }).toFile(outA);
  await sharp(white).png({ compressionLevel: 9 }).toFile(outB);
  if (outC) await sharp(shadowed).png({ compressionLevel: 9 }).toFile(outC);

  // Also render a "preview on cream card" so the user can see it blending
  const card = await sharp({
    create: { width: 420, height: 525, channels: 4, background: { r: 241, g: 236, b: 230, alpha: 1 } },
  })
    .composite([
      {
        input: await sharp(transparent).trim().resize({ height: 460, fit: "inside" }).png().toBuffer(),
        left: 20,
        top: 30,
      },
    ])
    .png()
    .toFile(path.join(options.outputDir, `${base}-on-cream-card.png`));

  console.log(
    JSON.stringify(
      {
        source: `${info.width}x${info.height}`,
        upscaledTo: `${Math.round(info.width * options.scale)}x${Math.round(info.height * options.scale)}`,
        transparentBox: `${trimmedMeta.width}x${trimmedMeta.height}`,
        outputs: { transparent: outA, white: outB, shadow: outC, onCreamCard: path.join(options.outputDir, `${base}-on-cream-card.png`) },
      },
      null,
      2,
    ),
  );
}

run().catch((e) => console.error(e)).finally(() => process.exit(0));
