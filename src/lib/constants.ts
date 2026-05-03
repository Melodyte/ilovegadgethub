export const APP_NAME = "ilovegadgethub";

function getSafeBaseUrl(): string {
  const candidate = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!candidate) return "https://ilovegadgethub.vercel.app";

  try {
    return new URL(candidate).toString().replace(/\/$/, "");
  } catch {
    return "https://ilovegadgethub.vercel.app";
  }
}

export const BASE_URL = getSafeBaseUrl();

export const CATEGORY_LABELS = {
  SMARTPHONE: "Phones",
  TABLET: "Tablets",
  SMARTWATCH: "Smartwatches",
  LAPTOP: "Laptops",
  EARBUDS: "Earbuds",
  CAMERA: "Cameras",
  GAMING_CONSOLE: "Gaming Consoles",
  ACCESSORY: "Accessories",
};

