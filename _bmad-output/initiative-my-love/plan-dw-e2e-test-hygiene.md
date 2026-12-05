---
title: 'E2E test hygiene: day-change waits, paged storage listing, shared note finders, harness mount errors'
type: chore
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '83ef53929d029ee3c52c3a650a63aa8abb6c1e40'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
closes_deferred: [DW-701, DW-704, DW-720, DW-721]
---

<intent-contract>

## Intent

**Problem:** Four test files and one script break AGENTS.md's shared-helper and day-change rules: four Past questions tests seed 35 host-clock days without `waitClearOfDailyTurns` (DW-701); two storage listings read one page of 1,000 names (DW-704); five specs type the love-note bubble test id in place, and `love-notes-first-frame.spec.ts` retypes `LOVE_NOTES_PATH` and `composerInput` (DW-720); the notifications-page harness swallows `mount()`'s error, so `push-switches-daily.spec.ts`'s `__notificationsPageError` check can never fail and a broken mount ends as a bare visibility timeout (DW-721).

**Approach:**
- `tests/e2e/partner/partner-history.spec.ts`: take `testInfo` and `await waitClearOfDailyTurns(testInfo)` before `seedHistory` in the tests at :66, :118, :150 and the dock-form test at :271, as :178 does.
- `tests/api/upload-love-note-image-limits.spec.ts` `listOwnPrefix` and `scripts/sim-driver/provision.ts` `wipePair`: list with `listFolderNames(admin.storage.from(bucket), folder)` from `tests/support/helpers/storage-list.ts` (provision imports it with the `.ts` extension, as it imports `test-credentials.ts`), keeping each caller's error wording and path mapping.
- `love-notes-realtime.spec.ts:206`, `love-notes-read-marker.spec.ts:74`, `love-notes.spec.ts:94`, `notification-bell.spec.ts:192`, `partner/realtime-recovery-after-renewal.spec.ts:371`: `X.getByTestId('love-note-message').getByText(t)` becomes `noteBubble(X, t).getByText(t)` (same page, same element, same `toBeVisible`), importing `noteBubble` from `tests/support/helpers/love-notes.ts`. In `love-notes-first-frame.spec.ts` `isNoteInsert` compares against `LOVE_NOTES_PATH` and :381 uses `composerInput(page)` (both already imported).
- `tests/support/harnesses/notifications-page.tsx`: delete the `.catch` and the `__notificationsPageError` global (`void mount();`). `push-switches-daily.spec.ts`: delete the `__notificationsPageError` check; attach a `pageerror` listener before `page.goto` and race the first `settings-notifications` visibility wait against it, so a mount that throws fails the test at once with the thrown error rather than a timeout.

</intent-contract>

## Implementation Notes

Oneshot: about 40 changed lines of mechanical test-only edits across 10 files, no app code. Out of scope: the other `getByTestId('love-note-message')` uses (`love-notes-picture-only`, `love-notes-partner-edit`, `love-notes-reply-open`, `love-notes-reply`), which the ledger does not name.

- Files touched: `tests/e2e/partner/partner-history.spec.ts` (4 waits), `tests/api/upload-love-note-image-limits.spec.ts` and `scripts/sim-driver/provision.ts` (`listFolderNames`, keeping each caller's error prefix through a `.catch` that rethrows), the five bubble-finder specs, `tests/e2e/notes/love-notes-first-frame.spec.ts`, `tests/support/harnesses/notifications-page.tsx`, `tests/e2e/settings/push-switches-daily.spec.ts`.
- Decision, push spec: the Approach's `pageerror` race was tried and dropped before review. The first browser run printed `ResizeObserver loop completed with undelivered notifications` as an unhandled page error from the app, so a race on any page error could fail the test on a working page; and the revert check showed the dev server already prints the harness's error (`[Unhandled rejection] Error: REVERT-CHECK mount failed`, with its source line) above the failing test. The spec therefore only loses the `__notificationsPageError` check, exactly as the login-google-wait precedent (3aab0411) did.
- Revert check: with `mount()` made to throw, `push-switches-daily.spec.ts` failed (`toBeVisible` timeout) and the run output named the thrown error; restored and the spec passed.
- The local stack runs with `edge-runtime` excluded, so the API spec first got 503s (missing service); `supabase functions serve` was started for the run and stopped afterwards.

- Review pass (2026-12-05): the race came back, filtered to errors whose stack names the harness module (`/tests/support/harnesses/notifications-page.tsx`), so the app's unrelated `ResizeObserver` page errors cannot fail the test. The dev-server printing relied on above is Vite 8's `server.forwardConsole`, which defaults on only when std-env detects an AI agent (`node_modules/vite/dist/node/chunks/node.js:25924`), so CI would never print the cause. Revert checks with the agent variables unset: a throw before and a throw after the session read each failed the test at once with `Error: REVERT-CHECK ...` as its error.
- Review pass, same defect as DW-720 (known-defects rule): `composerInput` replaces the remaining hand-typed `getByLabel('Love note message input')` in `notification-bell.spec.ts` (4), `love-notes-reply.spec.ts` (4), `needs-a-connection.spec.ts` (2), `love-notes-offline-send.spec.ts` (1) and `check-error-path-consistency.spec.ts` (1), and `noteBubble(partnerPage, sent)` replaces the in-place copy at `love-notes-partner-edit.spec.ts:361`. The other `getByTestId('love-note-message')` uses filter on a picture, an edit field or the reply box, not on text, so they are not `noteBubble` copies.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npx playwright test tests/e2e/partner/partner-history.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts tests/e2e/notes/love-notes-read-marker.spec.ts tests/e2e/notes/love-notes.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/partner/realtime-recovery-after-renewal.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts tests/e2e/settings/push-switches-daily.spec.ts` -- expected: all pass
- `npx playwright test --project=api tests/api/upload-love-note-image-limits.spec.ts` -- expected: all pass
- Revert check: make the harness `mount()` throw once, run `push-switches-daily.spec.ts`, and confirm it fails at once naming the thrown message; restore.
- `scripts/sim-driver/provision.ts` is typechecked by `npm run typecheck` (`tsconfig.node.json` includes it). It is not run: it rewrites the simulator's fixture accounts. Node 26 strips types natively, and `storage-list.ts` holds only an interface and plain code, so its `.ts` import loads as `test-credentials.ts` does.

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 4 findings — high 0, medium 2, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Dropping the `pageerror` race leaves DW-721 unfixed in CI: the cause is printed only because Vite forwards browser errors when it detects an AI agent — confirmed at `node.js:25924` (`value ??= !!e().name`). Fixed: race restored, filtered to errors whose stack names the harness module; revert checks with the agent variables unset fail at once naming the thrown error.
  - `[medium]` `[patch]` The intent contract's Approach (race the visibility wait against a `pageerror` listener) and Verification ("fails at once") were not met; grouped with the finding above (same root cause, the dropped race). Fixed by the same patch; the stale Decision note is corrected under `## Corrections`.
  - `[low]` `[patch]` `love-notes-partner-edit.spec.ts:361-363` types `noteBubble(partnerPage, sent)` in place and the plan's out-of-scope note overstated the other uses. Same defect as DW-720, so applied here per the known-defects rule: replaced with `noteBubble`.
  - `[low]` `[patch]` 12 hand-typed `getByLabel('Love note message input')` copies of `composerInput` remain in `notification-bell.spec.ts` and four other specs. Same defect as DW-720's composer follow-up, so applied here: all replaced with `composerInput`.

## Corrections

- 2026-12-05: The Implementation Notes' "Decision, push spec" line says the race was dropped and the dev server prints the cause; wrong for CI. The race is in the spec, filtered to the harness module's errors, and the revert checks fail at once naming the error (see the review-pass notes).
- 2026-12-05: The Playwright verification command also ran `love-notes-reply.spec.ts`, `love-notes-offline-send.spec.ts`, `check-error-path-consistency.spec.ts`, `needs-a-connection.spec.ts` and `love-notes-partner-edit.spec.ts`, which the review patches touched.

## Auto Run Result

Status: built

**Summary:** Brought the named tests and the sim provision script in line with AGENTS.md's day-change and shared-helper rules (DW-701, DW-704, DW-720, DW-721).

**Files changed:**
- `tests/e2e/partner/partner-history.spec.ts` — `waitClearOfDailyTurns(testInfo)` before `seedHistory` in the four tests that lacked it.
- `tests/api/upload-love-note-image-limits.spec.ts`, `scripts/sim-driver/provision.ts` — list a folder with `listFolderNames` (every page), keeping each error prefix.
- `tests/e2e/notes/love-notes-realtime.spec.ts`, `love-notes-read-marker.spec.ts`, `love-notes.spec.ts`, `notification-bell.spec.ts`, `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts`, `tests/e2e/notes/love-notes-partner-edit.spec.ts` — `noteBubble` in place of the typed bubble test id.
- `tests/e2e/notes/love-notes-first-frame.spec.ts` — `LOVE_NOTES_PATH` and `composerInput`.
- `notification-bell.spec.ts`, `love-notes-reply.spec.ts`, `tests/e2e/offline/needs-a-connection.spec.ts`, `love-notes-offline-send.spec.ts`, `tests/e2e/errors/check-error-path-consistency.spec.ts` — `composerInput` in place of the typed composer label.
- `tests/support/harnesses/notifications-page.tsx` — the catch and `__notificationsPageError` are gone; a failed mount is an unhandled page error.
- `tests/e2e/settings/push-switches-daily.spec.ts` — the never-failing check is gone; the first visibility wait races a page error raised in the harness module, so a failed mount fails at once with its own message.

**Review findings:** 4 (quick lens). Patches applied: 2 medium (one entry: the dropped race), 2 low (known-defect rule, DW-720). Deferred: none. Rejected: none.

**Follow-up review recommended:** false — one medium entry and two lows patched; no high.

**Verification:**
- `npm run typecheck` — exit 0.
- `npm run lint` — exit 0.
- `npx playwright test` over the 13 touched `tests/e2e` specs — 73 passed.
- `npx playwright test --project=api tests/api/upload-love-note-image-limits.spec.ts` — 7 passed (with `supabase functions serve` running, since the local stack excludes edge-runtime; stopped afterwards). Run before the review patches, which did not touch it.
- `npm run test:unit` — 367 files, 6,950 tests passed.
- Revert checks: `mount()` made to throw before and after the session read, run with the agent variables unset — each failed at once with `Error: REVERT-CHECK ...`; restored.
- `scripts/sim-driver/provision.ts` typechecked only, not run (it rewrites the simulator's fixture accounts).

**Residual risks:** none known.
