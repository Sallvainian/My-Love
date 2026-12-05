---
title: 'Sign-in screen shows its own message for an email with no @'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: 'e17790167c3515769c5e06ce3e684f345c0c014c'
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
closes_deferred: [DW-715]
---

<intent-contract>

## Intent

**Problem:** On the sign-in screen the email box (`src/components/LoginScreen/LoginScreen.tsx:332-344`) is `type="email"` and `required`, so the browser refuses a typed address with no `@` with its own bubble before `handleSubmit`'s check (lines 169-172) can show the app's red "Please enter a valid email address" (trace line AUTH-02). DW-675 (eff89fb4) closed the same gap for the password length (DW-715).

**Approach:** Put `noValidate` on the sign-in `<form>` so the browser never stops the submit and `handleSubmit`'s checks always decide; keep `type="email"` (the phone's email keyboard) and `required`/`aria-required`. Empty fields still cannot submit, because "Sign in" stays disabled until both boxes hold text (line 371), and a disabled default button blocks Enter's implicit submit too; update the comment at lines 167-168 to say so. Add a Playwright test in `tests/e2e/auth/login.spec.ts`, beside the DW-675 one and in its shape: at 390×844, type `person.example.com` key by key, click Sign in, the red box shows exactly "Please enter a valid email address", a screenshot is saved and opened, and no `/auth/v1/token` request was sent. Add the matching unit test in `LoginScreen.messages.test.tsx` if jsdom's own form validation makes it fail with the change reverted; otherwise leave the unit suite alone.

**Acceptance:**
- WHEN a person types an email with no `@` and a 6+ character password and presses Sign in, the screen shall show the red box with "Please enter a valid email address" and send no sign-in request.
- WHEN `noValidate` is removed, the new Playwright test shall fail.
- The rest of `tests/e2e/auth/login.spec.ts` and the LoginScreen unit tests shall still pass.

</intent-contract>

## Implementation Notes

Oneshot: one form attribute, one comment and one or two tests, well under 100 lines.

- `src/components/LoginScreen/LoginScreen.tsx`: `noValidate` on the sign-in form; the comment above the checks now says the browser never stops a submit first and that the disabled button keeps empty fields (and Enter) out. `type="email"`, `required` and `aria-required` stay.
- `tests/e2e/auth/login.spec.ts`: new P1 test beside the DW-675 one, same shape: 390x844, `person.example.com` typed key by key, the red box reads exactly "Please enter a valid email address", screenshot `email-without-at-message.png`, no `/auth/v1/token` request, Sign in back and enabled.
- `src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx`: matching unit test. jsdom applies the email field's format check on a clicked submit, so this test fails with `noValidate` removed (seen: 1 failed), and is kept.
- Revert check: with `noValidate` removed the new Playwright test failed (`login-error` never appeared, 15.8 s); restored, it passed.
- Screenshot opened: `test-results/auth-login-Login-Flow-P1-s-8af95-il-with-no-and-send-nothing-chromium/email-without-at-message.png` (390x844, light): the red box with the sentence sits at the top of the card above Email, both fields have the red ring, as the existing validation state. No colours changed, so no dark-mode shot. Only the `chromium` project exists in `playwright.config.ts`.

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 1, false 1, maybe-false 0
- findings:
  - `[false]` `[reject]` The plan's Verification section does not name the screenshot (AGENTS.md screenshot rule) — names no defect in the code, and the plan rules forbid editing the plan for it; the screenshot is named and described under Implementation Notes and in the Auto Run Result's verification, which is the plan's record of verification.
  - `[low]` `[patch]` The header comment of `LoginScreen.messages.test.tsx` still listed only the DW-675 message as the screen's own — fixed: the header now also names the invalid-email message and the form's `noValidate` (DW-715).

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npx vitest run src/components/LoginScreen` -- expected: all pass
- `npx playwright test tests/e2e/auth/login.spec.ts` -- expected: all pass, with `supabase start` running
- Revert `noValidate` once and rerun the new test -- expected: it fails

## Auto Run Result

Status: built

**Summary:** The sign-in form now carries `noValidate`, so a typed email with no @ reaches the screen's own check and shows the red "Please enter a valid email address" instead of the browser's bubble (DW-715, trace line AUTH-02). `type="email"` stays for the phone's email keyboard; empty fields still cannot submit because Sign in stays disabled until both are filled.

**Files changed:**
- `src/components/LoginScreen/LoginScreen.tsx` -- `noValidate` on the form; comment above the checks updated.
- `tests/e2e/auth/login.spec.ts` -- new P1 Playwright test: typed `person.example.com` shows the app's sentence, sends no sign-in request, saves a screenshot.
- `src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx` -- matching unit test; header comment names DW-715.

**Review:** quick lens, 2 findings: 1 patch applied (stale test-file header, low), 0 deferred, 1 rejected (plan Verification section not naming the screenshot: no code defect, plan edits forbidden, screenshot named here and in Implementation Notes).

**Follow-up review recommended:** false (patched: high 0, medium 0, low 1).

**Verification:**
- `npm run typecheck` -- exit 0.
- `npm run lint` -- exit 0, no findings.
- `npx vitest run src/components/LoginScreen` -- 32 passed.
- `npx playwright test tests/e2e/auth/login.spec.ts --project=chromium` -- 6 passed, row audit clean.
- Revert check: without `noValidate` the new Playwright test failed (`login-error` never appeared) and the new unit test failed; restored, both pass.
- Screenshot opened: `email-without-at-message.png` from the new test's output folder (390x844, light): red box with "Please enter a valid email address" at the top of the card, both fields ringed red. No colours changed, so no dark shot.

**Residual risks:** none.
