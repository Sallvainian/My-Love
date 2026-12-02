---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-supabase-functions'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-12-02'
inputDocuments:
  - .claude/skills/bmod-tea/knowledge/test-quality.md
  - .claude/skills/bmod-tea/knowledge/data-factories.md
  - .claude/skills/bmod-tea/knowledge/test-levels-framework.md
  - .claude/skills/bmod-tea/knowledge/selective-testing.md
  - .claude/skills/bmod-tea/knowledge/test-healing-patterns.md
  - .claude/skills/bmod-tea/knowledge/timing-debugging.md
  - .claude/skills/bmod-tea/knowledge/maestro-flows.md
  - .claude/skills/bmod-tea/knowledge/mobile-test-strategy.md
  - supabase/functions/_shared/apiKeys.ts
  - supabase/functions/send-push/apns.ts
  - supabase/functions/send-push/handler.ts
  - supabase/functions/send-push/index.ts
  - supabase/functions/send-push/payload.ts
  - supabase/functions/upload-love-note-image/handler.ts
  - supabase/functions/upload-love-note-image/index.ts
---

# Test Quality Review: supabase/functions

**Quality Score**: 72/100 (C - Acceptable)
**Raw Deduction Score**: 72/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 72, 79) = 72.
**Review Date**: 2026-12-02
**Review Mode**: full-file
**Reviewer**: Sallvain

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Acceptable

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (3 High).

**Context Basis**: pr_diff

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ Every test and every step asserts on what the handler returned, and every asynchronous call is awaited.
✅ Time is injected or built from the fixed `NOW` constant; no fixture is derived from the live clock and no test waits on a timer.
✅ No state survives a test: fakes are built fresh per call and every replaced `console` method is restored in a `finally` block.

### Advisory Observations

ℹ️ `supabase/functions/send-push/handler.test.ts` lines 892-904 name the default sound and check it only through the list of keys; the test also asserts a claim count, so it is not scored. Assert `aps.sound` there too.
ℹ️ `supabase/functions/send-push/handler.test.ts` writes the expected response counts `{ sent, recorded, skipped, failed, gone }` out in full 40 times, while the `ZEROS` constant at line 1304 is used only by the daily-kind tests after it. Move `ZEROS` to the top and spread it throughout.
ℹ️ `supabase/functions/upload-love-note-image/handler.test.ts` is 929 lines, 71 under the limit. Its four subject groups (declared length, streaming, format and content, the shared rate limiter) are the split points when the next cases arrive.

### Summary

The Edge Function tests are deterministic and isolated, and none can pass without reaching the code under test. The verdict comes from three high-severity findings: two tests whose names claim a value they never assert, and one test file far past the 1000-line limit. The remaining findings are structure and readability: ungrouped suites, repeated inline literals, one test covering several behaviours, and unnamed numbers. The seven source files beside the tests were read as context.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                              | Notes                                                    |
| ------------------------------------ | --------------- | ---------- | -------------------------------------------------- | -------------------------------------------------------- |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                           | No skipped or focused test                               |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                           | No timers                                                |
| Determinism (assertions always run)  | ✅ PASS         | 0          | Absolute                                           | No assertion is guarded or unreachable                   |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                           | No module-level state written by a test                  |
| Fixture Patterns                     | ⚠️ WARN         | 2          | Applicability: the file constructs domain payloads | Repeated inline payloads in two send-push files          |
| Data Factories                       | ⚠️ WARN         | 2          | Applicability: the file constructs domain payloads | The same two findings                                    |
| Explicit Assertions                  | ❌ FAIL         | 2          | Absolute                                           | Two tests assert key presence only                       |
| Test Length (≤1000 lines)            | ❌ FAIL         | 1          | Absolute                                           | 1792 lines; the others are 100, 147, 316 and 929 lines   |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                       | A static read cannot time a run                          |
| Flakiness Patterns                   | ✅ PASS         | 0          | Absolute                                           | No wall-clock fixture, hard wait or unawaited call       |

**Total Violations**: 0 Critical, 3 High, 7 Medium, 4 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -3 × 5 = -15
Medium Violations:       -7 × 2 = -14
Low Violations:          -4 × 1 = -4

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     72/100
Score Cap:               79/100 (HIGH)
Effective Score:         72/100
Grade:                   C
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. A test named for the default sound never checks the sound

**Severity**: P1 (High)
**Location**: `supabase/functions/send-push/payload.test.ts:60`
**Row**: H10

**Issue**: The test "the payload carries the default sound but no badge or image" (lines 57-62) asserts only which keys the payload has. A love-note payload with any other sound value still passes it, so the claim in its name is unproven by this test.

**Fix**: Add `assertEquals(payload.aps.sound, 'default');` beside the key check, or drop "the default sound" from the name and leave that claim to the tests that assert the value.

---

### 2. The partner-request sound test has the same gap

**Severity**: P1 (High)
**Location**: `supabase/functions/send-push/payload.test.ts:173`
**Row**: H10

**Issue**: The test "the partner request payloads carry the default sound but no badge or image" (lines 170-176) asserts only the key set of the request and accept payloads. Either payload passes with a wrong sound value.

**Fix**: Add `assertEquals(payload.aps.sound, 'default');` inside the loop, or drop "the default sound" from the name.

---

### 3. The send-push handler test file is 1792 lines

**Severity**: P1 (High)
**Location**: `supabase/functions/send-push/handler.test.ts:1`
**Row**: H5

**Issue**: The file is 792 lines past the 1000-line limit, which is also this repository's own rule in `AGENTS.md`. It holds every send-push handler case across seven story sections plus the fake database they share, so a change to one section means reading and re-running all of them.

**Fix**: Split by subject along the section comments the file already has (lines 620, 788, 852, 1037, 1206, 1222, 1302), one `*.test.ts` each beside `handler.ts`. Move the shared ids, row fixtures, `fakeDb`, `request()`, `NOW`/`FRESH`/`STALE`, `TWO_DEVICES` and `KIND_CASES` (lines 25-247 and 1040-1080) into a helper module whose name does not end in `.test.ts`, so `deno test --no-lock supabase/functions/send-push/` still finds every case and does not run the helper.

---

### 4. The API key tests are not grouped

**Severity**: P2 (Medium)
**Location**: `supabase/functions/_shared/apiKeys.test.ts:30`
**Row**: M4

**Issue**: The file's top-level `Deno.test` cases have no parent, so a failure prints under the file path alone, without a subject.

**Fix**: Group the cases under a named parent, as `supabase/functions/upload-love-note-image/handler.test.ts` does: `Deno.test('subject', async (t) => { await t.step('case', ...) })`.

---

### 5. The APNs client tests are not grouped

**Severity**: P2 (Medium)
**Location**: `supabase/functions/send-push/apns.test.ts:25`
**Row**: M4

**Issue**: The file's top-level `Deno.test` cases have no parent, so a failure prints without a subject.

**Fix**: Group the cases by subject under `Deno.test` parents with `t.step` children.

---

### 6. The send-push handler tests are not grouped

**Severity**: P2 (Medium)
**Location**: `supabase/functions/send-push/handler.test.ts:249`
**Row**: M4

**Issue**: Every case in the file is a flat top-level `Deno.test`; the subjects exist only as comment banners, which a failure report does not print.

**Fix**: Turn each banner (lines 620, 788, 852, 1037, 1206, 1222, 1302) into a `Deno.test` parent with `t.step` children, or do it as part of the file split so each new file holds one subject.

---

### 7. The payload tests are not grouped

**Severity**: P2 (Medium)
**Location**: `supabase/functions/send-push/payload.test.ts:26`
**Row**: M4

**Issue**: Every case is a flat top-level `Deno.test`; the banners at lines 64, 145 and 246 name groups that a failure report does not print.

**Fix**: Make each banner a `Deno.test` parent with `t.step` children.

---

### 8. One "bad requests" test covers four unrelated refusals

**Severity**: P2 (Medium)
**Location**: `supabase/functions/send-push/handler.test.ts:348`
**Row**: M3

**Issue**: The test "bad requests: method, body, id, unknown note, database failure" makes separate handler calls for the method guard (405), body and id validation (400), a missing note (404) and a failed database read (500). A failure reports only "bad requests" and stops at the first broken one.

**Fix**: Split into one test per behaviour: a non-POST method is a 405; a body that is not JSON, has no id or a non-uuid id is a 400 (keep the table at lines 354-358); an unknown note is a 404; a failed note read is a 500.

---

### 9. The APNs result and the stale-plus-fresh device pair are retyped inline

**Severity**: P2 (Medium)
**Location**: `supabase/functions/send-push/handler.test.ts:294`
**Row**: M2

**Issue**: The APNs send result `{ ok, status, reason, timestamp }` is written out 18 times, 9 of them the identical success literal, and the `tok-old`/`tok-new` device pair is written identically at lines 544-545, 566-567 and 605-606. A new field on either shape means editing every copy.

**Fix**: Add builders beside `TWO_DEVICES` (line 244): `const APNS_OK = { ok: true, status: 200, reason: null, timestamp: null }`, a `refused(status, reason, timestamp = null)` function for the failures, and `const STALE_AND_FRESH: DeviceRow[]` for the pair.

---

### 10. Incidental note and mood inputs are retyped inline

**Severity**: P2 (Medium)
**Location**: `supabase/functions/send-push/payload.test.ts:53`
**Row**: M2

**Issue**: The note input `{ content: 'Hi', image_url: null }` appears four times and the mood input `{ mood_type: 'happy', mood_types: null }` three times, in tests where those values are not what is asserted.

**Fix**: Name them once at the top (`const plainNote = ...`, `const happyMood = ...`) and use them where the test is about the title, thread or sound; keep inline literals only where the input's values are the case under test (lines 70-97).

---

### 11. The delete cutoff is a bare thirteen-digit number

**Severity**: P3 (Low)
**Location**: `supabase/functions/send-push/handler.test.ts:470`
**Row**: L6

**Issue**: `1800000000000` is the fixed clock `NOW` declared on line 237, but the assertion does not say so; the reader has to match the digits.

**Fix**: Write `assertEquals(deletedGone, [['tok-a', NOW]]);`, as lines 557 and 577 do with `NOW - 30 * DAY_MS`.

---

### 12. The default APNs topic appears unnamed

**Severity**: P3 (Low)
**Location**: `supabase/functions/send-push/apns.test.ts:33`
**Row**: L6

**Issue**: `'dev.sallvain.mylove'` is the topic `apnsConfigFromEnv` falls back to when `APNS_TOPIC` is unset (`DEFAULT_APNS_TOPIC` in `apns.ts`), in a test whose name is about missing keys; nothing says what the literal is.

**Fix**: Add a one-line comment that an unset `APNS_TOPIC` defaults to the app's bundle id, or import `DEFAULT_APNS_TOPIC` and keep the pinned literal beside it.

---

### 13. The declared length in the mismatch message is unnamed

**Severity**: P3 (Low)
**Location**: `supabase/functions/upload-love-note-image/handler.test.ts:456`
**Row**: L6

**Issue**: `'1048576'` is the declared Content-Length from line 449 (`String(1024 * 1024)`); the reader has to do the arithmetic to see which of the two sizes the message is expected to quote.

**Fix**: `const declared = 1024 * 1024;` then `contentLength: String(declared)` and `assertStringIncludes(body.message, String(declared));`.

---

### 14. The received size in the mismatch message is unnamed

**Severity**: P3 (Low)
**Location**: `supabase/functions/upload-love-note-image/handler.test.ts:475`
**Row**: L6

**Issue**: `'65536'` is the number of bytes actually sent (the `64 * 1024` body on line 465), not the declared length; the literal hides that this step checks the received size while its sibling checks the declared one.

**Fix**: `const sent = 64 * 1024;` then `pngBytes(sent)` and `assertStringIncludes(body.message, String(sent));`.

---

## Decision

**Recommendation**: Request Changes

---

## Reviewed Files

- supabase/functions/_shared/apiKeys.test.ts
- supabase/functions/send-push/apns.test.ts
- supabase/functions/send-push/handler.test.ts
- supabase/functions/send-push/payload.test.ts
- supabase/functions/upload-love-note-image/handler.test.ts

## Review Context

- supabase/functions/_shared/apiKeys.ts
- supabase/functions/send-push/apns.ts
- supabase/functions/send-push/handler.ts
- supabase/functions/send-push/index.ts
- supabase/functions/send-push/payload.ts
- supabase/functions/upload-love-note-image/handler.ts
- supabase/functions/upload-love-note-image/index.ts
