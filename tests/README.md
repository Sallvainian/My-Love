# My-Love Test Suite

Production-ready **fullstack** test infrastructure using Playwright with `@seontechnologies/playwright-utils`.

**Stack**: React 19 + Vite 8 + Supabase (migrations, RPCs, RLS policies, pgTAP)

## Quick Start

```bash
# Prerequisites: local Supabase must be running for E2E tests
supabase start

# Run every Playwright project (E2E, API, integration)
npm run test:e2e

# Run tests with UI mode (interactive)
npm run test:e2e:ui

# Run tests in debug mode
npm run test:e2e:debug

# Run specific test file
npx playwright test tests/e2e/navigation/dock.spec.ts
```

## Priority Tags

All tests are tagged with priority levels in their name:

- **[P0]** Critical paths
- **[P1]** High priority
- **[P2]** Medium priority
- **[P3]** Low priority

CI runs every test whatever its tag; the tags are for choosing a smaller run by hand.

```bash
# Run only P0 tests
npm run test:p0

# Run P0 + P1 tests
npm run test:p1

# Custom grep
npx playwright test --grep "\\[P2\\]"
```

## Directory Structure

```
tests/
├── e2e/                            # End-to-end test files (Playwright, Chromium)
│   ├── account-data/               # What sign-out deletes, cross-device data
│   ├── auth/                       # Authentication flows
│   ├── daily/                      # Daily question and streak
│   ├── errors/
│   ├── home/                       # Home view, events dashboard
│   ├── navigation/                 # Dock + routing
│   ├── notes/                      # Love notes
│   ├── offline/
│   ├── partner/                    # Partner linking, streak, past questions
│   ├── photos/
│   └── settings/                   # Settings pages, events CRUD
├── api/                            # API-level tests (separate Playwright project, no browser)
│   ├── events-wire-contract.spec.ts
│   ├── couple-broadcast-authorization.spec.ts
│   └── …                          # Database rules, storage, Edge Functions, push
├── integration/                    # Integration tests — no browser
│   ├── example-rpc.spec.ts         # Admin-client events seed/cleanup
│   └── …                          # Migration replay specs
├── live/                           # Post-deploy check of the live site (playwright.live.config.ts)
├── unit/                           # Unit tests (Vitest + happy-dom)
│   ├── a11y/
│   ├── api/
│   ├── components/
│   ├── config/
│   ├── helpers/
│   ├── hooks/
│   ├── scripts/
│   ├── services/
│   ├── stores/
│   ├── supabase/
│   └── utils/
├── support/                        # Test infrastructure
│   ├── merged-fixtures.ts          # Main entry — import { test, expect } from here
│   ├── auth/
│   │   ├── global-setup.ts         # Provisions this run's test accounts
│   │   ├── worker-pool.ts          # Which accounts and dev server port a run uses
│   │   └── run-lock.ts             # Keeps runs started at the same time apart
│   ├── fixtures/
│   │   ├── index.ts                # Custom fixtures (supabaseAdmin, supabaseAsUser, coupleEvents)
│   │   ├── auth.ts                 # Worker-isolated auth with partner identity
│   │   └── …
│   ├── factories/
│   │   ├── index.ts                # TypedSupabaseClient export
│   │   ├── events.ts               # resolveWorkerPairIds, seedEvents, clearPairEvents
│   │   └── …
│   └── helpers/                    # No barrel: import each helper by its own path
│       ├── navigation.ts           # Dock navigation (navigateTo, dockShown)
│       ├── events.ts               # Event seeding, page clocks, waits clear of the day's turns
│       ├── reads.ts                # Supabase read globs (the *_READ constants)
│       ├── rls-security.ts
│       ├── supabase.ts             # Supabase admin client, token acquisition
│       └── …
├── setup.ts                        # Vitest setup (browser API mocks)
└── README.md
```

## Architecture

### Fixture Composition Pattern

All E2E, API, and integration tests import from `merged-fixtures.ts` which combines playwright-utils fixtures with custom project fixtures via `mergeTests`:

**playwright-utils fixtures:**

- `apiRequest` — Typed HTTP client with schema validation
- `recurse` — Polling for async operations
- `log` — Playwright report-integrated logging
- `interceptNetworkCall` — Network spy/stub for UI tests
- `networkErrorMonitor` — Automatic HTTP 4xx/5xx detection (with Supabase noise exclusions)

**Custom project fixtures:**

- `supabaseAdmin` — Admin client with service role key for test data manipulation
- `supabaseAsUser` — User-scoped client so RLS applies
- `coupleEvents` — Events seeding for this worker's couple, cleared before and after
- `authOptions` / `partnerUserIdentifier` — Worker-isolated storage state (primary + partner)

### Worker-Isolated Auth

Tests run in parallel with worker-scoped auth isolation:

- Auth setup creates a pair of test users (primary + partner) for each worker of the run, from a pool sized to CPU count (at least 8)
- Each Playwright worker gets its own authenticated storage state
- Partners are pre-linked for two-context specs
- Pool size is configurable via `PLAYWRIGHT_AUTH_POOL_SIZE` env var

### Data Factories

Test data is seeded through the admin client, not UI interactions:

```typescript
import {
  resolveWorkerPairIds,
  seedEvents,
  clearPairEvents,
} from './support/factories/events';

const pair = await resolveWorkerPairIds(supabaseAdmin);
const seeded = await seedEvents(
  supabaseAdmin,
  pair,
  [{ dayOffset: 0, label: 'Meetup' }],
  new Date()
);

await clearPairEvents(supabaseAdmin, pair);
```

Specs that only need the fixture can use `coupleEvents.seed` / `coupleEvents.clear` instead.

### Example Test

```typescript
import { test, expect } from '../support/merged-fixtures';

test.use({ authSessionEnabled: false });

test('[P0] should display login screen when not authenticated', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('login-screen')).toBeVisible();
});
```


## Configuration

### Environment Variables

E2E tests auto-load local Supabase connection details from `supabase status`. No manual env setup needed for local development.

For CI or custom environments, set:

```bash
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
SUPABASE_ANON_KEY=<anon-key>
BASE_URL=http://localhost:5173
```

### Playwright Config

See `playwright.config.ts` for full configuration:

- **Timeouts**: action 15s, assertion 15s, navigation 30s, test 60s
- **Artifacts**: a trace for every test (except in the files that set `trace: 'off'`), screenshots only on failure, video only on CI and kept for failed tests
- **Browser**: Chromium; one Love Notes spec also runs in WebKit (the `webkit` project, local only); Firefox is commented out
- **Reporter**: HTML + JUnit + list + a failure summary
- **Dev Server**: Auto-starts via `npx vite --mode test`
- **Projects**: `chromium` (E2E), `api` (API tests), `integration` (migration and RPC tests), `webkit` (one spec); global setup provisions the test accounts before any of them

## Best Practices

### Selector Strategy

Use `data-testid` attributes for stability:

```tsx
// Component
<button data-testid="submit-button">Submit</button>;

// Test — prefer getByTestId over CSS selectors
await page.getByTestId('submit-button').click();
```

### Test Isolation

Each test should:

1. Create its own data via factories/RPCs (not UI)
2. Clean up after itself (fixtures handle this automatically)
3. Not depend on other tests' state
4. Use the worker-isolated auth the merged fixtures provide

### Network-First Patterns

Use the `interceptNetworkCall` fixture (from `@seontechnologies/playwright-utils`) to wait
for API responses before asserting UI state. Set up the intercept **before** the action:

```typescript
// Spy on real traffic — intercept BEFORE the action
const call = interceptNetworkCall({ url: '**/rest/v1/rpc/my_endpoint' });
await page.getByTestId('submit-button').click();
const { responseJson, status } = await call;

expect(status).toBe(200);
await expect(page.getByTestId('success-message')).toBeVisible();
```

For mocking/stubbing responses:

```typescript
const call = interceptNetworkCall({
  url: '**/rest/v1/rpc/my_endpoint',
  fulfillResponse: { status: 500, body: { error: 'Server Error' } },
});
await page.goto('/dashboard');
await call;
await expect(page.getByText('Something went wrong')).toBeVisible();
```

### Logging

Use `log.step()` for clear test reports:

```typescript
test('user flow', async ({ page, log }) => {
  await log.step('Setup: Create test data');
  await log.step('Action: Navigate to dashboard');
  await log.step('Assert: Dashboard visible');
});
```

## CI Integration

Tests run in GitHub Actions with:

- Two workers (`workers: 2` in CI; the `api` project runs with one)
- Retries enabled (`retries: 2` in CI)
- JUnit report for CI integration
- HTML report for debugging
- Secrets injected as GitHub Secrets in CI; `fnox exec -- <cmd>` locally

## Debugging

### Trace Viewer

Every test keeps a trace, except in the files that set `trace: 'off'`:

```bash
npx playwright show-trace test-results/*/trace.zip
```

### UI Mode

Interactive test debugging:

```bash
npm run test:e2e:ui
```

### Headed Mode

Watch tests run in browser:

```bash
npx playwright test --headed
```

## All Test Commands

```bash
# E2E tests (Playwright — requires local Supabase)
npm run test:e2e               # Every Playwright project (with cleanup wrapper)
npm run test:e2e:raw           # Playwright directly
npm run test:e2e:ui            # UI mode
npm run test:e2e:debug         # Debug mode
npm run test:p0                # Priority 0 only
npm run test:p1                # Priority 0 + 1

# Unit tests (Vitest + happy-dom)
npm run test:unit              # Run all
npm run test:unit:watch        # Watch mode
npm run test:unit:ui           # Vitest UI
npm run test:unit:coverage     # With coverage (25% threshold)

# Integration tests (Playwright — no browser, requires local Supabase)
npm run test:integration           # Migration and RPC tests

# Database tests (pgTAP)
npm run test:db

# Other
npm run test:smoke             # Post-build verification
npm run test:burn-in           # Flakiness detection
npm run test:ci-local          # Simulate CI locally
```

## Test Levels

| Level       | Directory            | Framework               | What it tests                                       |
| ----------- | -------------------- | ----------------------- | --------------------------------------------------- |
| Unit        | `tests/unit/`        | Vitest + happy-dom      | Pure functions, hooks, stores, services             |
| Integration | `tests/integration/` | Playwright (no browser) | Supabase RPCs, cross-table operations, RLS policies |
| API         | `tests/api/`         | Playwright (no browser) | Database rules, storage, Edge Functions and push    |
| E2E         | `tests/e2e/`         | Playwright (Chromium)   | Full user journeys with browser                     |
| Database    | `supabase/tests/`    | pgTAP                   | SQL-level schema constraints, function correctness  |

## Knowledge Base References

These files are installed locally with the BMad test module; `.agents/` is not committed.

- `.agents/skills/bmod-tea/knowledge/overview.md` — Playwright utils overview
- `.agents/skills/bmod-tea/knowledge/fixtures-composition.md` — mergeTests patterns
- `.agents/skills/bmod-tea/knowledge/data-factories.md` — Test data factories
- `.agents/skills/bmod-tea/knowledge/network-first.md` — Network testing patterns
- `.agents/skills/bmod-tea/knowledge/auth-session.md` — Auth session management
- `.agents/skills/bmod-tea/knowledge/network-error-monitor.md` — HTTP error detection
- `.agents/skills/bmod-tea/knowledge/test-levels-framework.md` — Unit/integration/E2E selection guide
- `.agents/skills/bmod-tea/knowledge/api-testing-patterns.md` — Pure API testing without browser
