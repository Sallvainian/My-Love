---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-supabase-functions'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-29'
inputDocuments:
  - .agents/skills/bmod-tea/knowledge/test-quality.md
  - .agents/skills/bmod-tea/knowledge/data-factories.md
  - .agents/skills/bmod-tea/knowledge/test-levels-framework.md
  - .agents/skills/bmod-tea/knowledge/selective-testing.md
  - .agents/skills/bmod-tea/knowledge/test-healing-patterns.md
  - .agents/skills/bmod-tea/knowledge/selector-resilience.md
  - .agents/skills/bmod-tea/knowledge/timing-debugging.md
  - supabase/functions/upload-love-note-image/handler.ts
  - supabase/functions/upload-love-note-image/index.ts
---

# Test Quality Review: supabase/functions

**Quality Score**: 99/100 (A - Excellent)
**Raw Deduction Score**: 100/100
**Score Cap**: 99/100
**Score Override Rule**: Highest severity LOW caps effective score at 99: min(raw deduction score 100, 99) = 99.
**Review Date**: 2026-10-29
**Review Mode**: full-file
**Reviewer**: Sallvain

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Excellent

**Recommendation**: Approve with Comments
**Verdict Rule**: No Critical or High, effective score >= 70, and findings remain => Approve with Comments.

**Context Basis**: pr_diff

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ Rejections assert the mechanism, not only the status: stream `pulls` and `cancels` plus `uploadCalls` separate a header-only refusal from a bounded drain, and `trapUnboundedReads` turns any `arrayBuffer`/`formData`/`text`/`json` call into a failure.

✅ Every step builds its own fake client, whose rate-limit counter mirrors `claim_love_note_upload()`, and the one patched global (`console.error`) is restored in a `finally`, so steps cannot leak state into each other.

✅ The limiter's fail-closed contract is pinned by a parametrized table of malformed RPC replies, a rejected promise and an RPC error, each asserting 500, no body read and nothing stored.

### Advisory Observations

ℹ️ Pin the Deno runtime and the assertion library. CI installs `deno-version: v2.x` (`.github/workflows/test.yml:199`), the test imports `jsr:@std/assert@1` (`handler.test.ts:31`), and the repo has no `deno.json` or import map, so an unchanged commit can resolve a different runtime or assertor on the next run. The exact `pulls`/`cancels` counts (lines 286–287, 304–305, 419–420, 440, 539–540) depend on the runtime's stream scheduling, which makes the runtime pin the one that matters; keep the counts exact, since they are what the file exists to prove.

ℹ️ The step at line 800 runs four request scenarios (missing auth, rejected token, GET, OPTIONS) in sequence, so the first failure hides the other three. A parametrized `t.step` loop, as at lines 342 and 879, would report each separately.

### Summary

The single Edge Function test file is a strong, deterministic and fully isolated suite that drives `handleUpload` directly against an injected fake, with no network, timers or shared state. The only scored findings are two unexplained numeric literals in message assertions, which make a failure harder to read but cannot let a wrong result pass. Two unscored suggestions concern reproducibility across Deno releases and failure localization in one multi-scenario step.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                                       | Notes                                                              |
| ------------------------------------ | --------------- | ---------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                                    | No `ignore`, `only` or skipped steps                               |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                                    | No timers                                                          |
| Determinism (assertions always run)  | ✅ PASS         | 0          | Absolute + Applicability: asserts a time-bounded value      | `Retry-After` comes from `CONFIG`, not the clock; loops are fixed  |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                                    | Per-step fake client; `console.error` restored in `finally`        |
| Fixture Patterns                     | ✅ PASS         | 0          | Applicability: constructs domain payloads                   | Requests, streams and clients built through file-local helpers     |
| Data Factories                       | ✅ PASS         | 0          | Applicability: constructs domain payloads                   | `fakeClient`, `pngBytes`, `countedStream`, `uploadRequest`         |
| Explicit Assertions                  | ✅ PASS         | 0          | Absolute                                                    | Every step asserts values; all async calls awaited                 |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                                    | 922 lines                                                          |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                                | A static read cannot time a run                                    |
| Flakiness Patterns                   | ✅ PASS         | 0          | Absolute + Applicability: asserts a time-bounded value      | No hard waits, conditional assertions or unawaited promises        |

**Total Violations**: 0 Critical, 0 High, 0 Medium, 2 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -0 × 2 = -0
Low Violations:          -2 × 1 = -2

Bonus Points:
  Comprehensive Fixtures: +5
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +10

Raw Deduction Score:     100/100
Score Cap:               99/100 (LOW)
Effective Score:         99/100
Grade:                   A
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Unexplained declared length in the short-body mismatch message

**Severity**: P3 (Low)
**Location**: `supabase/functions/upload-love-note-image/handler.test.ts:456`
**Row**: L6

**Issue**: `assertStringIncludes(body.message, '1048576')` restates the declared `Content-Length` from line 449 (`String(1024 * 1024)`) as a bare literal. The handler's message is `Content-Length declared ${expectedSize} bytes but ${receivedSize} were received` (`handler.ts:337`), and nothing says this number is the declared half rather than the received one.

**Fix**: Name the size once and assert the half it targets:

```ts
const declared = 1024 * 1024;
// ... uploadRequest({ body: stream, contentLength: String(declared) })
assertStringIncludes(body.message, `declared ${declared} bytes`);
```

### 2. Unexplained received length in the long-body mismatch message

**Severity**: P3 (Low)
**Location**: `supabase/functions/upload-love-note-image/handler.test.ts:475`
**Row**: L6

**Issue**: `assertStringIncludes(body.message, '65536')` restates the byte count built at line 465 (`pngBytes(64 * 1024)`) as a bare literal, and does not say it is the received count rather than the declared one.

**Fix**: Name the body size and assert the received half: `const sent = 64 * 1024;` then `assertStringIncludes(body.message, \`but ${sent} were received\`)`.

---

## Decision

**Recommendation**: Approve with Comments

---

## Reviewed Files

- supabase/functions/upload-love-note-image/handler.test.ts

## Review Context

- supabase/functions/upload-love-note-image/handler.ts
- supabase/functions/upload-love-note-image/index.ts
