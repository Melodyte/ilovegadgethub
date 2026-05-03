import { mkdir, writeFile } from "fs/promises";
import path from "path";

type Options = {
  pageUrl: string;
  output: string;
};

function parseArgs(argv: string[]): Options {
  const values = new Map<string, string>();
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const [key, ...rest] = arg.slice(2).split("=");
    values.set(key, rest.join("="));
  }

  const pageUrl = values.get("page-url");
  const output = values.get("output");

  if (!pageUrl || !output) {
    throw new Error("Usage: tsx scripts/download-gsmarena-image.ts --page-url=<gsmarena-page> --output=<relative-output-path>");
  }

  return { pageUrl, output };
}

function normalizeImageUrl(rawUrl: string) {
  if (rawUrl.startsWith("//")) {
    return `https:${rawUrl}`;
  }
  if (rawUrl.startsWith("/")) {
    return `https://www.gsmarena.com${rawUrl}`;
  }
  return rawUrl;
}

function extractPicturesPageUrl(html: string, pageUrl: string) {
  const picturesLinkMatch = html.match(/href=([^\s>]+-pictures-\d+\.php)/i);
  if (picturesLinkMatch?.[1]) {
    return new URL(picturesLinkMatch[1].replace(/^["']|["']$/g, ""), pageUrl).toString();
  }

  if (pageUrl.includes("-pictures-")) {
    return pageUrl;
  }

  return pageUrl.replace(/-(\d+)\.php$/, "-pictures-$1.php");
}

function extractGalleryImageUrl(html: string) {
  const galleryMatch = html.match(/src="(https?:\/\/fdn2?\.gsmarena\.com\/vv\/pics\/[^"]+)"/i);
  if (galleryMatch?.[1]) {
    return normalizeImageUrl(galleryMatch[1]);
  }

  return null;
}

function extractFallbackImageUrl(html: string) {
  const historyMatch = html.match(/HISTORY_ITEM_IMAGE\s*=\s*"([^"]+)"/);
  if (historyMatch?.[1]) {
    return normalizeImageUrl(historyMatch[1]);
  }

  const mainPhotoMatch = html.match(/<div class="specs-photo-main">[\s\S]*?<img[^>]+src=([^\s>]+)[\s\S]*?<\/div>/i);
  if (mainPhotoMatch?.[1]) {
    return normalizeImageUrl(mainPhotoMatch[1].replace(/^["']|["']$/g, ""));
  }

  return null;
}

async function fetchHtml(url: string) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "ilovegadgethub-gsmarena-image-fetcher/1.0",
    },
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch GSMArena page: ${response.status} ${response.statusText}`);
  }

  return response.text();
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  const html = await fetchHtml(options.pageUrl);
  const picturesPageUrl = extractPicturesPageUrl(html, options.pageUrl);

  let imageUrl: string | null = null;
  try {
    const picturesHtml = await fetchHtml(picturesPageUrl);
    imageUrl = extractGalleryImageUrl(picturesHtml);
  } catch {
    imageUrl = null;
  }

  if (!imageUrl) {
    imageUrl = extractFallbackImageUrl(html);
  }

  if (!imageUrl) {
    throw new Error("Could not locate a usable GSMArena image URL");
  }

  const imageResponse = await fetch(imageUrl, {
    headers: {
      "User-Agent": "ilovegadgethub-gsmarena-image-fetcher/1.0",
      Referer: "https://www.gsmarena.com/",
    },
    redirect: "follow",
  });

  if (!imageResponse.ok) {
    throw new Error(`Failed to fetch image: ${imageResponse.status} ${imageResponse.statusText}`);
  }

  const arrayBuffer = await imageResponse.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const outputPath = path.resolve(process.cwd(), options.output);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, buffer);

  console.log(`Saved ${options.output}`);
  console.log(`Source page: ${options.pageUrl}`);
  console.log(`Pictures page: ${picturesPageUrl}`);
  console.log(`Image URL: ${imageUrl}`);
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
