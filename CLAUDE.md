# Foodlog I/O

Web app for tracking food, stool consistency (Bristol scale), symptoms and medication to find intolerances. Production: https://foodlog.herrdommel.de. GitHub: `herrdommel/foodlog` (public from the start).

## Working agreements

- This file is the project memory. Keep it current: add decisions, conventions and pitfalls as they come up. Keep it short: it is loaded in every session. Area details go to `docs/notes/` (see "Area notes"), and anything the code or git history already shows does not belong here.
- All files in the repo are written in English.
- No code comments unless explaining a non-obvious why.
- Conventional Commits, tuned for release-please:
  - `feat:` (minor), `fix:` and `perf:` (patch), `feat!:` or a `BREAKING CHANGE:` footer (major).
  - `docs:`, `chore:`, `refactor:`, `test:`, `ci:`, `build:` do not trigger a release.
  - Optional scope, e.g. `feat(auth): add google login`. Subject is imperative, lowercase, no trailing period.
  - Prefer squash merges, so the PR title is the commit message and must follow the same format.
  - Commit per logical unit, only when the maintainer asks for it. Never push without being asked.
- No signatures, co-author lines or "generated with" notes in commits, PRs or files.
- The repo is public. Never put secrets, real credentials, hostnames of internal infrastructure, IPs, usernames or server details into any file, commit, issue or PR. Use placeholders and env variables. Server-specific setup lives outside the repo.
- Secrets: never read or print `.env*` or similar files. Maintain only `.env.example` with placeholders. Never touch the server; give the maintainer instructions, SQL or scripts for server setup.
- Open items and the backlog are maintained by the maintainer outside the repo. Do not create a TODO file.

## Stack

- Node.js 26 (LTS), pnpm 12 workspaces, pinned via `.nvmrc`, `engines` and `packageManager`. Monorepo: `backend/`, `frontend/`, `shared/` (Zod schemas and types), `e2e/`.
- pnpm settings live in `pnpm-workspace.yaml` (never create an `.npmrc`). Dependency build scripts need an explicit entry in `allowBuilds` (argon2, esbuild, sharp).
- Backend: TypeScript, Fastify, Drizzle ORM (MariaDB 12.3 via mysql2, external to the app, dedicated database and user), Zod, Argon2, httpOnly cookie sessions.
- Frontend: React, Vite, TypeScript, Tailwind, TanStack Query, Recharts, i18n (German and English), dark mode, mobile-first.
- Icons: `@tabler/icons-react` (MIT, named imports so unused icons are tree-shaken), always `aria-hidden` when the text carries the meaning. No hand-written inline SVG for icons and no glyph characters such as ×, ‹, ›. Exceptions are artwork (avatars, logo) and generated graphics (QR code, charts).
- Tests: Vitest (backend and frontend), React Testing Library with MSW, Playwright (E2E incl. axe).

## License

- Code: `AGPL-3.0-or-later` (`LICENSE`, `license` field in every `package.json`). All workspace packages are `"private": true`.
- Name "Foodlog I/O" and `frontend/public/brand/` are excluded from the license (all rights reserved), stated in the README.
- Self-hosted Bricolage Grotesque ships its `OFL.txt` next to the font files (required by the SIL OFL).
- Only add dependencies with AGPL-compatible licenses (MIT, Apache-2.0, BSD, ISC, OFL). `node scripts/licenses.mjs check` (CI) fails for anything else in production dependencies; the only exception is sharp's LGPL libvips binary. `node scripts/licenses.mjs notices` runs before the frontend build and dev server and writes the gitignored `frontend/public/licenses/third-party-notices.txt`, linked from the footer.
- Before adding a dependency run `npm view <pkg> deprecated` and check maintenance status. `arctic`/`oslo` are deprecated, do not use them (Google OAuth is plain `fetch` in `backend/src/lib/google.ts`).

## Branding

- Colors: green `#1F6F54`, cream `#F6F3EC`, coral `#FF8A5B`, dark `#17261F`, as design tokens (Tailwind theme / CSS variables), light and dark theme. Dark accent is `#4cb38e` (contrast on cards).
- Logos in `frontend/public/brand/`. The wordmark "Foodlog I/O" is HTML text, not part of the SVG: Bricolage Grotesque Bold, "I/O" in coral on dark/green backgrounds and green on light ones. The font is self-hosted (no Google Fonts requests, privacy).

## Architecture and deployment

- Backend runs on the server in Docker (Compose), image from `ghcr.io/herrdommel/foodlog-backend`. The frontend is a static Vite build served by the host Nginx, which proxies `/api` to the backend. Same origin, no CORS.
- The container reaches MariaDB over TCP via the Docker host gateway. The Compose network has a fixed subnet and the DB user is restricted to it. The DB port must not be exposed publicly.
- SMTP host and credentials come from env and must be replaceable by an external provider through configuration only.
- Migrations (Drizzle) run during deployment before the new backend starts.

## Decisions

- Registration: invite link only by default. Public registration is an admin setting (stored in the DB, default off).
- Email verification on registration and on email change. Password change only via reset link.
- Login: email/password and Google OAuth (authorization code flow), plus two-factor (see `docs/notes/accounts.md`). First admin via CLI command or seed.
- Entry types: meal, drink, symptom, stool, medication/supplement, sleep, stress, all on one timeline, timestamp freely selectable and editable. Timezone per user.
- Ingredients: predefined catalog with allergen categories plus free per-user tags. Templates for fast entry.
- Analysis: correlation of ingredient/category to symptom within a time window, with a minimum number of data points. Always a hint, never a diagnosis. Export as CSV and printable report.
- AI analysis: providers Anthropic and OpenAI, each with the user's own key. Gated by a feature flag.
- Encryption: only users' API keys (and TOTP secrets) are encrypted in the app (AES-256-GCM, master key from env, key id per value for rotation). Other health data is not encrypted at application level; at-rest protection is an operations topic (volume encryption, encrypted backups) documented in the deployment docs. This is a deliberate decision, do not change without asking.
- Security: rate limiting and brute-force protection on login, Argon2, CSRF protection, strict input validation. Account deletion and data export for users (GDPR). Privacy policy and imprint pages.

## Feature flags

- Tables: `feature_flags` (key, enabled globally, default for users) and `user_feature_overrides` (user, key, enabled). Globally off means off for everyone (kill switch). Otherwise a user override wins, else the flag default.
- Flags are defined in code (typed registry in `shared/`), rows are created on demand. Unknown keys are rejected.
- Backend: `app.requireFeature(key)` route guard, 403 with code `feature_disabled`. Frontend: flags come with the session/me endpoint, `useFeature(key)` hides UI. Admin UI: global toggles on the settings page, per-user toggles in user management.
- Flags: `ai_analysis`, `google_login`, `data_export`, `barcode_scan` (default on), `ai_photo` (default off, also needs `ai_analysis`), `ai_describe` (default off, also needs `ai_analysis`), `ai_allergens` (default off, also needs `ai_analysis`), `context_factors` (default on), `email_reminders` (default on, each user still opts in).
- Every new optional feature ships behind a flag. Security controls (two-factor) deliberately have none.

## Dev mode

- `docker compose -f compose.dev.yml up` starts MariaDB (same version as production) and Mailpit. Backend locally with `tsx watch`, frontend with the Vite dev server (proxy to `/api`).
- `pnpm db:seed` creates `demo@example.com` and `admin@example.com` (passwords printed by the script) with 28 days of sample data that contains a lactose to bloating pattern. It is idempotent for those two users and refuses to run in production.
- Google OAuth can be disabled in dev. `AI_MOCK_PROVIDER=true` replaces the AI providers so nothing costs money.
- Rate limits can only be disabled through `AppDeps.disableRateLimit`, used by the E2E server. Never expose that through config.

## CI/CD (GitHub Actions)

- Workflows: `ci.yml` (lint, typecheck, tests incl. integration against MariaDB, build, Docker build without push, Trivy, E2E), `codeql.yml`, `audit.yml` (weekly), `release.yml` (release-please, then image and frontend tarball publish, then the reusable `deploy.yml`).
- Release: release-please opens a release PR (changelog, version). Merging it creates the tag and GitHub release. Images are multi-arch (amd64, arm64) on ghcr.io (`1.2.3`, `1.2`, `1`, `latest`) with SBOM and provenance; the frontend build is attached as a tarball. Tags created with `GITHUB_TOKEN` do not trigger other workflows, which is why publishing lives inside `release.yml`. The footer shows the version from `frontend/package.json` (Vite `define`, `__APP_VERSION__`), which release-please bumps together with the other workspace packages.
- CI and CodeQL runs on the release PR wait until a maintainer clicks "Approve workflows to run". If the PR checks ran against an old `main` (stale `refs/pull/N/merge`), close and reopen the PR. `CHANGELOG.md` and `.release-please-manifest.json` are generated and listed in `.prettierignore`.
- The ruleset "protect main" (set in GitHub, not in the repo) blocks deleting and force pushing `main` and requires the checks `check`, `docker`, `deploy-scripts`, `e2e` and `analyze` for pull requests. Admins can bypass it. When a CI job is renamed, update the required check names there. `e2e` is a gate job over the three `e2e-shard` matrix jobs (each with its own MariaDB, tests are independent per file); keep that name.
- Supply chain: `pnpm audit --audit-level=high` fails CI and runs weekly. Trivy scans the built image (HIGH/CRITICAL, ignore-unfixed) and the latest release weekly. The runtime stage runs `apk upgrade` for libssl3/libcrypto3 because the node base image lags behind Alpine; drop it once the base image has caught up. Dependabot (npm, Docker, Actions) is weekly and grouped. Actions are pinned by commit SHA, workflows use minimal `permissions`, no `pull_request_target` with untrusted code. The base image is pinned by digest. `SECURITY.md` points to private vulnerability reporting.
- `@foodlog/shared` is TypeScript source and a devDependency of the backend. `backend/build.mjs` (esbuild) bundles it into `dist/`, all other dependencies stay external. The frontend consumes it through Vite.
- Backend integration tests run against a real MariaDB (`foodlog_test`, created by `docker/mariadb-init/`, a service container in CI).
- E2E (`e2e/`): `pnpm --filter @foodlog/e2e e2e` runs the suite, `... screenshots` writes PNGs to `e2e/screenshots/` (gitignored). Playwright starts its own backend (`backend/test/e2e-server.ts`, port 3100, in-memory mailer, `/__test/*` helpers) and Vite (port 5174) against `foodlog_test`, so it needs the dev DB (`docker compose -f compose.dev.yml up -d db`) and must not run together with the backend tests. Install Chromium once with `pnpm --filter @foodlog/e2e exec playwright install chromium`.
- To check UI changes visually run the screenshots project and look at the PNGs with the Read tool (light/dark, desktop/mobile, DE/EN). Fix a11y findings instead of weakening the axe check (serious/critical stay at zero).
- Landing page images in `frontend/public/landing/` (dashboard, analysis, AI preview, report; `mobile-` variants for phones without the report) are generated from the demo seed: `pnpm --filter @foodlog/e2e exec playwright test --project=screenshots -g "landing page images"`. Regenerate and commit them when dashboard, analysis or report change visibly.

## Backend notes

- Auth: opaque session tokens (stored as sha256), httpOnly SameSite=Lax cookie `foodlog_session`, 30 days sliding. Mutating requests must carry an `Origin` header equal to `APP_URL` (CSRF protection). Tokens for email verification, reset and email change live in `auth_tokens`, hashed, single use.
- Login is throttled per address as well as per IP: 10 failed attempts within 15 minutes lock that address for the rest of the window (`services/login-throttle.ts`, table `login_attempts` keyed by a hash of the email, 429 `too_many_attempts`, even with the right password). Unknown addresses count the same, so the lock reveals nothing. Known trade-off: someone can lock out a known address for 15 minutes; password reset stays available.
- Email change: a password account re-authenticates with the password and confirms through a link to the new address (`change_email`). An account without a password (Google only) cannot re-authenticate, so the link goes to the current address first (`approve_email_change`); approving applies the change, marks the new address unverified and mails it a verification link. Confirming ends all other sessions (all of them if the link is opened signed out).
- Never reveal whether an email exists (register, forgot password, resend, email change). Login uses a dummy hash for unknown users.
- Google sign-in links to an existing account only because Google verified the email. If the local account was unverified, its password is cleared on linking (prevents pre-registration takeover).
- All timestamps are UTC (`SET time_zone` on every connection).
- Migrations are append-only with a timestamp prefix (`migrations.prefix: 'timestamp'` in `backend/drizzle.config.ts`). Always name a migration (`pnpm db:generate --name <what_it_does>`), otherwise drizzle-kit invents a random name. Never edit or rename a merged migration. If two branches both add one, `meta/_journal.json` conflicts: keep both entries ordered by `when`. Migrations must be backward compatible with the previous release (expand first, contract later), because a rollback does not undo them.
- CLI: `pnpm admin:create <email> <name>` (password via stdin), `pnpm invite:create [email]`. Every new CLI entry point must be listed in `backend/build.mjs`, otherwise it is missing from the image.
- Checklist when adding configuration: `config.ts`, `test/helpers.ts`, `e2e/playwright.config.ts`, `.env.example`, `deploy/env.production.example`, `docs/deployment.md`.

## Conventions

- TypeScript strict, ESM, no `any`.
- Validate with Zod at every API boundary, schemas in `shared/`.
- API errors are uniform: `{ error: { code, message } }`. UI text comes from i18n, not from the backend. With `escapeValue: false`, user text must be passed to `Trans` as React elements, never as values.
- Test layout: unit tests sit next to the code (`foo.ts`, `foo.test.ts`), in all packages. Integration tests that build the app or need the database live in `backend/test/` with their helpers; the frontend keeps its test helpers and setup in `frontend/src/test/`.
- Every feature ships with tests: logic as unit tests, API routes as integration tests, core flows as E2E.
- No native `<select>`: use `components/Select.tsx`. In tests pick values with `choose` from `frontend/src/test/select.ts` (unit) and `e2e/tests/helpers.ts` (E2E).
- Contrast: secondary text is `text-fg/75` or stronger, never `text-accent` on `bg-accent/*`, primary button hover is `bg-brand-hover` (opacity hovers drop below 4.5:1).
- E2E: controlled checkboxes (state from the server) are toggled with `click()` plus `toBeChecked()`, not `check()`. Tests that change global settings restore them in `finally`, the E2E database is shared.

## Area notes

Read the matching file before changing that area. Keep them current like this file.

- `docs/notes/tracking.md`: entries, time handling, templates, ingredient catalog and names, adding a language, barcode scan and photo recognition, sleep and stress.
- `docs/notes/analysis.md`: analysis method and guard rails, CSV export, doctor report.
- `docs/notes/ai.md`: providers, keys and encryption, consent, payload, mock provider.
- `docs/notes/accounts.md`: admin and audit log, privacy, deletion, data export, retention, legal pages, two-factor and passkeys.
- `docs/notes/deployment.md`: compose, deploy and backup scripts, nginx rules and their tests. The operator guide is `docs/deployment.md`.
