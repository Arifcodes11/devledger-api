# Architecture — DevLedger — API

The Hono backend API of DevLedger, a Hacker News 2.0 community with natural-language AI search.

- **Live:** https://devledger-api-ynsy.onrender.com/health
- **Stack:** Node.js 22 · TypeScript · Hono · Prisma 6 · PostgreSQL (Neon) · BetterAuth · Zod
- Frontend: [devledger-web](https://github.com/Arifcodes11/devledger-web) — live app https://getdevledger.vercel.app
- Individual academic project — built solo (2025).

## Frontend / backend separation

This repository is **backend only**. DevLedger is deliberately split
across two repositories:

| Concern | Repository | Hosting |
| --- | --- | --- |
| Frontend | [devledger-web](https://github.com/Arifcodes11/devledger-web) | Vercel — https://getdevledger.vercel.app |
| Backend API (this repo) | [devledger-api](https://github.com/Arifcodes11/devledger-api) | Render — https://devledger-api-ynsy.onrender.com |
| Database | Neon Postgres (pooled runtime / direct migrations) | Neon free tier |

The frontend calls this API with `credentials: "include"`; CORS allows only
the origins listed in `WEB_CLIENT_URL`, and BetterAuth issues the
cross-site session cookie. This API is the authority for authentication,
ownership checks and what data leaves the server — public responses are
shaped by serializers (for example, user emails are never exposed).

## Repository layout

```
src/
  index.ts            App composition: CORS, logger, route mounting, /health
  routes/             One folder per resource
    authentications/  BetterAuth handler mount
    posts/            Create post; feed/, search/, ai-search/ sub-routes
    comments/ likes/ user/   Authenticated + public read routes
    UnsecurePost/ unSecureUser/  Public reads (no session required)
    middleware/       Session middleware
  integration/        BetterAuth and Prisma client setup
  extras/             Pagination helper, public-user serializer
  utils/environment/  Env validation (fails fast on missing variables)
prisma/               Schema and migrations
scripts/seed.ts       Idempotent demo seed
docs/                 Project documentation and screenshot
Dockerfile            Node 22 image (same start behaviour as Render)
```

## Design notes

- Layering and the reasoning behind it are in
  [PRINCIPLES.md](PRINCIPLES.md); local setup is in
  [DEVELOPMENT.md](DEVELOPMENT.md); hosting is in
  [DEPLOYMENT.md](DEPLOYMENT.md).
- Keep new code in the layer it belongs to: UI in the presentation layer,
  request handling in routes/handlers, reusable logic in shared modules,
  and data access behind its existing boundary. If a change needs a new
  layer or moves files across layers, say so explicitly in the PR.
