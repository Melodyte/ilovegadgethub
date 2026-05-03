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
  const front = values.get("front");
  const back = values.get("back");
  const canvasWidth = Number(values.get("canvas-width") ?? "900");
  const canvasHeight = Number(values.get("canvas-height") ?? "1200");
  const frontHeight = Number(values.get("front-height") ?? "1040");
  const backHeight = Number(values.get("back-height") ?? "980");
  const frontLeft = Number(values.get("front-left") ?? "260");
  const frontTop = Number(values.get("front-top") ?? "-1");
  const backLeft = Number(values.get("back-left") ?? "22");
  const backTop = Number(values.get("back-top") ?? "-1");

  if (!input || !output || !front || !back) {
    throw new Error(
      "Usage: node scripts/compose-device-render.mjs --input=<source> --output=<png> --front=x,y,w,h --back=x,y,w,h [--front-height=1040 --back-height=980 --front-left=260 --back-left=22]",
    );
  }

  const parseRect = (value) => {
    const [left, top, width, height] = value.split(",").map((part) => Number(part.trim()));
    if ([left, top, width, height].some((part) => !Number.isFinite(part))) {
      throw new Error(`Invalid rect: ${value}`);
    }

    return { left, top, width, height };
  };

  return {
    input,
    output,
    front: parseRect(front),
    back: parseRect(back),
    canvasWidth,
    canvasHeight,
    frontHeight,
    backHeight,
    frontLeft,
    frontTop,
    backLeft,
    backTop,
  };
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

async function stripBackground(buffer) {
  const base = sharp(buffer).ensureAlpha();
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

  return sharp(data, {
    raw: {
      width,
      height,
      channels: 4,
    },
  })
    .trim()
    .png()
    .toBuffer();
}

async function makePiece(inputPath, rect) {
  const extracted = await sharp(inputPath).extract(rect).toBuffer();
  const stripped = await stripBackground(extracted);

  return stripped;
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  const inputPath = path.resolve(process.cwd(), options.input);
  const outputPath = path.resolve(process.cwd(), options.output);

  const front = await makePiece(inputPath, options.front);
  const back = await makePiece(inputPath, options.back);

  const frontMeta = await sharp(front).metadata();
  const backMeta = await sharp(back).metadata();

  const canvasWidth = options.canvasWidth;
  const canvasHeight = options.canvasHeight;

  const frontResized = await sharp(front)
    .resize({
      height: options.frontHeight,
      fit: "inside",
      kernel: sharp.kernel.lanczos3,
    })
    .normalise()
    .modulate({ brightness: 1.01, saturation: 1.02 })
    .sharpen({ sigma: 1.2, flat: 1.2, jagged: 2.4 })
    .png()
    .toBuffer();

  const backResized = await sharp(back)
    .resize({
      height: options.backHeight,
      fit: "inside",
      kernel: sharp.kernel.lanczos3,
    })
    .normalise()
    .modulate({ brightness: 1.01, saturation: 1.02 })
    .sharpen({ sigma: 1.2, flat: 1.2, jagged: 2.4 })
    .png()
    .toBuffer();

  const frontSize = await sharp(frontResized).metadata();
  const backSize = await sharp(backResized).metadata();

  const frontLeft = options.frontLeft;
  const frontTop =
    options.frontTop >= 0 ? options.frontTop : Math.max(0, canvasHeight - (frontSize.height ?? 0) - 44);
  const backLeft = options.backLeft;
  const backTop =
    options.backTop >= 0 ? options.backTop : Math.max(0, canvasHeight - (backSize.height ?? 0) - 68);

  await sharp({
    create: {
      width: canvasWidth,
      height: canvasHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: backResized, left: backLeft, top: backTop },
      { input: frontResized, left: frontLeft, top: frontTop },
    ])
    .png({ compressionLevel: 9 })
    .toFile(outputPath);

  console.log(
    JSON.stringify(
      {
        output: options.output,
        source: options.input,
        frontRect: options.front,
        backRect: options.back,
        frontSource: { width: frontMeta.width, height: frontMeta.height },
        backSource: { width: backMeta.width, height: backMeta.height },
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
