---
title: 'Split send-push handler.test.ts by subject under the 1,000-line limit'
type: refactor
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: 'ab654f852e6cd4ec12c37676c9cd67379efab74e'
route: full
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
closes_deferred: [DW-599]
---

<intent-contract>

## Intent

**Traces:** DW-599

**Problem:** `supabase/functions/send-push/handler.test.ts` is 1,628 lines (91 `Deno.test` cases), past AGENTS.md's 1,000-line limit for a test file.

**Approach:** Cut the file along its existing story sections into sibling `handler.<subject>.test.ts` files, as `handler.pushedStreak.test.ts` already is, and move the constants more than one new file needs into `handlerTestKit.ts` instead of copying them. Test bodies move byte for byte.

## Boundaries & Constraints

**Always:** Every one of the 91 `Deno.test(...)` blocks keeps its exact text (name, body, assertions) and appears in exactly one file. Section comments (`// ---- Story ... ----`) and the explanatory comments above a test travel with it. Each file imports exactly what it uses (no unused import; the baseline's unused `coupleDay` import goes). Every send-push file stays under 1,000 lines.

**Never:** Change `handler.ts`, `payload.ts`, `apns.ts`, `index.ts`, `handler.pushedStreak.test.ts`'s tests, or any test's behaviour; add, drop, merge or rename a test; reformat moved code (no `deno fmt`, no Prettier); copy a shared constant into two files; touch `.github/workflows/test.yml` (it already runs the whole folder).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| DW-599 | Folder run after the split | `deno test --no-lock supabase/functions/send-push/` | `141 passed | 0 failed`, same as baseline (91 from the old file now spread over five files, plus 15 pushedStreak, 7 apns, 28 payload) | A type error from a missing import fails the run; fix the import, never the test |

</intent-contract>

## Code Map

- `supabase/functions/send-push/handler.test.ts` -- source. Lines 1-58 imports; 59-429 love-note delivery, secret, bad requests, APNs results, 410/stale registrations; 430-661 story 3.4 (moods, photos, pokes, kisses) and 5.4 (added dates); 662-846 story 3.6 (partner requests); 847-1015 story 3.7 (push switches); 1016-1031 story 3.8 (badge); 1032-1122 story 3.9 (kind); 1123-1628 stories 8.3/11.2 (daily kinds).
- File-local constants and their users: `PARTNER_THREAD` (432; used 448-737, stories 3.4/5.4/3.6 only), `KIND_CASES` (850-878; used by 3.7, 3.8, 3.9 and daily via `DAILY_CASES`), `ALL_PREFERENCES` (880-890; 3.7 only), `REMOVED_POSTS` (1126-1129; daily only), `DAILY_CASES` (1452; daily only).
- `supabase/functions/send-push/handlerTestKit.ts` -- shared kit (fixtures, `fakeDb`, `request`, `postDaily`, post constants). Not a test file. Gains `KIND_CASES`.
- `supabase/functions/send-push/handler.pushedStreak.test.ts` -- existing split file; its header comment (lines 2-4) says `handler.test.ts` holds the exact both-answered payload and the "same whatever the streak" check, which move to `handler.daily.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/functions/send-push/handlerTestKit.ts` -- add exported `KIND_CASES` with its doc comment, moved verbatim (type it with `PushKind` from `./handler.ts`; the kit already imports every fixture it lists) -- four of the new files use it.
- [x] `supabase/functions/send-push/handler.test.ts` -- keep lines 59-429 (delivery, secret, bad requests, APNs, registrations) with only the imports they use -- the core subject keeps the original name and history.
- [x] `supabase/functions/send-push/handler.kinds.test.ts` -- new: lines 430-846 (stories 3.4, 5.4, 3.6) with `PARTNER_THREAD` kept local -- each kind's recipient, text and claims.
- [x] `supabase/functions/send-push/handler.preferences.test.ts` -- new: lines 847-1015 (story 3.7) with `ALL_PREFERENCES` kept local, `KIND_CASES` imported from the kit.
- [x] `supabase/functions/send-push/handler.badgeAndKind.test.ts` -- new: lines 1016-1122 (stories 3.8, 3.9), `KIND_CASES` from the kit.
- [x] `supabase/functions/send-push/handler.daily.test.ts` -- new: lines 1123-1628 (stories 8.3, 11.2) with `REMOVED_POSTS` and `DAILY_CASES` local, `KIND_CASES` from the kit.
- [x] `supabase/functions/send-push/handler.pushedStreak.test.ts` -- header comment only: name `handler.daily.test.ts` where it says `handler.test.ts` holds the both-answered payload checks.

**Acceptance Criteria:**
- DW-599: WHEN `wc -l supabase/functions/send-push/*.ts` runs, every file shall be under 1,000 lines.
- DW-599: WHEN the 91 `Deno.test(` blocks of the baseline `handler.test.ts` are compared with the blocks in `handler.test.ts`, `handler.kinds.test.ts`, `handler.preferences.test.ts`, `handler.badgeAndKind.test.ts` and `handler.daily.test.ts`, each baseline block shall appear exactly once with identical text and no other block shall exist.
- DW-599: WHEN `deno lint --rules-include=no-unused-vars --rules-exclude=no-import-prefix` runs on the six changed `.ts` test/kit files, it shall report no problem.

## Implementation Notes

- Cut with `sed -n` line ranges from the baseline; import blocks written per file in the original order, then pruned with `deno lint --rules-include=no-unused-vars` (it caught `anniversary`, `event`, `photo` in the preferences and daily files and the baseline's unused `coupleDay`, all used only as object keys or in strings). `handler.test.ts` keeps its original shape (no new header comment). `KIND_CASES` is appended at the end of `handlerTestKit.ts`, after every fixture it reads, with `type PushKind` added to the kit's `handler.ts` import.
- Results: folder run `141 passed | 0 failed`, handler files 22 + 26 + 9 + 7 + 27 = 91 tests; largest send-push file `handler.ts` (770), largest test file `handler.daily.test.ts` (546); lint clean; scratch block comparison: 91 baseline blocks, 91 new, identical multisets, and the concatenated bodies equal the baseline lines 59-1628 minus `KIND_CASES`.

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 0 findings — high 0, medium 0, low 0, false 0, maybe-false 0
- findings: none (Quick lens re-checked the 91 test blocks, the moved bodies, imports, file sizes, local constants and CI coverage and reported nothing)

## Design Notes

Consolidate rather than repeat: only `KIND_CASES` crosses files, so it alone moves to the kit; a constant one file uses stays in that file. Do the cut with a line-range script (e.g. `sed -n 430,846p`) rather than retyping, then write each file's import block by hand, alphabetised as the original is. Each new file opens with a two-to-three-line doc comment naming its subject and that the fake database lives in `handlerTestKit.ts`, as `handler.pushedStreak.test.ts` does.

## Verification

**Commands:**
- `deno test --no-lock supabase/functions/send-push/` -- expected: `141 passed | 0 failed`; the per-file `running N tests` lines for the five handler files sum to 91.
- `wc -l supabase/functions/send-push/*.ts` -- expected: every file under 1,000.
- `deno lint --rules-include=no-unused-vars --rules-exclude=no-import-prefix supabase/functions/send-push/handler*.test.ts supabase/functions/send-push/handlerTestKit.ts` -- expected: no problems.
- A scratch script (not committed) that extracts every block from a line starting `Deno.test(` to the next line that is exactly `});`, from `git show <baseline_revision>:supabase/functions/send-push/handler.test.ts` and from the five handler files, and compares the two multisets -- expected: identical, 91 each.

## Auto Run Result

Status: built

- **Summary:** `supabase/functions/send-push/handler.test.ts` (1,628 lines, 91 tests) is split by subject into five files, each under 1,000 lines; the one constant several files need, `KIND_CASES`, moved to `handlerTestKit.ts`. Every test's text is unchanged.
- **Files changed:**
  - `supabase/functions/send-push/handler.test.ts` -- now only love-note delivery, the secret, bad requests, APNs results and registrations (388 lines, 22 tests).
  - `supabase/functions/send-push/handler.kinds.test.ts` -- new: moods, photos, pokes, kisses, added dates, partner requests (451 lines, 26 tests).
  - `supabase/functions/send-push/handler.preferences.test.ts` -- new: the receiver's push switches (162 lines, 9 tests).
  - `supabase/functions/send-push/handler.badgeAndKind.test.ts` -- new: the badge and the kind (131 lines, 7 tests).
  - `supabase/functions/send-push/handler.daily.test.ts` -- new: the three daily kinds (546 lines, 27 tests).
  - `supabase/functions/send-push/handlerTestKit.ts` -- gains exported `KIND_CASES` (moved verbatim) and a `PushKind` type import.
  - `supabase/functions/send-push/handler.pushedStreak.test.ts` -- header comment now names `handler.daily.test.ts`.
- **Review findings:** Quick lens, 0 findings; 0 patches, 0 deferred, 0 rejected.
- **Follow-up review recommended:** false (0 patched entries: high 0, medium 0, low 0).
- **Verification:** `deno test --no-lock supabase/functions/send-push/` → `141 passed | 0 failed`, same as baseline, handler files 22 + 26 + 9 + 7 + 27 = 91; `wc -l` → largest file `handler.ts` 770, largest test file 546; `deno lint --rules-include=no-unused-vars --rules-exclude=no-import-prefix` on the seven files → no problems; scratch block comparison → 91 baseline blocks, 91 new, identical in text and order.
- **Residual risks:** none.

## Corrections

- 2026-12-05: the third acceptance criterion says "the six changed `.ts` test/kit files"; seven changed (six `handler*.test.ts` files plus `handlerTestKit.ts`), and the Verification lint command covers all seven.
