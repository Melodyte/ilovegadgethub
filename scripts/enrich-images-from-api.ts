import axios from "axios";
import { existsSync, readFileSync } from "fs";
import path from "path";
import { Category, PrismaClient, Status } from "@prisma/client";

type DummyProduct = {
  id: number;
  title: string;
  description: string;
  category: string;
  price: number;
  brand: string;
  thumbnail: string;
  images: string[];
};

type DummyResponse = {
  products: DummyProduct[];
  total: number;
  skip: number;
  limit: number;
};

let prisma: PrismaClient;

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
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function categoryFromDummy(value: string): Category {
  if (value.includes("laptop")) return Category.LAPTOP;
  if (value.includes("tablet")) return Category.TABLET;
  return Category.SMARTPHONE;
}

async function fetchProducts(): Promise<DummyProduct[]> {
  const { data } = await axios.get<DummyResponse>("https://dummyjson.com/products?limit=250");
  return data.products.filter((product) =>
    ["smartphones", "laptops", "tablets"].includes(product.category),
  );
}

async function run() {
  loadEnvLocal();
  prisma = new PrismaClient();
  const products = await fetchProducts();
  let updated = 0;
  let created = 0;

  for (const product of products) {
    const brandSlug = slugify(product.brand);
    const brand = await prisma.brand.upsert({
      where: { slug: brandSlug },
      update: { name: product.brand },
      create: {
        name: product.brand,
        slug: brandSlug,
        description: `${product.brand} product catalog entry imported from approved API source.`,
      },
      select: { id: true },
    });

    const candidateSlug = slugify(product.title);
    const existing = await prisma.device.findFirst({
      where: {
        OR: [
          { slug: { startsWith: candidateSlug } },
          { name: { contains: product.title, mode: "insensitive" } },
        ],
      },
      select: { id: true },
    });

    const images = product.images.length > 0 ? product.images : [product.thumbnail];

    if (existing) {
      await prisma.device.update({
        where: { id: existing.id },
        data: {
          images,
          mainImage: images[0] || null,
          price: product.price ?? null,
          metaDescription: product.description,
        },
      });
      updated += 1;
      continue;
    }

    await prisma.device.create({
      data: {
        name: product.title,
        slug: `${candidateSlug}-dummy-${product.id}`,
        brandId: brand.id,
        category: categoryFromDummy(product.category),
        price: product.price ?? null,
        images,
        mainImage: images[0] || null,
        status: Status.PUBLISHED,
        featured: false,
        specialFeatures: [],
        metaDescription: product.description,
      },
    });
    created += 1;
  }

  console.log(`DummyJSON enrichment complete. Updated: ${updated}, created: ${created}, scanned: ${products.length}`);
}

run()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    if (prisma) await prisma.$disconnect();
  });
