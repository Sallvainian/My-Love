---
title: "Back from a reply's question keeps the half-written love note"
type: feature
ticket: '4'
created: '2026-11-30'
status: done
baseline_revision: 'ccce1e427d357ca31cd0a4b06af92cb1ea1e36bb'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      A love-note send that fails while Love Notes is closed loses its "Failed to send" text: the kept note shows again on return with no reason given.
    evidence: |-
      `imageError` stays component state in MessageInput.tsx while the draft and in-flight flag moved to notesSlice. A generic failure that settles after the composer unmounted calls setImageError on the unmounted instance, so the remounted composer shows the kept text and picture with Send enabled and no message. Refusals still show in the page banner. Rare: it needs a picture send to fail during the seconds the person is on Daily or Past questions. Before story 13.4 the whole draft was dropped, so this is strictly better than before; the fix (move the error into the store, reset it on sign-out) adds a field and is more than a direct correction.
    location: >-
      src/components/love-notes/MessageInput.tsx:59
    severity: low
---

<intent-contract>

## Intent

**Problem:** The composer's text and attached picture are component state in `MessageInput`, so leaving Love Notes (a reply's question box to Daily or Past questions, or the dock) unmounts it and the half-written note is lost.

**Approach:** Move the composer's text, picture and in-flight flag into `notesSlice` (in memory, never persisted), reset them in `signedOutState()`, and have `MessageInput` read and write them there.

## Boundaries & Constraints

**Always:** The kept note lives only in memory: a reload drops it. Sign-out drops it through `signedOutState()` (AGENTS.md Known pitfalls). Post-`await` writes in the composer's send re-check `userId` and `authSessionVersion` captured before the send and skip every store write when either changed. The reply bar keeps its existing rules (shown until a note is sent, X, or sign-out). Escape still clears text and picture. Tests import shared helpers (`tests/support/helpers/love-notes.ts`, `navigation.ts`, `daily-question` factories) rather than copying them.

**Never:** No localStorage, IndexedDB or local-copy kind for the draft. No change to the thread's scroll position or where Back lands: returning the thread to the tapped reply is story 14.2. No change to `sendNote`'s behaviour. No `prettier --write`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Round trip | text and/or picture in composer; leave Love Notes and return | same text, same picture with preview | none |
| Send kept note | kept text + picture (+ optional reply bar) | `sendNote` called once with both; composer empties | failure keeps text and picture, as today |
| Remount mid-send | send in flight, composer unmounted and remounted | composer shows spinner, inputs disabled; Send cannot fire a second time; clears when the send settles | — |
| Sign-out | kept note, then `clearAuth` | composer empty on next mount | — |
| Account switch mid-send | send resolves after sign-out/sign-in | new session's draft untouched | writes skipped |

</intent-contract>

## Code Map

- `src/components/love-notes/MessageInput.tsx:47-49` -- `content`, `isSending`, `selectedImage` as `useState`; replace with store fields. `imageError` stays local. Clears at `handleSend` success (after `await sendNote`), Escape in `handleKeyDown`, `handleRemoveImage`.
- `src/stores/slices/notesSlice.ts:118-133` -- `NotesSlice` interface beside `noteReplyDraft`; initial state ~line 955; actions `startNoteReply`/`stopNoteReply` ~959 are the pattern; header doc block lines 74-89 describes reply draft and "NOT persisted".
- `src/stores/slices/authSlice.ts:181-190` -- `signedOutState()` notesSlice block; add the new fields with a one-line why (a half-written note is private writing).
- `src/stores/useAppStore.ts:275` -- `partialize` is an allowlist; nothing to add (verify the new keys stay out).
- `src/components/love-notes/ImagePreview.tsx:35-58` -- makes and revokes its object URL per mount from `file`; works unchanged with a kept `File`.
- `tests/unit/stores/signOutClearsAccountState.test.ts:59,233` -- `EXPECTED_RESET` and `seedSignedInSession`; line 1128 asserts `signedOutState()` keys equal `EXPECTED_RESET` keys, so new fields must be added to both.
- `src/components/love-notes/__tests__/MessageInput.test.tsx:77-80` -- `beforeEach` resets only `noteReplyDraft`; must also reset the new fields or typed text leaks between tests. File is 665 lines: new tests go in a new file.
- `tests/e2e/notes/love-notes-reply-open.spec.ts` -- fixture pattern for seeding days (`seedPairDays`, `readPairDayIdsByDate`, `clearPairDays`) and inserting `love_notes` rows that name a day; `boxOn` locator; Daily may show `daily-streak-up` before `daily-reveal`.
- `tests/e2e/notes/love-notes-picture-only.spec.ts` -- `fakeUpload`, `attachPicture`, `notesAtPath`, `deleteNoteAndObject`, opening a partner context with `getStorageStatePath`.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/notesSlice.ts` -- add `noteComposerText: string` (''), `noteComposerImage: File | null` (null), `noteComposerSending: boolean` (false) with actions `setNoteComposerText`, `setNoteComposerImage`, `setNoteComposerSending`, `clearNoteComposer` (text '' and image null); extend the header doc's reply/persistence bullets -- the composer outlives the view
- [x] `src/stores/slices/authSlice.ts` -- add the three fields to `signedOutState()` -- sign-out drops the note
- [x] `src/components/love-notes/MessageInput.tsx` -- read/write the store fields instead of `useState`; in `handleSend` capture `{ userId, authSessionVersion }` from `useAppStore.getState()` before `await sendNote`, and after it (success, catch, finally) write to the store and vibrate-on-success only when both are unchanged -- keeps the note, blocks a second send after a remount, never touches another session's draft
- [x] `tests/unit/stores/signOutClearsAccountState.test.ts` -- add the fields to `EXPECTED_RESET` and seed a non-empty text, a `File` and `noteComposerSending: true` in `seedSignedInSession`; if the 1,000-line hook refuses the edit, move `EXPECTED_RESET` into `tests/unit/stores/signOutResetFixture.ts` and import it -- required by the key-set test
- [x] `src/components/love-notes/__tests__/MessageInput.test.tsx` -- reset the new fields in `beforeEach` -- isolation
- [x] `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx` -- new: unmount/remount keeps text and picture preview (with and without reply bar); kept note sends once with text+image and empties; remount mid-send shows spinner, disabled inputs, Send does not call `sendNote` again, empties after resolve; `clearAuth()` then remount shows empty composer and no preview; a send resolving after `authSessionVersion` changed leaves the new draft alone -- each must go red with the store change reverted
- [x] `tests/e2e/notes/love-notes-kept-draft.spec.ts` -- new: seed today and day 1 with both picks and two notes naming them (stamp, cleanup as in `love-notes-reply-open.spec.ts`); (a) type text + `attachPicture`, tap today's box → Daily → `goBack` → same text and preview; (b) same via day 1's box → `/partner/history` → Back; (c) `navigateTo` another view then back to notes → same text and preview; (d) with `fakeUpload`, send the kept note → exactly one row at the path with the text (`notesAtPath`), composer empty, and the partner's Love Notes (own context) shows it once after load -- the outermost surface

**Acceptance Criteria:**
- Given half-typed text and/or an attached picture, when the person taps a reply's question box and goes Back from Daily or Past questions, then the composer shows the same text and the same picture preview.
- Given the same, when they leave Love Notes through the dock and return, then the composer shows the same text and picture.
- Given a kept note (with or without picture or reply bar), when they send it, then one note arrives in both threads (with the reply's box when the bar showed) and the composer empties.
- Given a kept note, when the person signs out and anyone signs in, then the composer is empty.

## Implementation Notes

- Files: `src/stores/slices/notesSlice.ts`, `src/stores/slices/authSlice.ts`, `src/components/love-notes/MessageInput.tsx`, `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx` (new), `src/components/love-notes/__tests__/MessageInput.test.tsx`, `tests/unit/stores/signOutClearsAccountState.test.ts`, `tests/e2e/notes/love-notes-kept-draft.spec.ts` (new).
- Deviation: lint's `no-restricted-properties` forbids `useAppStore.getState()` in components, so the session check moved into the slice: `beginNoteComposerSend()` returns a `{ userId, authSessionVersion }` token (null while a send is in flight) and `endNoteComposerSend(token, sent)` writes nothing and returns false when either changed. The behaviour is the Design Notes' example. `setNoteComposerSending` exists for tests that stage another session's in-flight send.
- The 1,000-line hook did not refuse the 7-line edit to `signOutClearsAccountState.test.ts` (1,162 lines before, 1,169 after), so no fixture split.
- The new spec's fixture calls `waitClearOfDailyTurns(testInfo)` before seeding, as AGENTS.md asks of host-date seeds.
- Reverted `MessageInput.tsx`: the new spec failed 4 of 4 and the new unit file 5 of 7 (the `clearAuth` test goes red only with the `signedOutState()` change reverted, which `signOutClearsAccountState.test.ts` also covers).

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 5 findings — high 0, medium 3, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` "cannot send twice" test pressed Enter on a disabled textarea, so the `beginNoteComposerSend` guard was untested — added a test calling `beginNoteComposerSend()` twice (second returns null, flag stays true), red with the guard removed; dropped the Enter press, kept the disabled checks.
  - `[medium]` `[patch]` kept-draft unit tests called `clearAuth()`/`setAuthUser()`, starting fire-and-forget deletes and the rotation-pool reload the file never awaited (AGENTS.md EnvironmentTeardownError pitfall) — both tests now apply `signedOutState()` with a bumped `authSessionVersion` (and `userId: 'user-2'`), so no background work starts; each still red with its fix reverted.
  - `[medium]` `[patch]` `boxOn`/`openNotes` copied line for line from `love-notes-reply-open.spec.ts` — moved into `tests/support/helpers/love-notes.ts`, imported by both specs. The thread fixture seeds different data (two days, two notes) and keeps only its own setup around shared factories, so it stays per spec.
  - `[medium]` `[patch]` acceptance criterion 3's reply-bar case was untested — the E2E send test now taps the reveal's `daily-reply`, checks the kept text and picture with the bar, and asserts the row's `couple_day_id` is today's and the partner's thread shows the note once with its box.
  - `[low]` `[defer]` a generic send failure that settles while Love Notes is closed loses its error text on return — real but rare (a picture send failing during the seconds on Daily), better than before (the draft was dropped), and the fix adds a store field; filed in `deferred`.

## Design Notes

The store owns `noteComposerSending` because a composer remounted while a picture uploads would otherwise show the kept note with Send enabled and send it twice; the flag also keeps the textarea and remove button disabled after the remount. Sign-out mid-send: `signedOutState()` resets the flag, and the session check stops the old send's `finally` from writing into the next session.

```ts
const owner = useAppStore.getState();
const session = { userId: owner.userId, version: owner.authSessionVersion };
await sendNote(text, image ?? undefined);
const now = useAppStore.getState();
if (now.userId !== session.userId || now.authSessionVersion !== session.version) return;
clearNoteComposer();
```

Requirement 4's "Love Notes opens at the newest notes" is today's behaviour and is untouched (thread position is story 14.2). Sign-out is proven at the composed store and component level, not in Playwright: a pooled worker account signing out revokes the session its storage state holds.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/notes/love-notes-kept-draft.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/notes/love-notes-picture-only.spec.ts tests/e2e/notes/love-notes-reply.spec.ts` -- expected: all pass (needs `supabase start`)

## Auto Run Result

Status: built

- Summary: the Love Notes composer's text, attached picture and in-flight flag live in `notesSlice` (memory only), so Back from a reply's question box (Daily or Past questions) and a trip through the dock find the half-written note as left; `signedOutState()` drops it; a composer remounted mid-send shows the spinner and cannot send twice; a send settling after a session change writes nothing.
- Files changed:
  - `src/stores/slices/notesSlice.ts` -- composer fields and actions, including the session-checked `beginNoteComposerSend`/`endNoteComposerSend`.
  - `src/stores/slices/authSlice.ts` -- `signedOutState()` resets the three fields.
  - `src/components/love-notes/MessageInput.tsx` -- reads and writes the store instead of `useState`.
  - `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx` -- new: round trips, send once, failure, mid-send remount, double-send guard, sign-out, session change.
  - `src/components/love-notes/__tests__/MessageInput.test.tsx` -- resets the new fields per test.
  - `tests/unit/stores/signOutClearsAccountState.test.ts` -- new fields in the reset list and the seeded session.
  - `tests/e2e/notes/love-notes-kept-draft.spec.ts` -- new: Daily, Past questions and dock round trips; kept note sent with the reply bar arrives once in both threads with its box.
  - `tests/support/helpers/love-notes.ts`, `tests/e2e/notes/love-notes-reply-open.spec.ts` -- `boxOn`/`openNotes` shared instead of copied.
- Review: 5 findings; 4 patched (medium 3, low 1), 1 deferred (low: error text lost after a failure while Love Notes is closed), 0 rejected.
- Follow-up review recommendation: false (first pass, no high patched; three medium patches were test-only and re-verified red/green).
- Verification: `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 304 files, 5,990 tests passed; `npx playwright test` on love-notes-kept-draft, love-notes-reply-open, love-notes-picture-only and love-notes-reply: 20 passed.
- Residual risks: the deferred error-text loss above. Sign-out is proven at store and component level, not in Playwright (a pooled account signing out revokes its stored session). `signOutClearsAccountState.test.ts` was already past 1,000 lines (1,162) and is now 1,169.
