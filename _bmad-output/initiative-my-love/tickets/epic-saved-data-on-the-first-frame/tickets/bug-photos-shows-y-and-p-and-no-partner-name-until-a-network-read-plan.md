---
title: 'Photos shows the saved names on its first frame'
type: bugfix
ticket: '5'
created: '2026-12-01'
status: done
baseline_revision: '1dcf134dd5b05f4660572fc6afaec9b91f2072d5'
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
      A partner who chose the display name "Partner" loses "· shared with Partner" on Photos, because the store cannot tell that name from the placeholder.
    evidence: |-
      Found in story 15.5. `partnerService.getPartner` stores the literal `UNNAMED_PARTNER_NAME` ('Partner') as `displayName` for a partner with no chosen name, and Photos now reads the name from the store and counts that value as no name, so a partner who really chose "Partner" shows no "· shared with" (the badge is "P" either way). `displayNameRefusal` does not refuse the name "Partner". Harmless cosmetic loss; the fix would be a separate "named" flag on `PartnerInfo`, which this story's Never list rules out.
    location: >-
      src/components/PhotoGallery/PhotoGallery.tsx (partnerName); src/api/partnerService.ts (UNNAMED_PARTNER_NAME)
    severity: low
---

<intent-contract>

## Intent

**Problem:** `PhotoGallery` reads both display names from the server on mount (`getOwnDisplayName`, `getPartnerDisplayName`), so until they answer the subtitle has no "· shared with <name>" and the badges read "Y" and "P", and offline (or when the reads fail) they never fill in, although the store already holds both names from the saved `profile` and `partner` copies that start-up awaits.

**Approach:** Photos reads the names from the store (`state.ownProfile?.displayName`, `state.partner?.displayName`) and drops its own server read. The store's refreshers keep them current, and a store change re-renders Photos, so a changed name follows.

## Boundaries & Constraints

**Always:** A missing name keeps today's fallbacks: own badge "Y", partner badge "P", no "· shared with", and the sr-only text "Uploaded by your partner". `partnerService` stores the literal `'Partner'` for a partner with no chosen name (`partnerService.ts:182-184`); Photos counts that placeholder as no name, through one exported constant, never a second hand-typed `'Partner'`. Names are trimmed; the initial stays the first code point upper-cased (`initialOf`).

**Never:** No change to badge colours, the "Uploaded by …" wording, the rest of the subtitle, `PhotoGridItem`'s props, the held-image work of story 15.4, `partnerSlice`/`profileSlice`, or `PartnerInfo`'s shape. No new server read, local-copy kind or store field. Do not touch Love Notes' name handling. Stories 15.6-15.8 (Past questions, Home, Profile's email) are out.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Both saved | `ownProfile.displayName` "Casey", `partner.displayName` "Harper" | first render: "N photos · shared with Harper", own badge "C", partner badge "H", "Uploaded by Harper" | none |
| Offline / reads fail | same store, no network | same as above, unchanged | none: no read is made |
| Own name missing | `ownProfile` null or `displayName` null | own badge "Y" | none |
| Partner unnamed | `partner` null, or `displayName` `'Partner'` placeholder or blank | badge "P", subtitle count only, "Uploaded by your partner" | none |
| Name changes | store's name set to another while Photos is open | subtitle and badges show the new initial at once | none |

</intent-contract>

## Code Map

- `src/components/PhotoGallery/PhotoGallery.tsx:3,63-105` -- remove the `supabaseClient` import, the `ownName`/`partnerName` state and the `loadNames` effect; read `useAppStore((s) => s.ownProfile?.displayName?.trim() || null)` and the partner's name the same way, mapping `UNNAMED_PARTNER_NAME` to null. `initialOf`, `subtitle` (line ~262) and the `PhotoGridItem` props stay as they are. Update the comment at 63-64.
- `src/api/partnerService.ts:182-184` -- export `UNNAMED_PARTNER_NAME = 'Partner'` (doc: what `getPartner` stores as `displayName` for a partner with no chosen name) and use it in place of both literals there.
- `src/api/supabaseClient.ts:499-507` -- `getPartnerDisplayName`'s doc names `PhotoGallery` as a caller; drop it (LoveNotes is the only one left).
- `src/components/PhotoGallery/__tests__/fakePhotoStore.ts` -- add `ownProfile` (`{ displayName: string | null; birthday: string | null } | null`) and `partner` (`{ displayName: string } | null`), reset to named defaults in `resetFakePhotoStore`.
- `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` -- today drives names through the mocked `getOwnDisplayName`/`getPartnerDisplayName` (`names.own`, `names.partner`). Move each name case to the fake store; keep every assertion (subtitle text, initials, sr-only text, classes, emoji case). Keep the module mock answering *different* names ("Jessie"/"Harper" vs store "Casey"/"Riley") so each test fails on the baseline, which shows the server's names; say so in the file's header.
- `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:34-37` -- its `supabaseClient` mock becomes unused; remove it only if the test still passes without it.
- `tests/support/helpers/first-frames.ts` -- add `Frame.photoSubtitle` (text of `photo-gallery-subtitle`, or null) and `FrameTile.initial` (text of `photo-grid-item-owner-initial`, or null); add `expectPhotoNamesAtOnce(recording, { subtitle, initials: Record<caption, initial>, reload? })` with the same first-counted-frame rule as `expectTilesShownAtOnce`: every counted frame shows that subtitle and each named tile in view its initial, every named caption is seen.
- `tests/support/helpers/reads.ts` -- add `USERS_READS = '**/rest/v1/users?*'` (every `users` read: the name reads, the profile and partner refreshers, the gate), for routes that hold or abort them.
- Reuse in the spec, no copies: `photos.ts` (`seedPhotos`, `expectAlbumIsSeeded`, `tile`, `reloadWithoutServerThenGoOffline`), `local-copy.ts` `savedLocalCopy`, `events.ts` `resolveOwnPair`, `love-notes-first-frame.ts` `homeShown`, `navigation.ts` `navigateTo`, `offline.ts` `goOffline`, `welcome-splash.ts` `dismissWelcomeSplash`. Pool names are "Test Worker N" / "Test Worker N Partner" (both initial "T"); read them from `users` with `supabaseAdmin`, never hard-code.

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/reads.ts`, `tests/support/helpers/first-frames.ts` -- `USERS_READS`; per-frame subtitle and tile initial; `expectPhotoNamesAtOnce` -- the check
- [x] `tests/e2e/photos/photos-saved-names.spec.ts` (new) -- write first, run on the baseline, watch each way fail. Fixture: `seedPhotos(…, 2, 'names')` (the partner's and the own), `installFirstFrames` before navigation. Prime: open `/photos` online until both photos show and the `partner` and `profile` copies hold both display names. Ways, each recorded and checked with `expectPhotoNamesAtOnce` (subtitle `2 photos · shared with <partner name>`, own tile the own initial, partner tile the partner's) and a `page.screenshot` into `testInfo.outputPath('first-frame-<way>.png')` as Photos first shows: (1) dock from Home online with every `USERS_READS` request held unanswered until the check; (2) reload on `/photos` with `USERS_READS` aborted, through `reloadWithoutServerThenGoOffline`; (3) reload on `/` with `USERS_READS` aborted, go offline, then the dock -- AC 1, 4
- [x] `src/api/partnerService.ts`, `src/api/supabaseClient.ts` -- `UNNAMED_PARTNER_NAME`; doc -- one placeholder
- [x] `src/components/PhotoGallery/PhotoGallery.tsx` -- names from the store -- the fix
- [x] `src/components/PhotoGallery/__tests__/fakePhotoStore.ts`, `PhotoGallery.kit.test.tsx`, `PhotoGallery.pagination.test.tsx` -- matrix rows: both saved; own missing; partner null, `'Partner'` and blank; a store name change while rendered updates subtitle and both badges (`act(() => fakePhotoStore.setState(…))`) -- AC 2, 3

**Acceptance Criteria:**
- Given a linked couple with both names saved and a photo from each, when Photos opens from the dock online with the name reads held, by a reload with them aborted then offline, and from the dock after an offline reload, then every frame from the action is the previous screen or Photos with "· shared with <partner's name>" and each badge the right initial, and each way saved a first-frame screenshot.
- Given no saved own name or an unnamed partner, when Photos renders, then the badge shows "Y" or "P" and the subtitle has no "· shared with".
- Given Photos open, when the store's own or partner name changes, then the subtitle and badges follow without leaving Photos.
- Given the new spec's checks and the kit tests' name cases, when run on the baseline, then each fails; with the fix each passes.

## Implementation Notes

- Existing tests touched: `PhotoGallery.kit.test.tsx` moves every name case from the mocked server reads (`names.own`/`names.partner`) to the fake store, with the store's names ("Casey"/"Riley") replacing the mock's ("Jessie"/"Harper") in the same assertions; the mock keeps answering "Jessie"/"Harper", so a gallery that read the server again fails every name assertion. `PhotoGallery.pagination.test.tsx` drops its now-unused `supabaseClient` mock and sets both store names to null in `beforeEach`, so its subtitle checks stay count-only as before.
- On the baseline all three e2e ways failed (subtitle "2 photos", badges "Y"/"P"); with the old `PhotoGallery.tsx` swapped back in, 12 kit tests failed.

## Plan Change Log

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `low` `patch` `USERS_READS` (`tests/support/helpers/reads.ts`) is documented as every read of `users`, but its glob matches any method, so a route on it would also hold or abort a profile save (PATCH `users?id=eq.*`) — patched: the comment now says it matches every request to `users`, writes included; glob and name unchanged.
  - `low` `reject` The e2e badge check cannot catch swapped own/partner initials, because both pool names start with "T" — a limit of the shared pool accounts, not a code defect; the kit test catches a swap ("C"/"R", then "J"/"S"), and fixing it in e2e would mean renaming shared pool accounts, which specs must not change.

## Design Notes

Store over server: the copies are the account's last confirmed names, start-up awaits `showSavedOwnProfile` and `showSavedPartner` (`settingsSlice.ts:155-156`), and the refreshers replace them on each signed-in start and reconnect, as Settings, Daily and Partner already read them. Love Notes keeps its mount read; consolidating it is not this story.

The placeholder: a partner who chose the name "Partner" now loses "· shared with Partner" (the badge is "P" either way), because the store cannot tell that name from the placeholder. `displayNameRefusal` does not refuse it. File it under `deferred` as a low.

```tsx
const ownName = useAppStore((s) => s.ownProfile?.displayName?.trim() || null);
const partnerName = useAppStore((s) => {
  const name = s.partner?.displayName?.trim();
  return name && name !== UNNAMED_PARTNER_NAME ? name : null;
});
```

## Verification

**Commands:**
- `npx playwright test tests/e2e/photos/photos-saved-names.spec.ts` -- expected: pass; each way failed on the baseline first
- `npx playwright test tests/e2e/photos tests/e2e/offline/photos-offline.spec.ts tests/e2e/navigation/views-first-frame.spec.ts` -- expected: pass
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: pass

**Manual checks (if no CLI):**
- Open each `first-frame-*.png` the new spec saved under `test-results/`: the subtitle names the partner and both badges read "T", never "Y" or "P".

## Auto Run Result

Status: built

**Summary:** Photos now takes both display names from the names the app already keeps on the device (the saved own profile and partner), instead of reading them from the server after it opens. The subtitle "· shared with <partner's name>" and each photo's owner initial are right from the first frame, online, offline and when the server's name reads fail, and a changed name shows at once without leaving Photos. A missing name still falls back to "Y" (own), "P" (partner) and no "· shared with", and the placeholder name the app stores for a partner with no chosen name counts as missing.

**Files changed:**
- `src/components/PhotoGallery/PhotoGallery.tsx` — names from the store; its own server read removed.
- `src/api/partnerService.ts` — exported `UNNAMED_PARTNER_NAME`, used for the no-name placeholder.
- `src/api/supabaseClient.ts` — `getPartnerDisplayName` doc no longer names Photos as a caller.
- `tests/e2e/photos/photos-saved-names.spec.ts` — new: three ways in, frame by frame, with first-frame screenshots.
- `tests/support/helpers/first-frames.ts` — per-frame Photos subtitle and badge initial; `expectPhotoNamesAtOnce`.
- `tests/support/helpers/reads.ts` — `USERS_READS`.
- `src/components/PhotoGallery/__tests__/fakePhotoStore.ts`, `PhotoGallery.kit.test.tsx`, `PhotoGallery.pagination.test.tsx` — store names; matrix rows and the live name change.

**Review findings:** 2 from the Quick lens. Patched 1 (low): the `USERS_READS` comment now says it matches writes too. Rejected 1 (low): the e2e check cannot catch swapped initials because both pool names start with "T"; the kit test catches a swap and renaming shared pool accounts is off limits. Deferred 1 (filed by the build, low): a partner who chose the name "Partner" loses "· shared with Partner". Patched entries by verdict: low 1.

**Follow-up review recommendation:** false. No high or medium entry was patched.

**Verification:**
- `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 319 files and 6176 tests passed, after the patch.
- `npx playwright test tests/e2e/photos tests/e2e/offline/photos-offline.spec.ts tests/e2e/navigation/views-first-frame.spec.ts`: 31 passed after the patch (includes the new spec).
- The implementer ran the new spec on the baseline: all three ways failed (subtitle "2 photos", badges "Y"/"P"); 12 kit tests failed with the old `PhotoGallery.tsx`.
- The review opened all three first-frame screenshots (`first-frame-dock-users-held`, `-reload-users-aborted-offline`, `-dock-offline-users-aborted`): each shows "2 photos · shared with Test Worker N Partner" and "T" on both badges, never "Y" or "P".

**Residual risks:** the "Partner"-named partner case, filed under `deferred` (low).
