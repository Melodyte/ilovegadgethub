import sharp from "sharp";
import path from "path";

function isBackgroundPixel(data: Buffer, index: number): boolean {
  const r = data[index];
  const g = data[index + 1];
  const b = data[index + 2];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const nearWhite = r >= 232 && g >= 232 && b >= 232;
  const lowSaturation = max - min <= 24;
  return nearWhite && lowSaturation;
}

function isWhiteMattePixel(data: Buffer, index: number): boolean {
  const r = data[index];
  const g = data[index + 1];
  const b = data[index + 2];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return r >= 238 && g >= 238 && b >= 238 && max - min <= 18;
}

function parseStringArg(key: string): string | null {
  const prefix = `--${key}=`;
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith(prefix)) return arg.slice(prefix.length);
  }
  return null;
}

async function removeWhiteBackground(input: string, output: string) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const visited = new Uint8Array(width * height);
  const queue: number[] = [];

  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const pixelIndex = y * width + x;
    if (visited[pixelIndex]) return;
    const rgbaIndex = pixelIndex * 4;
    if (!isBackgroundPixel(data, rgbaIndex)) return;
    visited[pixelIndex] = 1;
    queue.push(pixelIndex);
  };

  for (let x = 0; x < width; x += 1) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y);
    push(width - 1, y);
  }

  while (queue.length > 0) {
    const pixelIndex = queue.shift()!;
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);
    const rgbaIndex = pixelIndex * 4;
    data[rgbaIndex + 3] = 0;

    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }

  for (let pixelIndex = 0; pixelIndex < width * height; pixelIndex += 1) {
    const rgbaIndex = pixelIndex * 4;
    if (isWhiteMattePixel(data, rgbaIndex)) {
      data[rgbaIndex + 3] = 0;
    }
  }

  await sharp(data, { raw: info }).png().toFile(output);

  return {
    input,
    output,
    width: info.width,
    height: info.height,
  };
}

async function main() {
  const inputArg = parseStringArg("input");
  const outputArg = parseStringArg("output");
  const input = inputArg
    ? path.resolve(process.cwd(), inputArg)
    : path.resolve(process.cwd(), "public/images/devices/vivo/vivo-y600-pro-14634.jpg");
  const output = outputArg
    ? path.resolve(process.cwd(), outputArg)
    : path.resolve(process.cwd(), "public/images/devices/vivo/vivo-y600-pro-14634-clean.png");

  const result = await removeWhiteBackground(input, output);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
