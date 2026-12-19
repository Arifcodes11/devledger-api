# Development Principles — DevLedger — API

How the Hono backend API of DevLedger, a Hacker News 2.0 community with natural-language AI search is built and maintained. Individual academic project — built solo (2025).
Maintainer: [Mohammed Arif](https://github.com/Arifcodes11).

## Principles

- **SOLID.** Small units with one responsibility, depending on stable
  interfaces/seams rather than concrete details, so a part can change
  without rewriting its neighbours.
- **DRY.** Shared rules (validation, auth checks, formatting, UI
  primitives) live in one place and are reused, never copy-pasted.
- **KISS.** Prefer the simplest design that solves the real problem;
  complexity must earn its place.
- **YAGNI.** Build for today's verified need, not speculative futures.
  Leave a clean seam where growth is likely instead of building it now.
- **Separation of concerns / layered design.** Presentation, transport
  (routes/API), domain logic and data access stay in distinct layers with
  one-way dependencies. See [ARCHITECTURE.md](ARCHITECTURE.md).
- **12-Factor.** Configuration comes from the environment, backing
  services are attached resources, logs go to stdout, and the same build
  runs locally and in production. See [DEPLOYMENT.md](DEPLOYMENT.md).
- **Secure by design.** Least privilege, validate all input, never commit
  secrets, and enforce authorization on the server side of any trust
  boundary — client-side checks are UX, not security.
- **Testing & verification.** Changes are verified before merge (lint,
  production build, and exercising the affected flow end to end). There
  is currently no automated test suite in this repository; adding one for
  the highest-risk logic is welcome, and new logic should be written so
  it can be tested in isolation. Never claim a check passed that was not
  run.
- **Conventional Commits.** Commit messages follow
  `type(scope): summary` (`feat`, `fix`, `docs`, `refactor`, `chore`, …)
  so history stays readable and releases can be derived from it.
- **Pull-request reviews.** Every change lands through a PR that states
  what changed and how it was verified, stays small and focused, and is
  reviewed against these principles before merge. No direct pushes of
  unreviewed feature work to `main`.

## How this shows up in this codebase

- **Layered architecture.** `src/index.ts` only composes the app (CORS, logging, route mounting); each resource owns its routes under `src/routes/`; Prisma and BetterAuth setup are isolated in `src/integration/`.
- **Single responsibility (SOLID).** Session checking lives in `src/routes/middleware/session-middleware.ts`, pagination in `src/extras/pagination.ts`, and public user shaping in `src/extras/public-user.ts` — routes stay focused on their resource.
- **DRY.** All authenticated routes share the same session middleware and pagination helper instead of repeating auth and paging logic per endpoint.
- **KISS / YAGNI.** AI search is TF-IDF ranking in-process with an optional Gemini summary and an extractive fallback — no vector database or paid service is needed at this scale, and it works with no API key.
- **Secure by design.** Ownership is checked on every mutation, public serializers never expose emails, CORS is an explicit origin allow-list, and the server refuses to start when required env vars are missing.
- **12-Factor config & backing services.** Database URLs, auth secret and origins come from the environment; Neon Postgres and the optional Gemini API are attached services, swappable without code changes.

## Related docs

- [Architecture](ARCHITECTURE.md) · [Development](DEVELOPMENT.md) ·
  [Deployment](DEPLOYMENT.md) · [Contributing](../CONTRIBUTING.md)
