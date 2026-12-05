---
title: 'Live updates check the updater plugin is installed before calling it'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: 'c395a6b320da432a84cc2640ab2743fa1623ba1c'
route: oneshot
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
closes_deferred: [DW-722]
---

<intent-contract>

## Intent

**Problem:** `startNativeUpdates` in `src/services/nativeUpdates.ts` checks only `Capacitor.isNativePlatform()` before loading `@capgo/capacitor-updater` and calling `notifyAppReady`, `list`, `download`, `next` and `reload`. AGENTS.md (the iOS shell paragraph under Maintained by hand) requires `Capacitor.isPluginAvailable()` too, because an older installed shell may lack a plugin; every other plugin caller checks both (DW-722).

**Approach:** Return early from `startNativeUpdates` unless `Capacitor.isPluginAvailable('CapacitorUpdater')` is also true, so a shell without the updater never loads it or calls it, and no update check runs. Add a unit test that, with the plugin unavailable on a native platform, the updater is never loaded and no updater call or `latest.json` request is made; it fails with the guard reverted.

</intent-contract>

## Tasks & Acceptance

- `src/services/nativeUpdates.ts` -- extend the line-144 guard to `!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('CapacitorUpdater')`, and say so in the header comment -- the plugin's native `jsName` is `CapacitorUpdater` (`node_modules/@capgo/capacitor-updater/ios/Sources/CapacitorUpdaterPlugin/CapacitorUpdaterPlugin.swift:39`) and `registerPlugin('CapacitorUpdater', …)` in its JS. `runCheck` and `applyUpdate` are reachable only after this guard (`checkForNativeUpdate` has no caller in `src/` outside this file; `applyUpdate` needs status `ready`, which only a check sets), so one guard covers every call.
- `tests/unit/services/nativeUpdates.test.ts` -- add `isPluginAvailable` to the `@capacitor/core` mock (true by default in `beforeEach`), assert existing tests ask for `'CapacitorUpdater'`, and add a test: native platform, plugin unavailable → `loadUpdater`, `notifyAppReady`, `list`, `download`, `next` and `fetch` never called, and status stays `idle`.
- `tests/support/helpers/fake-shell.ts` -- the fake shell gives `CapacitorUpdater` no plugin header, so after the guard the app makes no `latest.json` request there; drop the now-unreachable `latest.json` route and correct the header comment that says the check is answered with an empty file.

**Acceptance Criteria:**
- WHEN the app starts in a native shell whose updater plugin is not available, the system shall not load the updater, call any updater method, or request `latest.json`.
- WHEN the app starts in a native shell with the updater plugin, the system shall behave as before (every existing `nativeUpdates` test passes unchanged in what it checks).
- WHEN the guard is reverted, the new unit test shall fail.

## Implementation Notes

Oneshot: one guard line, a header-comment line, one unit test and a stale fake-shell route; about 30 lines.

- `src/services/nativeUpdates.ts`: guard is `!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('CapacitorUpdater')`, checked before the updater is imported. Capacitor's `isPluginAvailable` (`node_modules/@capacitor/core/dist/index.js:49`) answers from a JS implementation registered for the current platform or the native plugin header; the check runs before the import, so on the shell only the native header (`jsName = "CapacitorUpdater"`, bundled through `ios/App/CapApp-SPM/Package.swift:18`) makes it true.
- `tests/unit/services/nativeUpdates.test.ts`: mock gains `isPluginAvailable` (true by default); new test "does nothing in a shell installed without the updater plugin"; the "confirms the running bundle" test also asserts the plugin name asked for. With the guard reverted both fail (2 failed, 23 passed); restored, 25 pass.
- `tests/support/helpers/fake-shell.ts`: removed the `**/updates/latest.json` route and corrected the header comment; the fake shell gives `CapacitorUpdater` no header, so the check no longer runs there. Both fake-shell specs pass (9 tests).

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 0 findings — high 0, medium 0, low 0, false 0, maybe-false 0
- findings: none. The Quick lens checked the plugin name against the native `jsName` and the JS `registerPlugin`, that one guard covers `checkForNativeUpdate` and `applyUpdate`, that the new test fails with the guard reverted, and that neither fake-shell spec depends on the removed `latest.json` route.

## Verification

**Commands:**
- `npx vitest run tests/unit/services/nativeUpdates.test.ts` -- expected: all pass; the new test fails with the guard reverted.
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/daily/streak-pushed.spec.ts tests/e2e/daily/daily-streak-up-waits.spec.ts` -- expected: pass (the two fake-shell specs, with the route removed).

## Auto Run Result

Status: built

**Summary:** `startNativeUpdates` now returns before loading `@capgo/capacitor-updater` unless `Capacitor.isPluginAvailable('CapacitorUpdater')` is true as well as `Capacitor.isNativePlatform()`, so an installed shell without the updater makes no updater call and no `latest.json` request (DW-722).

**Files changed:**
- `src/services/nativeUpdates.ts` -- plugin check added to the start guard; header comment says so.
- `tests/unit/services/nativeUpdates.test.ts` -- `isPluginAvailable` mocked (true by default); new test for a shell without the plugin; the "confirms the running bundle" test also checks the plugin name asked for.
- `tests/support/helpers/fake-shell.ts` -- removed the unreachable `latest.json` route and corrected the comment about it.

**Review findings:** Quick lens, 0 findings: 0 patches, 0 deferred, 0 rejected.

**Follow-up review recommended:** false (0 patched entries: high 0, medium 0, low 0).

**Verification:**
- `npx vitest run tests/unit/services/nativeUpdates.test.ts` -- 25 passed; with the guard reverted, 2 failed (the new test and the plugin-name assertion), 23 passed.
- `npm run typecheck` -- exit 0.
- `npm run lint` -- exit 0.
- `npm run test:unit` -- 368 files, 6,959 tests passed.
- `npx playwright test tests/e2e/daily/streak-pushed.spec.ts tests/e2e/daily/daily-streak-up-waits.spec.ts` -- 9 passed, row audit clean.

**Residual risks:** none named. The plugin name was checked against the plugin's source, not on a device; a wrong name would stop live updates in installed shells, which is why risk is medium.
