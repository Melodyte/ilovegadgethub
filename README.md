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
- `npm run news:import:all` - import tech-trend RSS feeds with deterministic local rewrites
- `npm run news:import:all:ai` - import tech-trend RSS feeds with AI rewrite enabled (falls back to deterministic rewrite on failure)
- `npm run news:watch` - fetch from vetted external feeds, score items, and queue them for review
- `npm run news:watch:dry` - same as watch but no DB writes
- `npm run news:triage:publish` - publish queued articles above score threshold
- `npm run news:triage:publish:dry` - preview what would be published
- `npm run admin:setup` - create/update admin credentials (username, email, password)

### AI Rewrite for Imported News
- Set `OPENAI_API_KEY` to enable model calls.
- Optional flags:
  - `NEWS_AI_REWRITE_ENABLED=1` to force AI rewrite path.
  - `NEWS_AI_REWRITE_MODEL` (default: `gpt-4.1-mini`).
  - `NEWS_AI_REWRITE_TIMEOUT_MS` (default: `20000`).
- The importer always preserves source attribution and degrades to the non-AI rewrite if model output is missing/invalid.

### News Workflow (Simple)
1. `news:watch` checks trusted external feeds (not GSMArena news), deduplicates, and rewrites content.
2. Each item gets a triage score and is saved as:
   - `published: false` with `triage:pending` tag (review queue), or
   - auto-published if score is very high and source policy allows it.
3. `news:triage:publish` promotes strong queued items to published.

Environment knobs:
- `NEWS_ALERT_WEBHOOK_URL` (optional): sends a webhook payload when an item is auto-published.
- `NEWS_ALERT_EMAIL` (optional): sends queued-news digest emails.
- `NEWS_AI_REWRITE_ENABLED`, `OPENAI_API_KEY`, `NEWS_AI_REWRITE_MODEL`, `NEWS_AI_REWRITE_TIMEOUT_MS`.
- SMTP (optional, preferred if you want custom mail delivery):
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
  - If SMTP is not configured, system falls back to Resend (`RESEND_API_KEY`).

### Scheduling
- This is not random. News watch runs on a schedule you control.
- Included workflow: `.github/workflows/news-watch.yml`
- Current schedule: every hour at minute 10 and 40 UTC (`10,40 * * * *`).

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

