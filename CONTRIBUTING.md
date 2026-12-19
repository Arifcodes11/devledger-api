# Contributing to DevLedger — API

Thanks for your interest. This project is maintained by
[Mohammed Arif](https://github.com/Arifcodes11). Individual academic project — built solo (2025).

## Before you start

- Read [docs/PRINCIPLES.md](docs/PRINCIPLES.md) and
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — changes should fit the
  existing layers.
- For anything beyond a small fix, open an issue first so the approach
  can be agreed before code is written.
- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Making a change

1. Fork and branch from `main` (`feat/…`, `fix/…`, `docs/…`).
2. Set up locally per [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
3. Keep the PR small and focused; do not reformat unrelated files.
4. Use Conventional Commits (`feat: …`, `fix: …`, `docs: …`).
5. Verify your change (lint/build/manual flow as applicable) and fill in
   the PR template honestly, including what you did **not** test.
6. Never commit secrets, real user data, or generated build output.

## Reporting bugs / requesting features

Use the issue templates. Include reproduction steps, expected vs actual
behaviour, and your environment. For security issues, follow
[SECURITY.md](SECURITY.md) instead of opening a public issue.
