---
id: 3
type: story
title: "Each repeated piece of shared test code has one home"
parent: epic-love-notes-thread-on-tanstack-virtual
covers: [E19-REQ-23, E19-REQ-24]
invariants: [INV-2]
context: ["_bmad-output/initiative-my-love/deferred-work.md", "tests/support/helpers/reads.ts", "tests/support/love-note-sentences.ts", "tests/support/helpers/first-frames.ts"]
after: [1]
refined: true
hitl: false
risk: low
---

# Each repeated piece of shared test code has one home

## Description

After the last tidy-up rounds, tests still type the same code in many places: nine kinds, in about 70 test files by the ledger's count (DW-702); the validation check's search of all nine on 2026-12-05 found 96. This story gives each kind one shared home and makes the tests import it. No app code changes, and no test checks less than before.

## Requirements

- **E19-REQ-23 — One home for shared test code:** Each of the nine kinds of test code that ledger entry DW-702 lists shall exist once, in a shared helper its tests import.
- **E19-REQ-24 — Tidied tests keep their checks:** A test changed for E19-REQ-23 shall keep every check it made.

## Invariants & Boundaries

- Binding invariants: `INV-2` (tripwire stays green).
- Must not change: app code. Only test files and shared test helpers change.
- Must not change: what any test checks: its assertions, its waits, its name, and the number of tests (E19-REQ-24).
- Must not change: a helper that already exists is used, not written again (`fillSignInForm`, `frameFaults`, the `*_READ` and `*_READS` constants, `love-note-sentences.ts`).

## Verification

The nine kinds are DW-702's eight numbered items and its 2026-12-04 follow-up. The places are counted again when the story starts, because story 1 changes several of the files.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| Recount | DW-702's places as they stand when the story starts | The plan lists each kind's places from a fresh search and names any kind already gone | Plan |
| E19-REQ-23, kind 1 | The `LoadingImage` stand-in two component tests define | Defined once in a shared test helper; both tests import it | Search for `class LoadingImage`: one file |
| E19-REQ-23, kind 2 | The sentences `tests/support/love-note-sentences.ts` holds | No test types one of them as a value | Search `tests/` and `src/**/__tests__` for each exported sentence as a quoted value: only that file. Test titles and comments that hold a sentence stay, listed in the plan |
| E19-REQ-23, kind 3 | The first-counted-frame rule repeated in `expectPicturesShownAtOnce` and `expectPhotoNamesAtOnce` | One function holds the rule; both call it | Reviewer reads `first-frames.ts`; the specs that call them pass |
| E19-REQ-23, kind 4 | The sign-in form's two fills typed in specs | Each spec that signs in with the test password calls `fillSignInForm` | Search `tests/` for `.fill(TEST_USER_PASSWORD)`: only the helper's file. Specs that fill another password on purpose stay |
| E19-REQ-23, kind 5 | The fault list `expectNothingBetweenLoginAndHome` builds itself | It uses `frameFaults` | Reviewer reads; `sign-in-first-frame.spec.ts` passes |
| E19-REQ-23, kind 6 | The kit's page, card and fill colours typed in the kit specs | Each colour is one named constant the kit specs import | No spec in `tests/e2e` assigns a page, card or fill colour to a constant of its own, `home-kit` and `settings-kit` included |
| E19-REQ-23, kind 7 | Supabase paths typed in `tests/e2e` specs | Each is a constant from `reads.ts`, a new one where none fits | Search `tests/e2e` for `/rest/v1`, `/storage/v1`, `/auth/v1`, `/functions/v1`, `/realtime/v1`: no match, except a URL a spec calls itself rather than waits on or stubs, each listed in the plan and accepted by the reviewer |
| E19-REQ-23, kind 8 | `PHONE_VIEWPORT` in `streak-up.ts` | It lives in a helper named for what it is; every importer uses that home | Search: one definition, no import of it from `streak-up` |
| E19-REQ-23, kind 9 | "Partner not configured" typed in tests | Typed once as a value, in `love-note-sentences.ts`; tests import it | Search `tests/` and `src/**/__tests__` for the sentence as a quoted value: only that file. Test titles, comments and Poke/Kiss's own "Error: Partner not configured" stay, listed in the plan |
| E19-REQ-24 | Every test file the story changes | The same test names and the same number of tests; each assertion and wait checks what it checked | The plan records the `npm run test:unit` test count and the `npx playwright test --list` count before and after, equal; reviewer reads the diff |
| E19-REQ-24 | Each Playwright spec the story changes | Passes | `npx playwright test <changed specs> --project=chromium` |
| INV-2 | `love-notes-partner-edit-place.spec.ts`, case "mounted", at the end of the story | Passes, as a normal test | Playwright |
| Must not change | The story's diff | Only files under `tests/` and `src/**/__tests__/`, plus the plan and the ledger | Reviewer runs `git diff --stat` |

Verify: run the searches in the table; each finds its code in one shared helper only, and the test counts before and after are equal.

```bash
npm run typecheck && npm run lint && npm run test:unit
npx playwright test <changed specs> --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/epic-love-notes-thread-on-tanstack-virtual.md, sections Requirements and Notes
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entry DW-702 (the nine kinds and their places)
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entries DW-761 and DW-762 (done 2026-12-05: the shared first-frame steps, and the photo read globs moved to `reads.ts`)
- earlier — _bmad-output/initiative-my-love/plan-dw-shared-test-fixture-consolidation.md (DW-313, a tidy-up of the same kind)
- rule — AGENTS.md, section Where things are (shared test helpers; Supabase read globs)
- rule — .tea/enforce-config.json (`maxFileLines`: no test file passes 1,000 lines)

## Notes

- Decision: 2026-12-05 (owner) one story, built after story 2, an exception to the split-oversized-stories rule (epic Notes). If the build passes the size cap, it stops and the story is split into kind 7 and the other eight.
- Decision: 2026-12-05 (PO) risk low: test code only. A wrong build makes a test check less, which the equal test counts and the reviewer's read of the diff guard.
- The story moves code and adds no test, so no red run applies: it is proved by the searches, the typecheck and the changed tests passing, as DW-761 and DW-762 were.
- Code: counts read 2026-12-05 at `7084885f` are in the epic's Notes; `expectTilesShownAtOnce`, which DW-702 names, went with the revert of story 15.4.
- Decision: 2026-12-05 (PO) the story waits on story 1 only. Story 2 changes the list or its tests only if one of its simulator cases fails; the build order (1, 2, 3) covers that, and a wait on story 2 would let a stop on the simulator hold this story back.
- The plan declares `closes_deferred: [DW-702]`.
- Decision: 2026-12-06 (owner) story 2 is dropped (epic Notes), so this story is built next, after story 1; it waits on story 1 only, as before. The two 2026-12-05 lines above that name story 2 are kept as the record.
