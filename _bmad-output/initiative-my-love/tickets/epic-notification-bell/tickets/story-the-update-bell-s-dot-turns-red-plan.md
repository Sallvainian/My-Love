---
title: "The update bell's dot turns red"
type: feature
ticket: '5'
created: '2026-11-29'
status: done
baseline_revision: 'f66ba6cd46a86dc52ae10441a3a318e217b5c44e'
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
---

<intent-contract>

## Intent

**Problem:** The header bell's dot, shown while a live update waits in the iPhone app, is drawn in the fill pink (`bg-fill`), but the owner's decision 3 of 2026-11-29 and the amended `ux-live-update-prompt/DESIGN.md` (Colors: Danger; Components: `bell-dot.color: '{colors.danger}'`) make it the app's danger red. Every later bell dot in epic 12 copies this red.

**Approach:** Swap the dot's colour class in `src/components/Navigation/NotificationsBell.tsx` from `bg-fill` to `bg-danger` (the kit token `--kit-danger`, `#cf2121` light / `#f87171` dark, matching DESIGN.md), leaving its size (`h-2.5 w-2.5`), place (`top-2.5 right-2.75`), ring (`ring-2 ring-glass`) and its show/clear condition (`status.state === 'ready'`) untouched. Update the unit test that pinned `bg-fill` to pin `bg-danger`, assert `bg-fill` is gone, and assert the unchanged size, place and ring classes.

**Acceptance:**
- Given a live update is ready, when the bell shows its dot, then the dot carries `bg-danger` and not `bg-fill`, and keeps `h-2.5 w-2.5 top-2.5 right-2.75 ring-2 ring-glass`.
- Given no update or a download in progress, when the bell renders, then no dot shows (unchanged).
- No dock button gains a dot or number; the website still renders no bell.

</intent-contract>

## Implementation Notes

Oneshot: the whole change is one class name in one component and its one unit assertion (about 5 lines). The `danger` token already exists in `src/index.css` (`--color-danger: var(--kit-danger)`, light `#cf2121`, dark `#f87171`), equal to DESIGN.md's Danger values, so no new token is needed. The mock-up `ux-live-update-prompt/mockups/key-live-update.html` still draws the dot pink; the story says DESIGN.md wins over it, so the mock-up is not edited. No Playwright spec references the dot (`grep -rn nav-notifications-dot tests` is empty), and the bell renders only in the iPhone shell, so the unit test is the surface that can observe it.

## Plan Change Log

## Review Triage Log

### 2026-11-29 — Review pass
- verdicts: 0 findings — high 0, medium 0, low 0, false 0, maybe-false 0
- findings: none; the Quick lens confirmed `bg-danger` resolves to DESIGN.md's Danger values, the show/clear condition is unchanged, and the rewritten assertion keeps `ring-glass` and inverts `bg-fill`.

## Verification

**Commands:**
- `npx vitest run src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- expected: all tests pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all tests pass

## Auto Run Result

Status: built

**Summary:** The header bell's update dot is now the app's danger red (`bg-danger`: `#cf2121` light, `#f87171` dark) instead of the fill pink; its size, place, ring and when it shows and clears are unchanged.

**Files changed:**
- `src/components/Navigation/NotificationsBell.tsx` -- dot class `bg-fill` → `bg-danger`
- `src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- the dot test asserts `bg-danger` with the unchanged size, place and ring classes, and that `bg-fill` is gone
- this plan file

**Review findings:** Quick lens, 0 findings: no patches, nothing deferred, nothing rejected.

**Follow-up review recommendation:** false (0 patched entries: high 0, medium 0).

**Verification:**
- `npx vitest run src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- 11 passed
- `npm run typecheck` -- exit 0
- `npm run lint` -- exit 0
- `npm run test:unit` -- 287 files, 5684 tests passed

**Residual risks:** None. The mock-up `ux-live-update-prompt/mockups/key-live-update.html` still draws the dot pink, which the story accepts because DESIGN.md wins over it.
