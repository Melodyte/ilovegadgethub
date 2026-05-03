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
  const width = Number(values.get("width") ?? "720");

  if (!input || !output) {
    throw new Error("Usage: node scripts/style-device-thumbnail.mjs --input=<input> --output=<output> [--width=720]");
  }

  return { input, output, width };
}

function isStrongBackground(r, g, b) {
  return r >= 242 && g >= 242 && b >= 242 && Math.max(r, g, b) - Math.min(r, g, b) <= 18;
}

function isSoftBackground(r, g, b) {
  return r >= 226 && g >= 226 && b >= 226 && Math.max(r, g, b) - Math.min(r, g, b) <= 28;
}

function indexFor(x, y, width) {
  return (y * width + x) * 4;
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  const inputPath = path.resolve(process.cwd(), options.input);
  const outputPath = path.resolve(process.cwd(), options.output);

  const base = sharp(inputPath).ensureAlpha();
  const { data, info } = await base.raw().toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const visited = new Uint8Array(width * height);
  const queue = [];

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pixelIndex = y * width + x;
    if (visited[pixelIndex]) return;

    const i = indexFor(x, y, width);
    if (!isStrongBackground(data[i], data[i + 1], data[i + 2])) return;

    visited[pixelIndex] = 1;
    queue.push([x, y]);
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }

  for (let y = 0; y < height; y += 1) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (queue.length) {
    const [x, y] = queue.shift();
    const i = indexFor(x, y, width);
    data[i + 3] = 0;

    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = indexFor(x, y, width);
      if (!isSoftBackground(data[i], data[i + 1], data[i + 2])) continue;
      if (data[i + 3] === 0) continue;

      let touchesTransparent = false;
      for (let oy = -1; oy <= 1 && !touchesTransparent; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const n = indexFor(x + ox, y + oy, width);
          if (data[n + 3] === 0) {
            touchesTransparent = true;
            break;
          }
        }
      }

      if (touchesTransparent) {
        data[i + 3] = 0;
      }
    }
  }

  await sharp(data, {
    raw: {
      width,
      height,
      channels: 4,
    },
  })
    .trim()
    .resize({
      width: options.width,
      fit: "inside",
      kernel: sharp.kernel.lanczos3,
    })
    .normalise()
    .modulate({ brightness: 1.01, saturation: 1.03 })
    .sharpen({ sigma: 1.2, flat: 1.2, jagged: 2.5 })
    .png({ compressionLevel: 9 })
    .toFile(outputPath);

  console.log(`Styled thumbnail saved to ${options.output}`);
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
