/**
 * Build the canonical plain-text representation of a device used to compute
 * its embedding. The embedding is only as good as this text, so we select
 * fields that actually differentiate devices (tier, chipset, form factor,
 * camera class, battery) and avoid ones that would blur clusters (marketing
 * adjectives, "Samsung ecosystem" boilerplate, etc.).
 *
 * Shape:
 *
 *   Brand Model.
 *   2026 flagship smartphone at $1199.
 *   6.9" AMOLED 120Hz. Snapdragon 8 Elite Gen 5. 12GB RAM. 5000mAh.
 *   Triple camera: 200MP main + 50MP ultrawide + 50MP telephoto. 40MP selfie.
 *   Features: S Pen, IP68, eSIM, 45W charging.
 *
 * Kept under ~1200 characters so we never hit Gemini's 8192-token input limit.
 */

type EmbeddingInput = {
  brandName: string;
  name: string;
  category: string;
  price: number | null;
  releaseDate: Date | null;
  announcedDate: Date | null;
  specialFeatures: string[];
  keyFacts?: {
    displaySizeIn: number | null;
    displayResolutionW?: number | null;
    displayResolutionH?: number | null;
    refreshRateHz?: number | null;
    chipset: string | null;
    ramOptionsGb?: unknown;
    storageOptionsGb?: unknown;
    batteryMah?: number | null;
    usbType?: string | null;
    jack35mm?: boolean | null;
    nfc?: boolean | null;
    esim?: boolean | null;
  } | null;
  fullSpecs?: unknown;
};

const CATEGORY_LABEL: Record<string, string> = {
  MOBILE_DEVICES: "smartphone",
  SMARTPHONE: "smartphone",
  TABLET: "tablet",
  SMARTWATCH: "smartwatch",
  LAPTOP: "laptop",
  EARBUDS: "earbuds",
  CAMERA: "camera",
  GAMING_CONSOLE: "gaming console",
  ACCESSORY: "accessory",
};

function tierForPrice(price: number | null, category: string): string | null {
  if (price == null) return null;
  if (category === "SMARTWATCH" || category === "EARBUDS") {
    if (price < 150) return "budget";
    if (price < 350) return "midrange";
    return "premium";
  }
  if (price < 200) return "entry-level";
  if (price < 500) return "midrange";
  if (price < 900) return "upper-midrange";
  if (price < 1400) return "flagship";
  return "ultra-premium";
}

function firstNumberArrayAsList(value: unknown): number[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  }
  return [];
}

function extractFromFullSpecs(fullSpecs: unknown, section: string, label: string): string | null {
  if (!fullSpecs || typeof fullSpecs !== "object") return null;
  const bag = fullSpecs as Record<string, unknown>;
  const sectionData = bag[section];
  if (!sectionData || typeof sectionData !== "object") return null;
  const rec = sectionData as Record<string, unknown>;
  const value = rec[label];
  if (value == null) return null;
  const text = String(value).replace(/\s+/g, " ").trim();
  return text || null;
}

export function buildDeviceEmbeddingText(device: EmbeddingInput): string {
  const parts: string[] = [];
  const displayName = device.name.toLowerCase().startsWith(device.brandName.toLowerCase())
    ? device.name
    : `${device.brandName} ${device.name}`;
  parts.push(`${displayName}.`);

  const categoryLabel = CATEGORY_LABEL[device.category] || device.category.toLowerCase();
  const tier = tierForPrice(device.price, device.category);
  const year = (device.releaseDate || device.announcedDate)?.getUTCFullYear();
  const yearPart = year ? `${year} ` : "";
  const tierPart = tier ? `${tier} ` : "";
  const pricePart = device.price ? ` at $${device.price}` : "";
  parts.push(`${yearPart}${tierPart}${categoryLabel}${pricePart}.`);

  const facts = device.keyFacts;
  if (facts) {
    const specs: string[] = [];

    // Display
    if (facts.displaySizeIn) {
      const displayPieces = [`${facts.displaySizeIn}" display`];
      if (facts.refreshRateHz) displayPieces.push(`${facts.refreshRateHz}Hz`);
      if (facts.displayResolutionW && facts.displayResolutionH) {
        displayPieces.push(`${facts.displayResolutionW}x${facts.displayResolutionH}`);
      }
      specs.push(displayPieces.join(" "));
    }

    // Chipset + RAM
    if (facts.chipset) specs.push(facts.chipset);
    const ram = firstNumberArrayAsList(facts.ramOptionsGb);
    if (ram.length) specs.push(`${Math.max(...ram)}GB RAM`);
    const storage = firstNumberArrayAsList(facts.storageOptionsGb);
    if (storage.length) specs.push(`${Math.max(...storage)}GB storage`);

    // Battery
    if (facts.batteryMah) specs.push(`${facts.batteryMah}mAh battery`);

    // Connectivity traits that matter to buyers
    const traits: string[] = [];
    if (facts.nfc) traits.push("NFC");
    if (facts.esim) traits.push("eSIM");
    if (facts.jack35mm) traits.push("3.5mm jack");
    else if (facts.jack35mm === false) traits.push("no headphone jack");
    if (facts.usbType) traits.push(facts.usbType);

    if (specs.length) parts.push(`${specs.join(". ")}.`);
    if (traits.length) parts.push(`Connectivity: ${traits.join(", ")}.`);
  }

  // Camera summary pulled from the Main Camera section when available
  const mainCamera = extractFromFullSpecs(device.fullSpecs, "Main Camera", "Modules") ||
    extractFromFullSpecs(device.fullSpecs, "Main Camera", "Camera") ||
    extractFromFullSpecs(device.fullSpecs, "Camera", "Main camera");
  if (mainCamera) parts.push(`Main camera: ${mainCamera.slice(0, 180)}.`);

  const selfieCamera = extractFromFullSpecs(device.fullSpecs, "Selfie camera", "Modules") ||
    extractFromFullSpecs(device.fullSpecs, "Selfie camera", "Camera");
  if (selfieCamera) parts.push(`Selfie: ${selfieCamera.slice(0, 100)}.`);

  // Curated specialFeatures (drop marketing boilerplate)
  const BANNED = new Set([
    "samsung ecosystem",
    "wide portfolio",
    "strong regional coverage",
    "apple ecosystem",
  ]);
  const features = (device.specialFeatures || [])
    .map((f) => f.trim())
    .filter((f) => f && !BANNED.has(f.toLowerCase()))
    .slice(0, 8);
  if (features.length) parts.push(`Features: ${features.join(", ")}.`);

  const joined = parts.join(" ").replace(/\s+/g, " ").trim();
  return joined.slice(0, 1200);
}
