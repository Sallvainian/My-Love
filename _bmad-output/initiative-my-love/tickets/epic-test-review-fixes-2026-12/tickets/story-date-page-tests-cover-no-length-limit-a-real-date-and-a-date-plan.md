---
title: 'Date page tests cover no length limit, a real date and a date already deleted'
type: chore
ticket: 18
created: '2026-12-04'
status: done
baseline_revision: '26fdadddbb83d5e0b4467e9823ef0bb659778c7c'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/test-artifacts/trace/traceability-matrix-system.md
warnings: [oversized]
deferred:
  - summary: >-
      Six Settings test files still declare their own PARTNER, and five their own LINKED, instead of importing the two fixtures settingsPageKit.tsx now exports.
    evidence: |-
      src/components/Settings/__tests__/. `grep -l "const PARTNER: PartnerInfo"` lists Settings.anniversaryPages, Settings.dates, Settings.eventPages, Settings.datePages, Settings.partner and Settings.newDatePages (.test.tsx); `grep -l "^const LINKED"` lists the first four and Settings.newDatePages. Five of the six PARTNER copies are identical to the kit's (id partner-1, Harper, linkedSince null, birthday 1991-04-04); Settings.partner.test.tsx:41 differs (linkedSince set, birthday null). Three LINKED copies equal the kit's (both dates null); Settings.dates.test.tsx:54 and Settings.datePages.test.tsx set both dates. AGENTS.md (Where things are, shared test helpers) says to import a fixture from a `__tests__/*Kit` file rather than copy it, as DW-313 did for other files. Present before story 17.18, whose review found it: that story's new file would have been the seventh copy, so it added `PARTNER` and `LINKED` to settingsPageKit.tsx:18-32 and imports them; the sibling files were left alone because the story adds tests and rewrites none. Fix: each sibling imports the kit's two fixtures and spreads its own differences over them (`{ ...LINKED, relationshipStart, weddingDate }`, `{ ...PARTNER, linkedSince, birthday }`). It removes about 12 lines from each file, which helps Settings.datePages.test.tsx (984 lines) and Settings.eventPages.test.tsx (983). No open ledger entry names it (searched deferred-work.md for "settingsPageKit", "const PARTNER", "const LINKED").
    location: >-
      src/components/Settings/__tests__/settingsPageKit.tsx:18
    severity: low
  - summary: >-
      The already-deleted anniversary browser test fails on a working app if the app re-reads anniversaries on its own between the partner's delete and the Delete tap.
    evidence: |-
      tests/e2e/settings/anniversary-pages.spec.ts, "[P1] a delete of an anniversary the partner already deleted is done, and it leaves the list". Before the admin client deletes the row the test asks the store for one more read and waits for it, which covers every read the app had started by then (the queue in src/services/accountDataQueue.ts sends them in call order). It cannot cover a read the app starts afterwards: src/hooks/useDatesChangedListener.ts re-reads on a Realtime re-join (a SUBSCRIBED after the channel's first join, line 65) and on a return to the front (line 52). Such a read answered after the delete replaces the whole list (`mirrorAnniversaries`, datesSlice.ts), the open page leaves for the Dates list (AnniversaryPages.tsx:116-118), and the tap on `settings-anniversary-delete` finds no button. UNVERIFIED as a failure: read from the code, never seen in a run (the spec passed on each of its runs in story 17.18). The window is the two admin calls and one tap, well under a second, and needs the local Realtime socket to drop and re-join inside it. `events-write-failures.spec.ts:252`, the event test this one is modelled on, has the same window for events and has no drain at all. No direct fix is known: holding the app's reads with a route would also hold the read the test relies on. Named in the story's plan (Implementation Notes, Review patch 1) and filed under the plan's exposures rule.
    location: >-
      tests/e2e/settings/anniversary-pages.spec.ts:227
    severity: low
  - summary: >-
      events-write-failures.spec.ts:276 asserts that no settings-date-error box shows, but that box belongs to the event page, which is already gone, so the check cannot fail.
    evidence: |-
      tests/e2e/settings/events-write-failures.spec.ts, "[P1] a delete of an event deleted elsewhere is done, and it leaves the list". Line 275 waits for the URL `/settings/dates`; line 276 then asserts `settings-date-error` has count 0. That test id is the Error box of the event's own page (`DatePage` in src/components/Settings/DatePages.tsx:78, which EventPages renders); the Dates list's box is `settings-dates-error` (DatesPage.tsx:232). Once the URL check has passed the event page is unmounted, so the box cannot be there, and "no error is shown" rests on the URL check alone. Present before story 17.18; its review found the same line in the anniversary test the story modelled on this one, where it was replaced. Fix, as applied there: `await expect(page.getByRole('alert')).toHaveCount(0)` after the Dates heading is visible (every Settings Error box is an `ErrorBox` with `role="alert"`). Not changed in story 17.18, which adds tests and rewrites none of the existing ones.
    location: >-
      tests/e2e/settings/events-write-failures.spec.ts:276
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-25, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** Four date-page behaviours the whole-app trace lists as "Missing" have no test on a screen: the New anniversary form taking a long name and note (HOME-18), a Date page keeping Save off for an emptied date (HOME-20), a delete of an anniversary the partner already deleted (HOME-21), and the whole sentence "Link a partner first to set your start date" on the Together since Date page (HOME-24).

**Approach:** Add one test per Missing line, in test files only: a component test in the New date forms file, one new component test file for the two Date-page lines, and one browser test in the anniversary pages spec. Prove each new test by breaking the app once (red), restoring it (green), and recording both runs here; record the existing parser test for the impossible date instead of adding one.

## Boundaries & Constraints

**Always:** INV-1 (test files, test support files and ticket files only). INV-2 (a needed app change goes to the ledger, never into the diff). INV-5 (no existing assertion is narrowed; this story rewrites none). INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause). INV-7 (each new test fails while its behaviour is broken). A break made for a proof is temporary: one at a time, undone with `git checkout -- <app file>` before the next, never committed. Each absence or disabled check follows a positive signal that the action ran. No new test reads the host clock for a fixture date (the open DW-667 pattern): dates are literals.

**Never:** Any change under `src` outside `__tests__`. Any edit to `Settings.datePages.test.tsx` (984 lines) or `Settings.eventPages.test.tsx` (983). A test of the impossible date on a page (a date field hands it on as empty). A mocked refusal carrying the HOME-24 sentence (the existing wedding test's shape, which cannot go red). The Love Notes, Photos and shell lines of stories 17.19 to 17.22.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-25 HOME-18 | Long text in New anniversary | A 300-character name and a 600-character note entered through the field's own input path, a valid date, Add | Both fields hold the whole text, Add is enabled, `addAnniversary` gets `label` of 300 and `description` of 600 characters, unchanged | No error expected |
| E17-REQ-25 HOME-20 | Emptied date, event and anniversary | The Date page opened from its row, the field changed to another date, then emptied | Save disabled on the saved date, enabled on the other date, disabled once empty; no write sent | No error expected |
| E17-REQ-25 HOME-21 | Anniversary already deleted | The anniversary's page open; the row then deleted on the server; Delete confirmed | The server answers the delete with success, the app is on the Dates list, no Error box, the row is not listed | No error shown |
| E17-REQ-25 HOME-24 | Start date saved with no partner | The store holds the couple as linked, the partner lookup answers `unlinked`, the real `setRelationshipStart` runs | The Error box reads exactly "Link a partner first to set your start date", the page stays, the field keeps the typed value, no save is sent | The sentence in `settings-field-error` |
| E17-REQ-31 | Impossible date | HOME-20's "impossible date" half | No test added; the plan names `tests/unit/services/eventsService.test.ts` "refuses a date that would roll over rather than accepting the roll" | — |
| E17-REQ-32 | App differs from the trace | Any of the four lines found untrue of the app | No failing or skipped test committed; a `deferred` entry holds the line open | — |

</intent-contract>

## Code Map

- `src/components/Settings/NewDatePages.tsx:324-421` -- `NewAnniversaryPage`: `valid` is a non-empty trimmed name and `parseEventDate(date)`; no length check, no `maxLength`. Break sites for HOME-18. Read-only.
- `src/components/Settings/__tests__/Settings.newDatePages.test.tsx` (734 lines) -- HOME-18 goes in its `New anniversary` describe. Reuse `openForm`, `field`, `fill`, `addButton`, the `addAnniversary` stub. `fill` uses `fireEvent.change`, which bypasses a `maxlength`; enter the long text with `user.click(field)` then `user.paste(text)` (user-event's input path honours `maxlength`, and 900 keystrokes of `user.type` are slow).
- `src/components/Settings/EventPages.tsx:351-372`, `src/components/Settings/AnniversaryPages.tsx` (`case 'date'`) -- both Date pages: `isValid={(value) => parseEventDate(value) !== null}`. Break site for HOME-20 (`() => true`). `stack/OneFieldPage.tsx:86` enables Save when the trimmed value differs from the saved one and is valid.
- `src/components/Settings/DatePages.tsx:130-158` -- `TogetherSinceDatePage` calls the store's `setRelationshipStart`; a throw's message shows in `settings-field-error` (`ErrorBox`: an `aria-hidden` icon and one `<span>` with the message). The page is `reloadsToParent`, so open it by tapping (Dates, Together since, Date), never by a fresh load.
- `src/stores/slices/datesSlice.ts:576-594` -- the real save: `requireOnline`, `lookupPartnerId()`, `unlinked` throws the sentence (593). Break site for HOME-24. Reachable on a real device: `users.partner_id` is `ON DELETE SET NULL` (`supabase/migrations/20251203000001_create_base_schema.sql:19`), so a partner account removed while this device still holds the couple as linked gives exactly this state.
- `src/components/Settings/__tests__/Settings.datePages.test.tsx:1-200`, `Settings.eventPages.test.tsx:1-215`, `Settings.anniversaryPages.test.tsx:1-215` -- the setup to copy for the new file: the `vi.mock` blocks (`supabaseClient` with `lookupPartnerId: vi.fn()`), the store seed, `openFromDates`, the stubs that move the store. Read-only.
- `src/components/Settings/__tests__/settingsPageKit.tsx` -- `renderAt`, `makeEvent` (its default date is `daysFromToday(10)`; pass a literal `date`). `settingsStackKit.ts` -- `onPopState`. `tests/unit/stores/accountDataFixtures.ts` -- `setOnline`.
- `src/services/coupleSettingsService.ts:91` -- `saveStartDate`; spy on it for "no save is sent".
- `src/services/anniversariesService.ts:165-181` -- `deleteAnniversary`: no `.select()`, zero rows is success. Break site for HOME-21. `datesSlice.ts:439-457` `removeAnniversary`, `useDateDelete.tsx` -- the flow.
- `tests/e2e/settings/anniversary-pages.spec.ts` (224 lines) -- HOME-21 goes here; reuse `seededIds`, the admin insert, `resolveOwnPair`, `openSettingsFromHome`. Model: `tests/e2e/settings/events-write-failures.spec.ts:252-279`.
- `tests/support/helpers/reads.ts` -- request globs live here (`EVENTS_WRITE`, `ANNIVERSARIES_READ`); a delete glob for anniversaries is added here, not typed in the spec.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/Settings/__tests__/Settings.newDatePages.test.tsx` -- add one test to the `New anniversary` describe: paste a 300-character name and a 600-character note, set a literal date, assert both field values whole, Add enabled, then one `addAnniversary` call with both strings unchanged -- HOME-18.
- [x] `src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx` (new) -- the real store and Settings stack, as the sibling files mount them. Two tests, event and anniversary: open the Date page from its row, Save disabled, another literal date enables it, an empty value disables it, and no write was sent. One test, Together since: `setRelationshipStart` left real, `lookupPartnerId` answering `{ status: 'unlinked' }`, a past value typed, Save tapped; assert the lookup ran once, the Error box's whole text, the path, the kept value and `saveStartDate` not called -- HOME-20, HOME-24.
- [x] `tests/support/helpers/reads.ts` -- add the anniversaries write glob beside `EVENTS_WRITE` -- the spec waits on the delete's answer.
- [x] `tests/e2e/settings/anniversary-pages.spec.ts` -- add "[P1] a delete of an anniversary the partner already deleted is done, and it leaves the list": seed a partner-owned row, open its page, delete the row with the admin client and confirm it is gone, confirm Delete in the app, wait for the DELETE's answer and assert it succeeded, then the Dates list URL and heading, no `settings-date-error`, no row -- HOME-21.
- [x] Proofs -- for each of the four tests: break the app at its Code Map site, run the test (red), `git checkout --` the app file, run it again (green); record command, failing assertion and both results under Implementation Notes. HOME-18 gets two breaks (a validity limit, a `maxLength` attribute); HOME-20 one per page.

**Acceptance Criteria:**
- E17-REQ-25: WHEN the story's Verify commands run on the local stack, the four new tests shall pass.
- INV-7: WHILE a length limit is added to the New anniversary form, the HOME-18 test shall fail.
- INV-7: WHILE a Date page's check for a date is removed, that page's HOME-20 test shall fail.
- INV-7: WHILE an already-deleted anniversary is treated as a failed delete, the HOME-21 test shall fail.
- INV-7: WHILE the store's sentence is reworded, the HOME-24 test shall fail.
- E17-REQ-31: The plan shall name the existing parser test that covers the impossible date.
- INV-1: `git diff --name-only <baseline>` shall list only files under `__tests__`, `tests/` and this plan.
- INV-6: `wc -l` on each changed test file shall be 1,000 or less.

## Implementation Notes

Read at `26fdaddd`. No app file is changed: `git status --short src` lists only the two test files under `src/components/Settings/__tests__/`, and `git diff --name-only 26fdaddd` lists `Settings.newDatePages.test.tsx`, `tests/e2e/settings/anniversary-pages.spec.ts` and `tests/support/helpers/reads.ts` (the new test file and this plan are untracked until the commit).

**No line differs from the app (E17-REQ-32).** All four new tests pass on the untouched app. `deferred` stays empty.

**The impossible date (E17-REQ-31).** No test added. HOME-20's "a real date" half for a date that does not exist is covered by `tests/unit/services/eventsService.test.ts:107`, "refuses a date that would roll over rather than accepting the roll" (`parseEventDate('2026-02-30')`, `'2026-13-01'` and `'2026-00-10'` are `null`, and the leap day `2028-02-29` parses), the parser both Date pages call. A date field hands such a date on as an empty value, which the new HOME-20 tests cover on the pages.

**Files.**
- `src/components/Settings/__tests__/Settings.newDatePages.test.tsx` (734 to 762 lines, 31 to 32 tests): one test in "the New anniversary form", "takes a 300-character name and a 600-character note whole, with no length limit". The two texts are digits in order (not one repeated character), entered with `user.click(field)` then `user.paste(text)`; the date is the literal `2022-04-04`. After Add it waits for the Dates heading, then checks the one `addAnniversary` call.
- `src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx` (new, 236 lines, 3 tests): the siblings' `vi.mock` blocks and store seed; `makeEvent` and `renderAt` from `settingsPageKit`, `onPopState` from `settingsStackKit`, `setOnline` from `accountDataFixtures`. The event's date is `new Date(2021, 2, 4)` and the anniversary's `2022-04-04`, so the Dates list shows both whatever today is (a past event is listed under Past with the same row id). One `it.each` over the event and the anniversary: Save disabled on the saved date, enabled on the next day, disabled once the field is empty; then the field's form is submitted (what Enter does) as the action that asks for a save, and `editEvent` / `updateAnniversary` was not called, Save is still disabled and the path is the Date page's. One Together since test: `setRelationshipStart` is the store's own action, `lookupPartnerId` answers `{ status: 'unlinked' }`, `coupleSettingsService.saveStartDate` is a spy; the page is opened by tapping Dates, Together since, Date; the value `2021-10-04T18:00` is typed and Save tapped. It asserts the lookup had not run before Save and ran once after, the Error box's `textContent` is exactly the sentence, the path, the kept value, `saveStartDate` not called and `coupleSettings` unchanged in the store.
- `tests/support/helpers/reads.ts` (188 to 193 lines): `ANNIVERSARIES_WRITE`, beside `EVENTS_WRITE`.
- `tests/e2e/settings/anniversary-pages.spec.ts` (224 to 277 lines, 2 to 3 tests): "[P1] a delete of an anniversary the partner already deleted is done, and it leaves the list", one line added to the header comment and one import. The DELETE's answer is asserted as any 2xx status rather than 204 alone, so the proof's break (which makes the server answer 200 with an empty list) fails on what the app does, not on the status code.

**The 4 Missing lines, each with its test, break, red run and green run (INV-7).** Each break was made alone, the test run, the file restored with `git checkout -- <file>`, and `git status --short` seen to list no app file. Trace line numbers are those of `traceability-matrix-system.md`.

| Missing line (trace line) | Test | Break | Red run | Green run, restored |
| --- | --- | --- | --- | --- |
| HOME-18, no length limits on name or note (2377) | `Settings.newDatePages.test.tsx` "the New anniversary form > takes a 300-character name and a 600-character note whole, with no length limit" | `NewDatePages.tsx`, four breaks, each alone. (a) `valid` gained `trimmedLabel.length <= 100`. (b) `valid` gained `trimmedNote.length <= 500`. (c) `maxLength={100}` on the name input. (d) `maxLength={500}` on the note textarea | `npx vitest run src/components/Settings/__tests__/Settings.newDatePages.test.tsx -t "no length limit"`, each `1 failed \| 31 skipped (32)`. (a) and (b): `expect(element).toBeEnabled()` `Received element is not enabled` at line 640. (c): `AssertionError: expected '0123…' to be '0123…'`, received the first 100 characters, at line 638. (d): the same for the note, received the first 500 characters, at line 639 | same command: `1 passed \| 31 skipped (32)` |
| HOME-20, a date field must hold a real date, event (2467) | `Settings.dateFieldPages.test.tsx` "keeps Save off on an event's Date page once the date is emptied, and sends no write" | `EventPages.tsx`, `case 'date'`: `isValid={() => true}` | `npx vitest run src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx -t "an event's Date page"`: `1 failed \| 2 skipped (3)`. `expect(element).toBeDisabled()` `Received element is not disabled` at line 202 (Save, once the field is empty) | `npx vitest run src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx`: `3 passed (3)` |
| HOME-20, the same, anniversary (2467) | the same test, "an anniversary's Date page" | `AnniversaryPages.tsx`, `case 'date'`: `isValid={() => true}` | same command with `-t "an anniversary's Date page"`: `1 failed \| 2 skipped (3)`, the same assertion at line 202 | the same green run: `3 passed (3)` |
| HOME-21, an anniversary the partner already deleted counts as deleted (2520) | `tests/e2e/settings/anniversary-pages.spec.ts` "[P1] a delete of an anniversary the partner already deleted is done, and it leaves the list" | `anniversariesService.ts`, `deleteAnniversary`: `.select('id')` added to the delete and `if (data.length === 0) throw new Error('This anniversary no longer exists.')` | `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium -g "already deleted"`: `1 failed`. `Error: expect(page).toHaveURL(expected) failed`, expected `/\/settings\/dates$/`, received `…/settings/dates/anniversary/<id>`, at line 272 (the app stayed on the anniversary's page with the failure logged) | `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium`: `3 passed (8.4s)` |
| HOME-24, the whole "Link a partner first…" sentence (2638) | `Settings.dateFieldPages.test.tsx` "shows the store's whole sentence when Together since is saved with no partner, keeps the field and sends no save" | `datesSlice.ts:593`, two breaks, each alone. (a) "your start date" became "the start date". (b) a full stop added after the sentence | `npx vitest run src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx -t "whole sentence"`, each `1 failed \| 2 skipped (3)`, at line 230. (a) `Expected: "Link a partner first to set your start date"` `Received: "Link a partner first to set the start date"`. (b) `Received: "Link a partner first to set your start date."` | the same green run: `3 passed (3)` |

**Verification, all with the app files restored.**
- `npx vitest run src/components/Settings`: 16 files, 463 tests passed. The same command with `--sequence.shuffle` (`SEED=7`), the order CI uses: 16 files, 463 passed.
- `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium`: 3 passed (8.4 s, 3 workers), `[row-audit] no leftover rows: every pool-account count matches setup`. The same result on the first run, before the break.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 346 files, 6,555 tests passed.
- `wc -l`: 762, 236, 277 and 193 lines for the four changed files. `grep -c setTimeout` gives 0 for each.
- `git diff --name-only 26fdaddd`: `src/components/Settings/__tests__/Settings.newDatePages.test.tsx`, `tests/e2e/settings/anniversary-pages.spec.ts`, `tests/support/helpers/reads.ts`; untracked: `Settings.dateFieldPages.test.tsx` and this plan.

### Review patch, 2026-12-04

Three review findings, fixed in test files only. Earlier text above is left as written; where a line number or count there differs from one here, this section is the later one.

**1. The browser test waits for the app's anniversaries reads before the partner's delete** (`tests/e2e/settings/anniversary-pages.spec.ts`, now 290 lines). Measured first, with a temporary request log in the test (removed again): before the anniversary's page is open the app sends four anniversaries reads, not two. Two at sign-in (the local-copy refresher and Home's own effect), sent at 537 ms and 666 ms, and two from the Dates list (its mount effect runs twice under the dev server's StrictMode), sent at 813 ms and 826 ms. The store sends them one at a time, in the order asked (`serializeAccountDataWrite`), so the second of each pair is sent only after the first is answered and saved.

That is why the fix is not two first-match observers on `ANNIVERSARIES_READ`, as the finding proposed: an observer armed before the load latches the first sign-in read and one armed before the Dates tap latches the next read sent, which leaves the other two unwatched, and a count of four would tie the test to StrictMode. Instead, once the anniversary's page is open, the test asks the store for one more read (`window.__APP_STORE__!.getState().loadAnniversariesFromServer()` through `page.evaluate`, as `tests/e2e/notes/notification-bell.spec.ts:296` does with `loadBellLines`) and expects `true`. That read goes to the back of the same queue, so it is sent only after every read the app had already started is answered, and it resolves `true` only once the server's rows are in the store. Only then does the admin client delete the row. What this does not cover: a read the app starts later on its own (a Realtime re-join, a return to the front), which no spec of this kind guards against.

**2. The "no error" check can now fail on the Dates list.** `settings-date-error` (the anniversary page's own box, gone once the URL check passes) is replaced by `await expect(page.getByRole('alert')).toHaveCount(0)`, after the Dates heading is visible: every Error box in Settings is drawn by `ErrorBox` with `role="alert"`, the Dates list's `settings-dates-error` included.

**3. `PARTNER` and the linked couple come from the kit.** `src/components/Settings/__tests__/settingsPageKit.tsx` (52 to 72 lines) now exports `PARTNER` and `LINKED` (`linkedSince: null`, `birthday: '1991-04-04'`; `relationshipStart: null`, `weddingDate: null`). `Settings.dateFieldPages.test.tsx` (236 to 226 lines) imports both and sets its own start over the kit's fixture (`LINKED_SINCE`). The sibling files are not edited.

**HOME-21 proof, run again on the patched test.**

| Run | Command | Result |
| --- | --- | --- |
| Red, with `deleteAnniversary` treating zero rows as a failure (the same break as above) | `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium -g "already deleted"` | `1 failed`. `Error: expect(page).toHaveURL(expected) failed`, expected `/\/settings\/dates$/`, received `…/settings/dates/anniversary/<id>`, at line 285 |
| Green, after `git checkout -- src/services/anniversariesService.ts` | `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium` | `3 passed (8.5s)`, `[row-audit] no leftover rows: every pool-account count matches setup` |

Also run: `npx vitest run src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx`: 3 passed. `npx eslint` on the three edited files: exit 0. `npm run typecheck`: exit 0. `git status --short src` lists only files under `src/components/Settings/__tests__/`.

## Plan Change Log

## Review Triage Log

### 2026-12-04 — Review pass

- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `tests/e2e/settings/anniversary-pages.spec.ts`, the new "already deleted" test: the admin client deleted the row while the app's own anniversaries reads could still be unanswered, so a late answer would drop the row, close the page and fail the test on a working app — real, read at `DatesPage.tsx:161-164` (the list's mount read, never awaited by the test), `datesSlice.ts` (`mirrorAnniversaries` replaces the whole list; the fetch waits its turn in `serializeAccountDataWrite`) and `AnniversaryPages.tsx:116-118` (the page leaves when its row goes). Medium: a proof test that can fail a pull request's burn-in with the app right. Patched, not as proposed: the builder measured four reads, not two, so two observers would leave two unwatched; the test now asks the store for one more read after the page is open and expects `true` before the delete. Checked at `src/services/accountDataQueue.ts`: tasks run one at a time in call order, so that read is sent after every earlier one is answered. The HOME-21 break was run again, red then green (Implementation Notes, Review patch). The window the patch leaves (a read the app starts later on its own) is filed in `deferred`.
  - `[low]` `[patch]` `tests/e2e/settings/anniversary-pages.spec.ts`, the `settings-date-error` absence check after the Dates URL check could not fail — real, read at `DatePages.tsx:78` (that id is the anniversary page's own box) and `DatesPage.tsx:232` (the list's is `settings-dates-error`). Low: a check that adds nothing; the URL check already fails on a failed delete. Patched by a direct replacement: `expect(page.getByRole('alert')).toHaveCount(0)` after the Dates heading is visible. The same line in the event test this one copies (`events-write-failures.spec.ts:276`) is older than this change and is filed in `deferred`.
  - `[low]` `[patch]` `Settings.dateFieldPages.test.tsx` declared a seventh `PARTNER` and a sixth `LINKED` in the folder, against AGENTS.md's shared-test-helpers rule — real, counted with `grep -l`. Low: a changed fixture shape must be edited in each copy, and `npm run typecheck` names every one. Patched: `settingsPageKit.tsx` exports `PARTNER` and `LINKED`, and the new file imports them. The six sibling copies are older than this change and are filed in `deferred` with the fix; this row's finding that nothing was recorded for them is met by that entry.

Checks this build's rules add to every review:

- `eslint-disable` comments the diff adds: none (searched the diff).
- Test assertions and setup the diff rewrites or removes: none in an existing test. The diff adds four tests, one constant in `reads.ts`, two fixtures in `settingsPageKit.tsx` and one sentence in the browser spec's header comment; no existing assertion, fixture or setup line is changed (INV-5).
- Exposures the plan names: one, the later-read window above, filed. The first patch adds a wait (one more read before the admin delete); it widens no window, since nothing date- or clock-dependent is in the test and the wait ends before the row is deleted.

## Design Notes

One new component file for HOME-20 and HOME-24, not two: both are about the one-field Date pages and share one mount. Its `vi.mock` blocks repeat the siblings' because `vi.mock` is hoisted per file; the fixtures it needs beyond the kit stay local and minimal, since consolidating the five sibling files' copies would rewrite files this story must not touch.

HOME-21 is a browser test, as the trace recommends and as events have: only the real server shows what a zero-row delete answers, so a routed or mocked answer could not prove "counts as deleted".

HOME-24's Error box check is on the whole text (`textContent` equal to the sentence, or a `^…$` pattern), so an added or changed word fails it.

## Verification

**Commands:**
- `npx vitest run src/components/Settings` -- expected: every file passes, the two changed or new files included
- `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium` -- expected: 3 passed
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: exit 0
- `wc -l` on the changed test files -- expected: none over 1,000
- `git diff --name-only <baseline>` -- expected: test files, `tests/support/helpers/reads.ts` and this plan only

## Auto Run Result

Status: built

**Summary:** The four Missing lines of HOME-18, HOME-20, HOME-21 and HOME-24 each have a test, in test files only, and no line differs from the app (E17-REQ-32 records nothing). HOME-18: a component test pastes a 300-character name and a 600-character note into the New anniversary form and asserts both fields and the one `addAnniversary` call hold them whole. HOME-20: a component test, run for an event and for an anniversary, shows Save off on the saved date, on for another date and off again once the field is empty, with no write sent. HOME-21: a browser test deletes the row on the server, confirms Delete in the app and asserts the server's 2xx answer, the Dates list, no Error box and no row. HOME-24: a component test runs the store's real `setRelationshipStart` with the partner lookup answering `unlinked` and asserts the Error box's whole text. The impossible date is recorded against the existing parser test, `tests/unit/services/eventsService.test.ts:107` (E17-REQ-31). Each new test has its failing run with the app broken and its passing run restored under Implementation Notes (INV-7): four breaks for HOME-18, one per page for HOME-20, one for HOME-21 (run again after the review patch) and two for HOME-24.

**Files changed:**
- `src/components/Settings/__tests__/Settings.newDatePages.test.tsx` -- one new test, HOME-18.
- `src/components/Settings/__tests__/Settings.dateFieldPages.test.tsx` -- new file, three tests: HOME-20 for an event and an anniversary, HOME-24.
- `src/components/Settings/__tests__/settingsPageKit.tsx` -- exports the `PARTNER` and `LINKED` fixtures the new file imports.
- `tests/e2e/settings/anniversary-pages.spec.ts` -- one new browser test, HOME-21, and one sentence in the header comment.
- `tests/support/helpers/reads.ts` -- `ANNIVERSARIES_WRITE`, the glob the browser test waits on.
- this plan.

**Line counts (`wc -l`, INV-6):** 762, 226, 72, 290 and 193, in the order above. None passes 1,000 and none waits on a fixed `setTimeout` pause.

**Review (quick, one lens):** 3 findings, all real. Patched: 3 (medium 1, low 2) -- the browser test now waits for the app's own anniversaries reads before the row is deleted on the server; its "no error" check is one that can fail on the Dates list; the new component file imports `PARTNER` and `LINKED` from the kit instead of declaring a seventh and sixth copy. Deferred: 3 entries, none a reviewer finding routed to defer -- the six sibling files' own fixture copies, the same check that cannot fail in `events-write-failures.spec.ts:276` (both older than this change, found while verifying), and the one exposure the patch leaves. Rejected: 0. Patched counts by verdict: high 0, medium 1, low 2. Follow-up review recommended: false.

**Verification (after the review patches, every break undone):**
- `npx vitest run src/components/Settings` -- 16 files, 463 tests passed.
- `npx playwright test tests/e2e/settings/anniversary-pages.spec.ts --project=chromium` -- 3 passed, `[row-audit] no leftover rows`.
- `npm run typecheck` -- exit 0. `npm run lint` -- exit 0. `npm run test:unit` -- exit 0, 346 files and 6,555 tests passed.
- `git diff --name-only 26fdadddbb83d5e0b4467e9823ef0bb659778c7c` -- the five files above and this plan: test files and test support files only (INV-1); no app file changed (INV-2).
- Matrix: each of the four HOME rows has a test that ran and passed in the runs above; the E17-REQ-31 row's parser test ran in `npm run test:unit`.

**Residual risks:** one that names a defect, filed in `deferred`: the already-deleted browser test can fail on a working app if the app starts an anniversaries re-read of its own (a Realtime re-join, a return to the front) between the partner's delete and the Delete tap. UNVERIFIED as a failure; read from the code, not seen in a run. No unfinished task.
