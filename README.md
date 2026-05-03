# ilovegadgethub

Production-ready Next.js 14 startup project for gadget specifications, reviews, comparisons, and tech news.

## Tech Stack
- Next.js 14 App Router + TypeScript
- Tailwind CSS + reusable UI components
- Prisma + PostgreSQL (Vercel Postgres)
- NextAuth (Credentials + Google + GitHub)
- Vercel deployment config included

## Quick Start
1. Install dependencies: `npm install`
2. Configure env vars: copy `.env.example` to `.env.local`
3. Generate Prisma client: `npx prisma generate`
4. Push schema: `npm run db:push`
5. Seed sample data: `npm run db:seed`
6. Run dev server: `npm run dev`

## Scripts
- `npm run dev` - local development
- `npm run build` - production build
- `npm run lint` - lint checks
- `npm run test` - unit tests
- `npm run test:e2e` - Playwright tests
- `npm run db:push` - push Prisma schema
- `npm run db:seed` - seed database
- `npm run import:gsmarena` - crawl GSMArena and upsert real smartphone catalog (default 500 models)
- `npm run import:devices -- gsmarena --max-devices=2000 --max-brands=200 --concurrency=4` - large catalog crawl
- `npm run import:devices -- gsmarena --dry-run --max-devices=200` - validation run without DB writes
- `npm run import:csv` - import devices from CSV (`./data/devices.csv`)
- `npm run sitemap` - generate sitemap

## API Overview
All API responses follow:
- Success: `{ data, meta?, error: null }`
- Error: `{ data: null, error: { code, message, details? } }`

Core endpoints include devices, brands, reviews, articles, comparison, favorites, user profile, admin analytics, moderation, and auth.

## Security & Reliability
- Role-based authorization (USER/EDITOR/ADMIN)
- Request validation with Zod
- Basic rate limiting on search/read APIs
- CSP + security headers in Next config
- Optional Sentry, GA4, Resend, Blob integrations via env vars

## Deployment (Vercel)
- `vercel.json` includes build/install commands and region preference
- Set all production env vars in Vercel dashboard
- Deploy to placeholder domain: `https://ilovegadgethub.vercel.app`

## Notes
- CSV import pipeline scaffolding is in `scripts/import-devices.ts`
- Seed script creates large realistic demo dataset for launch bootstrapping
- GSMArena importer stores real device names/spec sections/image URLs and updates existing slugs using stable GSMArena ID suffixes

