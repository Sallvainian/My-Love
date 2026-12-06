---
title: 'Each repeated piece of shared test code has one home'
type: refactor
ticket: '3'
created: '2026-12-06'
status: done
baseline_revision: '4f4567f1e42485d044d237d70a7d71531a729343'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/initiative-my-love/deferred-work.md
  - tests/support/helpers/reads.ts
  - tests/support/love-note-sentences.ts
  - tests/support/helpers/first-frames.ts
  - _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/tickets/story-each-repeated-piece-of-shared-test-code-has-one-home.md
warnings: [oversized]
deferred:
  - summary: >-
      Seven Love Notes specs type the 390x844 phone size themselves instead of importing PHONE_VIEWPORT from tests/support/helpers/viewports.ts.
    evidence: |-
      const PHONE = { width: 390, height: 844 } is in tests/e2e/notes/love-notes-partner-edit.spec.ts:71, love-notes-edit-layout.spec.ts:60, love-notes-new-message-button.spec.ts:41, love-notes-edit-keyboard.spec.ts:34, love-notes-edit-arrival.spec.ts:45 and love-notes-edit-motion.spec.ts:85; love-notes-thread-top.spec.ts:47 types the size inline. Pre-existing: DW-702 item 8 names only the PHONE_VIEWPORT constant in streak-up.ts, which story 19.3 moved to viewports.ts, so these copies were outside its nine kinds. Found by review, confirmed with grep -rn "width: 390, height: 844" tests.
    location: >-
      tests/e2e/notes/ (seven specs); tests/support/helpers/viewports.ts
    severity: low
closes_deferred: [DW-702]
---

<intent-contract>

## Intent

**Traces:** E19-REQ-23, E19-REQ-24; INV-2

**Problem:** Nine kinds of test code that ledger entry DW-702 lists are still typed in many test files (recount at `4f4567f1` below), so a change of wording, colour, path or size must be made file by file.

**Approach:** Give each kind one shared home under `tests/support/` and make every test import it, moving code only: no app code, no test added or removed, no assertion, wait or test name changed.

## Boundaries & Constraints

**Always:** INV-2 (the "mounted" case of `tests/e2e/notes/love-notes-partner-edit-place.spec.ts` passes as a normal test at the end). E19-REQ-24: same test names, same number of tests, every assertion and wait checks what it checked; a moved string, glob or colour keeps its exact characters (a glob with `**` never becomes one with `*`, or the reverse). Existing helpers are used, not written again: `fillSignInForm`, `frameFaults`/`frameFaultsFrom`, the `*_READ`/`*_READS` constants, `love-note-sentences.ts`. `tests/support/helpers` has no barrel: import by deep path. `src/**/__tests__` files import `tests/support` through the `@/`-free relative path or the alias the neighbouring tests already use (copy an existing import of `tests/support/love-note-sentences` from a `src/**/__tests__` file). No test file passes 1,000 lines (`.tea/enforce-config.json`). Match surrounding style by hand, 100 columns; never run `prettier --write`.

**Never:** app code (anything in `src/` outside `__tests__/`); a new test; a deleted test; a renamed test; a changed assertion or wait; `tests/unit/stores/signOutClearsAccountState.test.ts`; hand edits to `deferred-work.md` (the loop closes DW-702 from `closes_deferred`); the insert-and-broadcast helper `partnerNoteArrives`, the `firstFrameShot`/`homeShown` homes and the `PHOTOS_REST`/`STORAGE` second glob homes (other open ledger entries, not among the nine kinds); a revert-to-red run; `--repeat-each`; the whole `tests/e2e`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E19-REQ-23 k1 | `LoadingImage` | 2 component tests define it | One definition in a shared helper; `grep -rn "class LoadingImage" src tests` finds one file | — |
| E19-REQ-23 k2 | Love-note sentences | Typed as values in 9 files | Each exported sentence is a quoted value only in `love-note-sentences.ts` | Titles and comments stay |
| E19-REQ-23 k3 | First-counted-frame rule | Repeated in 2 expectations | One function holds the three-way rule; both call it | — |
| E19-REQ-23 k4 | Sign-in fills | 8 places in 7 specs | `grep -rn "\.fill(TEST_USER_PASSWORD)" tests` finds only `signed-in-store.ts` | — |
| E19-REQ-23 k5 | Sign-in fault list | Built by hand | `expectNothingBetweenLoginAndHome` uses `frameFaults` | — |
| E19-REQ-23 k6 | Kit colours | Page, card, fill typed in 7 specs | Each is one constant in `kit-colours.ts`; no `tests/e2e` spec assigns one to its own constant | — |
| E19-REQ-23 k7 | Supabase paths | 128 lines, 51 specs | `grep -rnE "/(rest|storage|auth|functions|realtime)/v1" tests/e2e` finds nothing | A URL a spec calls itself: none found; if one turns up, list it in Implementation Notes |
| E19-REQ-23 k8 | `PHONE_VIEWPORT` | Defined in `streak-up.ts`, 35 importers | One definition in a helper named for what it is; no import of it from `streak-up` | — |
| E19-REQ-23 k9 | "Partner not configured" | 15 value lines, 8 files | Quoted value only in `love-note-sentences.ts` | Titles, comments and Poke/Kiss's "Error: Partner not configured" stay |
| E19-REQ-24 | Counts | Before and after | Unit test count and `npx playwright test --list` count equal | Unequal: find and restore the lost or added test |

</intent-contract>

## Code Map

Recount at `4f4567f1` (2026-12-06). All nine kinds still present; none already gone.

- **k1** `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx:50`, `src/components/shared/__tests__/photoDialogsA11y.test.tsx:81` -- identical `class LoadingImage` (onload/onerror, 10x10, `set src` queues `onload`). Home: a new shared test helper (e.g. `tests/support/loading-image.ts`, no Playwright import so Vitest can load it), both `vi.stubGlobal('Image', LoadingImage)` calls import it.
- **k2** `tests/support/love-note-sentences.ts` exports `SERVER_UNREACHABLE`, `SEND_FAILED`, `NOTE_REFUSED`, `PICTURE_TOO_LARGE`, `NO_PARTNER`, `TEXT_NOTE_NEEDS_CONNECTION`, `COMPOSER_MESSAGE`. Typed as values: `SERVER_UNREACHABLE` text in `tests/unit/stores/notesSlice.edit.test.ts:75` (as `CONNECTION_FAILED`), `notesSlice.signInRenewal.test.ts:58`, `notesSlice.localCopy.test.ts:71`, `notesSlice.localCopyWrites.test.ts:364`, `tests/support/helpers/love-notes-edit.ts:48` (exported `CONNECTION_FAILED`; make it the imported value, keep the export name so its importers do not change); `TEXT_NOTE_NEEDS_CONNECTION` text in `notesSlice.localCopyWrites.test.ts:335`, `notesSlice.offlineQueue.test.ts:656`, `notesSlice.queueRateLimit.test.ts:177`, `src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx:109`; `COMPOSER_MESSAGE` text in `MessageInput.keptDraft.test.tsx:133`. `SEND_FAILED`, `NOTE_REFUSED`, `PICTURE_TOO_LARGE`: no copy. Search each with `grep -rnF "<sentence>" tests $(find src -type d -name __tests__)`.
- **k3** `tests/support/helpers/first-frames.ts` (670 lines): `expectPicturesShownAtOnce` (:576) and `expectPhotoNamesAtOnce` (:629) each repeat: reload → first frame with `dock`; else `actionAt !== null` → first frame after it; else 0; then `expect(first, 'a frame after the action is recorded').toBeGreaterThanOrEqual(0)`. `firstCountedFrame` (:390) is a different rule (fails with no action): do not change it; add one function for the three-way rule beside it. Each also defines the same `at(index)` label; leave it unless the new function makes it free.
- **k4** `fillSignInForm(page, email)` in `tests/support/helpers/signed-in-store.ts:62` (fills `getByLabel('Email', { exact: true })` then `password-input`). Typed fills: `tests/e2e/settings/new-date-forms.spec.ts:132`, `settings/birthdays-wedding.spec.ts:401`, `auth/login.spec.ts:253`, `account-data/account-data.spec.ts:77`, `account-data/cross-device.spec.ts:102`, `offline/web-update-no-reload.spec.ts:190`, `auth/display-name-setup.spec.ts:116,176`. `login.spec.ts:252` finds the email box by role (`getByRole('textbox', { name: 'Email' })`): the helper's label lookup replaces it. Drop a `TEST_USER_PASSWORD` import left unused. Specs filling another password on purpose stay.
- **k5** `tests/e2e/auth/sign-in-first-frame.spec.ts:124` `expectNothingBetweenLoginAndHome`: its `counted.flatMap` fault list becomes `frameFaults(recording, false, (frame) => ...)` returning the same sentence or `null`; the three `counted.some(...)` checks after it stay as they are.
- **k6** `tests/support/helpers/kit-colours.ts` holds `KIT_INK`. Add `KIT_PAGE` (`rgb(253, 244, 247)` / `rgb(11, 14, 20)`), `KIT_CARD` (`rgb(255, 255, 255)` / `rgb(20, 25, 37)`), `KIT_CARD2` (`rgb(246, 238, 242)` / `rgb(28, 34, 48)`), `KIT_FILL` (`'rgb(219, 39, 119)'`), with their hex comments and `--kit-*` names from `src/index.css`. Local copies: `auth/login-kit.spec.ts:15,20,31,36`, `notes/notes-kit.spec.ts:34,39,44,50`, `partner/partner-streak.spec.ts:46,51`, `settings/settings-kit.spec.ts:20`, `home/home-kit.spec.ts:25`, `navigation/kit-chrome.spec.ts:13` (`PAGE_GROUND`), `navigation/theme-sweep.spec.ts:~50` (page colour). Stay local (typed once, not page/card/fill): `KIT_FIELD`, `KIT_ON_FILL`, `KIT_MUTED`, `KIT_DANGER`, `KIT_ACCENT`, `FIRE`, `TRANSPARENT`.
- **k7** `tests/support/helpers/reads.ts` (236 lines, exports listed by `grep -n "^export" `). 128 lines in 51 specs (per file: settings/ settings-stack 1, events-check-constraint 1, new-date-forms 1, events-load-recovery 3, push-switches-daily 2, push-switches-web 2, events-crud 3, partner-page 1, events-persistence 1, birthdays-wedding 1, events-write-failures 2; home/ events 8, home-date-entry-points 1; auth/ login 10, logout 6, google-oauth 3, display-name-setup 1, logout-everywhere 2, sign-in-first-frame 1; daily/ daily-question-live-pick 1, -write-tomorrow 1, -partner-linked 1, -after-pick-nudge 1, -nudge 1, -offline-pick 2, daily-pinned-line 3; navigation/ dock 2; partner/ realtime-recovery-after-renewal 4, partner-connect 5, partner-streak 3; notes/ love-notes-picture-only 1, -partner-edit 1, -realtime 1, -place-keeping 1, -saved-pictures 1, -reply 6, love-notes 4, notes-kit 2, notification-bell-kinds 1; errors/ empty-database-error-fallback 1, check-error-path-consistency 9; photos/ photo-gallery 4; account-data/ account-data 1, cross-device 2; offline/ birthdays-wedding-offline 1, events-offline-copy 1, love-notes-offline-send 2, love-notes-offline-copy 2, needs-a-connection 7, couple-settings-offline 1, account-data-offline-copy 5). Shapes: route/intercept globs (`'**/rest/v1/events*'`), pathname equality (`'/rest/v1/push_preferences'`), `url.includes(...)` fragments, path prefixes (`'/realtime/v1/api/broadcast/'`), the service-prefix lists in `logout-everywhere.spec.ts:21` and `needs-a-connection.spec.ts:83` (same four), template globs (`` `**/rest/v1/${table}?**` ``), and 5 comment lines (`push-switches-daily:10`, `google-oauth:31`, `display-name-setup:157`, `needs-a-connection:12,28`).
- **k8** `tests/support/helpers/streak-up.ts:75-76` defines `PHONE_VIEWPORT = { width: 390, height: 844 }` and uses it at :88, :114, :140-141. 35 spec files import it from `streak-up` (list: `grep -rln PHONE_VIEWPORT tests`), some together with other `streak-up` exports (`dismissStreakUp`, …).
- **k9** `NO_PARTNER` exists. Typed values: `tests/unit/stores/notesSlice.offlineQueue.test.ts:525`, `notesSlice.sendRefused.test.ts:281,290,504`, `notesSlice.localCopy.test.ts:230`, `notesSlice.localCopyWrites.test.ts:655`, `tests/e2e/notes/love-notes-send-refused.spec.ts:74` (local `NO_PARTNER`), `tests/e2e/partner/partner-connect.spec.ts:194`, `src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx:261,277`, `src/hooks/__tests__/useLoveNotes.keepOlder.test.ts:14`, `useLoveNotes.partnerLink.test.ts:15,50,70`. The two `useLoveNotes` files type it inside a hoisted `vi.mock` factory: use an async factory that imports the sentence, or `vi.hoisted`, whichever the repo already does elsewhere. Stay: titles at `sendRefused.test.ts:275,284,496`, `localCopy.test.ts:223`, `localCopyWrites.test.ts:646`, `love-notes-send-refused.spec.ts:425`, `useLoveNotes.partnerLink.test.ts:47`; comments at `sendRefused.test.ts:7`, `love-notes-send-refused.spec.ts:9,23`, `partner-connect.spec.ts:188`, `useLoveNotes.partnerLink.test.ts:3`; `PokeKissInterface.test.tsx:193` ("Error: Partner not configured").

## Tasks & Acceptance

**Execution:**
- [x] Baseline -- before any change record in Implementation Notes: the `Tests  N passed` line of `npm run test:unit` and the `Total: N tests in M files` line of `npx playwright test --list` -- E19-REQ-24's before counts.
- [x] `tests/support/loading-image.ts` (new) + the two k1 tests -- one `LoadingImage`, imported -- k1.
- [x] k2 and k9 files in the Code Map -- import the sentence from `tests/support/love-note-sentences.ts`; `love-notes-edit.ts` re-exports its `CONNECTION_FAILED` from it -- k2, k9.
- [x] `tests/support/helpers/first-frames.ts` -- one function for the three-way first-counted-frame rule, called by both expectations -- k3.
- [x] The 7 k4 specs -- call `fillSignInForm` -- k4.
- [x] `tests/e2e/auth/sign-in-first-frame.spec.ts` -- fault list through `frameFaults` -- k5.
- [x] `tests/support/helpers/kit-colours.ts` + the 7 k6 specs -- shared `KIT_PAGE`, `KIT_CARD`, `KIT_CARD2`, `KIT_FILL` -- k6.
- [x] `tests/support/helpers/reads.ts` + the 51 k7 specs -- every typed path becomes a `reads.ts` constant or function: reuse one only when its string is character-for-character the spec's and its name fits the use; otherwise add one holding the spec's exact string, named for what it matches (`*_PATH` for a pathname, `*_REQUESTS` for an all-methods glob); the 5 comments name the constant or describe the request without the path -- k7.
- [x] `tests/support/helpers/viewports.ts` (new) + `streak-up.ts` + the 35 importers -- `PHONE_VIEWPORT` defined there with a comment saying what it is (the phone size specs measure at, 390x844); `streak-up.ts` imports it and does not re-export it -- k8.
- [x] After counts -- rerun both count commands; record them beside the baseline; they are equal.
- [x] Implementation Notes -- list the titles and comments that still hold a sentence (k2, k9), any k7 URL a spec calls itself, and every new `reads.ts` constant with the specs using it.

**Acceptance Criteria:**
- E19-REQ-23: WHEN each search in the I/O matrix is run on the finished code, it shall give the result that row names.
- E19-REQ-24: WHEN the unit and Playwright test counts are compared with the baseline, they shall be equal.
- E19-REQ-24: WHEN `git diff 4f4567f1 --stat` is read, it shall list only files under `tests/` and `src/**/__tests__/`, plus this plan.
- E19-REQ-24: WHEN the changed Playwright specs run in the `chromium` project, each shall pass.
- INV-2: WHEN `love-notes-partner-edit-place.spec.ts` runs at the end, the "mounted" case shall pass with no `test.fail`.

## Implementation Notes

**Counts (E19-REQ-24).** Before: `Tests  6992 passed (6992)` in `Test Files  370 passed`; `Total: 729 tests in 168 files`. After: the same two lines, and the `--list` output is identical once line numbers are dropped.

**Homes.** k1 `tests/support/loading-image.ts`; k3 `firstFrameOrStart` in `first-frames.ts` (private, called by both expectations); k6 `KIT_PAGE`, `KIT_CARD`, `KIT_CARD2`, `KIT_FILL` in `kit-colours.ts`; k8 `tests/support/helpers/viewports.ts`. `EVENTS_REQUESTS` and `USERS_REQUESTS` are literals, not aliases of `EVENTS_WRITE` and `USERS_READS`, because Knip reports an `export const A = B` as a duplicate export (the string is typed twice in `reads.ts`, as `COUPLE_SETTINGS_READ` and `COUPLE_SETTINGS_SAVE` already are).

**Sentences still typed (k2, k9), titles and comments only.** `notesSlice.sendRefused.test.ts` 7 (comment), 276, 285, 497 (titles); `notesSlice.localCopy.test.ts` 223 (title); `notesSlice.localCopyWrites.test.ts` 647 (title); `partner-connect.spec.ts` 189 (comment); `love-notes-send-refused.spec.ts` 9, 23 (comments), 425 (title); `useLoveNotes.partnerLink.test.ts` 3 (comment), 49 (title); `PokeKissInterface.test.tsx` 193 ("Error: Partner not configured"); `events-write-failures.spec.ts` 28 (comment quoting the server-unreachable sentence).

**Changes the plan did not spell out.** `login.spec.ts`, `display-name-setup.spec.ts` and `birthdays-wedding.spec.ts` found the email box by role; they now use the helper's label lookup. `expectNothingBetweenLoginAndHome` fault lines now read `frame N (ms): present [...]` instead of `t=...: present [...]` (the helper's prefix); the sentence after the prefix is unchanged. The two `useLoveNotes` mocks use an async factory that imports `NO_PARTNER`. `love-notes-edit.ts` keeps its `CONNECTION_FAILED` export as `SERVER_UNREACHABLE`.

**k7: no URL a spec calls itself.** Every typed path was a route, wait or count on the app's own requests. Constants added to `reads.ts` (grouped by service there), with their specs:

- Service prefixes: `SUPABASE_SERVICE_PATHS` (logout-everywhere, needs-a-connection); `REST_API_PART`, `AUTH_API_PART` (settings-stack); `FUNCTIONS_API_PART` (daily-pinned-line); `REST_ALL_REQUESTS` (birthdays-wedding-offline); `restTablePath` (partner-connect); `tableQueryAllRequests` (login).
- Auth: `AUTH_TOKEN_PATH` (login, realtime-recovery-after-renewal); `AUTH_TOKEN_REQUESTS` (login, sign-in-first-frame); `AUTH_USER_REQUESTS` (login); `AUTH_LOGOUT_PATH` (logout, logout-everywhere); `AUTH_LOGOUT_REQUESTS` (logout); `AUTH_AUTHORIZE_ALL_REQUESTS`, `AUTH_AUTHORIZE_REQUESTS` (google-oauth).
- Storage and Realtime: `STORAGE_OBJECT_PART` (love-notes-saved-pictures); `REALTIME_BROADCAST_PATH` (love-notes-realtime); `broadcastSendPath` (realtime-recovery-after-renewal).
- Tables: `EVENTS_REQUESTS` (events-load-recovery, events-crud, events-write-failures, home/events, events-offline-copy); `EVENTS_ALL_REQUESTS` (login); `EVENTS_PATH` (notification-bell-kinds); `EVENTS_QUERY_PART` (events-load-recovery); `ANNIVERSARIES_PATH`, `ANNIVERSARIES_ALL_REQUESTS` (account-data-offline-copy); `ANNIVERSARIES_QUERY_REQUESTS` (logout); `USERS_REQUESTS` (birthdays-wedding); `USERS_DISPLAY_NAME_REQUESTS` (login); `USERS_PARTNER_SELECT_REQUESTS` (partner-page); `USERS_SELECT_ID_READ` (partner-streak); `PHOTOS_QUERY_ALL_REQUESTS` (dock, photo-gallery); `MOODS_PATH` (account-data); `CUSTOM_MESSAGES_PATH`, `CUSTOM_MESSAGES_ALL_REQUESTS`, `FAVORITES_ALL_REQUESTS` (account-data-offline-copy); `FAVORITES_REQUESTS` (cross-device); `FAVORITES_QUERY_REQUESTS` (logout); `COUPLE_SETTINGS_ALL_REQUESTS` (couple-settings-offline); `PUSH_PREFERENCES_PATH` (push-switches-daily, push-switches-web); `COUNTDOWN_MARKS_PATH` (push-switches-web); `UNREGISTER_PUSH_DEVICES_REQUESTS` (logout).
- Love notes: `LOVE_NOTES_REQUESTS` (love-notes-reply); `LOVE_NOTES_ALL_REQUESTS` (love-notes, notes-kit); `LOVE_NOTES_QUERY_ALL_REQUESTS`, `LOVE_NOTES_VISIBLE_ALL_REQUESTS` (check-error-path-consistency); `LOVE_NOTES_VISIBLE_PATH` (realtime-recovery-after-renewal, love-notes-picture-only); `LOVE_NOTES_VISIBLE_QUERY_PART`, `LOVE_NOTES_VISIBLE_REQUESTS` (love-notes-offline-copy); `LOVE_NOTE_REMOVALS_PATH` (love-notes-partner-edit). The existing `LOVE_NOTES_PATH` now serves love-notes-offline-send.
- Daily: `DAILY_DAY_PATH` (daily-question-live-pick, daily-pinned-line, daily-question-partner-linked, daily-question-offline-pick, realtime-recovery-after-renewal); `DAILY_PICK_PATH` (daily-pinned-line, daily-question-offline-pick); `WRITTEN_QUESTION_PATH` (daily-question-write-tomorrow); `DAILY_NUDGE_PATH` (daily-question-nudge, daily-question-after-pick-nudge); `DAILY_DAY_BY_ID_REQUESTS` (love-notes-reply).
- Partner: `PARTNER_SEARCH_READ` (partner-connect, check-error-path-consistency, needs-a-connection); `PENDING_REQUESTS_READ` (partner-streak, partner-connect, check-error-path-consistency, needs-a-connection); `PENDING_REQUESTS_PATH`, `PARTNER_REQUEST_SEND` (partner-connect); `PARTNER_REQUEST_INSERT`, `PARTNER_REQUEST_ACCEPT`, `PARTNER_REQUEST_DECLINE` (check-error-path-consistency); `PARTNER_REQUESTS_ALL_REQUESTS` (needs-a-connection).
- Existing constants reused: `ANNIVERSARIES_READ`, `ANNIVERSARIES_WRITE`, `EVENTS_WRITE`, `STORAGE_OBJECT_READS`, `USERS_PATH`, `DAILY_DAY_READ`, `COUPLE_STREAK_READ`, `CUSTOM_MESSAGES_READ`, `LOVE_NOTES_PATH`.

**Verification.** `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npx knip` pass. The 79 changed specs, plus the two that call the changed first-frame expectations (`love-notes-saved-pictures`, `photos-saved-names`) and `love-notes-partner-edit-place` (INV-2, "mounted" passes), ran once in `chromium`: 371 passed.

## Plan Change Log

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 9 findings — high 0, medium 0, low 7, false 2, maybe-false 0
- findings:
  - `[false]` `[reject]` The plan carries `warnings: [oversized]` yet all nine kinds were built in one diff, against the story's split rule — the warning is the plan template's own length flag (over 1600 tokens); the story's size cap is the loop's per-session token cap (initiative Notes, 2026-11-29: "story 12.1 passed the loop's token cap"), which this build did not reach. Names no defect in the code.
  - `[low]` `[patch]` `love-notes-realtime.spec.ts:41-58` kept `BROADCAST_PATH`'s doc comment with no constant under it, and the never-match-it-alone warning did not move with the constant — fixed: the warning is on `REALTIME_BROADCAST_PATH` in `reads.ts`; the spec's comment names that constant and keeps its measurement note.
  - `[low]` `[patch]` `notesSlice.localCopy.test.ts:71` left the removed `SERVER_UNREACHABLE`'s comment above `LOAD_FAILED`'s — fixed: the orphaned line is deleted.
  - `[low]` `[patch]` `notesSlice.signInRenewal.test.ts:57-59` two blank lines in a row — fixed: one.
  - `[low]` `[patch]` `reads.ts` typed `'**/rest/v1/events*'` and `'**/rest/v1/users?*'` twice each (`EVENTS_REQUESTS`/`EVENTS_WRITE`, `USERS_REQUESTS`/`USERS_READS`), so a later edit to one would split the requests specs match — fixed: all four are built from `EVENTS_PATH` and `USERS_PATH`, each path typed once (an alias `A = B` is what Knip reports as a duplicate export; a template is not).
  - `[low]` `[patch]` `reads.ts` new `*_PATH` constants retyped a path already inside a glob (`DAILY_DAY`, `DAILY_PICK`, `WRITTEN_QUESTION`, `DAILY_NUDGE`, `PENDING_REQUESTS`, `LOVE_NOTES_VISIBLE`) — fixed with the same change: each path sits above its glob and the glob is built from it, as `LOVE_NOTE_SEND` and `LOVE_NOTE_EDIT` already were; a script asserted each built string equals the old literal.
  - `[false]` `[reject]` Every Execution box was unticked while `status: in-review` — the workflow ticks them at Finalize; names no defect in the code.
  - `[low]` `[patch]` Implementation Notes and the Code Map say `login.spec.ts` found the email box by role — wrong: it used `getByLabel('Email', { exact: true })` already; fixed by a `## Corrections` line (the plan's record stating a fact wrong).
  - `[low]` `[defer]` Seven Love Notes specs still type 390x844 themselves (`const PHONE`, one inline) — real and pre-existing; DW-702 item 8 names only `PHONE_VIEWPORT`, whose check is met; no open ledger entry covers it (DW-641 and DW-699 are done); deferred.
- Patches applied by this session: re-engaging the step-03 subagent would have run it detached, which this workflow forbids, so the four code patches (three files of comments and blank lines, `reads.ts`) were made here.

## Design Notes

- Consolidate, do not keep repeating: that is the story. But consolidate values only; where two specs' globs differ by a character they get two constants, because the same request set must be matched (E19-REQ-24).
- k7 naming follows `reads.ts` as it stands: `*_READ`/`*_READS` for read globs, `*_SAVE`/`*_WRITE`/`*_SEND` for writes, `*_PATH` for pathnames. A glob used for both reads and writes (`'**/rest/v1/events*'` is `EVENTS_WRITE` today, also used to abort reads) gets a neutral alias defined from the existing constant, e.g. `export const EVENTS_REQUESTS = EVENTS_WRITE;`, so the string stays typed once.
- `reads.ts` will grow past its 236 lines; it is a helper, not a test file, so the 1,000-line rule does not bind it, but group the new constants by service with one-line comments as the file does now.
- k8 home is `viewports.ts`, not `streak-up.ts` re-exporting: the check is "no import of it from `streak-up`".

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass; unit test count equals the baseline.
- `npx playwright test --list` -- expected: total equals the baseline.
- `npx playwright test <every changed spec file> --project=chromium` -- expected: all pass, once; after a failure only the failed files run again. (`love-notes-partner-edit-place.spec.ts` is included for INV-2 even if unchanged.)
- `npm ci && npx knip` -- expected: no finding for the added helper files.
- The I/O matrix searches -- expected: each row's result.
- `git diff 4f4567f1 --stat` -- expected: only `tests/`, `src/**/__tests__/` and this plan.

**Manual checks (if no CLI):**
- Reviewer reads `first-frames.ts` (k3), `sign-in-first-frame.spec.ts` (k5) and the diff for a changed assertion, wait or glob character.

## Corrections

- 2026-12-06: the Code Map (k4) and Implementation Notes say `tests/e2e/auth/login.spec.ts` found the email box by role. It used `getByLabel('Email', { exact: true })`, the helper's own lookup. The specs that changed lookup, from `getByRole('textbox', { name: 'Email' })`, are `display-name-setup.spec.ts` (two places) and `birthdays-wedding.spec.ts`.
- 2026-12-06: Implementation Notes say `EVENTS_REQUESTS` and `USERS_REQUESTS` are literals typed a second time, and Design Notes give `EVENTS_REQUESTS = EVENTS_WRITE`. After the review both, and `EVENTS_WRITE` and `USERS_READS`, are templates built from `EVENTS_PATH` and `USERS_PATH`.

## Auto Run Result

Status: built

**Summary.** Each of DW-702's nine kinds of repeated test code now has one shared home under `tests/support/`, and every test that typed a copy imports it. Test code only: no app code changed, no test was added, removed or renamed, and every moved string, glob and colour keeps its exact characters.

**Files changed** (98: 3 new helpers, 5 changed helpers, 79 specs, 11 unit and component tests, this plan).
- `tests/support/loading-image.ts` (new) — the one `LoadingImage` (kind 1).
- `tests/support/helpers/viewports.ts` (new) — `PHONE_VIEWPORT` (kind 8); `streak-up.ts` imports it, 35 specs import it from there.
- `tests/support/helpers/kit-colours.ts` — `KIT_PAGE`, `KIT_CARD`, `KIT_CARD2`, `KIT_FILL` (kind 6); 7 kit specs import them.
- `tests/support/helpers/reads.ts` — every Supabase path the browser specs typed (kind 7), grouped by service, each glob built from its path where both exist; 51 specs import them.
- `tests/support/helpers/first-frames.ts` — `firstFrameOrStart` holds the three-way first-frame rule (kind 3).
- `tests/support/helpers/love-notes-edit.ts` and 12 unit, component and browser tests — sentences imported from `love-note-sentences.ts` (kinds 2 and 9).
- 7 specs — `fillSignInForm` (kind 4); `sign-in-first-frame.spec.ts` — `frameFaults` (kind 5).

**Review.** One quick pass, 9 findings: 6 patched (all low), 1 deferred, 2 rejected.
- Patched: an orphaned comment in `love-notes-realtime.spec.ts` (its warning moved to `reads.ts`), an orphaned comment in `notesSlice.localCopy.test.ts`, a doubled blank line, the two globs and the six paths typed twice inside `reads.ts` (two findings, one change), and a wrong statement in this plan (Corrections).
- Deferred: seven Love Notes specs type the 390x844 size themselves (outside DW-702's nine kinds).
- Rejected: the `oversized` warning against the split rule (the warning is the plan's length, not the loop's token cap); unticked task boxes (ticked at Finalize); both name no defect in the code.

**Follow-up review recommended: false.** Patched: 0 high, 0 medium, 6 low.

**Verification (finished code).**
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npx knip`: exit 0.
- `npm run test:unit`: "Test Files  370 passed (370)", "Tests  6992 passed (6992)" — 6992 before the change too. After the review patches the 4 touched unit files ran again: "Tests  71 passed (71)".
- `npx playwright test --list`: "Total: 729 tests in 168 files", before and after.
- Browser tests, `--project=chromium`: the builder ran the 79 changed specs once, 371 passed, `love-notes-partner-edit-place.spec.ts` "mounted" among them (INV-2, no `test.fail`). The 6 specs whose constants changed after that run: "28 passed (1.8m)". After the review patches, `love-notes-realtime`, `daily-question-nudge` and `partner-connect`: "5 passed (13.0s)".
- Searches: `class LoadingImage` 1 file; `.fill(TEST_USER_PASSWORD)` only `signed-in-store.ts`; Supabase paths in `tests/e2e` 0 lines; `PHONE_VIEWPORT =` 1 definition, 0 imports from `streak-up`; each sentence a quoted value only in `love-note-sentences.ts` (titles and comments listed in Implementation Notes); no page, card or fill colour assigned in a `tests/e2e` spec.
- `git diff 4f4567f1 --name-only`: only `tests/`, `src/**/__tests__/` and this plan.

**Residual risks.** After the review patches rebuilt ten `reads.ts` globs from their paths, the specs were not all run again: a script asserted each built string equals the old literal, `playwright test --list` loads every spec, and three specs using them passed. The failure message of `expectNothingBetweenLoginAndHome` now starts "frame N (ms):" instead of "t=...:"; the check is the same. `npm ci` was not run before Knip; `node_modules` matched the lockfile already in this worktree (unverified beyond Knip's clean result).
