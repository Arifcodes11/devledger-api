# Development — DevLedger — API

## Local setup

Prerequisites: Node.js 20+ and a Postgres database (a free Neon
project works).

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL / DIRECT_URL / BETTER_AUTH_SECRET
npm run db:migrate     # prisma migrate deploy
npm run seed           # demo user + sample posts/comments/likes (idempotent)
npm run dev            # http://localhost:3000
```

The frontend runs separately on http://localhost:4000 (see
[devledger-web](https://github.com/Arifcodes11/devledger-web)).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server with reload |
| `npm run build` | Prisma generate + TypeScript build to `dist/` |
| `npm run start` | Run the built server |
| `npm run start:prod` | Migrate, then run (Render start command) |
| `npm run seed` | Idempotent demo seed |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:validate` | `prisma validate` |

## Environment variables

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

Never commit real secrets. Local values belong in an untracked env file;
production values belong in the hosting provider's settings. If a secret
is ever pasted into chat, an issue or a commit, rotate it immediately.

## Workflow

1. Branch from `main` with a descriptive name (`feat/…`, `fix/…`,
   `docs/…`).
2. Make one focused change; keep formatting consistent with
   `.editorconfig`.
3. Verify (below), then open a PR using the template. Commits follow
   Conventional Commits — see [PRINCIPLES.md](PRINCIPLES.md).
4. Address review comments; squash-merge once approved and verified.

## Verification checklist

- `npm run build` passes and the server starts with a complete `.env`.
- `GET /health` returns `status: "ok"`.
- Sign in with the demo account and exercise feed, post, comment, like,
  keyword search and `POST /feeds/ai-search`.
- Confirm https://devledger-api-ynsy.onrender.com/health returns 200
  after deploy (allow for free-tier wake-up).

There is currently no automated test suite in this repository, so the
manual checks above are the merge gate — run them and state the result
honestly in the PR.
