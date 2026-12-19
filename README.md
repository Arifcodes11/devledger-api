# DevLedger — API

**Technology news and discussion for engineers.**

Backend for DevLedger, a Hacker News 2.0 community with natural-language
AI search. Hono + Prisma + BetterAuth on Postgres, deployed on free tiers.

- **Live API:** https://devledger-api-ynsy.onrender.com · health: [`/health`](https://devledger-api-ynsy.onrender.com/health)
- **Frontend:** [devledger-web](https://github.com/Arifcodes11/devledger-web) — live app https://getdevledger.vercel.app
- **Built:** 2025
- Individual academic project — built solo (2025)

> This repo is the **backend only**. The frontend lives in [devledger-web](https://github.com/Arifcodes11/devledger-web).
- **Demo login:** `demo@devledger.app` / `Demo@12345`

<p align="center"><img src="docs/screenshot.jpg" alt="DevLedger frontend" width="720"><br /><sub>DevLedger frontend — <a href="https://getdevledger.vercel.app">getdevledger.vercel.app</a> (this repo is the API behind it)</sub></p>

## Features

- Email/password auth with BetterAuth (cross-site session cookies)
- Posts, paginated feed, comments (CRUD), likes, profiles
- **Natural-language AI search** (`POST /feeds/ai-search`): TF-IDF cosine
  ranking over post titles, bodies and comments with stemming, stop-words
  and a developer synonym map; optional Gemini-generated answer grounded
  in the top results, extractive summary otherwise — works with no key
- Keyword search, ownership checks on every mutation, public responses
  never expose user emails, clear env validation at startup

## Stack

Node.js 22 · TypeScript · Hono · Prisma 6 · PostgreSQL (Neon) ·
BetterAuth · Zod

## Architecture

```
Vercel (devledger-web, Next.js)
   │  fetch + credentials:"include"
   ▼
Render (this repo, Hono API) ──► Neon Postgres (pooled runtime / direct migrations)
   │
   └────► Gemini API (optional, AI-search answers only)
```

## API

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | — | Health check |
| POST | `/authentication/sign-up/email` | — | Sign up (BetterAuth) |
| POST | `/authentication/sign-in/email` | — | Log in (BetterAuth) |
| POST | `/authentication/sign-out` | Cookie | Log out (BetterAuth) |
| GET | `/authentication/get-session` | Cookie | Current session (BetterAuth) |
| GET | `/feeds?page=1&limit=10` | Yes | Latest posts, paginated (`total`, `totalPages`) |
| POST | `/posts` | Yes | Create a post `{title, text}` |
| GET | `/posts/:postId` | — | Single post |
| DELETE | `/feeds/:postId` | Yes (author) | Delete your post |
| GET | `/feeds/search?q=term` | — | Keyword search |
| POST | `/feeds/ai-search` | Yes | Natural-language search `{query, limit?}` → `{answer, answerSource, data[]}` with relevance |
| GET | `/comments/:postId` | — | Comments for a post (newest first) |
| GET | `/comments/count/:postId` | — | Comment count |
| POST | `/comments/:postId` | Yes | Add a comment `{content}` |
| PATCH | `/comments/:commentId` | Yes (author) | Edit your comment |
| DELETE | `/comments/:commentId` | Yes (author) | Delete your comment |
| GET | `/likes/:postId` | Optional | `{liked, count}` |
| POST | `/likes/:postId` | Yes | Like a post |
| DELETE | `/likes/:postId` | Yes | Unlike a post |
| GET | `/profile/me` | Yes | Your profile + posts/liked/commented |
| PATCH | `/profile/me` | Yes | Update `{name, about, image}` (email not editable here) |
| GET | `/users-profile/:userId` | — | Public profile (no email) + posts |

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon **pooled** connection string (runtime) |
| `DIRECT_URL` | Yes | Neon **direct** connection string (migrations) |
| `BETTER_AUTH_SECRET` | Yes | Long random secret (`openssl rand -base64 32`) |
| `SERVER_URL` | Yes | Public URL of this API, e.g. `https://devledger-api-ynsy.onrender.com` |
| `WEB_CLIENT_URL` | Yes | Frontend origin(s), comma-separated, e.g. `https://getdevledger.vercel.app` |
| `PORT` | No | Injected by Render; defaults to 3000 |
| `GEMINI_API_KEY` | No | Enables Gemini answers for AI search (free key from Google AI Studio) |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash` |

The server refuses to start and names any missing required variables.
See `.env.example`.

## Local setup

Prerequisites: Node.js 20+, a Postgres database (free Neon project works).

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL / DIRECT_URL / secret
npm run db:migrate     # prisma migrate deploy
npm run seed           # demo user + sample posts/comments/likes (idempotent)
npm run dev            # http://localhost:3000
```

Frontend runs on http://localhost:4000 (see `devledger-web`).

## Seed

Creates the demo account through the real BetterAuth sign-up API (correct
password hashing), a second author, ~10 posts, comments and cross-likes.
Safe to re-run — existing rows are skipped.

```bash
# Against Neon, with the same env as production:
DATABASE_URL="<neon pooled>" DIRECT_URL="<neon direct>" \
BETTER_AUTH_SECRET="<render secret>" \
SERVER_URL="https://devledger-api-ynsy.onrender.com" \
WEB_CLIENT_URL="https://getdevledger.vercel.app" \
npm run seed
```

## Deployment (free tier, no card)

**Database — Neon:** create a free project; copy the pooled URL to
`DATABASE_URL` and the direct URL to `DIRECT_URL`.

**API — Render (Free web service):**

- Build command: `npm install && npm run build`
- Start command: `npm run start:prod` (runs `prisma migrate deploy`, then starts)
- Or deploy the included `Dockerfile` (Node 22, same start behaviour).
- Set every required env var above. `SERVER_URL` must be the Render URL;
  `WEB_CLIENT_URL` must be the Vercel URL.

**Web — Vercel:** deploy `devledger-web` with
`NEXT_PUBLIC_SERVER_URL=https://devledger-api-ynsy.onrender.com`.

Render free services sleep when idle — first request can take ~a minute;
`/health` is handy for checking whether it is awake.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server with reload |
| `npm run build` | Prisma generate + TypeScript build to `dist/` |
| `npm run start` | Run the built server |
| `npm run start:prod` | Migrate, then run (Render start command) |
| `npm run seed` | Idempotent demo seed |
| `npm run db:migrate` | `prisma migrate deploy` |

## Deployment note

Originally deployed on Microsoft Azure. Moved to Vercel + Render + Neon
free tiers because Azure's free subscription is time-limited (popular
services free for 12 months, then pay-as-you-go) — this setup stays live
long-term at no cost.

## Security

- **Auth:** BetterAuth email/password (8–128 chars), httpOnly session cookies
  (`Secure; SameSite=None` cross-site in production), built-in auth rate
  limiting plus Hono rate limits on sign-in (10/15 min/IP), sign-up
  (10/hour/IP), post creation (20/hour/user), comments (60/hour/user) and
  AI search (20/min/user). Rate-limit state is in-memory per instance —
  suitable for the single free-tier instance; use a shared store to scale out.
- **CORS:** credentialed requests only from `https://getdevledger.vercel.app`
  (plus configured `WEB_CLIENT_URL` origins and localhost for development).
- **Headers & limits:** security headers on every response (CSP `default-src
  'none'`, X-Frame-Options DENY, nosniff, HSTS, no-referrer), 64 KB JSON body
  limit, validated input lengths (Zod), capped pagination/search/profile lists.
- **Authorization:** every mutation checks ownership (posts, comments, likes,
  profile); public responses never expose user emails.
- **Data:** Prisma parameterized queries only (no raw SQL), secrets only via
  environment variables, generic 500 errors (no stack traces leaked).

## Development & project structure

Frontend: [devledger-web](https://github.com/Arifcodes11/devledger-web) — live app https://getdevledger.vercel.app

| Document | Contents |
| --- | --- |
| [docs/PRINCIPLES.md](docs/PRINCIPLES.md) | Development principles (SOLID, DRY, KISS, YAGNI, 12-Factor, secure by design) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Frontend/backend separation and repository layout |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Local setup, scripts and verification checklist |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Hosting, environment and rollback |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |

## Author

Built by [Mohammed Arif](https://github.com/Arifcodes11).

© 2025 Mohammed Arif. All rights reserved.
