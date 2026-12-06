# My Love

![Tests](https://github.com/Sallvainian/My-Love/actions/workflows/test.yml/badge.svg)
![Deploy](https://github.com/Sallvainian/My-Love/actions/workflows/deploy.yml/badge.svg)

A private app for one couple: a shared daily question with a streak, a love-notes chat, photos, daily love messages and countdowns to the dates that matter. It runs as a website you can install to the Home Screen (a Progressive Web App) and as an iOS app that wraps the same code. Built with React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Zustand and Supabase.

**Live**: https://my-love.sallvain.workers.dev/

## Features

- **Daily question** — One this-or-that question a day. Each partner picks, and the answers show once both have picked. A streak counts the days you both answered, with a celebration screen every 25 days. You can nudge your partner, write tomorrow's question when it is your turn, and look back through past questions.
- **Love Notes** — A chat between the two of you, with pictures. Reply to a daily question from the chat, edit a note for 15 minutes after sending it, or remove it. A text note written offline is sent when the connection returns.
- **Photos** — Upload photos with captions and browse them in a gallery with a full-screen viewer.
- **Home** — How long you've been together, counted live, plus countdowns to birthdays, the wedding, events and anniversaries, and a daily love message you can favorite. Your own custom messages are managed at `/admin`.
- **Partner** — Find your partner by email and send a request to link accounts. Once linked, the page shows your streak and past questions.
- **Notifications** — A bell in the header keeps a history of what your partner did (new and old). The iOS app also gets push notifications, each kind with its own on/off switch, and reminders before a date.
- **Settings** — Profile (name, birthday), partner, dates (events, anniversaries, "Together since", wedding, birthdays), notifications (iOS app), whether photos download over mobile data, log out of this device or of all devices.
- **Sign-in** — Email and password, or Google.
- **Light and dark** — Follows the device's appearance setting.
- **Offline** — Loads without a connection and shows what was last loaded.
- **Privacy** — Row Level Security on every table: only you and your partner can read your data.

The mood tracker and the Poke/Kiss screens are retired: nothing in the app opens them, and their code stays in the repo only until it is removed.

## Quick Start

### Prerequisites

- [mise](https://mise.jdx.dev) — installs the Node.js and Supabase CLI versions pinned in `.mise.toml` (Node 26, Supabase CLI 3.5.0)
- Docker — the Supabase CLI runs the local backend in it
- [fnox](https://fnox.jdx.dev) with the [age](https://age-encryption.org) key — only to run against the hosted project; the local setup below needs no secrets

### Setup

```bash
git clone https://github.com/Sallvainian/My-Love.git
cd My-Love
mise install            # Node and the Supabase CLI, at the pinned versions
npm install
supabase start          # Local Supabase (Postgres, Auth, Realtime, Storage)
npm run dev:local       # Dev server against local Supabase, no secrets needed
```

Open http://localhost:5173 in your browser. The sign-in screen has no sign-up, so create a local account first in Supabase Studio (http://localhost:54323, under Authentication).

Use the Supabase CLI version pinned in `.mise.toml`, never another one on your PATH: other versions generate different types and bundle different service images.

## Development

```bash
npm run dev:local             # Vite against local Supabase (.env.test, no secrets)
fnox exec -- npm run dev      # Dev server against the hosted project (cleanup wrapper)
fnox exec -- npm run dev:raw  # The same, Vite directly
fnox exec -- npm run build    # Production build (tsc + vite)
npm run typecheck             # tsc -b --force (app, node and test projects)
npm run lint                  # ESLint
npm run lint:fix              # ESLint --fix
npm run db:types              # Regenerate src/types/database.types.ts from the local database
npm run deadcode              # Knip: unused files, exports and dependencies
npm run test:ci-local         # Lint, typecheck, unit, E2E and burn-in, as CI runs them
```

`dev`, `dev:raw` and `build` need the `fnox exec --` prefix. Without it they still start or finish cleanly, but the app throws "Supabase configuration missing" in the browser.

`AGENTS.md` holds the project's rules, conventions and known pitfalls; read it before changing code.

## Testing

| Tier           | Tool                    | Command                    | Scope                                       |
| -------------- | ----------------------- | -------------------------- | ------------------------------------------- |
| Unit           | Vitest + happy-dom      | `npm run test:unit`        | Components, stores, services                |
| E2E            | Playwright (Chromium)   | `npx playwright test --project=chromium` | Full user flows in a browser (`tests/e2e`) |
| API            | Playwright (no browser) | `npx playwright test --project=api` | Database rules, RPCs, Edge Functions, push (`tests/api`) |
| Integration    | Playwright (no browser) | `npm run test:integration` | Migrations and RPCs (`tests/integration`)   |
| Database       | pgTAP via Supabase CLI  | `npm run test:db`          | SQL functions, RLS policies                 |
| Edge Functions | Deno                    | `deno test --no-lock supabase/functions/<name>/` | The functions' own unit tests |
| iOS shell      | Swift, compiled on a Mac | `zsh scripts/push-presentation/test.zsh`, `zsh scripts/pushed-streak/test.zsh` | The shell's push rules, no simulator |
| Live           | Playwright              | Runs in the deploy workflow | The Daily question on the live site (`tests/live`) |

```bash
# Unit
npm run test:unit              # Run all
npm run test:unit:watch        # Watch mode
npm run test:unit:coverage     # With coverage (25% threshold), shuffled as CI runs it
npx vitest run tests/unit/services/moodService.test.ts --silent  # Single file

# Playwright (needs `supabase start` first)
npm run test:e2e               # Every Playwright project
npm run test:e2e:ui            # Playwright UI mode
npm run test:p0                # Priority 0 only
npm run test:p1                # Priority 0 and 1
npx playwright test tests/e2e/navigation/dock.spec.ts  # Single file

# Database
npm run test:db

# Smoke (checks the files in dist/; never loads the app)
npm run test:smoke
```

The API project's Edge Function specs need the local edge runtime running; without it those calls answer 503.

## Architecture

### State

One Zustand store (`src/stores/useAppStore.ts`) composed from the slices in `src/stores/slices/`. There is no router library: the open view is `currentView` in `navigationSlice`, kept in step with the URL.

### Offline data

What each account last loaded is saved on the device in IndexedDB (`src/services/localCopy.ts`) and shown first, and offline. Love notes and daily-question picks made offline wait in their own queues (`noteQueue.ts`, `pickQueue.ts`) and are sent when the connection returns. Signing out deletes the account's saved data from the device; only writes not yet sent stay, for their owner's next sign-in.

### Backend (Supabase)

Postgres with Row Level Security on every table, Auth, Storage for photos and note pictures, and Realtime for live updates between partners. The schema lives in `supabase/migrations/`. Two Edge Functions (`supabase/functions/`): `send-push` sends push notifications to the iOS app through Apple, and `upload-love-note-image` takes a love note's picture. Scheduled database jobs (`pg_cron`) send the evening reminder for the daily question and write date reminders into the bell.

```bash
supabase start                    # Start the local stack
supabase db reset                 # Reset it and re-run every migration
supabase migration new <name>     # Create a new migration
npm run db:types                  # Regenerate the TypeScript types (never edit them by hand)
```

### iOS app

A [Capacitor](https://capacitorjs.com) shell in `ios/` wraps the same web build and adds push notifications, date reminders, haptics and native Google sign-in. Build it with `fnox exec -- npm run ios:sync`, then run from `ios/App` in Xcode. Web changes reach installed copies without a reinstall: every deploy publishes an update bundle that the app downloads and applies. Native changes (Swift, plugins, `capacitor.config.ts`) need a reinstall. `scripts/sim-driver/` drives the app on a simulator for checks; its `README.md` explains how.

### Secrets

[fnox](https://fnox.jdx.dev) with the `age` provider. Secrets are encrypted inline in `fnox.toml` (safe to commit) and decrypted at run time with the age key. Never write a secret into `.env` or source.

| File           | Committed | Purpose                                   |
| -------------- | --------- | ----------------------------------------- |
| `.mise.toml`   | Yes       | Tool versions (Node, Supabase CLI)        |
| `fnox.toml`    | Yes       | Age-encrypted secrets                     |
| `.env.example` | Yes       | Template with placeholder values          |
| `.env.test`    | Yes       | Local Supabase values for `dev:local` and tests |

```bash
fnox exec -- <command>    # Run with decrypted secrets
fnox set KEY "value"      # Encrypt and store a secret
fnox get KEY              # Decrypt and retrieve
fnox check                # Verify all secrets resolve
```

## Project Structure

```
My-Love/
├── src/
│   ├── components/
│   │   ├── DailyQuestion/        # The daily question, streak and milestones
│   │   ├── love-notes/           # Chat
│   │   ├── PhotoGallery/         # Photo grid and viewer
│   │   ├── PhotoUpload/          # Photo upload
│   │   ├── PartnerView/          # Partner linking, streak card, past questions
│   │   ├── RelationshipTimers/   # Home countdown cards
│   │   ├── DailyMessage/         # Home's daily love message
│   │   ├── Settings/             # Settings and its pages
│   │   ├── Navigation/           # Header, dock and notifications bell
│   │   ├── AdminPanel/           # Custom message editor (/admin)
│   │   ├── LoginScreen/          # Sign-in
│   │   └── ...                   # MoodTracker, PokeKissInterface and friends are retired
│   ├── stores/
│   │   ├── useAppStore.ts        # Root Zustand store
│   │   └── slices/               # State slices
│   ├── api/                      # Supabase client, auth, realtime, API calls
│   ├── services/                 # IndexedDB, local copies, queues, push, updates
│   ├── hooks/                    # React hooks
│   ├── sw.ts                     # Service worker
│   ├── data/                     # Default messages
│   ├── types/                    # TypeScript types (database.types.ts is generated)
│   └── utils/                    # Date helpers, message rotation, haptics
├── tests/
│   ├── e2e/                      # Playwright browser specs
│   ├── api/                      # Playwright API specs
│   ├── integration/              # Playwright integration specs
│   ├── live/                     # Post-deploy check of the live site
│   ├── unit/                     # Vitest unit tests
│   └── support/                  # Fixtures, factories, helpers
├── supabase/
│   ├── config.toml
│   ├── functions/                # Edge Functions (send-push, upload-love-note-image)
│   ├── migrations/               # SQL migrations
│   ├── seed.sql                  # Local-only seed
│   └── tests/                    # pgTAP database tests
├── ios/                          # Capacitor iOS shell (Xcode project)
├── scripts/                      # Dev, test, deploy and simulator scripts
├── wrangler.jsonc                # The Cloudflare Worker that serves the site
└── .github/workflows/            # CI/CD pipelines
```

## CI/CD

### Test Pipeline (`.github/workflows/test.yml`)

Runs on pull requests, pushes to `main` and every night at 02:00 UTC. On a pull request, each stage runs only when the files it covers changed; pushes to `main` and the nightly run always run everything.

- Lint & Type Check (ESLint, tsc, and the Edge Functions' Deno tests)
- Unit Tests (Vitest with coverage)
- Database Tests (pgTAP, and a check that the generated types are current)
- Backend Tests (Playwright `integration` and `api` projects)
- iOS Shell Swift Tests (on a macOS runner)
- E2E Tests (Playwright, sharded across 4 runners)
- Burn-in (flaky test detection, 3 shards: a pull request's changed specs 3 times, every spec 10 times nightly)
- Test Summary (the only required status check for merge)

### Deploy Pipeline (`.github/workflows/deploy.yml`)

On push to `main`: apply migrations → deploy Edge Functions → build, smoke test and package the iOS app's update → `wrangler deploy` to Cloudflare Workers → health check → sign in on the live site and check the Daily question. A push that only touches tests, markdown or other files that cannot reach the site does not deploy.

### Other Workflows

- `bundle-size.yml` — PR bundle size comparison
- `codeql.yml` — Security analysis
- `dependency-review.yml` — Flags risky dependency changes on PRs
- `dependabot-auto-merge.yml` — Turns on auto-merge for Dependabot's PRs, which are only security fixes (version updates are Renovate's, `renovate.json`)
- `supabase-migrations.yml` — Migration validation on PRs that touch `supabase/migrations/` or `supabase/config.toml`
- `claude-code-review.yml` — Claude reviews every PR
- `claude.yml` — Answers `@claude` mentions on issues and PRs
- `lighthouse.yml` — Performance audit after each deploy

## Deployment

### GitHub Secrets

| Secret                                  | Purpose                                                    |
| --------------------------------------- | ---------------------------------------------------------- |
| `VITE_SUPABASE_URL`                     | Supabase project URL (build-time)                          |
| `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | Supabase publishable key (build-time)                      |
| `SUPABASE_ACCESS_TOKEN`                 | Supabase CLI auth for migrations and Edge Functions        |
| `SUPABASE_DB_PASSWORD`                  | Production database password for applying migrations       |
| `CLAUDE_BOT_PASSWORD`                   | Test login the post-deploy live check signs in with        |
| `CLAUDE_BOT_PARTNER_PASSWORD`           | That test login's partner, for the same check              |
| `CLAUDE_CODE_OAUTH_TOKEN`               | Claude review and `@claude` workflows                      |
| `CLOUDFLARE_API_TOKEN`                  | `production` environment: token for `wrangler deploy`      |
| `CLOUDFLARE_ACCOUNT_ID`                 | `production` environment: Cloudflare account of the Worker |

The repository variable `SITE_URL` (`https://my-love.sallvain.workers.dev/`) is the address the post-deploy health check, the live check and the Lighthouse workflow test. `SUPABASE_PROJECT_ID` names the production project that migrations and Edge Functions are deployed to.

The keys `send-push` signs Apple pushes with (`APNS_KEY_P8`, `APNS_KEY_ID`, `APNS_TEAM_ID`) are secrets of the Supabase project, not of GitHub.

### Cloudflare Workers

1. `wrangler.jsonc` defines the Worker: an assets-only Worker named `my-love` serving `dist/` in single-page-application mode, at the root of its origin. Never rename it: the name is part of the address, and a new address strands the data saved on every device.
2. Pushes to `main` auto-deploy via the deploy workflow. To deploy by hand, build with secrets first — `fnox exec -- npm run build`, then `npx wrangler deploy` (after `npx wrangler login`).

## Installing on Mobile

**iOS (web app)**: Safari > Share > "Add to Home Screen"
**iOS (app)**: built and installed from Xcode, see [iOS app](#ios-app)
**Android**: Chrome > Menu > "Install app"

## Built With

- [React 19](https://react.dev/) — UI framework
- [TypeScript](https://www.typescriptlang.org/) — Type safety
- [Vite](https://vite.dev/) — Build tool
- [Tailwind CSS v4](https://tailwindcss.com/) — Styling
- [Motion](https://motion.dev/) — Animations
- [Zustand](https://zustand.docs.pmnd.rs/) — State management
- [Supabase](https://supabase.com/) — Database, auth, storage, realtime, Edge Functions
- [Capacitor](https://capacitorjs.com/) — iOS shell
- [Cloudflare Workers](https://workers.cloudflare.com/) — Hosting
- [Playwright](https://playwright.dev/) — E2E, API and integration testing
- [Vitest](https://vitest.dev/) — Unit testing
- [mise](https://mise.jdx.dev/) — Tool version management
- [fnox](https://fnox.jdx.dev/) — Secrets management

## License

MIT — see `license.md`.
