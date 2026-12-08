# CLAUDE.md

Instructions for Claude Code when working in this repository.

## Git workflow (always follow, no need to be asked)

For every task that changes code or files:

1. Start from the latest `main`: `git fetch origin main` and create a new
   branch from `origin/main` (in Claude Code cloud sessions, use the branch
   the session assigns, created from `origin/main`).
2. Commit the changes on that branch with clear commit messages.
3. Push the branch to `origin`.
4. Open a pull request against `main` when the work is done, without waiting
   to be asked, and share the PR link.
5. After any branch is merged into `main`, delete it (both the remote branch
   on `origin` and the local branch).

Never commit or push directly to `main`: every push to `main` is deployed to
production (Heroku app `kinkograph`) by CI once its checks pass. Never run
`npm run deploy` or push to Heroku yourself.

## Before opening the PR

- `npm run lint` — lint and auto-fix
- `npm test` — run the Jest tests

CI (`.github/workflows/ci.yml`) runs the non-fixing checks on every PR:
`npm run lint:check`, `npm run prettier:check`, `npm run typecheck`,
`npm test` and `npm run build`. Run `npm run check` to reproduce most of them
locally, and `npm run prettier` to fix formatting.
