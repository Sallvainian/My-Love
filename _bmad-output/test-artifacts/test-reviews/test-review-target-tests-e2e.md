---
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-03'
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-e2e'
workflowStatus: 'completed'
inputDocuments:
  - '_bmad/tea/config.yaml'
  - '.claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/overview.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/api-request.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/network-recorder.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/auth-session.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/recurse.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/log.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/file-utils.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/burn-in.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/network-error-monitor.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/fixtures-composition.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-cli.md'
---

# Test Quality Review: tests/e2e/

**Quality Score**: 85/100 (B - Good)
**Raw Deduction Score**: 85/100
**Score Cap**: 89/100
**Score Override Rule**: Highest severity MEDIUM caps effective score at 89: min(raw deduction score 85, 89) = 85.
**Review Date**: 2026-10-03
**Review Scope**: directory
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Good

**Recommendation**: Approve with Comments
**Verdict Rule**: No Critical or High, effective score >= 70, and findings remain => Approve with Comments.

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No Critical or High findings across 60 files and 263 tests: no skipped or focused test, no hard wait, no conditional or unreachable assertion, no assertion that cannot fail, and no file over 1000 lines (largest: `offline/needs-a-connection.spec.ts`, 880 lines).
✅ Isolation is clean (dimension score 100): every describe-level variable written in a test is reset in `test.afterEach`, every server row a test writes is undone by `afterEach`, the `coupleEvents` fixture or `cleanup.defer`, and throwaway accounts are deleted at teardown. No `describe.serial`, no `beforeAll`/`afterAll`.
✅ Time is controlled: every fixture whose assertions read a day count, a today/yesterday boundary or a midnight crossing installs a pinned page clock (`clockAnchor*` + `page.clock.install`); the remaining live-clock reads are opaque labels or dates 10+ days from any boundary the test reads.
✅ Network-first arming is the house pattern in 59 of 60 files (`interceptNetworkCall`, `observeOn`/`fulfillOn`, harness fixtures, or `openSettingsFromHome`/`returnToSettings`), and every vanilla `page.route`/`waitForResponse` on an app endpoint carries a `// playwright-utils deviation:` comment.
✅ All 60 specs import `{ test, expect }` from `tests/support/merged-fixtures.ts`; all 263 tests carry a `[P#]` priority marker (73 P0, 178 P1, 11 P2, 1 P3).

### Key Weaknesses

❌ [L1] `offline/interactions-offline-copy.spec.ts:108` rules out the empty state by its copy `'No interactions yet'`; a copy change makes the negative assertion pass vacuously, while `data-testid="interaction-history-empty"` exists.
❌ [L1] `offline/love-notes-offline-copy.spec.ts:189` rules out the image error by its copy `'Failed to load image'`; `data-testid="love-note-image-error"` exists.
❌ [L1] `offline/photos-offline.spec.ts:280` rules out the viewer load error by its copy `'Failed to load photo'`; `data-testid="photo-viewer-load-error"` exists.
❌ [L1] `partner/partner-connect.spec.ts:319` rules out the "missing account" answer by its full copy page-wide; `data-testid="partner-search-empty"` is already used at line 325.
❌ [L1] `partner/partner-connect.spec.ts:382` rules out the `'Unknown User'` fallback by a page-wide text lookup (also `bPage` at line 420).

### Advisory Observations

ℹ️ Several specs toggle connectivity by hand (`context.setOffline` + `window.dispatchEvent`) instead of the shared `goOffline()` helper in `tests/support/helpers/offline.ts`: `network-status.spec.ts:28-29/35/48-49/53-54`, `partner-offline-copy.spec.ts:52-53`, `events-load-recovery.spec.ts:158-159/185-186`, `events-write-failures.spec.ts:247-248/261-262`.
ℹ️ Helpers are duplicated across specs: `storedSessionUserId` (`login.spec.ts:168`, `implicit-fragment-rejection.spec.ts:62`); the ordered couple pair (`birthdays-wedding.spec.ts:64/341/431`, `birthdays-wedding-offline.spec.ts:36`, `couple-settings-offline.spec.ts:28`); the two-table `clear` closure (`account-data-offline-copy.spec.ts:152` and `:208`); the logout stub config (`logout.spec.ts:65/89/116/227`).
ℹ️ Literals duplicate exported constants: `'lastWelcomeView'` (`welcome-splash.spec.ts:14,28`) duplicates `WELCOME_SPLASH_KEY`; `'my-love-storage'` (`account-data-offline-copy.spec.ts:131`, `couple-settings-offline.spec.ts:134`) duplicates `STORAGE_KEY` in `tests/support/helpers/persisted-blob.ts`.
ℹ️ Pool-pair couple-data teardowns disagree on the baseline: `couple-settings-offline.spec.ts` and `couple-start-date.spec.ts` delete the pair's `couple_settings` row, while `birthdays-wedding.spec.ts` upserts `wedding_date: null` and its header says the row "always exists". Each spec sets its own precondition, so results do not depend on order today; pick one shape before a later spec starts relying on it.
ℹ️ `partner/partner-connect.spec.ts:78` builds the throwaway accounts' tag with unseeded `Math.random()`, so a failing run cannot be replayed with the same identities.
ℹ️ `home/events.spec.ts:139` checks the countdown with a `\d+ days?` regex although the clock is pinned; the exact literal would catch an off-by-N.
ℹ️ The closest unpinned date fixtures are `offline/events-offline-copy.spec.ts:70` (+14 days) and `settings/events-persistence.spec.ts:171`/`285` (+30/+18 days); they read only presence, so they cannot flip within a run, but pinning the clock would remove the question.

### Summary

The E2E suite is in good shape. The four dimension workers found nothing in determinism or isolation, one MEDIUM in performance, and eighteen LOW findings in maintainability. The single MEDIUM is a network-first gap in `errors/empty-database-error-fallback.spec.ts`: it navigates straight to `/settings` and never waits for the Settings events load before reading the store and the list, where its sibling specs use `openSettingsFromHome`. The LOW findings cluster in three themes: absence checks written against display copy where a test id already exists (they pass vacuously if the copy changes), test names in the auth bootstrap and token-persistence specs that describe SDK or store mechanism instead of the user-visible outcome, and two unexplained literals.

The computed verdict is **Approve with Comments**: no Critical or High finding, an effective score of 85 (≥ 70), and findings remain. This is a marked improvement on the 2026-10-01 review of the same directory (72/100, Request Changes, with 2 High and 13 Medium).

---

## Quality Criteria Assessment

| Criterion                            | Status         | Violations | Basis                                                        | Notes |
| ------------------------------------ | -------------- | ---------- | ------------------------------------------------------------ | ----- |
| BDD Format (Given-When-Then)         | ⚠️ WARN        | 5          | Convention: bddNaming (8 of 8 sampled)                       | 5 names state mechanism (L5): `bootstrap-notification-order` ×3, `token-persistence-overlap` ×2 |
| Test IDs                             | ⚠️ WARN        | 5          | Convention: testIds (1 of 8 sampled)                         | Emerging convention, L3 at LOW: copy lookups with no test id or role (`network-status` ×2, `kit-chrome`, `settings-kit` ×2) |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS        | 0          | Convention: priorityMarkers (5 of 8 sampled)                 | All 263 listed tests start with `[P#]` |
| Disabled or Focused Tests            | ✅ PASS        | 0          | Absolute                                                     | No `.skip`, `.fixme`, `.only`, `xit` or `test.todo` |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS        | 0          | Absolute                                                     | The one `waitForTimeout` match (`persisted-events-strip.spec.ts:48`) is a comment |
| Determinism (no conditionals)        | ✅ PASS        | 0          | Absolute + Applicability                                     | H2 gate open (calendar fixtures): all boundary-reading fixtures pin the clock; no H3 or C6 |
| Isolation (cleanup, no shared state) | ✅ PASS        | 0          | Absolute                                                     | No H4 or C5 |
| Fixture Patterns                     | ✅ PASS        | 0          | Applicability: the file constructs domain payloads / dispatches user events | No M2; no `fireEvent` (M5) |
| Data Factories                       | ✅ PASS        | 0          | Applicability: the file constructs domain payloads           | Payloads go through `create*` factories and `seedEvent`/`coupleEvents` |
| Network-First Pattern                | ⚠️ WARN        | 1          | Applicability: the file navigates and then reads data-dependent content | M1 in `empty-database-error-fallback.spec.ts:32` |
| Playwright Utils Adoption            | ✅ PASS        | 0          | Convention: playwrightUtils (4 of 8 sampled)                 | No M9 (every vanilla app-endpoint call carries a deviation comment) and no L9 |
| Pact.js Utils Adoption               | ✅ PASS (n/a)  | 0          | Applicability: the reviewed file is a JS/TS Pact artifact    | No Pact artifacts in scope, and `@seontechnologies/pactjs-utils` is not installed |
| Explicit Assertions                  | ✅ PASS        | 0          | Absolute                                                     | No C3, C4, H10 or M6 |
| Test Length (≤1000 lines)            | ✅ PASS        | 880        | Absolute                                                     | Largest file 880 lines |
| Test Duration (≤1.5 min)             | ✅ PASS        | n/m        | Absolute                                                     | Static read only, no runtime measured; no H1, the one M1 is not a duration risk |
| Flakiness Patterns                   | ⚠️ WARN        | 1          | Absolute + Applicability                                     | The M1 above; no H1, H2, H3, H4 or M6 |

**Total Violations**: 0 Critical, 0 High, 1 Medium, 18 Low

**Convention Baseline**: 8 test files sampled outside the review set

Run-level preconditions:

- `playwrightUtilsActive` is true (`tea_use_playwright_utils: true`, `@seontechnologies/playwright-utils` ^4.4.1 installed): M9 and L9 were scored.
- `pactjsUtilsActive` is false: `tea_use_pactjs_utils` is true but `@seontechnologies/pactjs-utils` is not installed, so M10 does not exist for this run. Run the `framework` workflow only if Pact contract testing is actually wanted.
- The baseline sampled 8 of a 222-file tracked corpus (closest 40 to `tests/e2e/` scanned). One sampled file, `tests/e2e-archive/home-view.spec.ts`, is frozen archive whose tests are bare `test.skip()` calls; it counted toward `priorityMarkers`, `bddNaming` and `fixtures`, and against `assertionStyle`.

Unscored Convention rows that the workflow assigns to no worker: row L2 (Priority Markers) was checked mechanically from `npx playwright test --list tests/e2e`, where all 263 test titles begin with `[P0]`–`[P3]`, so it has no violations to score.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -1 × 2 = -2
Low Violations:          -18 × 1 = -18

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     85/100
Score Cap:               89/100 (MEDIUM)
Effective Score:         85/100
Grade:                   B
```

Bonus reasoning (each 0 or 5, awarded only when it holds in every file): Perfect Isolation holds (no H4 or C5 in any of the 60 files). Excellent BDD fails on the five L5 names. Comprehensive Fixtures fails on the hand-rolled offline toggles and duplicated helpers listed under Advisory Observations. Data Factories fails because inline `love_notes`, `moods`, partner-search and `couple_settings` bodies have no factory. Network-First fails on the M1 file. All Test IDs fails on the L1 and L3 copy lookups.

Dimension scores (informational only; the ledger above is the score): determinism 100 (A), isolation 100 (A), maintainability 64 (D), performance 95 (A).

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Await the Settings events load before reading the store and the list

**Severity**: P2 (Medium)
**Location**: `tests/e2e/errors/empty-database-error-fallback.spec.ts:32`
**Row**: M1
**Criterion**: Network-First Pattern
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Issue Description**:
The test arms only the POST create stub, then navigates straight to `/settings`. Settings' own events mount read (`UPCOMING_EVENTS_READ` / `PAST_EVENTS_READ`) is never armed or awaited; the only wait is a `recurse` on the store's `userId`, which waits on auth, not on the events data. The test then reads data that depends on that load: the store's `events` array (lines 64-69) and an absence check in `events-settings-load-region` (line 78). Both can pass before the list has loaded. `events-crud.spec.ts` and `events-check-constraint.spec.ts` open Settings through `openSettingsFromHome`, which waits for that read.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await page.goto('/settings');
const userId = await recurse(
  () => page.evaluate(() => window.__APP_STORE__?.getState().userId),
  (id) => typeof id === 'string' && id.length > 0,
  { timeout: 10000 }
);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): settle Home's read, then Settings' own read
await openSettingsFromHome(page, interceptNetworkCall); // tests/support/helpers/settings-screen.ts
const userId = await page.evaluate(() => window.__APP_STORE__?.getState().userId);
```

**Benefits**:
The store and list absence checks then read a settled load, and the spec matches its siblings.

**Priority**:
P2: the race is narrow and the stubbed create is what the test is about, but an assertion on unloaded state proves less than it appears to.

---

### 2. Rule out error and empty states by the test ids that already exist

**Severity**: P3 (Low)
**Location**: `tests/e2e/offline/interactions-offline-copy.spec.ts:108`
**Row**: L1
**Criterion**: Test IDs
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
Absence checks located by display copy pass vacuously once the copy changes, because the locator then matches nothing. The elements already carry test ids.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await expect(sheet.getByText('No interactions yet')).toHaveCount(0);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
await expect(sheet.getByTestId('interaction-history-empty')).toHaveCount(0);
```

**Benefits**:
The negative assertion keeps meaning after a copy edit.

**Priority**:
P3: cheap to fix, no current false pass.

**Related Violations** (same row, same fix):

- `tests/e2e/offline/love-notes-offline-copy.spec.ts:189` — `getByText('Failed to load image')` → `getByTestId('love-note-image-error')` (`src/components/love-notes/LoveNoteMessage.tsx:380`)
- `tests/e2e/offline/photos-offline.spec.ts:280` — `getByText('Failed to load photo')` → `getByTestId('photo-viewer-load-error')` (`src/components/PhotoGallery/PhotoViewer.tsx:649`)
- `tests/e2e/partner/partner-connect.spec.ts:319` — `page.getByText(MISSING)` → `page.getByTestId('partner-search-empty')`, already used for the positive case at line 325
- `tests/e2e/partner/partner-connect.spec.ts:382` (and `bPage` at line 420) — `getByText('Unknown User')` → `getByTestId('sent-requests-list')` / `'received-requests-list'` with `not.toContainText('Unknown User')`

---

### 3. Give the sync-status, wordmark and retired-title lookups a stable anchor

**Severity**: P3 (Low)
**Location**: `tests/e2e/offline/network-status.spec.ts:25`
**Row**: L3
**Criterion**: Test IDs
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
These lookups use copy with neither a test id nor a role. The `testIds` convention is emerging (1 of 8 sampled), so L3 applies one step lower, floored at LOW. The `'Online'` lookup repeats at lines 45 and 57, `'Offline'` at line 50.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await expect(page.getByTestId('mood-tracker').getByText('Online')).toBeVisible();
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): add data-testid="mood-sync-status" to the span in MoodTracker.tsx:446
await expect(page.getByTestId('mood-sync-status')).toHaveText('Online');
```

**Benefits**:
The assertion checks the status value rather than finding any element with that word.

**Priority**:
P3: needs a one-attribute component change per element.

**Related Violations**:

- `tests/e2e/offline/network-status.spec.ts:32` — `'Offline'`, same span
- `tests/e2e/navigation/kit-chrome.spec.ts:54` — `wordmark.getByText('My Love', { exact: true })`; the inner span in `AppNavigation.tsx:100` has no test id
- `tests/e2e/settings/settings-kit.spec.ts:56` and `:57` — `view.getByText('Event Countdowns')` / `'Anniversary Countdowns'`; scope the absence to `getByRole('heading', { name: ... })` or a test-id container with `not.toContainText`

---

### 4. Name the outcome, not the mechanism

**Severity**: P3 (Low)
**Location**: `tests/e2e/auth/bootstrap-notification-order.spec.ts:153`
**Row**: L5
**Criterion**: BDD Format (Given-When-Then)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
The house convention (8 of 8 sampled) names the behaviour. These names state SDK or store internals, so a failure line does not say what broke for the user.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
test('[P1] DW-81-E2E-005 retains the listener session when the SDK bootstrap rejects', async ({
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
test('[P1] DW-81-E2E-005 stays signed in on Home when the initial session lookup fails after a sign-in arrived', async ({
```

**Benefits**:
The failure report reads as the bug report.

**Priority**:
P3: rename only.

**Related Violations**:

- `tests/e2e/auth/bootstrap-notification-order.spec.ts:191` — `installs an authenticated bootstrap without a notification` → e.g. `opens the app signed in from a stored session when no auth event arrives`
- `tests/e2e/auth/bootstrap-notification-order.spec.ts:221` — `clears old store auth for null bootstrap without a notification` → e.g. `shows Login with no trace of the previous account when no session is stored`
- `tests/e2e/auth/token-persistence-overlap.spec.ts:337` — `characterizes native auth token persistence: sequential` → name the guarantee
- `tests/e2e/auth/token-persistence-overlap.spec.ts:343` — the generated `'characterizes native auth token persistence: ' + scenario` names; carry a behaviour sentence per scenario in `overlapping`

---

### 5. Tie the forbidden CHECK-message fragments to the factory

**Severity**: P3 (Low)
**Location**: `tests/e2e/errors/check-error-path-consistency.spec.ts:225`
**Row**: L6
**Criterion**: Explicit Assertions
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
`'dw38_unique_length_check'` and `'new row'` (line 226) retype fragments of the message `createCheckErrorPathData()` builds (`tests/support/factories/check-error-path-data.ts:10`). A factory edit would leave these negative assertions checking strings that no longer occur.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await expect(banner).not.toContainText('dw38_unique_length_check');
await expect(banner).not.toContainText('new row');
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): export the fragments from the factory and assert on them
for (const fragment of CHECK_ERROR_LEAK_FRAGMENTS) {
  await expect(banner).not.toContainText(fragment);
}
```

**Benefits**:
The leak check follows the factory.

**Priority**:
P3.

**Related Violations**:

- `tests/e2e/partner/interaction-record-ownership.spec.ts:256` — `expect(v).toBe(20)`: 20 is the badge's full-size height in px with no name; use `const BADGE_FULL_SIZE_PX = 20; // <source of the size class>`

---

### 6. Use one matcher for "login screen gone"

**Severity**: P3 (Low)
**Location**: `tests/e2e/auth/login.spec.ts:135`
**Row**: L7
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
The same check is written as `not.toBeVisible({ timeout: 5000 })` here and `toHaveCount(0)` at lines 154 and 162 (assertion style established, 7 of 8 sampled).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await expect(page.getByTestId('login-screen')).not.toBeVisible({ timeout: 5000 });
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): the app unmounts the login screen
await expect(page.getByTestId('login-screen')).toHaveCount(0);
```

**Benefits**:
One dialect for one check; drops a per-call timeout.

**Priority**:
P3.

---

## Best Practices Found

### 1. Network-first arming through shared helpers

**Location**: `tests/support/helpers/settings-screen.ts:42`
**Pattern**: Intercept before navigate
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Why This Is Good**:
The read is armed before the navigation and its status asserted before the test reads data; `returnToSettings` deliberately registers the Settings arm only after Home's identical GET has answered, so the two cannot latch onto each other.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const homeRead = interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ });
await page.goto('/');
expect((await homeRead).status).toBe(200);
await returnToSettings(page, interceptNetworkCall);
```

**Use as Reference**:
Recommendation 1 is this helper applied to the one spec that skips it.

### 2. Cleanup registered as the row is created

**Location**: `tests/support/merged-fixtures.ts` (`cleanup` fixture) and its users across the suite
**Pattern**: Self-cleaning tests
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
`cleanup.defer` is registered before or as each shared row is written, so a failing assertion still undoes the write on the worker-pool pair; this is why the isolation dimension found nothing in 180 checks.

### 3. Pinned clocks for calendar assertions

**Location**: e.g. `tests/e2e/home/events-read-window.spec.ts:219`
**Pattern**: Control time rather than read it
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
Fixtures that read a day count or a midnight crossing install a pinned page clock (`clockAnchorAvoidingLeapDay`, `clockAnchorAvoidingFirstOfMonth`) and move it with `page.clock.fastForward`, so the boundary is under test instead of the calendar.

### 4. Documented playwright-utils deviations

**Location**: every vanilla `page.route` / `page.waitForResponse` on an app endpoint
**Pattern**: Deviation protocol
**Knowledge Base**: [playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)

**Why This Is Good**:
Each carries a `// playwright-utils deviation: <reason>` comment, so no M9 fired; the undocumented `page.route` calls stub images only, which the mandate exempts.

---

## Test File Analysis

### File Metadata

- **File Path**: `tests/e2e/` (60 files)
- **File Size**: 14,298 lines in total; largest `offline/needs-a-connection.spec.ts` at 880 lines, 36 KB
- **Test Framework**: Playwright
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: every file groups under `test.describe` (nesting at most 2 levels)
- **Test Cases (it/test)**: 209 `test(` declarations; 263 tests as listed by `npx playwright test --list tests/e2e` (loops generate variants), all in the `chromium` project
- **Average Test Length**: ~54 lines per listed test (14,298 / 263)
- **Fixtures Used**: merged fixtures in 60 of 60 files (`interceptNetworkCall`, `recurse`, `log`, `apiRequest`, network-error monitor, `cleanup`, `authToken`, `coupleEvents`, and the project harness fixtures)
- **Data Factories Used**: `tests/support/factories/*` (`createPhotoInsert`, `createPartnerRequestRow`, `createInteractionRecord/Insert`, `createAuthBootstrapSession/Event`, `createDatabaseErrorEnvelope`, `createCheckErrorPathData`, `seedEvent`)

### Test Scope

- **Test IDs**: story-keyed ids in names where present (e.g. `DW-81-E2E-005`, `DW39-E2E-001`)
- **Priority Distribution**:
  - P0 (Critical): 73 tests
  - P1 (High): 178 tests
  - P2 (Medium): 11 tests
  - P3 (Low): 1 test
  - Unknown: 0 tests

### Assertions Analysis

- **Assertion Types**: Playwright web-first matchers (`toBeVisible`, `toHaveText`, `toHaveCount`, `toHaveAttribute`, `toBeEnabled`), value matchers on intercepted responses and store reads (`toBe`, `toEqual`, `toMatchObject`), `expect.soft` in cleanup, and `recurse`/`recurseUntil` predicates
- Every shape-only matcher (`toBeTruthy`, `not.toBeNull`) sits beside a value assertion on the same or a downstream subject (no H10).

### Per-file metadata (mechanical `grep -c` counts from step 2; each hit was judged by the workers)

| File | Lines | KB | describe | `[P#]` tests | `waitForTimeout` | `setTimeout` | `if` | `try` | `interceptNetworkCall` | `.route(` | `waitForResponse/Request` | `goto` | `@playwright/test` import | `expect.poll` |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| `tests/e2e/account-data/account-data.spec.ts` | 417 | 20 | 1 | 4 | 0 | 1 | 6 | 2 | 18 | 0 | 2 | 2 | 1 | 0 |
| `tests/e2e/account-data/cross-device.spec.ts` | 249 | 12 | 1 | 3 | 0 | 1 | 2 | 0 | 10 | 0 | 0 | 6 | 1 | 0 |
| `tests/e2e/auth/bootstrap-notification-order.spec.ts` | 252 | 12 | 1 | 6 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| `tests/e2e/auth/callback-messages.spec.ts` | 51 | 4 | 1 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 |
| `tests/e2e/auth/display-name-setup.spec.ts` | 392 | 20 | 2 | 3 | 0 | 0 | 10 | 0 | 12 | 0 | 0 | 3 | 0 | 0 |
| `tests/e2e/auth/google-oauth.spec.ts` | 79 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 3 | 1 | 0 | 2 | 0 | 0 |
| `tests/e2e/auth/implicit-fragment-rejection.spec.ts` | 193 | 12 | 2 | 2 | 0 | 0 | 3 | 1 | 0 | 0 | 0 | 3 | 1 | 0 |
| `tests/e2e/auth/login-kit.spec.ts` | 109 | 8 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/auth/login.spec.ts` | 178 | 12 | 1 | 4 | 0 | 0 | 2 | 1 | 9 | 5 | 0 | 4 | 1 | 0 |
| `tests/e2e/auth/logout.spec.ts` | 288 | 12 | 1 | 4 | 0 | 0 | 1 | 1 | 12 | 3 | 0 | 4 | 1 | 0 |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 365 | 16 | 1 | 2 | 0 | 0 | 3 | 0 | 1 | 1 | 0 | 1 | 1 | 0 |
| `tests/e2e/errors/check-error-path-consistency.spec.ts` | 227 | 12 | 1 | 3 | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 3 | 1 | 0 |
| `tests/e2e/errors/empty-database-error-fallback.spec.ts` | 82 | 4 | 1 | 1 | 0 | 0 | 1 | 0 | 2 | 0 | 0 | 1 | 0 | 0 |
| `tests/e2e/home/error-boundary.spec.ts` | 82 | 8 | 1 | 2 | 0 | 0 | 0 | 0 | 2 | 2 | 0 | 2 | 0 | 0 |
| `tests/e2e/home/events-read-window.spec.ts` | 244 | 16 | 1 | 2 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 2 | 0 | 0 |
| `tests/e2e/home/events.spec.ts` | 575 | 24 | 2 | 10 | 0 | 0 | 1 | 0 | 24 | 3 | 0 | 8 | 1 | 0 |
| `tests/e2e/home/home-kit.spec.ts` | 276 | 12 | 1 | 8 | 0 | 0 | 1 | 0 | 18 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/home/persisted-events-strip.spec.ts` | 245 | 12 | 1 | 4 | 1 | 0 | 0 | 0 | 11 | 0 | 0 | 1 | 1 | 1 |
| `tests/e2e/home/routing.spec.ts` | 52 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 |
| `tests/e2e/home/welcome-splash.spec.ts` | 41 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 |
| `tests/e2e/mood/mood-kit.spec.ts` | 270 | 12 | 1 | 7 | 0 | 0 | 1 | 1 | 8 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/mood/mood-tracker.spec.ts` | 71 | 4 | 1 | 3 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 3 | 0 | 0 |
| `tests/e2e/navigation/dock.spec.ts` | 185 | 8 | 1 | 6 | 0 | 0 | 1 | 0 | 2 | 1 | 0 | 6 | 0 | 0 |
| `tests/e2e/navigation/kit-chrome.spec.ts` | 88 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| `tests/e2e/navigation/routing.spec.ts` | 99 | 4 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 1 | 0 |
| `tests/e2e/navigation/theme-sweep.spec.ts` | 341 | 16 | 2 | 4 | 0 | 0 | 10 | 0 | 7 | 0 | 0 | 2 | 1 | 0 |
| `tests/e2e/notes/love-notes-realtime.spec.ts` | 283 | 16 | 1 | 1 | 0 | 0 | 4 | 1 | 6 | 0 | 0 | 2 | 1 | 0 |
| `tests/e2e/notes/love-notes.spec.ts` | 101 | 4 | 1 | 3 | 0 | 0 | 1 | 0 | 7 | 0 | 0 | 3 | 0 | 0 |
| `tests/e2e/notes/notes-kit.spec.ts` | 213 | 12 | 1 | 6 | 0 | 0 | 2 | 0 | 3 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/offline/account-data-offline-copy.spec.ts` | 276 | 16 | 1 | 3 | 0 | 0 | 2 | 0 | 11 | 3 | 0 | 5 | 1 | 0 |
| `tests/e2e/offline/birthdays-wedding-offline.spec.ts` | 208 | 12 | 1 | 2 | 0 | 0 | 0 | 0 | 7 | 1 | 0 | 2 | 1 | 0 |
| `tests/e2e/offline/couple-settings-offline.spec.ts` | 188 | 8 | 1 | 2 | 0 | 0 | 1 | 0 | 5 | 1 | 0 | 2 | 1 | 0 |
| `tests/e2e/offline/events-offline-copy.spec.ts` | 113 | 8 | 1 | 1 | 0 | 0 | 0 | 0 | 3 | 1 | 0 | 1 | 1 | 0 |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 165 | 8 | 1 | 2 | 0 | 0 | 0 | 0 | 6 | 1 | 2 | 2 | 1 | 0 |
| `tests/e2e/offline/love-notes-offline-copy.spec.ts` | 246 | 12 | 1 | 2 | 0 | 0 | 3 | 0 | 6 | 2 | 2 | 2 | 1 | 0 |
| `tests/e2e/offline/love-notes-offline-send.spec.ts` | 336 | 16 | 1 | 3 | 0 | 0 | 6 | 0 | 12 | 2 | 0 | 1 | 1 | 0 |
| `tests/e2e/offline/mood-offline-copy.spec.ts` | 257 | 12 | 1 | 2 | 0 | 0 | 1 | 0 | 6 | 1 | 0 | 2 | 1 | 0 |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 880 | 36 | 6 | 12 | 0 | 0 | 5 | 5 | 35 | 6 | 0 | 7 | 1 | 0 |
| `tests/e2e/offline/network-status.spec.ts` | 59 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 |
| `tests/e2e/offline/partner-offline-copy.spec.ts` | 78 | 4 | 1 | 1 | 0 | 0 | 0 | 1 | 2 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/offline/photos-offline.spec.ts` | 349 | 16 | 1 | 2 | 0 | 0 | 8 | 0 | 6 | 2 | 0 | 2 | 1 | 0 |
| `tests/e2e/partner/interaction-record-ownership.spec.ts` | 280 | 16 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `tests/e2e/partner/interaction-subscription-warning.spec.ts` | 38 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `tests/e2e/partner/partner-connect.spec.ts` | 580 | 24 | 1 | 4 | 0 | 1 | 9 | 0 | 16 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/partner/partner-kit.spec.ts` | 341 | 16 | 1 | 8 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 2 | 1 | 0 |
| `tests/e2e/partner/partner-mood-realtime.spec.ts` | 308 | 16 | 1 | 1 | 0 | 0 | 5 | 1 | 7 | 0 | 0 | 2 | 1 | 0 |
| `tests/e2e/partner/partner-mood.spec.ts` | 107 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 2 | 0 | 0 |
| `tests/e2e/photos/photo-gallery.spec.ts` | 99 | 4 | 1 | 3 | 0 | 0 | 0 | 0 | 6 | 1 | 0 | 3 | 0 | 0 |
| `tests/e2e/photos/photo-upload.spec.ts` | 139 | 8 | 1 | 3 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 1 | 1 | 0 |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 483 | 20 | 1 | 4 | 0 | 0 | 3 | 0 | 12 | 0 | 0 | 4 | 1 | 0 |
| `tests/e2e/settings/couple-start-date.spec.ts` | 150 | 8 | 1 | 1 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 3 | 1 | 0 |
| `tests/e2e/settings/events-accessibility.spec.ts` | 258 | 12 | 1 | 6 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 1 | 0 |
| `tests/e2e/settings/events-check-constraint.spec.ts` | 182 | 8 | 1 | 1 | 0 | 0 | 3 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| `tests/e2e/settings/events-crud.spec.ts` | 564 | 28 | 2 | 9 | 0 | 0 | 4 | 0 | 34 | 1 | 0 | 2 | 1 | 0 |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 353 | 16 | 1 | 7 | 0 | 0 | 1 | 0 | 39 | 1 | 0 | 1 | 1 | 0 |
| `tests/e2e/settings/events-load-recovery.spec.ts` | 199 | 12 | 1 | 2 | 0 | 0 | 0 | 0 | 3 | 1 | 0 | 1 | 1 | 0 |
| `tests/e2e/settings/events-persistence.spec.ts` | 346 | 16 | 2 | 6 | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 0 | 1 | 0 |
| `tests/e2e/settings/events-refresh-unmount.spec.ts` | 267 | 16 | 1 | 4 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 2 | 1 | 0 |
| `tests/e2e/settings/events-write-failures.spec.ts` | 265 | 16 | 2 | 5 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 1 | 0 |
| `tests/e2e/settings/settings-kit.spec.ts` | 136 | 8 | 1 | 5 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 1 | 0 |

Notes on the counts: the `setTimeout` hits are `test.setTimeout(...)` budgets, not timers; the `@playwright/test` imports are all `import type`; the single `expect.poll` match is in the same comment as the `waitForTimeout` match.

---

## Context and Integration

### What the Context Said

No context was supplied (`context_basis: none`): no story, test design or changed source was named, and this run was launched non-interactively, so the step-1 question about context could not be put to a person. Nothing here checked the tests against a requirement; the verdict speaks to how the tests are built.

### Run Identity and Inputs

- `runScope: target`, `runKey: target-tests-e2e` (no story or epic named; keyed to the reviewed directory).
- The previous completed report for this key (2026-10-01) was moved to `archive/test-review-target-tests-e2e-2026-10-01.md`, with its evidence screenshot, before this run started; nothing from it was merged here.
- Detected stack: `frontend`.

### Convention Baseline (step 2b)

Corpus: tracked test files outside the review set (`git ls-files`, test-named, nothing under `fixtures`/`__fixtures__`/`__mocks__`/`testdata`); untracked copies under `.claude/worktrees/` and `.codex/.tmp/` were not counted. corpusSize 222, closest 40 scanned, 8 read (every 5th).

Sampled: `tests/api/auth-bootstrap-identity.spec.ts`, `tests/api/empty-database-error-fallback.spec.ts`, `tests/api/interaction-authorization.spec.ts`, `tests/api/profile-name-email-ownership.spec.ts`, `tests/e2e-archive/home-view.spec.ts`, `tests/unit/App.eventsSession.test.tsx`, `tests/unit/api/checkConstraintMapping.test.ts`, `tests/unit/api/moodSyncService.test.ts`.

| Key | Adopted | Status | Form |
|---|--:|---|---|
| `priorityMarkers` | 5 of 8 | established | `[P#]` at the start of the test name |
| `testIds` | 1 of 8 | emerging | `getByTestId` / `data-testid` |
| `bddNaming` | 8 of 8 | established | behaviour sentence as the test name |
| `networkFirst` | 0 of 8 | absent | none observed (no sampled file navigates) |
| `playwrightUtils` | 4 of 8 | established | `log` from `@seontechnologies/playwright-utils`; `test` from merged-fixtures |
| `dataFactories` | 4 of 8 | established | `create*` builders in `tests/support/factories` |
| `fixtures` | 5 of 8 | established | merged-fixtures (`mergeTests`) |
| `assertionStyle` | 7 of 8 | established | `expect` (Playwright / Vitest matchers) |

### Evidence

`playwright-cli` 0.1.20, session `tea-test-review-target-tests-e2e`: opened the deployed app headed, traced, snapshotted, and saved `review-evidence-target-tests-e2e.png` in this folder; the session was closed by name. The signed-out landing page exposes `textbox "Email"`, `textbox "Password"`, `button "Sign in"`, `button "Continue with Google"` and `button "Contact admin"`. The trace's network log holds 31 requests, all `GET 200`. Only the signed-out page was captured; the specs need the local Supabase stack and seeded worker accounts, so no spec flow was replayed. Evidence is not scored.

### Related Artifacts

None supplied.

---

## Knowledge Base References

This review consulted the following knowledge base fragments (all under `.claude/skills/bmad-testarch-test-review/resources/knowledge/`):

- **test-quality.md** - Definition of Done for tests (no hard waits, ≤1000 lines, <1.5 min, self-cleaning)
- **data-factories.md** - Factory functions with overrides, API-first setup
- **test-levels-framework.md** - E2E vs API vs Component vs Unit appropriateness
- **selective-testing.md** - Tag and priority selection
- **test-healing-patterns.md** - Failure signatures and fixes
- **selector-resilience.md** - Locator hierarchy (rows L1, L3)
- **timing-debugging.md** - Race conditions, wall-clock fixtures, unawaited promises
- **playwright-utils-mandate.md** - REQUIRED substitutions and deviation protocol (rows M9, L9)
- **overview.md**, **api-request.md**, **intercept-network-call.md**, **recurse.md**, **log.md**, **file-utils.md**, **network-recorder.md**, **auth-session.md**, **network-error-monitor.md**, **burn-in.md**, **fixtures-composition.md** - playwright-utils reference
- **playwright-cli.md** - Evidence collection

For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

None required: the verdict is Approve with Comments and nothing blocks.

### Follow-up Actions (Future PRs)

1. **Fix the M1 in `empty-database-error-fallback.spec.ts`** - open Settings through `openSettingsFromHome` (Recommendation 1)
   - Priority: P2
   - Target: next test-maintenance PR

2. **Swap the five copy-based absence checks for existing test ids** (Recommendation 2)
   - Priority: P3
   - Target: next test-maintenance PR

3. **Rename the five mechanism-named tests, name the two literals, unify the login matcher** (Recommendations 4-6)
   - Priority: P3
   - Target: backlog

4. **Add test ids for the sync-status span and wordmark text, scope the retired-title checks** (Recommendation 3)
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

✅ No re-review needed - approve as-is

---

## Decision

**Recommendation**: Approve with Comments

**Rationale**:
Computed from the deduplicated findings: 0 Critical, 0 High, effective score 85 (≥ 70), with 1 Medium and 18 Low remaining, which the verdict rule maps to Approve with Comments. Determinism and isolation are clean across all 60 files; the remaining findings are a single network-first gap and locator, naming and literal hygiene that make failures cheaper to read without any current false pass.

> Test quality is acceptable with 85/100 score. The Medium network-first gap and the Low locator and naming findings should be addressed but don't block merge. No critical issues; the improvements would enhance maintainability.

---

## Appendix

### Violation Summary by Location

| File:Line | Severity | Criterion | Issue | Fix |
| --- | --- | --- | --- | --- |
| `errors/empty-database-error-fallback.spec.ts:32` | P2 | Network-First (M1) | Reads store and list without awaiting Settings' events load | `openSettingsFromHome` |
| `offline/interactions-offline-copy.spec.ts:108` | P3 | Test IDs (L1) | Absence by copy `'No interactions yet'` | `getByTestId('interaction-history-empty')` |
| `offline/love-notes-offline-copy.spec.ts:189` | P3 | Test IDs (L1) | Absence by copy `'Failed to load image'` | `getByTestId('love-note-image-error')` |
| `offline/photos-offline.spec.ts:280` | P3 | Test IDs (L1) | Absence by copy `'Failed to load photo'` | `getByTestId('photo-viewer-load-error')` |
| `partner/partner-connect.spec.ts:319` | P3 | Test IDs (L1) | Absence by full copy page-wide | `getByTestId('partner-search-empty')` |
| `partner/partner-connect.spec.ts:382` | P3 | Test IDs (L1) | `'Unknown User'` page-wide (also :420) | `not.toContainText` on the request-list test ids |
| `offline/network-status.spec.ts:25` | P3 | Test IDs (L3) | `'Online'` by copy (also :45, :57) | Add `mood-sync-status` test id |
| `offline/network-status.spec.ts:32` | P3 | Test IDs (L3) | `'Offline'` by copy (also :50) | Same test id |
| `navigation/kit-chrome.spec.ts:54` | P3 | Test IDs (L3) | Wordmark text span by copy | Add a wordmark-text test id |
| `settings/settings-kit.spec.ts:56` | P3 | Test IDs (L3) | `'Event Countdowns'` by plain text | Scope to heading role or test-id container |
| `settings/settings-kit.spec.ts:57` | P3 | Test IDs (L3) | `'Anniversary Countdowns'` by plain text | Same |
| `auth/bootstrap-notification-order.spec.ts:153` | P3 | BDD (L5) | Name states SDK mechanism | Name the outcome |
| `auth/bootstrap-notification-order.spec.ts:191` | P3 | BDD (L5) | Name states store transition | Name the outcome |
| `auth/bootstrap-notification-order.spec.ts:221` | P3 | BDD (L5) | Name states store internals | Name the outcome |
| `auth/token-persistence-overlap.spec.ts:337` | P3 | BDD (L5) | "characterizes ... persistence: sequential" | Name the guarantee |
| `auth/token-persistence-overlap.spec.ts:343` | P3 | BDD (L5) | Generated mechanism names | Behaviour sentence per scenario |
| `errors/check-error-path-consistency.spec.ts:225` | P3 | Magic value (L6) | Retyped factory message fragments | Derive from the factory |
| `partner/interaction-record-ownership.spec.ts:256` | P3 | Magic value (L6) | Unnamed `20` px badge height | Named constant |
| `auth/login.spec.ts:135` | P3 | Assertion style (L7) | `not.toBeVisible` vs `toHaveCount(0)` elsewhere | `toHaveCount(0)` |

### Quality Trends

| Review Date | Score | Grade | Critical Issues | Trend |
| ----------- | ----- | ----- | --------------- | ----- |
| 2026-10-01  | 72/100 | C    | 0               | ➡️ Previous run (Request Changes: 2 High, 13 Medium, 2 Low) |
| 2026-10-03  | 85/100 | B    | 0               | ⬆️ Improved (0 High, 1 Medium, 18 Low) |

### Related Reviews

| File | Score | Grade | Critical | Status |
| ---- | ----- | ----- | -------- | ------ |
| `tests/e2e/` (60 files, scored as one directory) | 85/100 | B | 0 | Approve with Comments |

Files with scored findings: `empty-database-error-fallback` (M1), `interactions-offline-copy`, `love-notes-offline-copy`, `photos-offline`, `partner-connect` ×2 (L1), `network-status` ×2, `kit-chrome`, `settings-kit` ×2 (L3), `bootstrap-notification-order` ×3, `token-persistence-overlap` ×2 (L5), `check-error-path-consistency`, `interaction-record-ownership` (L6), `login` (L7). The other 47 files have none.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v4.0
**Review ID**: test-review-target-tests-e2e-20261003
**Timestamp**: 2026-10-03 13:05:00
**Version**: 1.0

---

## Feedback on This Review

If you have questions or feedback on this review:

1. Review patterns in knowledge base: `.claude/skills/bmad-testarch-test-review/resources/knowledge/`
2. Consult `tea-index.csv` for detailed guidance
3. Request clarification on specific violations
4. Pair with QA engineer to apply patterns

This review applies the rubric consistently. Context can reveal additional findings and clarify impact; it cannot waive a violation, change severity, or alter the score. Formal risk acceptance belongs in trace or the release gate.

---

## Reviewed Files

- tests/e2e/account-data/account-data.spec.ts
- tests/e2e/account-data/cross-device.spec.ts
- tests/e2e/auth/bootstrap-notification-order.spec.ts
- tests/e2e/auth/callback-messages.spec.ts
- tests/e2e/auth/display-name-setup.spec.ts
- tests/e2e/auth/google-oauth.spec.ts
- tests/e2e/auth/implicit-fragment-rejection.spec.ts
- tests/e2e/auth/login-kit.spec.ts
- tests/e2e/auth/login.spec.ts
- tests/e2e/auth/logout.spec.ts
- tests/e2e/auth/token-persistence-overlap.spec.ts
- tests/e2e/errors/check-error-path-consistency.spec.ts
- tests/e2e/errors/empty-database-error-fallback.spec.ts
- tests/e2e/home/error-boundary.spec.ts
- tests/e2e/home/events-read-window.spec.ts
- tests/e2e/home/events.spec.ts
- tests/e2e/home/home-kit.spec.ts
- tests/e2e/home/persisted-events-strip.spec.ts
- tests/e2e/home/routing.spec.ts
- tests/e2e/home/welcome-splash.spec.ts
- tests/e2e/mood/mood-kit.spec.ts
- tests/e2e/mood/mood-tracker.spec.ts
- tests/e2e/navigation/dock.spec.ts
- tests/e2e/navigation/kit-chrome.spec.ts
- tests/e2e/navigation/routing.spec.ts
- tests/e2e/navigation/theme-sweep.spec.ts
- tests/e2e/notes/love-notes-realtime.spec.ts
- tests/e2e/notes/love-notes.spec.ts
- tests/e2e/notes/notes-kit.spec.ts
- tests/e2e/offline/account-data-offline-copy.spec.ts
- tests/e2e/offline/birthdays-wedding-offline.spec.ts
- tests/e2e/offline/couple-settings-offline.spec.ts
- tests/e2e/offline/events-offline-copy.spec.ts
- tests/e2e/offline/interactions-offline-copy.spec.ts
- tests/e2e/offline/love-notes-offline-copy.spec.ts
- tests/e2e/offline/love-notes-offline-send.spec.ts
- tests/e2e/offline/mood-offline-copy.spec.ts
- tests/e2e/offline/needs-a-connection.spec.ts
- tests/e2e/offline/network-status.spec.ts
- tests/e2e/offline/partner-offline-copy.spec.ts
- tests/e2e/offline/photos-offline.spec.ts
- tests/e2e/partner/interaction-record-ownership.spec.ts
- tests/e2e/partner/interaction-subscription-warning.spec.ts
- tests/e2e/partner/partner-connect.spec.ts
- tests/e2e/partner/partner-kit.spec.ts
- tests/e2e/partner/partner-mood-realtime.spec.ts
- tests/e2e/partner/partner-mood.spec.ts
- tests/e2e/photos/photo-gallery.spec.ts
- tests/e2e/photos/photo-upload.spec.ts
- tests/e2e/settings/birthdays-wedding.spec.ts
- tests/e2e/settings/couple-start-date.spec.ts
- tests/e2e/settings/events-accessibility.spec.ts
- tests/e2e/settings/events-check-constraint.spec.ts
- tests/e2e/settings/events-crud.spec.ts
- tests/e2e/settings/events-history-pagination.spec.ts
- tests/e2e/settings/events-load-recovery.spec.ts
- tests/e2e/settings/events-persistence.spec.ts
- tests/e2e/settings/events-refresh-unmount.spec.ts
- tests/e2e/settings/events-write-failures.spec.ts
- tests/e2e/settings/settings-kit.spec.ts

## Review Context

- none
