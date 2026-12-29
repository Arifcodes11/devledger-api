# DevLedger API — the engine behind the ledger

Backend for [DevLedger](https://getdevledger.vercel.app), a Hacker News
2.0 community with natural-language AI search. This repo is the API
only; the frontend lives in
[devledger-web](https://github.com/Arifcodes11/devledger-web).

**Live API:** https://devledger-api-ynsy.onrender.com ·
**Health:** [`/health`](https://devledger-api-ynsy.onrender.com/health) ·
**Demo login:** `demo@devledger.app` / `Demo@12345`

![DevLedger frontend](docs/screenshot.jpg)

## What it serves

- **Auth** — BetterAuth email/password with cross-site session cookies.
- **Community** — paginated feed, posts, comments (CRUD), likes,
  public/private profiles; ownership checked on every mutation and
  public responses never expose user emails.
- **AI search** — `POST /feeds/ai-search`: TF-IDF cosine ranking over
  titles, bodies and comments (stemming, stop-words, developer synonym
  map), optional Gemini answer grounded in the top results, extractive
  summary otherwise — works with no key.
- **Guardrails** — Zod validation, rate limits, security headers,
  64 KB JSON body cap, and startup that refuses to run (naming what's
  missing) when required env vars are absent.

## Stack

Node.js · TypeScript · Hono 4 · Prisma 6 · PostgreSQL (Neon) ·
BetterAuth · Zod. Render (API) + Neon (pooled runtime / direct
migrations); a `Dockerfile` is included. The free instance sleeps when
idle — first request can take ~a minute; `/health` checks if it's awake.

## Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | Health check |
| POST | `/authentication/sign-up/email` · `/sign-in/email` · `/sign-out` | —/cookie | BetterAuth |
| GET | `/authentication/get-session` | Cookie | Current session |
| GET | `/feeds?page=1&limit=10` | Yes | Latest posts, paginated |
| POST | `/posts` · GET `/posts/:postId` · DELETE `/feeds/:postId` | Yes/—/author | Posts |
| GET | `/feeds/search?q=term` | — | Keyword search |
| POST | `/feeds/ai-search` | Yes | `{query, limit?}` → answer + ranked sources |
| GET/POST/PATCH/DELETE | `/comments/:postId` (+ `/comments/count/:postId`) | Mixed | Comments |
| GET/POST/DELETE | `/likes/:postId` | Optional/Yes | Likes |
| GET/PATCH | `/profile/me` · GET `/users-profile/:userId` | Yes/— | Profiles (no emails exposed) |

## Run it locally

Needs Node.js 20+ and Postgres (a free Neon project works).

```bash
git clone https://github.com/Arifcodes11/devledger-api.git
cd devledger-api
npm install
cp .env.example .env         # fill in the variables below
npm run db:migrate           # prisma migrate deploy
npm run seed                 # demo user + sample posts (idempotent)
npm run dev                  # http://localhost:3000 (frontend: port 4000)
```

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` / `DIRECT_URL` | Yes | Neon **pooled** (runtime) / **direct** (migrations) |
| `BETTER_AUTH_SECRET` | Yes | Long random secret (`openssl rand -base64 32`) |
| `SERVER_URL` | Yes | Public API URL, e.g. `https://devledger-api-ynsy.onrender.com` |
| `WEB_CLIENT_URL` | Yes | Frontend origin(s), comma-separated |
| `PORT` | No | Injected by Render; defaults to 3000 |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | No | Gemini AI-search answers; model defaults to `gemini-2.5-flash` |

## Status & docs

Live on free tiers (Render + Neon; originally Azure, moved to stay up
at no cost). Scripts: `dev`, `build`, `start`, `start:prod` (migrate +
start, the Render command), `seed`, `db:migrate`. Docs:
[Architecture](docs/ARCHITECTURE.md) · [Development](docs/DEVELOPMENT.md) ·
[Deployment](docs/DEPLOYMENT.md) · [Principles](docs/PRINCIPLES.md) ·
[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

Built solo by [Mohd Arif](https://github.com/Arifcodes11), Software Engineer.
MIT licensed — see [LICENSE](./LICENSE).
