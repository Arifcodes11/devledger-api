# Deployment — DevLedger — API

Hosted on **Render (Free web service)** with **Neon Postgres (free)** —
no card required.

- Build command: `npm install && npm run build`
- Start command: `npm run start:prod` (runs `prisma migrate deploy`, then
  starts the server). The included `Dockerfile` (Node 22) behaves the same.
- Set every required env var in Render. `SERVER_URL` must be the Render
  URL and `WEB_CLIENT_URL` the Vercel frontend origin.
- Verify with `GET /health`:
  https://devledger-api-ynsy.onrender.com/health

Notes:

- Render free services sleep when idle; the first request can take about
  a minute.
- Rollback is reverting the commit and redeploying; migrations are
  applied forward by `prisma migrate deploy`, so schema changes must stay
  backward-compatible within a deploy.
- Originally deployed on Microsoft Azure; moved to Render + Neon + Vercel
  free tiers because Azure's free subscription is time-limited.

## Environment variables (production)

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon **pooled** connection string (runtime) |
| `DIRECT_URL` | Yes | Neon **direct** connection string (migrations) |
| `BETTER_AUTH_SECRET` | Yes | Long random secret (`openssl rand -base64 32`) |
| `SERVER_URL` | Yes | Public URL of this API |
| `WEB_CLIENT_URL` | Yes | Frontend origin(s), comma-separated (CORS + auth trust) |
| `PORT` | No | Injected by Render; defaults to 3000 |
| `GEMINI_API_KEY` | No | Enables Gemini answers for AI search |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash` |

## Release & rollback

- `main` is the deployable branch; merge only verified PRs.
- Record user-visible changes in [CHANGELOG.md](../CHANGELOG.md) under
  *Unreleased*.
- To roll back, revert the offending commit and redeploy (or promote the
  previous deployment in the hosting dashboard), then verify the live URL
  above returns 200.
