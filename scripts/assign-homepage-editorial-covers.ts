import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const coverMap: Record<string, string> = {
  "samsung-confirms-the-galaxy-a27": "/images/editorial/news-top-story-samsung-ultra.png",
  "iphone-ultra-dummy-unit-appears-in-new-hands-on-footage": "/images/editorial/news-iphone-camera-upgrade.png",
  "apple-reportedly-preparing-ai-extension-system-for-third-party-models-in-ios-27-ipados-27-": "/images/editorial/news-snapdragon-analysis.png",
  "sony-xperia-1-viii-retail-listing-hints-at-price-and-release-timing": "/images/editorial/news-pixel-rumor-render.png",
  "redmi-watch-6-expands-internationally-with-huge-2-inch-screen-24-day-battery-life": "/images/editorial/news-huawei-watch.png",
  "huawei-mate-90-pro-max-camera-specs-tipped": "/images/editorial/news-xiaomi-design.png",
  "googles-the-android-show-io-edition-returns-for-another-year": "/images/editorial/news-tensor-chip.png",
  "watch-the-vivo-x300-ultra-and-x300-fes-indian-launch-live": "/images/editorial/news-xiaomi-design.png",
  "samsung-galaxy-ring-2-launch-window-comes-into-focus": "/images/editorial/news-fitness-band-review.png",
  "lenovo-legion-tab-gen-5-lands-in-the-us": "/images/editorial/news-pixel-rumor-render.png",
  "tipster-20th-anniversary-iphone-will-have-solid-state-buttons": "/images/editorial/review-iphone-pro-max-feature.png",
  "the-fcc-wants-carriers-to-put-more-effort-into-preventing-spam-calls---or-get-punished": "/images/editorial/review-smartwatch-performance.png",
};

async function main() {
  await prisma.article.deleteMany({
    where: { slug: "report-outlines-timing-for-the-samsung-galaxy-ring-2-is-coming" },
  });

  for (const [slug, coverImage] of Object.entries(coverMap)) {
    await prisma.article.updateMany({
      where: { slug },
      data: { coverImage },
    });
  }

  console.log(JSON.stringify({ updated: Object.keys(coverMap).length }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

