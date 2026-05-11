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
- `npm run news:purge:all` - hard-delete every article (use `--confirm` to actually run)
- `npm run news:purge:queued` - hard-delete only queued articles (add `--confirm`)
- `npm run news:purge:published` - hard-delete only published articles (add `--confirm`)
- `npm run admin:setup` - create/update admin credentials (username, email, password)

### News flow (clean state → edit → publish)
1. Clear any existing news with `npm run news:purge:all -- --confirm` (or via admin UI: "Clear all news").
2. Vercel Cron hits `/api/cron/news-fetch` every 6 hours (`vercel.json`). You can also trigger it from `/admin/articles` → "Run fetch now".
3. Every imported item is queued with `triage:pending` and **nothing auto-publishes**. You review, edit, and publish manually.
4. When new items hit the queue, the pipeline sends a digest to `NEWS_ALERT_EMAIL` (via SMTP if configured, else Resend). It also POSTs a JSON payload to `NEWS_ALERT_WEBHOOK_URL` if set (Slack/Discord/Zapier compatible).
5. Admin UI at `/admin/articles`:
   - Toggle queued / published and tech / phone tabs
   - Inline edit title, excerpt, content, cover image
   - Upload cover images via Vercel Blob
   - Publish / unpublish / soft-delete any article
   - Clear queued / Clear published / Clear all buttons
   - "Send SMTP test email" to verify your delivery config.

### AI Rewrite for Imported News
- Set `OPENAI_API_KEY` to enable model calls.
- Optional flags:
  - `NEWS_AI_REWRITE_ENABLED=1` to force AI rewrite path.
  - `NEWS_AI_REWRITE_MODEL` (default: `gpt-4.1-mini`).
  - `NEWS_AI_REWRITE_TIMEOUT_MS` (default: `20000`).
- The importer always preserves source attribution and degrades to the non-AI rewrite if model output is missing/invalid.

### Active news sources
See `src/config/techTrendSources.ts`. Enabled by default: GSMArena News, TechCrunch Mobile, Android Developers Blog, Google AI Blog, Ars Technica, The Verge (Mobile), Engadget, 9to5Google, 9to5Mac, Apple Newsroom, Samsung Newsroom, Google Pixel Blog. Flip `enabled: false` on any source to skip it.

Environment knobs:
- `NEWS_ALERT_WEBHOOK_URL` (optional): POST payload when anything is queued (runs even on zero, so you can see the pipeline is alive).
- `NEWS_ALERT_EMAIL` (optional): queued-news digest recipient (only sends when ≥1 item was queued).
- `NEWS_AI_REWRITE_ENABLED`, `OPENAI_API_KEY`, `NEWS_AI_REWRITE_MODEL`, `NEWS_AI_REWRITE_TIMEOUT_MS`.
- SMTP (optional, preferred if you want custom mail delivery):
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
  - If SMTP is not configured, system falls back to Resend (`RESEND_API_KEY`).

### Scheduling
- Vercel Cron: `vercel.json` schedules `GET /api/cron/news-fetch` daily at 07:00 UTC (`0 7 * * *`). Hobby plan allows one cron run per day; upgrade to Pro for more frequent crons (e.g. every 6 hours).
- You can trigger a fetch at any time from the admin UI ("Run fetch now") or locally via `npm run news:fetch:all`.
- The route requires `Authorization: Bearer <CRON_SECRET>`. Set `CRON_SECRET` in your Vercel env.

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

