import { PrismaClient, ArticleCategory, Category, ReviewStatus, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const brandNames = [
  "Apple", "Samsung", "Google", "OnePlus", "Xiaomi", "Oppo", "Vivo", "Realme", "Sony", "Huawei", "Honor", "Motorola", "Nokia", "Asus", "Lenovo", "Acer", "Dell", "HP", "MSI", "Razer", "Nothing", "Infinix", "Tecno", "iQOO", "Meizu", "ZTE", "RedMagic", "Poco", "Black Shark", "Fairphone", "CAT", "Micromax", "Lava", "Alcatel", "Doogee", "Ulefone", "Umidigi", "TCL", "Sharp", "Panasonic", "Philips", "Fujitsu", "Toshiba", "Microsoft", "Amazon", "Meta", "Garmin", "Fitbit", "Amazfit", "BoAt", "JBL", "Sennheiser", "Bose", "Anker", "Soundcore", "Marshall", "Skullcandy", "Beats", "Jabra", "OneOdio", "Corsair", "Alienware", "Framework", "Gigabyte", "Chuwi", "Innocn", "Valve", "Nintendo", "Logitech", "Canon", "Nikon", "Fujifilm", "GoPro", "DJI", "Leica"
];

const categories: Category[] = [
  Category.SMARTPHONE,
  Category.TABLET,
  Category.SMARTWATCH,
  Category.LAPTOP,
  Category.EARBUDS,
  Category.CAMERA,
  Category.GAMING_CONSOLE,
];

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

const sampleSpecs = {
  displaySpecs: { size: "6.7\"", resolution: "1440x3200", type: "AMOLED", refreshRate: "120Hz" },
  performanceSpecs: { chipset: "Snapdragon 8 Gen", gpu: "Adreno", ram: "8GB", storage: "256GB" },
  cameraSpecs: { main: "50MP", ultrawide: "12MP", telephoto: "10MP", selfie: "32MP" },
  batterySpecs: { capacity: "5000mAh", wiredCharging: "80W", wirelessCharging: true },
  connectivitySpecs: { fiveG: true, wifi: "Wi-Fi 7", bluetooth: "5.4", nfc: true, usb: "USB-C" },
  designSpecs: { dimensions: "162 x 75 x 8mm", weight: "190g", ip: "IP68" },
  softwareSpecs: { os: "Android 14", ui: "Custom UI" },
};

async function main() {
  await prisma.review.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.article.deleteMany();
  await prisma.comparison.deleteMany();
  await prisma.device.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.user.deleteMany();

  const hashed = await bcrypt.hash("Password123!", 12);

  const admin = await prisma.user.create({
    data: { name: "Admin User", email: "admin@ilovegadgethub.com", password: hashed, role: Role.ADMIN },
  });
  const editor = await prisma.user.create({
    data: { name: "Editor User", email: "editor@ilovegadgethub.com", password: hashed, role: Role.EDITOR },
  });

  const users = await Promise.all(
    Array.from({ length: 25 }).map((_, i) =>
      prisma.user.create({
        data: { name: `User ${i + 1}`, email: `user${i + 1}@example.com`, password: hashed },
      }),
    ),
  );

  const brands = await Promise.all(
    brandNames.map((name) =>
      prisma.brand.create({
        data: {
          name,
          slug: slugify(name),
          logo: `/images/brands/${slugify(name)}.svg`,
          description: `${name} brand profile and product ecosystem overview.`,
          website: `https://www.${slugify(name)}.com`,
        },
      }),
    ),
  );

  const deviceTargets: Record<Category, number> = {
    MOBILE_DEVICES: 1200,
    SMARTPHONE: 1000,
    TABLET: 200,
    SMARTWATCH: 100,
    LAPTOP: 100,
    EARBUDS: 50,
    CAMERA: 50,
    GAMING_CONSOLE: 25,
    ACCESSORY: 25,
  };

  const createdDevices: { id: string; slug: string }[] = [];

  for (const category of categories) {
    const count = deviceTargets[category];
    for (let i = 0; i < count; i += 1) {
      const brand = brands[(i + count) % brands.length];
      const year = 2020 + (i % 5);
      const model = `${brand.name} ${category.slice(0, 3)} ${year} ${i + 1}`;
      const slug = slugify(`${model}-${category.toLowerCase()}`);
      const device = await prisma.device.create({
        data: {
          name: model,
          slug,
          brandId: brand.id,
          category,
          releaseDate: new Date(`${year}-09-15T00:00:00.000Z`),
          announcedDate: new Date(`${year}-08-20T00:00:00.000Z`),
          price: 199 + (i % 30) * 25,
          priceHistory: [{ date: `${year}-09-15`, price: 199 + (i % 30) * 25 }],
          images: ["/images/placeholder.svg"],
          mainImage: "/images/placeholder.svg",
          specialFeatures: ["5G", "Fast Charging", "Stereo Speakers"],
          ...sampleSpecs,
          status: "PUBLISHED",
          featured: i % 40 === 0,
          views: (i + 1) * 7,
        },
      });
      createdDevices.push({ id: device.id, slug: device.slug });
    }
  }

  const allUsers = [admin, editor, ...users];

  for (let i = 0; i < 550; i += 1) {
    const device = createdDevices[i % createdDevices.length];
    const user = allUsers[i % allUsers.length];
    await prisma.review.create({
      data: {
        deviceId: device.id,
        userId: user.id,
        overallRating: (i % 5) + 1,
        designRating: ((i + 1) % 5) + 1,
        performanceRating: ((i + 2) % 5) + 1,
        cameraRating: ((i + 3) % 5) + 1,
        batteryRating: ((i + 4) % 5) + 1,
        valueRating: ((i + 2) % 5) + 1,
        title: `Detailed review ${i + 1}`,
        content: "Excellent daily performance with balanced camera and battery output.",
        pros: ["Display", "Battery"],
        cons: ["Price"],
        images: [],
        verified: i % 3 === 0,
        status: i % 8 === 0 ? ReviewStatus.PENDING : ReviewStatus.APPROVED,
      },
    });
  }

  for (let i = 0; i < 60; i += 1) {
    await prisma.article.create({
      data: {
        title: `Tech update ${i + 1}`,
        slug: `tech-update-${i + 1}`,
        content: "## Market Summary\n\nThis is a seeded long-form article body with analysis and practical buyer guidance.",
        excerpt: "Seeded article excerpt",
        coverImage: "/images/placeholder.svg",
        authorId: i % 2 === 0 ? editor.id : admin.id,
        category: Object.values(ArticleCategory)[i % Object.values(ArticleCategory).length],
        tags: ["smartphones", "launch"],
        published: true,
        readTime: 6,
        publishedAt: new Date(),
      },
    });
  }

  const topCompare = createdDevices.slice(0, 4).map((d) => d.id);
  await prisma.comparison.create({
    data: { slug: "flagship-compare-2026", deviceIds: topCompare },
  });

  console.log("Seed complete:", {
    brands: brands.length,
    devices: createdDevices.length,
    reviews: 550,
    articles: 60,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


