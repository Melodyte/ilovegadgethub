import { mkdir, stat, writeFile } from "fs/promises";
import path from "path";

type ImageSource = {
  slug: string;
  output: string;
  sourceUrl: string;
  sourcePage: string;
};

const samsungImageSources: ImageSource[] = [
  {
    slug: "samsung-galaxy-s24-ultra",
    output: "s24-ultra.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/SAMSUNG%20Galaxy%20S24%20Ultra.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:SAMSUNG_Galaxy_S24_Ultra.jpg",
  },
  {
    slug: "samsung-galaxy-s24-plus",
    output: "s24-plus.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20S24%2B.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_S24%2B.jpg",
  },
  {
    slug: "samsung-galaxy-s24",
    output: "s24.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20S24.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_S24.jpg",
  },
  {
    slug: "samsung-galaxy-z-fold6",
    output: "z-fold6.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20Z%20Fold%206%202024.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Z_Fold_6_2024.jpg",
  },
  {
    slug: "samsung-galaxy-z-flip6",
    output: "z-flip6.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20Z%20Flip%206%202024.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Z_Flip_6_2024.jpg",
  },
  {
    slug: "samsung-galaxy-s23-ultra",
    output: "s23-ultra.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20S23%20Ultra.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_S23_Ultra.jpg",
  },
  {
    slug: "samsung-galaxy-s23-plus",
    output: "s23-plus.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Galaxy%20s23%2B.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Galaxy_s23%2B.jpg",
  },
  {
    slug: "samsung-galaxy-s23",
    output: "s23.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Back%20of%20the%20Samsung%20Galaxy%20S23.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Back_of_the_Samsung_Galaxy_S23.jpg",
  },
  {
    slug: "samsung-galaxy-a55",
    output: "a55.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20A55%205G%202024%20%282%29.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_A55_5G_2024_%282%29.jpg",
  },
  {
    slug: "samsung-galaxy-a35",
    output: "a35.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20A35%205G%202024%20%282%29.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_A35_5G_2024_%282%29.jpg",
  },
  {
    slug: "samsung-galaxy-a15-5g",
    output: "a15-5g.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Samsung%20Galaxy%20A15%205G%202024.jpg?width=1600",
    sourcePage: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_A15_5G_2024.jpg",
  },
];

async function downloadImage(source: ImageSource) {
  const outputDir = path.resolve(process.cwd(), "public", "images", "devices", "samsung");
  const outputPath = path.join(outputDir, source.output);
  await mkdir(outputDir, { recursive: true });

  try {
    await stat(outputPath);
    console.log(`Skipped ${source.output} (already exists)`);
    return;
  } catch {
    // Continue with download.
  }

  let attempt = 0;
  while (attempt < 4) {
    attempt += 1;
    const response = await fetch(source.sourceUrl, {
      headers: {
        "User-Agent": "ilovegadgethub-image-sync/1.0",
      },
      redirect: "follow",
    });

    if (response.ok) {
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      await writeFile(outputPath, buffer);
      console.log(`Saved ${source.output} <- ${source.sourcePage}`);
      return;
    }

    if (response.status === 429 && attempt < 4) {
      const retryAfter = Number(response.headers.get("retry-after") ?? "8");
      const waitMs = Number.isFinite(retryAfter) ? Math.min(retryAfter * 1000, 20000) : 8000;
      console.log(`Rate limited while downloading ${source.output}. Waiting ${Math.round(waitMs / 1000)}s before retry ${attempt + 1}.`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    throw new Error(`Failed to download ${source.slug}: ${response.status} ${response.statusText}`);
  }

  throw new Error(`Failed to download ${source.slug}: exceeded retry budget`);
}

async function run() {
  const failures: string[] = [];
  for (const source of samsungImageSources) {
    try {
      await downloadImage(source);
    } catch (error) {
      failures.push(`${source.output}: ${error instanceof Error ? error.message : String(error)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }

  if (failures.length > 0) {
    console.error("Completed with some failures:");
    for (const failure of failures) {
      console.error(`- ${failure}`);
    }
    process.exit(1);
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
