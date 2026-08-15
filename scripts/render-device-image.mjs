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
  const num = (key, fallback) => {
    const v = values.get(key);
    return v === undefined ? fallback : Number(v);
  };

  const input = values.get("input");
  const output = values.get("output");
  if (!input || !output) {
    throw new Error(
      "Usage: node scripts/render-device-image.mjs --input=<path> --output=<path> [--canvas-width=900 --canvas-height=1125 --bg=#ffffff --fill-ratio=0.9 --shadow-blur=28 --shadow-offset-x=14 --shadow-offset-y=18 --shadow-opacity=0.28 --tolerance=40]",
    );
  }

  return {
    input: path.resolve(process.cwd(), input),
    output: path.resolve(process.cwd(), output),
    canvasWidth: num("canvas-width", 900),
    canvasHeight: num("canvas-height", 1125),
    bg: values.get("bg") ?? "#ffffff",
    fillRatio: num("fill-ratio", 0.9),
    shadowBlur: num("shadow-blur", 18),
    shadowOffsetX: num("shadow-offset-x", 0),
    shadowOffsetY: num("shadow-offset-y", 10),
    shadowOpacity: num("shadow-opacity", 0.16),
    tolerance: num("tolerance", 40),
  };
}

function hexToRgb(hex) {
  const cleaned = hex.replace("#", "");
  const full = cleaned.length === 3 ? cleaned.split("").map((c) => c + c).join("") : cleaned;
  const int = parseInt(full, 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

function idx(x, y, width) {
  return (y * width + x) * 4;
}

/**
 * Background removal.
 * Strategy: decide whether the border is LIGHT (white product-shot bg) or DARK,
 * then classify background by luminance relative to the border's luminance, flood-fill
 * from the borders for connectivity, and keep only the largest connected foreground blob.
 * This handles gradient/reflection backgrounds far better than RGB-distance flood fill.
 */
async function removeBackground(buffer, tolerance) {
  const base = sharp(buffer).ensureAlpha();
  const { data, info } = await base.raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  const lum = new Float32Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    lum[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }

  // Border luminance (average of corners + edge midpoints)
  const samples = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];
  let borderLum = 0;
  for (const [x, y] of samples) {
    borderLum += lum[y * width + x];
  }
  borderLum /= samples.length;

  // Classify: background is opposite the object. If border is bright -> bg is bright; if dark -> bg is dark.
  const bgIsBright = borderLum > 128;

  // Threshold: how far from border luminance a pixel may be and still count as background.
  // Bright backgrounds need a TIGHT threshold (a light phone body sits close to white);
  // dark backgrounds need a looser one (gradients/reflections are common).
  const lumTolerance = bgIsBright ? tolerance * 0.55 : tolerance * 1.6;
  const isBg = (p) =>
    bgIsBright ? lum[p] >= borderLum - lumTolerance : lum[p] <= borderLum + lumTolerance;

  const visited = new Uint8Array(width * height);
  const queue = [];

  const enqueue = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const pixelIndex = y * width + x;
    if (visited[pixelIndex]) return;
    if (!isBg(pixelIndex)) return;
    visited[pixelIndex] = 1;
    queue.push(pixelIndex);
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (queue.length) {
    const pixelIndex = queue.pop();
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);
    const i = pixelIndex * 4;
    data[i + 3] = 0;
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  // Keep only the largest connected foreground component (drops stray noise/reflections)
  const fgVisited = new Uint8Array(width * height);
  let best = [];
  for (let start = 0; start < width * height; start++) {
    if (fgVisited[start] || data[start * 4 + 3] === 0) continue;
    // BFS over foreground
    const comp = [];
    const fq = [start];
    fgVisited[start] = 1;
    while (fq.length) {
      const p = fq.pop();
      comp.push(p);
      const x = p % width;
      const y = Math.floor(p / width);
      const neighbors = [
        x + 1 < width ? p + 1 : -1,
        x > 0 ? p - 1 : -1,
        y + 1 < height ? p + width : -1,
        y > 0 ? p - width : -1,
      ];
      for (const n of neighbors) {
        if (n < 0 || fgVisited[n] || data[n * 4 + 3] === 0) continue;
        fgVisited[n] = 1;
        fq.push(n);
      }
    }
    if (comp.length > best.length) best = comp;
  }

  const keep = new Set(best);
  for (let p = 0; p < width * height; p++) {
    if (data[p * 4 + 3] !== 0 && !keep.has(p)) {
      data[p * 4 + 3] = 0;
    }
  }

  const buf = await sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return { buf, width, height };
}

/**
 * Clean cutout edges: hard-threshold the alpha to drop semi-transparent fringe,
 * then blur the alpha channel slightly for anti-aliasing. Returns an RGBA PNG.
 */
async function cleanEdges(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  // Hard threshold to drop semi-transparent fringe
  for (let p = 0; p < width * height; p++) {
    const a = data[p * 4 + 3];
    data[p * 4 + 3] = a < 110 ? 0 : 255;
  }

  // Erode the mask by 1px: drop pixels that touch a transparent neighbor.
  // This removes the contaminated outer rim (dark source bg colors bleeding in).
  const erodePass = (src) => {
    const out = Buffer.from(src);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const p = y * width + x;
        if (src[p * 4 + 3] === 0) continue;
        const neighbors = [
          (y - 1) * width + x,
          (y + 1) * width + x,
          y * width + x - 1,
          y * width + x + 1,
          (y - 1) * width + x - 1,
          (y - 1) * width + x + 1,
          (y + 1) * width + x - 1,
          (y + 1) * width + x + 1,
        ];
        if (neighbors.some((n) => src[n * 4 + 3] === 0)) {
          out[p * 4 + 3] = 0;
        }
      }
    }
    return out;
  };
  const eroded = erodePass(data);

  return sharp(eroded, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

async function run() {
  const options = parseArgs(process.argv.slice(2));

  // Normalize to RGBA sRGB first (handles grayscale/CMYK inputs)
  const source = sharp(options.input).toColorspace("srgb").ensureAlpha();
  const { data, info } = await source.raw().toBuffer({ resolveWithObject: true });
  console.log("loaded:", options.input, info.width, "x", info.height, "channels:", info.channels);

  // Resize down if huge, to keep flood fill fast; always re-encode to PNG first
  let workingW = info.width;
  let workingH = info.height;
  const MAX_EDGE = 1600;
  const scale = Math.max(workingW, workingH) > MAX_EDGE ? MAX_EDGE / Math.max(workingW, workingH) : 1;
  const resized = await sharp(data, { raw: { width: workingW, height: workingH, channels: 4 } })
    .resize({ width: Math.round(workingW * scale), height: Math.round(workingH * scale), fit: "inside" })
    .png()
    .toBuffer();
  const meta = await sharp(resized).metadata();
  workingW = meta.width;
  workingH = meta.height;
  const working = resized;

  console.log("working size:", workingW, workingH);
  const { buf: cutoutBuf } = await removeBackground(working, options.tolerance);
  console.log("background removed ok");
  const cleanedBuf = await cleanEdges(cutoutBuf);
  console.log("edges cleaned");

  // Trim transparent edges and get the phone's bounding box
  const trimmed = await sharp(cleanedBuf).trim().png().toBuffer();
  const trimmedMeta = await sharp(trimmed).metadata();
  const tw = trimmedMeta.width;
  const th = trimmedMeta.height;
  console.log("trimmed box:", tw, "x", th);

  // Scale phone to fill target ratio of canvas height
  const targetHeight = Math.round(options.canvasHeight * options.fillRatio);
  const scaled = await sharp(trimmed)
    .resize({ height: targetHeight, fit: "inside", kernel: sharp.kernel.lanczos3 })
    .normalise()
    .modulate({ brightness: 1.06, saturation: 1.08 })
    .sharpen({ sigma: 0.9 })
    .png()
    .toBuffer();
  const scaledMeta = await sharp(scaled).metadata();
  const sw = scaledMeta.width;
  const sh = scaledMeta.height;

  // Position: centered horizontally, vertically centered with slight upward bias
  const left = Math.max(0, Math.round((options.canvasWidth - sw) / 2));
  const top = Math.max(0, Math.round((options.canvasHeight - sh) / 2) - Math.round(options.canvasHeight * 0.015));

  const bgRgb = options.bg === "transparent" ? { r: 0, g: 0, b: 0, alpha: 0 } : { ...hexToRgb(options.bg), alpha: 1 };

  // Soft elliptical ground shadow (the standard e-commerce look): an ellipse centered
  // under the phone's base, wider than the phone, gently blurred, low opacity.
  const ellipseW = Math.round(sw * 1.25);
  const ellipseH = Math.round(sh * 0.1);
  const ellipseLeft = Math.round(left + sw / 2 - ellipseW / 2 + options.shadowOffsetX);
  const ellipseTop = Math.round(top + sh - ellipseH * 0.35 + options.shadowOffsetY);
  const shadowSvg = Buffer.from(
    `<svg width="${options.canvasWidth}" height="${options.canvasHeight}" xmlns="http://www.w3.org/2000/svg">` +
      `<ellipse cx="${ellipseLeft + ellipseW / 2}" cy="${ellipseTop + ellipseH / 2}" rx="${ellipseW / 2}" ry="${ellipseH / 2}" ` +
      `fill="rgba(0,0,0,${options.shadowOpacity})" filter="url(#b)"/>` +
      `<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%">` +
      `<feGaussianBlur stdDeviation="${Math.max(6, options.shadowBlur * 0.45)}"/>` +
      `</filter></defs></svg>`,
  );
  const shadowLayer = await sharp(shadowSvg).png().toBuffer();

  // Compose: background -> shadow -> phone
  mkdirSync(path.dirname(options.output), { recursive: true });
  await sharp({
    create: {
      width: options.canvasWidth,
      height: options.canvasHeight,
      channels: 4,
      background: bgRgb,
    },
  })
    .composite([
      { input: shadowLayer, left: 0, top: 0 },
      { input: scaled, left, top },
    ])
    .png({ compressionLevel: 9 })
    .toFile(options.output);

  console.log(
    JSON.stringify(
      {
        output: options.output,
        source: options.input,
        sourceSize: `${workingW}x${workingH}`,
        phoneBoxAfterTrim: `${tw}x${th}`,
        phoneScaled: `${sw}x${sh}`,
        position: { left, top },
        canvas: `${options.canvasWidth}x${options.canvasHeight}`,
      },
      null,
      2,
    ),
  );
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
