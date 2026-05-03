import type { IConfig } from "next-sitemap";

const config: IConfig = {
  siteUrl: process.env.NEXT_PUBLIC_APP_URL || "https://ilovegadgethub.vercel.app",
  generateRobotsTxt: true,
  sitemapSize: 7000,
  exclude: ["/admin/*", "/api/*"],
};

export default config;

