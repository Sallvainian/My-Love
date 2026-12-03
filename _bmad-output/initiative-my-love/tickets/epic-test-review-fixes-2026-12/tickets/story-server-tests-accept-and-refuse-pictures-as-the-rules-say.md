---
id: 12
type: story
title: "Server tests accept and refuse pictures as the rules say"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-21, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: []
refined: true
hitl: false
risk: low
---

# Server tests accept and refuse pictures as the rules say

## Description

Every accepted love-note picture in the tests is a PNG, no test tries to edit a note or reach a picture as the wrong person, and the Photos bucket's size cap, folders and types are untested. This story runs each rule on the local server.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-21 — NOTES-14, three more formats:** The upload function's tests shall send JPEG, WebP and GIF contents and assert each is stored with its own content type.
- **E17-REQ-21 — NOTES-15, note edit refused:** A server test shall assert that the sender's and the recipient's attempts to change a stored note change no row.
- **E17-REQ-21 — NOTES-15, picture read:** A server test shall assert that a note picture is served to the partner and refused to a third account.
- **E17-REQ-21 — NOTES-15, picture delete:** A server test shall assert that the partner's delete leaves a note picture in place and the uploader's delete removes it.
- **E17-REQ-21 — PHOTO-10, 10 MB cap:** A server test shall assert that the photos bucket refuses a file over 10 MB.
- **E17-REQ-21 — PHOTO-10, another person's folder:** A server test shall assert that an upload into, a third account's read of, and a delete from another person's photo folder are refused.
- **E17-REQ-21 — PHOTO-10, WebP and PNG:** A server test shall assert that the photos bucket accepts a WebP and a PNG upload and refuses a GIF.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not change: any migration or the upload function; a break made for a proof is temporary and never committed.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| NOTES-14, INV-7 | The function's recognition of each format removed in turn | Its test fails | Deno test of the upload function; break once, see red; restore, see green; both runs in the plan |
| NOTES-15, INV-7 | On the local stack only: an update rule added to notes; the picture read rule widened; the picture delete rule widened | Its 3 tests fail, each on its own break | Database test (`supabase/tests/database`) or an `api` spec; break once, see red; restore, see green; both runs in the plan |
| PHOTO-10, INV-7 | On the local stack only: the bucket's size cap raised; the folder rule loosened; the bucket's type list changed | Its 3 tests fail, each on its own break | Database test (`supabase/tests/database`) or an `api` spec; break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 7 Missing lines with its test and its red and green runs.

```bash
deno test --no-lock supabase/functions/upload-love-note-image/
supabase test db
npx playwright test tests/api --project=api   # only the specs the story changes
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (NOTES-14, NOTES-15, PHOTO-10)
- rule — AGENTS.md, section Known pitfalls
- rule — AGENTS.md, section Running and verifying (a spec that calls an Edge Function belongs in the `api` project)

## Notes

- Decision: 2026-12-03 (PO) risk low: new tests on the local server; no migration.
- `supabase/functions/upload-love-note-image/handler.test.ts` is 929 lines; the three formats go in a new test file if they would take it past 1,000 (INV-6).
- PHOTO-10's folder test also shows the partner's read served and the partner's delete refused, beside the refusals its clause names.
- Epic 18's story 1 lets a sender edit a note's words and waits on this story: it rewrites the sender half of NOTES-15's edit test.
