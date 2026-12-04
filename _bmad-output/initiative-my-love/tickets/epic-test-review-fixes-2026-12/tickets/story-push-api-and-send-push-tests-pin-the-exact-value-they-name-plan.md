---
title: 'Push API and send-push tests pin the exact value they name'
type: chore
ticket: '5'
created: '2026-12-03'
status: done
baseline_revision: 'c034dcc675124b0afab5341ab73ac90f4276a639'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md']
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E17-REQ-10, E17-REQ-11, E17-REQ-12, E17-REQ-13, E17-REQ-17, INV-1, INV-2, INV-3, INV-5, INV-6

**Problem:** Four test lines pass while the behaviour they name is broken (checked findings E1, E2, E7 and G1). In `tests/api/push-daily-nudge.spec.ts` the held/not-held branch follows the server's own `held` answer and `closes_at` is accepted when it is merely later than now; in `tests/api/push-love-note-trigger.spec.ts` the forged marker write and the `unread_love_note_count` call accept any error, "function not found" included; in `supabase/functions/send-push/payload.test.ts` the love note with an image is checked only for having a `sound` key.

**Approach:** Assert the exact value on each line, in test files only: `held` equals "the host clock is before 08:00" before the branch; `closes_at` equals the host-local midnight after the seeded day, with the file header's pointer corrected to the pgTAP file that checks exact instants (`supabase/tests/database/50_daily_nudges.sql`); the refusal code `INSUFFICIENT_PRIVILEGE` (from `tests/support/sqlstate.ts`) on the forged write and the count call, keeping the old "an error came back" checks; and `payload.aps.sound` equals `default` for the image note. Each changed assertion is proven red once with its behaviour broken on the local stack or in a temporary source edit, then green with the break undone; nothing temporary is committed. If the wire gives a code that is no permission refusal, or a finding no longer holds, the plan records it instead (E17-REQ-12, E17-REQ-17).

</intent-contract>

## Implementation Notes

Oneshot: four assertion lines and one header comment in three test files, about 15 lines, each fix spelled out by the checked findings.

- Never: the client RPC call the daily-nudge test makes (`send_daily_nudge` as the sender) stays; no `record_daily_nudge` rewrite, no zone change, no rename of the payload test; no migration; no file outside the three test files and this plan.
- Breaks for the proofs (local database only, undone in the same step): E1 `record_daily_nudge` stores `held` as `true` at this hour (the run is after 08:00 host time, so the right answer is `false`); E2 `daily_day_snapshot` gives `closes_at` one day late; E7 `unread_love_note_count` renamed; G1 `buildLoveNotePayload` gives an image note another sound (temporary edit of `supabase/functions/send-push/payload.ts`, restored with `git checkout`).

### Built 2026-12-03 (host clock 18:57 to 18:59 America/Chicago, so the right held flag was `false`)

Files changed: `tests/api/push-daily-nudge.spec.ts` (218 lines), `tests/api/push-love-note-trigger.spec.ts` (528), `supabase/functions/send-push/payload.test.ts` (354). No fixed pause added; nothing outside test files and this plan (INV-1, INV-6). All four findings still hold in the current code, so E17-REQ-17 records nothing.

Findings and their runs (each break on the local stack or a temporary source edit, undone in the same step and checked):

- **E1, held flag (E17-REQ-10).** `expect(rows[0].held).toBe(beforeEight)` with `beforeEight = new Date().getHours() < 8`, and the branch now follows `beforeEight`. Break: `record_daily_nudge` stored `held` as `true` (`create or replace` from `pg_get_functiondef` with `record_daily_nudge.at < v_hold_ends` swapped for `true`). Red: `1 failed`, `push-daily-nudge.spec.ts:127`, `Expected: false / Received: true`. Restored from the saved definition; the function body's md5 matched the original. Green: below.
- **E2, closing instant (E17-REQ-11).** `closes_at` must equal `new Date(y, m, d + 1)` of the host's today. Break: `daily_day_snapshot` computed `v_closes_at` from `v_day.day + 2`. Red: `1 failed`, `push-daily-nudge.spec.ts:115`, `Expected: 1796364000000 / Received: 1796450400000` (one day, 86,400,000 ms, late). Restored; md5 matched. Green: below. The header now points at `supabase/tests/database/50_daily_nudges.sql` for exact instants (`push-daily-nudge-held.spec.ts` has no `closes_at` read: `grep -c closes_at` gives 0).
- **E7, refusal code (E17-REQ-12).** Both lines now assert `INSUFFICIENT_PRIVILEGE` (`tests/support/sqlstate.ts`). The code seen over the wire on the first run was `42501` on the forged write and on the count call (the first run passed with the exact check), so nothing is recorded in place of an assertion. Break: `unread_love_note_count` renamed. A rename for the whole test fails earlier (`send-push` reads the count through the same function and answers 500, so the note's push is never recorded), so the rename was made by a temporary, uncommitted line in the spec just before the count call, followed by a wait until PostgREST answered `PGRST202` to the service role. Red: `1 failed` at the count line, `Expected: "42501" / Received: "PGRST202"`. Renamed back, schema reloaded, the function's grants (`proacl`) matched the saved ones, and the spec was restored from a copy. Green: below. The forged-write line was not broken on its own: the finding says it does not hold for that line by itself (a write that returned an error wrote nothing), and any break that lets the write through fails the old check too.
- **G1, image note's sound (E17-REQ-13).** `assertEquals(payload.aps.sound, 'default')` added to "the payload carries the default sound but no badge or image". Break: `buildLoveNotePayload` set `sound: note.image_url ? 'chime.caf' : PUSH_SOUND` in `payload.ts`. Red: `FAILED | 136 passed | 1 failed`, that test only, `-   chime.caf / +   default`. `git checkout -- supabase/functions/send-push/payload.ts`. Green: `ok | 137 passed | 0 failed`.

Green runs with every break undone: `npx playwright test --project=api tests/api/push-daily-nudge.spec.ts tests/api/push-love-note-trigger.spec.ts` gave `11 passed (18.6s)`; `deno test --no-lock supabase/functions/send-push/` gave `137 passed | 0 failed`; `npm run typecheck` and `npm run lint` clean.

Nothing narrowed (INV-5; the loop's commit message is fixed, so the reasons are here):

- `toBeGreaterThan(Date.now())` became an equality with the next host-local midnight, which is always later than now, so every value the old line refused is still refused.
- `expect(x.error).not.toBeNull()` became `expect(x.error?.code).toBe('42501')` twice; a null error has no code, so it still fails.
- `if (rows[0].held)` became `if (beforeEight)` after `held` is asserted equal to `beforeEight`, so the same branch runs with the same checks.

Surprises: the shared local stack runs no edge-runtime container, so `supabase functions serve` was started from this worktree for the `api` runs and stopped at the end of the build.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[reject]` The plan records no `npm run test:unit` run, which AGENTS.md and the epic's Done when name — a finding about this plan's record that names no defect in the code: none of the three changed files is in the unit suite (`vitest.config.ts` includes only `*.test.ts(x)` under `tests` and `src`). The suite was run all the same after the review patch: 6,488 tests, 0 failures (recorded under Auto Run Result).
  - `[low]` `[patch]` `tests/api/push-love-note-trigger.spec.ts`: the new comment named "a function that is not found" above the forged table write, where no function is called; that case belongs to the count call — comment rewritten: the write's line now says an error of any other kind never reached the grant, and the "function not found" sentence sits on the count line. No assertion changed.

## Verification

**Commands:**
- `npx playwright test --project=api tests/api/push-daily-nudge.spec.ts tests/api/push-love-note-trigger.spec.ts` -- expected: all pass (the edge runtime must be serving `send-push`: `supabase functions serve` from this worktree if the stack has none)
- `deno test --no-lock supabase/functions/send-push/` -- expected: all pass
- `npm run typecheck` and `npm run lint` -- expected: clean

## Auto Run Result

Status: built

**Summary:** Four test lines that passed on a broken app now assert the exact value (checked findings E1, E2, E7 and G1): the daily-nudge API test checks the held flag against the host clock before it branches and checks `closes_at` against the host-local midnight after the seeded day; the love-note push API test checks the refusal code `42501` on the forged marker write and on the count call; the send-push payload test checks that a love note with an image carries the sound `default`. Each was seen red with its behaviour broken and green with the break undone (runs under Implementation Notes).

**Files changed:**
- `tests/api/push-daily-nudge.spec.ts` -- held flag and closing instant asserted exactly; header points at the pgTAP file for exact instants.
- `tests/api/push-love-note-trigger.spec.ts` -- refusal code asserted on the forged write and the count call.
- `supabase/functions/send-push/payload.test.ts` -- the image note's sound asserted to be `default`.
- this plan.

**Review (quick, one lens):** 2 findings. Patched: 1 low (a comment on the wrong line). Deferred: 0. Rejected: 1 low (the plan recorded no unit-suite run; a finding about the plan's record with no defect in the code, and the suite was run anyway). Patched counts by verdict: high 0, medium 0, low 1. Follow-up review recommended: false.

**Verification (after the review patch, every break undone):**
- `npx playwright test --project=api tests/api/push-daily-nudge.spec.ts tests/api/push-love-note-trigger.spec.ts` -- 11 passed (20.8s).
- `deno test --no-lock supabase/functions/send-push/` -- 137 passed, 0 failed.
- `npm run typecheck` -- clean. `npm run lint` -- clean. `npm run test:unit` -- 6,488 tests, 0 failures.
- Local database after the proofs: `record_daily_nudge` and `daily_day_snapshot` bodies match their saved md5, `unread_love_note_count` has its name and its grants (`postgres`, `service_role`) back. `supabase functions serve`, started for the `api` runs, is stopped.

**Residual risks:** none that names a defect. The held-flag and closing-instant checks rest on the pair's stored zone being the host's (`seedPairDays`) and on `waitClearOfDailyTurns` keeping midnight and 08:00 out of the test, both already true before this change.
