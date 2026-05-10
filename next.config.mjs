const isDev = process.env.NODE_ENV !== "production";

// Next.js dev (Fast Refresh / webpack HMR) uses eval-based module evaluation,
// which fails under a strict CSP unless 'unsafe-eval' is allowed.
// We keep production strict and relax only in development.
const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  isDev ? "'unsafe-eval'" : null,
  "https://www.googletagmanager.com",
  "https://www.google-analytics.com",
  // Vercel Analytics
  "https://va.vercel-scripts.com",
]
  .filter(Boolean)
  .join(" ");

const connectSrc = [
  "'self'",
  "https://www.google-analytics.com",
  "https://*.ingest.sentry.io",
  // Vercel Analytics beacon
  "https://vitals.vercel-insights.com",
  "https://va.vercel-scripts.com",
  // Next.js HMR uses ws:// in dev.
  isDev ? "ws:" : null,
  isDev ? "wss:" : null,
]
  .filter(Boolean)
  .join(" ");

const csp = [
  "default-src 'self'",
  "img-src 'self' https: data: blob:",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  `connect-src ${connectSrc}`,
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: csp },
];

const fallbackBaseUrl = "https://ilovegadgethub.vercel.app";
const resolvedPublicAppUrl = (process.env.NEXT_PUBLIC_APP_URL || fallbackBaseUrl).trim() || fallbackBaseUrl;
const resolvedNextAuthUrl = (process.env.NEXTAUTH_URL || resolvedPublicAppUrl).trim() || fallbackBaseUrl;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "cdn.dummyjson.com" },
      { protocol: "https", hostname: "commons.wikimedia.org" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "fdn2.gsmarena.com" },
      { protocol: "https", hostname: "fdn.gsmarena.com" },
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  env: {
    NEXT_PUBLIC_APP_URL: resolvedPublicAppUrl,
    NEXTAUTH_URL: resolvedNextAuthUrl,
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;

