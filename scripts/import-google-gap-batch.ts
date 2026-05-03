import { existsSync, readFileSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { Status } from "@prisma/client";

type DeviceSeed = {
  name: string;
  slug: string;
  category: "SMARTPHONE" | "TABLET";
  image: string;
  price: number;
  announcedDate: string;
  releaseDate: string;
  fullSpecs: Record<string, Record<string, string>>;
  specialFeatures: string[];
};

type PhoneSpecs = {
  dimensions: string;
  weight: string;
  displayType: string;
  displaySize: string;
  resolution: string;
  chipset: string;
  memory: string;
  mainCamera: string;
  selfieCamera: string;
  battery: string;
  charging: string;
  colors: string;
};

type TabletSpecs = {
  dimensions: string;
  weight: string;
  displayType: string;
  displaySize: string;
  resolution: string;
  chipset: string;
  memory: string;
  mainCamera: string;
  selfieCamera: string;
  battery: string;
  charging: string;
  colors: string;
};

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim().replace(/^"|"$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

function withFullSections(input: Record<string, Record<string, string>>) {
  const sections = [
    "Network",
    "Launch",
    "Body",
    "Display",
    "Platform",
    "Memory",
    "Main Camera",
    "Selfie camera",
    "Sound",
    "Comms",
    "Features",
    "Battery",
    "Misc",
    "Tests",
  ];

  const result: Record<string, Record<string, string>> = {};
  for (const section of sections) result[section] = input[section] || {};
  for (const [k, v] of Object.entries(input)) if (!result[k]) result[k] = v;
  return result;
}

function createGooglePhoneSeed(name: string, slug: string, price: number, announcedDate: string, releaseDate: string, specs: PhoneSpecs, features: string[]): DeviceSeed {
  return {
    name,
    slug,
    category: "SMARTPHONE",
    image: "/images/devices/google/phone.svg",
    price,
    announcedDate,
    releaseDate,
    specialFeatures: features,
    fullSpecs: withFullSections({
      Network: { Technology: "GSM / HSPA / LTE / 5G" },
      Launch: { Announced: announcedDate.replace(/-/g, ", "), Status: `Available. Released ${releaseDate.replace(/-/g, ", ")}` },
      Body: { Dimensions: specs.dimensions, Weight: specs.weight, SIM: "Nano-SIM + eSIM" },
      Display: { Type: specs.displayType, Size: specs.displaySize, Resolution: specs.resolution },
      Platform: { OS: "Android", Chipset: specs.chipset },
      Memory: { Internal: specs.memory },
      "Main Camera": { Setup: specs.mainCamera },
      "Selfie camera": { Setup: specs.selfieCamera },
      Sound: { Loudspeaker: "Yes", "3.5mm jack": "No" },
      Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", USB: "USB Type-C" },
      Features: { Sensors: "Fingerprint, accelerometer, gyro, proximity, compass" },
      Battery: { Type: specs.battery, Charging: specs.charging },
      Misc: { Colors: specs.colors },
      Tests: { Performance: "Strong Android performance", Display: "High-quality OLED panel", Battery: "Solid day-to-day battery life" },
    }),
  };
}

function createGoogleTabletSeed(name: string, slug: string, price: number, announcedDate: string, releaseDate: string, specs: TabletSpecs, features: string[]): DeviceSeed {
  return {
    name,
    slug,
    category: "TABLET",
    image: "/images/devices/google/tablet.svg",
    price,
    announcedDate,
    releaseDate,
    specialFeatures: features,
    fullSpecs: withFullSections({
      Network: { Technology: "Wi-Fi / optional cellular" },
      Launch: { Announced: announcedDate.replace(/-/g, ", "), Status: `Available. Released ${releaseDate.replace(/-/g, ", ")}` },
      Body: { Dimensions: specs.dimensions, Weight: specs.weight },
      Display: { Type: specs.displayType, Size: specs.displaySize, Resolution: specs.resolution },
      Platform: { OS: "Android", Chipset: specs.chipset },
      Memory: { Internal: specs.memory },
      "Main Camera": { Setup: specs.mainCamera },
      "Selfie camera": { Setup: specs.selfieCamera },
      Sound: { Loudspeaker: "Yes" },
      Comms: { WLAN: "Wi-Fi", Bluetooth: "Yes", USB: "USB Type-C" },
      Features: { Sensors: "Accelerometer, gyro, compass" },
      Battery: { Type: specs.battery, Charging: specs.charging },
      Misc: { Colors: specs.colors },
      Tests: { Performance: "Smooth Android tablet experience", Display: "Crisp large-screen panel", Battery: "All-day use" },
    }),
  };
}

const devices: DeviceSeed[] = [
  createGooglePhoneSeed("Google Pixel 9 Pro XL", "google-pixel-9-pro-xl", 1099, "2024-08-13", "2024-08-22", { dimensions: "162.8 x 76.6 x 8.5 mm", weight: "221 g", displayType: "LTPO OLED, 120Hz", displaySize: "6.8 inches", resolution: "1344 x 2992 pixels", chipset: "Google Tensor G4", memory: "128GB 16GB RAM, 256GB 16GB RAM, 512GB 16GB RAM", mainCamera: "50 MP + 48 MP + 48 MP", selfieCamera: "42 MP", battery: "Li-Ion 5060 mAh", charging: "37W wired, wireless", colors: "Obsidian, Porcelain, Hazel, Rose Quartz" }, ["Tensor G4", "7 years updates", "Pro camera system"]),
  createGooglePhoneSeed("Google Pixel 9 Pro", "google-pixel-9-pro", 999, "2024-08-13", "2024-08-22", { dimensions: "152.8 x 72 x 8.5 mm", weight: "199 g", displayType: "LTPO OLED, 120Hz", displaySize: "6.3 inches", resolution: "1280 x 2856 pixels", chipset: "Google Tensor G4", memory: "128GB 16GB RAM, 256GB 16GB RAM, 512GB 16GB RAM", mainCamera: "50 MP + 48 MP + 48 MP", selfieCamera: "42 MP", battery: "Li-Ion 4700 mAh", charging: "27W wired, wireless", colors: "Obsidian, Porcelain, Hazel, Rose Quartz" }, ["Tensor G4", "Pro camera system", "Long update policy"]),
  createGooglePhoneSeed("Google Pixel 9", "google-pixel-9", 799, "2024-08-13", "2024-08-22", { dimensions: "152.8 x 72 x 8.5 mm", weight: "198 g", displayType: "OLED, 120Hz", displaySize: "6.3 inches", resolution: "1080 x 2424 pixels", chipset: "Google Tensor G4", memory: "128GB 12GB RAM, 256GB 12GB RAM", mainCamera: "50 MP + 48 MP", selfieCamera: "10.5 MP", battery: "Li-Ion 4700 mAh", charging: "27W wired, wireless", colors: "Obsidian, Porcelain, Wintergreen, Peony" }, ["Tensor G4", "Gemini features", "7 years updates"]),
  createGooglePhoneSeed("Google Pixel 9a", "google-pixel-9a", 499, "2025-03-19", "2025-03-26", { dimensions: "154.7 x 73.3 x 8.9 mm", weight: "188 g", displayType: "OLED, 120Hz", displaySize: "6.3 inches", resolution: "1080 x 2424 pixels", chipset: "Google Tensor G4", memory: "128GB 8GB RAM, 256GB 8GB RAM", mainCamera: "48 MP + 13 MP", selfieCamera: "13 MP", battery: "Li-Ion 5100 mAh", charging: "23W wired, wireless", colors: "Obsidian, Porcelain, Bay, Aloe" }, ["Best-value Pixel", "Tensor G4", "Long support"]),
  createGooglePhoneSeed("Google Pixel 9 Pro Fold", "google-pixel-9-pro-fold", 1799, "2024-08-13", "2024-09-04", { dimensions: "155.2 x 150.2 x 5.1 mm", weight: "257 g", displayType: "Foldable LTPO OLED, 120Hz", displaySize: "8.0 inches", resolution: "2076 x 2152 pixels", chipset: "Google Tensor G4", memory: "256GB 16GB RAM, 512GB 16GB RAM", mainCamera: "48 MP + 10.8 MP + 10.5 MP", selfieCamera: "10 MP", battery: "Li-Ion 4650 mAh", charging: "21W wired, wireless", colors: "Obsidian, Porcelain" }, ["Foldable Pixel", "Tensor G4", "Large inner display"]),
  createGooglePhoneSeed("Google Pixel 8 Pro", "google-pixel-8-pro", 999, "2023-10-04", "2023-10-12", { dimensions: "162.6 x 76.5 x 8.8 mm", weight: "213 g", displayType: "LTPO OLED, 120Hz", displaySize: "6.7 inches", resolution: "1344 x 2992 pixels", chipset: "Google Tensor G3", memory: "128GB 12GB RAM, 256GB 12GB RAM, 512GB 12GB RAM", mainCamera: "50 MP + 48 MP + 48 MP", selfieCamera: "10.5 MP", battery: "Li-Ion 5050 mAh", charging: "30W wired, wireless", colors: "Obsidian, Porcelain, Bay" }, ["Tensor G3", "Pro controls", "Long support"]),
  createGooglePhoneSeed("Google Pixel 8", "google-pixel-8", 699, "2023-10-04", "2023-10-12", { dimensions: "150.5 x 70.8 x 8.9 mm", weight: "187 g", displayType: "OLED, 120Hz", displaySize: "6.2 inches", resolution: "1080 x 2400 pixels", chipset: "Google Tensor G3", memory: "128GB 8GB RAM, 256GB 8GB RAM", mainCamera: "50 MP + 12 MP", selfieCamera: "10.5 MP", battery: "Li-Ion 4575 mAh", charging: "27W wired, wireless", colors: "Obsidian, Hazel, Rose" }, ["Tensor G3", "Compact flagship", "7 years updates"]),
  createGooglePhoneSeed("Google Pixel 8a", "google-pixel-8a", 499, "2024-05-07", "2024-05-14", { dimensions: "152.1 x 72.7 x 8.9 mm", weight: "188 g", displayType: "OLED, 120Hz", displaySize: "6.1 inches", resolution: "1080 x 2400 pixels", chipset: "Google Tensor G3", memory: "128GB 8GB RAM, 256GB 8GB RAM", mainCamera: "64 MP + 13 MP", selfieCamera: "13 MP", battery: "Li-Ion 4492 mAh", charging: "18W wired, wireless", colors: "Obsidian, Porcelain, Bay, Aloe" }, ["Midrange Pixel", "Tensor G3", "AI features"]),
  createGooglePhoneSeed("Google Pixel Fold", "google-pixel-fold", 1799, "2023-05-10", "2023-06-27", { dimensions: "158.7 x 139.7 x 5.8 mm", weight: "283 g", displayType: "Foldable OLED, 120Hz", displaySize: "7.6 inches", resolution: "1840 x 2208 pixels", chipset: "Google Tensor G2", memory: "256GB 12GB RAM, 512GB 12GB RAM", mainCamera: "48 MP + 10.8 MP + 10.8 MP", selfieCamera: "8 MP", battery: "Li-Ion 4821 mAh", charging: "21W wired, wireless", colors: "Obsidian, Porcelain" }, ["First Pixel foldable", "Tensor G2", "Productivity form factor"]),
  createGooglePhoneSeed("Google Pixel 7 Pro", "google-pixel-7-pro", 899, "2022-10-06", "2022-10-13", { dimensions: "162.9 x 76.6 x 8.9 mm", weight: "212 g", displayType: "LTPO OLED, 120Hz", displaySize: "6.7 inches", resolution: "1440 x 3120 pixels", chipset: "Google Tensor G2", memory: "128GB 12GB RAM, 256GB 12GB RAM, 512GB 12GB RAM", mainCamera: "50 MP + 48 MP + 12 MP", selfieCamera: "10.8 MP", battery: "Li-Ion 5000 mAh", charging: "23W wired, wireless", colors: "Obsidian, Snow, Hazel" }, ["Tensor G2", "Telephoto zoom", "Computational photography"]),
  createGooglePhoneSeed("Google Pixel 7", "google-pixel-7", 599, "2022-10-06", "2022-10-13", { dimensions: "155.6 x 73.2 x 8.7 mm", weight: "197 g", displayType: "OLED, 90Hz", displaySize: "6.3 inches", resolution: "1080 x 2400 pixels", chipset: "Google Tensor G2", memory: "128GB 8GB RAM, 256GB 8GB RAM", mainCamera: "50 MP + 12 MP", selfieCamera: "10.8 MP", battery: "Li-Ion 4355 mAh", charging: "20W wired, wireless", colors: "Obsidian, Snow, Lemongrass" }, ["Tensor G2", "Flagship camera", "Clean Android"]),
  createGooglePhoneSeed("Google Pixel 7a", "google-pixel-7a", 499, "2023-05-10", "2023-05-11", { dimensions: "152 x 72.9 x 9 mm", weight: "193.5 g", displayType: "OLED, 90Hz", displaySize: "6.1 inches", resolution: "1080 x 2400 pixels", chipset: "Google Tensor G2", memory: "128GB 8GB RAM", mainCamera: "64 MP + 13 MP", selfieCamera: "13 MP", battery: "Li-Ion 4385 mAh", charging: "18W wired, wireless", colors: "Charcoal, Snow, Sea, Coral" }, ["Great value", "Tensor G2", "Wireless charging"]),
  createGooglePhoneSeed("Google Pixel 6 Pro", "google-pixel-6-pro", 899, "2021-10-19", "2021-10-28", { dimensions: "163.9 x 75.9 x 8.9 mm", weight: "210 g", displayType: "LTPO OLED, 120Hz", displaySize: "6.71 inches", resolution: "1440 x 3120 pixels", chipset: "Google Tensor", memory: "128GB 12GB RAM, 256GB 12GB RAM, 512GB 12GB RAM", mainCamera: "50 MP + 48 MP + 12 MP", selfieCamera: "11.1 MP", battery: "Li-Ion 5003 mAh", charging: "30W wired, wireless", colors: "Stormy Black, Cloudy White, Sorta Sunny" }, ["Tensor debut", "Periscope zoom", "Premium Pixel"]),
  createGooglePhoneSeed("Google Pixel 6", "google-pixel-6", 599, "2021-10-19", "2021-10-28", { dimensions: "158.6 x 74.8 x 8.9 mm", weight: "207 g", displayType: "OLED, 90Hz", displaySize: "6.4 inches", resolution: "1080 x 2400 pixels", chipset: "Google Tensor", memory: "128GB 8GB RAM, 256GB 8GB RAM", mainCamera: "50 MP + 12 MP", selfieCamera: "8 MP", battery: "Li-Ion 4614 mAh", charging: "30W wired, wireless", colors: "Stormy Black, Sorta Seafoam, Kinda Coral" }, ["Tensor debut", "Big camera upgrade", "Material You"]),
  createGooglePhoneSeed("Google Pixel 6a", "google-pixel-6a", 449, "2022-05-11", "2022-07-28", { dimensions: "152.2 x 71.8 x 8.9 mm", weight: "178 g", displayType: "OLED, 60Hz", displaySize: "6.1 inches", resolution: "1080 x 2400 pixels", chipset: "Google Tensor", memory: "128GB 6GB RAM", mainCamera: "12.2 MP + 12 MP", selfieCamera: "8 MP", battery: "Li-Ion 4410 mAh", charging: "18W wired", colors: "Chalk, Charcoal, Sage" }, ["Affordable Tensor", "Compact form", "Great camera"]),
  createGooglePhoneSeed("Google Pixel 5", "google-pixel-5", 699, "2020-09-30", "2020-10-15", { dimensions: "144.7 x 70.4 x 8 mm", weight: "151 g", displayType: "OLED, 90Hz", displaySize: "6.0 inches", resolution: "1080 x 2340 pixels", chipset: "Snapdragon 765G", memory: "128GB 8GB RAM", mainCamera: "12.2 MP + 16 MP", selfieCamera: "8 MP", battery: "Li-Po 4080 mAh", charging: "18W wired, wireless", colors: "Just Black, Sorta Sage" }, ["5G", "Compact", "Wireless charging"]),
  createGooglePhoneSeed("Google Pixel 5a 5G", "google-pixel-5a-5g", 449, "2021-08-17", "2021-08-26", { dimensions: "156.2 x 73.2 x 8.8 mm", weight: "183 g", displayType: "OLED, 60Hz", displaySize: "6.34 inches", resolution: "1080 x 2400 pixels", chipset: "Snapdragon 765G", memory: "128GB 6GB RAM", mainCamera: "12.2 MP + 16 MP", selfieCamera: "8 MP", battery: "Li-Po 4680 mAh", charging: "18W wired", colors: "Mostly Black" }, ["Battery life", "5G", "Dual camera"]),
  createGooglePhoneSeed("Google Pixel 4 XL", "google-pixel-4-xl", 899, "2019-10-15", "2019-10-24", { dimensions: "160.4 x 75.1 x 8.2 mm", weight: "193 g", displayType: "OLED, 90Hz", displaySize: "6.3 inches", resolution: "1440 x 3040 pixels", chipset: "Snapdragon 855", memory: "64GB 6GB RAM, 128GB 6GB RAM", mainCamera: "12.2 MP + 16 MP", selfieCamera: "8 MP", battery: "Li-Po 3700 mAh", charging: "18W wired, wireless", colors: "Clearly White, Just Black, Oh So Orange" }, ["90Hz display", "Face unlock", "Telephoto lens"]),
  createGooglePhoneSeed("Google Pixel 4", "google-pixel-4", 799, "2019-10-15", "2019-10-24", { dimensions: "147.1 x 68.8 x 8.2 mm", weight: "162 g", displayType: "OLED, 90Hz", displaySize: "5.7 inches", resolution: "1080 x 2280 pixels", chipset: "Snapdragon 855", memory: "64GB 6GB RAM, 128GB 6GB RAM", mainCamera: "12.2 MP + 16 MP", selfieCamera: "8 MP", battery: "Li-Po 2800 mAh", charging: "18W wired, wireless", colors: "Clearly White, Just Black, Oh So Orange" }, ["Compact flagship", "90Hz", "Face unlock"]),
  createGooglePhoneSeed("Google Pixel 4a", "google-pixel-4a", 349, "2020-08-03", "2020-08-20", { dimensions: "144 x 69.4 x 8.2 mm", weight: "143 g", displayType: "OLED", displaySize: "5.81 inches", resolution: "1080 x 2340 pixels", chipset: "Snapdragon 730G", memory: "128GB 6GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP", battery: "Li-Po 3140 mAh", charging: "18W wired", colors: "Just Black" }, ["Best budget camera", "Compact", "Clean Android"]),
  createGooglePhoneSeed("Google Pixel 4a 5G", "google-pixel-4a-5g", 499, "2020-09-30", "2020-11-05", { dimensions: "153.9 x 74 x 8.2 mm", weight: "168 g", displayType: "OLED", displaySize: "6.2 inches", resolution: "1080 x 2340 pixels", chipset: "Snapdragon 765G", memory: "128GB 6GB RAM", mainCamera: "12.2 MP + 16 MP", selfieCamera: "8 MP", battery: "Li-Po 3885 mAh", charging: "18W wired", colors: "Just Black" }, ["5G midrange", "Excellent camera", "Dual rear cams"]),
  createGooglePhoneSeed("Google Pixel 3 XL", "google-pixel-3-xl", 899, "2018-10-09", "2018-10-18", { dimensions: "158 x 76.7 x 7.9 mm", weight: "184 g", displayType: "P-OLED", displaySize: "6.3 inches", resolution: "1440 x 2960 pixels", chipset: "Snapdragon 845", memory: "64GB 4GB RAM, 128GB 4GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP + 8 MP", battery: "Li-Po 3430 mAh", charging: "18W wired, wireless", colors: "Clearly White, Just Black, Not Pink" }, ["Wide selfie", "Flagship camera", "Wireless charging"]),
  createGooglePhoneSeed("Google Pixel 3", "google-pixel-3", 799, "2018-10-09", "2018-10-18", { dimensions: "145.6 x 68.2 x 7.9 mm", weight: "148 g", displayType: "P-OLED", displaySize: "5.5 inches", resolution: "1080 x 2160 pixels", chipset: "Snapdragon 845", memory: "64GB 4GB RAM, 128GB 4GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP + 8 MP", battery: "Li-Po 2915 mAh", charging: "18W wired, wireless", colors: "Clearly White, Just Black, Not Pink" }, ["Compact flagship", "Top camera", "Dual selfie"]),
  createGooglePhoneSeed("Google Pixel 3a XL", "google-pixel-3a-xl", 479, "2019-05-07", "2019-05-15", { dimensions: "160.1 x 76.1 x 8.2 mm", weight: "167 g", displayType: "OLED", displaySize: "6.0 inches", resolution: "1080 x 2160 pixels", chipset: "Snapdragon 670", memory: "64GB 4GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP", battery: "Li-Po 3700 mAh", charging: "18W wired", colors: "Just Black, Clearly White, Purple-ish" }, ["Affordable Pixel camera", "Big battery", "Headphone jack"]),
  createGooglePhoneSeed("Google Pixel 3a", "google-pixel-3a", 399, "2019-05-07", "2019-05-15", { dimensions: "151.3 x 70.1 x 8.2 mm", weight: "147 g", displayType: "OLED", displaySize: "5.6 inches", resolution: "1080 x 2220 pixels", chipset: "Snapdragon 670", memory: "64GB 4GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP", battery: "Li-Po 3000 mAh", charging: "18W wired", colors: "Just Black, Clearly White, Purple-ish" }, ["Budget Pixel", "Excellent camera", "Headphone jack"]),
  createGooglePhoneSeed("Google Pixel 2 XL", "google-pixel-2-xl", 849, "2017-10-04", "2017-10-19", { dimensions: "157.9 x 76.7 x 7.9 mm", weight: "175 g", displayType: "P-OLED", displaySize: "6.0 inches", resolution: "1440 x 2880 pixels", chipset: "Snapdragon 835", memory: "64GB 4GB RAM, 128GB 4GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP", battery: "Li-Ion 3520 mAh", charging: "18W wired", colors: "Just Black, Black & White" }, ["Portrait mode", "Water resistant", "Flagship camera"]),
  createGooglePhoneSeed("Google Pixel 2", "google-pixel-2", 649, "2017-10-04", "2017-10-19", { dimensions: "145.7 x 69.7 x 7.8 mm", weight: "143 g", displayType: "AMOLED", displaySize: "5.0 inches", resolution: "1080 x 1920 pixels", chipset: "Snapdragon 835", memory: "64GB 4GB RAM, 128GB 4GB RAM", mainCamera: "12.2 MP", selfieCamera: "8 MP", battery: "Li-Ion 2700 mAh", charging: "18W wired", colors: "Kinda Blue, Just Black, Clearly White" }, ["Compact flagship", "Excellent camera", "Water resistant"]),
  createGooglePhoneSeed("Google Pixel XL", "google-pixel-xl", 769, "2016-10-04", "2016-10-20", { dimensions: "154.7 x 75.7 x 8.5 mm", weight: "168 g", displayType: "AMOLED", displaySize: "5.5 inches", resolution: "1440 x 2560 pixels", chipset: "Snapdragon 821", memory: "32GB 4GB RAM, 128GB 4GB RAM", mainCamera: "12.3 MP", selfieCamera: "8 MP", battery: "Li-Ion 3450 mAh", charging: "18W wired", colors: "Quite Black, Very Silver, Really Blue" }, ["First Pixel", "Google Assistant", "Top camera score"]),
  createGooglePhoneSeed("Google Pixel", "google-pixel", 649, "2016-10-04", "2016-10-20", { dimensions: "143.8 x 69.5 x 8.5 mm", weight: "143 g", displayType: "AMOLED", displaySize: "5.0 inches", resolution: "1080 x 1920 pixels", chipset: "Snapdragon 821", memory: "32GB 4GB RAM, 128GB 4GB RAM", mainCamera: "12.3 MP", selfieCamera: "8 MP", battery: "Li-Ion 2770 mAh", charging: "18W wired", colors: "Quite Black, Very Silver, Really Blue" }, ["First Pixel", "Google Assistant", "Excellent camera"]),
  createGooglePhoneSeed("Google Nexus 6P", "google-nexus-6p", 499, "2015-09-29", "2015-10-20", { dimensions: "159.3 x 77.8 x 7.3 mm", weight: "178 g", displayType: "AMOLED", displaySize: "5.7 inches", resolution: "1440 x 2560 pixels", chipset: "Snapdragon 810", memory: "32GB 3GB RAM, 64GB 3GB RAM, 128GB 3GB RAM", mainCamera: "12.3 MP", selfieCamera: "8 MP", battery: "Li-Po 3450 mAh", charging: "USB-C fast charging", colors: "Aluminum, Graphite, Frost" }, ["Google + Huawei", "Stock Android", "Strong camera"]),
  createGooglePhoneSeed("Google Nexus 5X", "google-nexus-5x", 379, "2015-09-29", "2015-10-22", { dimensions: "147 x 72.6 x 7.9 mm", weight: "136 g", displayType: "IPS LCD", displaySize: "5.2 inches", resolution: "1080 x 1920 pixels", chipset: "Snapdragon 808", memory: "16GB 2GB RAM, 32GB 2GB RAM", mainCamera: "12.3 MP", selfieCamera: "5 MP", battery: "Li-Po 2700 mAh", charging: "USB-C fast charging", colors: "Carbon, Quartz, Ice" }, ["Google + LG", "Clean Android", "Great value"]),
  createGooglePhoneSeed("Google Nexus 6", "google-nexus-6", 649, "2014-10-15", "2014-11-12", { dimensions: "159.3 x 83 x 10.1 mm", weight: "184 g", displayType: "AMOLED", displaySize: "5.96 inches", resolution: "1440 x 2560 pixels", chipset: "Snapdragon 805", memory: "32GB 3GB RAM, 64GB 3GB RAM", mainCamera: "13 MP", selfieCamera: "2 MP", battery: "Li-Po 3220 mAh", charging: "Turbo charging", colors: "Midnight Blue, Cloud White" }, ["Large Nexus", "QHD display", "Stock Android"]),
  createGooglePhoneSeed("Google Nexus 5", "google-nexus-5", 349, "2013-10-31", "2013-11-01", { dimensions: "137.9 x 69.2 x 8.6 mm", weight: "130 g", displayType: "IPS LCD", displaySize: "4.95 inches", resolution: "1080 x 1920 pixels", chipset: "Snapdragon 800", memory: "16GB 2GB RAM, 32GB 2GB RAM", mainCamera: "8 MP", selfieCamera: "1.3 MP", battery: "Li-Po 2300 mAh", charging: "Qi wireless charging", colors: "Black, White, Red" }, ["Classic Nexus", "Great value", "Wireless charging"]),
  createGooglePhoneSeed("Google Nexus 4", "google-nexus-4", 299, "2012-10-29", "2012-11-13", { dimensions: "133.9 x 68.7 x 9.1 mm", weight: "139 g", displayType: "IPS LCD", displaySize: "4.7 inches", resolution: "768 x 1280 pixels", chipset: "Snapdragon S4 Pro", memory: "8GB 2GB RAM, 16GB 2GB RAM", mainCamera: "8 MP", selfieCamera: "1.3 MP", battery: "Li-Po 2100 mAh", charging: "Qi wireless charging", colors: "Black, White" }, ["Google + LG", "Wireless charging", "Nexus era"]),
  createGooglePhoneSeed("Google Nexus One", "google-nexus-one", 529, "2010-01-05", "2010-01-05", { dimensions: "119 x 59.8 x 11.5 mm", weight: "130 g", displayType: "AMOLED", displaySize: "3.7 inches", resolution: "480 x 800 pixels", chipset: "Snapdragon S1", memory: "512MB ROM, 512MB RAM", mainCamera: "5 MP", selfieCamera: "None", battery: "Li-Ion 1400 mAh", charging: "Micro-USB", colors: "Brown/Silver" }, ["First Nexus", "Trackball", "Android pioneer"]),
  createGooglePhoneSeed("Google Nexus S", "google-nexus-s", 529, "2010-12-06", "2010-12-16", { dimensions: "123.9 x 63 x 10.9 mm", weight: "129 g", displayType: "Super AMOLED", displaySize: "4.0 inches", resolution: "480 x 800 pixels", chipset: "Hummingbird", memory: "16GB 512MB RAM", mainCamera: "5 MP", selfieCamera: "VGA", battery: "Li-Ion 1500 mAh", charging: "Micro-USB", colors: "Black" }, ["Curved display", "Pure Google", "NFC"]),
  createGooglePhoneSeed("Google Nexus S 4G", "google-nexus-s-4g", 529, "2011-03-21", "2011-05-08", { dimensions: "123.9 x 63 x 10.9 mm", weight: "130 g", displayType: "Super AMOLED", displaySize: "4.0 inches", resolution: "480 x 800 pixels", chipset: "Hummingbird", memory: "16GB 512MB RAM", mainCamera: "5 MP", selfieCamera: "VGA", battery: "Li-Ion 1500 mAh", charging: "Micro-USB", colors: "Black" }, ["WiMAX model", "Curved display", "NFC"]),
  createGooglePhoneSeed("Google Galaxy Nexus", "google-galaxy-nexus", 649, "2011-10-18", "2011-11-17", { dimensions: "135.5 x 67.9 x 8.9 mm", weight: "135 g", displayType: "Super AMOLED", displaySize: "4.65 inches", resolution: "720 x 1280 pixels", chipset: "TI OMAP 4460", memory: "16GB 1GB RAM, 32GB 1GB RAM", mainCamera: "5 MP", selfieCamera: "1.3 MP", battery: "Li-Ion 1750 mAh", charging: "Micro-USB", colors: "Black" }, ["Android 4.0 debut", "HD display", "Nexus flagship"]),
  createGoogleTabletSeed("Google Pixel Tablet", "google-pixel-tablet", 499, "2023-05-10", "2023-06-20", { dimensions: "258 x 169 x 8.1 mm", weight: "493 g", displayType: "IPS LCD", displaySize: "10.95 inches", resolution: "1600 x 2560 pixels", chipset: "Google Tensor G2", memory: "128GB 8GB RAM, 256GB 8GB RAM", mainCamera: "8 MP", selfieCamera: "8 MP", battery: "Li-Po 7020 mAh", charging: "USB-C charging", colors: "Porcelain, Hazel, Rose" }, ["Charging speaker dock", "Tensor G2", "Large-screen Android"]),
  createGoogleTabletSeed("Google Pixel C", "google-pixel-c", 499, "2015-09-29", "2015-12-08", { dimensions: "242 x 179 x 7 mm", weight: "517 g", displayType: "LTPS IPS LCD", displaySize: "10.2 inches", resolution: "1800 x 2560 pixels", chipset: "Nvidia Tegra X1", memory: "32GB 3GB RAM, 64GB 3GB RAM", mainCamera: "8 MP", selfieCamera: "2 MP", battery: "Li-Ion battery", charging: "USB-C charging", colors: "Aluminum" }, ["Premium Android tablet", "Magnetic keyboard", "Tegra X1"]),
];

function getSupabaseConfig() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl) throw new Error("SUPABASE_URL is missing");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return { supabaseUrl: supabaseUrl.replace(/\/$/, ""), serviceRoleKey };
}

type SupabaseRow = { id: string };

async function restRequest<T>(requestPath: string, init: RequestInit): Promise<T> {
  const { supabaseUrl, serviceRoleKey } = getSupabaseConfig();
  const response = await fetch(`${supabaseUrl}/rest/v1/${requestPath}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase request failed for ${requestPath}: ${response.status} ${response.statusText} ${text}`);
  }

  if (response.status === 204) return null as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function upsertSupabaseRow<T extends SupabaseRow>(table: string, payload: Record<string, unknown>, conflictColumn: string) {
  return restRequest<T[]>(`${table}?on_conflict=${encodeURIComponent(conflictColumn)}`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(payload),
  });
}

type ExistingDeviceRow = { id: string; slug: string; name: string };

async function main() {
  loadEnvLocal();
  const nowIso = new Date().toISOString();

  const brandRows = await upsertSupabaseRow<SupabaseRow>("Brand", {
    id: randomUUID(),
    name: "Google",
    slug: "google",
    website: "https://store.google.com",
    description: "Google Pixel and Nexus devices catalog.",
    updatedAt: nowIso,
  }, "slug");

  const brandId = brandRows[0]?.id;
  if (!brandId) throw new Error("Unable to resolve Google brand ID after upsert");

  const existingDevices = await restRequest<ExistingDeviceRow[]>(`Device?brandId=eq.${brandId}&select=id,slug,name`, { method: "GET" });
  const existingBySlug = new Map(existingDevices.map((d) => [d.slug, d] as const));

  let created = 0;
  let updated = 0;

  for (const item of devices) {
    const existing = existingBySlug.get(item.slug);
    const isExisting = Boolean(existing);

    await upsertSupabaseRow("Device", {
      id: existing?.id ?? randomUUID(),
      name: item.name,
      slug: item.slug,
      brandId,
      category: item.category,
      releaseDate: new Date(`${item.releaseDate}T00:00:00.000Z`).toISOString(),
      announcedDate: new Date(`${item.announcedDate}T00:00:00.000Z`).toISOString(),
      price: item.price,
      images: [item.image],
      mainImage: item.image,
      displaySpecs: item.fullSpecs.Display || {},
      performanceSpecs: item.fullSpecs.Platform || {},
      cameraSpecs: item.fullSpecs["Main Camera"] || {},
      batterySpecs: item.fullSpecs.Battery || {},
      connectivitySpecs: item.fullSpecs.Comms || {},
      designSpecs: item.fullSpecs.Body || {},
      softwareSpecs: { OS: item.fullSpecs.Platform?.OS || "Android" },
      fullSpecs: item.fullSpecs,
      specialFeatures: item.specialFeatures,
      featured: false,
      status: Status.PUBLISHED,
      metaTitle: `${item.name} - Full Specifications`,
      metaDescription: `${item.name} detailed specifications, release info, and feature breakdown.`,
      updatedAt: nowIso,
    }, "slug");

    if (isExisting) {
      updated += 1;
    } else {
      created += 1;
      existingBySlug.set(item.slug, { id: "", slug: item.slug, name: item.name });
    }
  }

  console.log(`Google gap batch import complete. Candidates: ${devices.length}. Processed: ${devices.length}. Created: ${created}. Updated: ${updated}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
