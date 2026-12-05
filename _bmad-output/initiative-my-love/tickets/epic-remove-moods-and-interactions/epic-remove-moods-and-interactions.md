---
type: epic
title: "Remove Moods and Poke/Kiss/Fart"
parent: initiative-my-love
covers: ["R15", "R16", "R19"]
sources: []
companions: ["_bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md"]
after: []
refined: false
risk: high
---

# Remove Moods and Poke/Kiss/Fart

## Description

Once Daily and the new Partner page have replaced them, the mood system and Poke/Kiss/Fart go entirely: the check-in, Timeline, Calendar, partner mood card and recent moods; the interaction tiles and history; mood realtime; the mood, poke and kiss pushes and Settings switches (R19's removal part; epic 8 adds the new ones); every stored mood and interaction row on the server; and each device's mood and interaction copies, unsent moods included. `moodSyncService` also carries the shared Realtime registry and the partner-linked signal, which keep working (C3). It runs after epics 6 to 9 and 11, which change the same screens, `send-push`, the Settings notifications page and the database types, after epic 13's story 2 (`send-push/payload.ts`), and after epic 14, which leaves the mood Timeline react-window's last user.

## Outcome

The app carries no code or data for features the couple no longer uses. Signal: no mood or interaction row on the hosted database after the deploy.

## Done when

- Production has no mood or Poke/Kiss/Fart screen, push kind or Settings switch.
- The hosted database has no mood or interaction rows or tables after the deploy, hosted-only objects included.
- A device upgraded from the old build keeps no mood or interaction copy, unsent moods included.
- Partner linking still updates the other partner live.
- `tests/unit/stores/signOutClearsAccountState.test.ts` is no longer in `excludeGlobs` in `.tea/enforce-config.json`, and the TEA hook reports no H5 for any file it was split into.
- `supabase/functions/send-push/handler.test.ts` and every file split from it is under 1,000 lines (`wc -l`), and `deno test --no-lock supabase/functions/send-push/` passes.
- Shipped to production through `deploy.yml`.

## Boundaries

- Must not change: the partner-linked signal and the refcounted Realtime registry in `moodSyncService`; sign-out's deletion of every other account copy.

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Requirements
- C3 — parent, section Constraints

## Notes

- Waits on epic 6 because: Daily takes the dock slot Mood held.
- Waits on epic 7 because: the Partner page must stop reading moods and interactions first.
- Waits on epic 8 because: both change `send-push` and the Settings notifications page.
- Waits on epic 9 because: both add migrations and regenerate the database types.
- Waits on epic 11 because: both change `send-push`, the daily push switches and the Settings notifications page.
- Waits on epic 13 because: its story 2 gives every push builder in `send-push/payload.ts` the default sound and leaves the mood, poke and kiss builders this epic deletes as they are.
- Decision: 2026-11-26 (owner) backlog story 6 ("A daily question has one nudge, one 8 PM reminder and the both-answered push") is built before this epic starts: both change `send-push`, the push switches and the Settings notifications page. On 2026-11-26 it became epic 11 (`epic-simpler-daily-pushes-and-nudge`), in this epic's `after`.
- DW-503 (owner, 2026-11-26): the interactions local-copy refresher still runs on every signed-in start (`registerLocalCopy` in `src/stores/slices/interactionsSlice.ts:235`), with no browser coverage since the interaction E2E specs were deleted. The story that deletes it names DW-503 in its verify and declares `closes_deferred: [DW-503]` in its plan.
- DW-548 (owner, 2026-11-26): `push_preferences.daily_question` and `daily_partner_picked` are dropped in this epic's second-step drop migration, with the moods and pokes-and-kisses columns: one migration, one `npm run db:types` and one PUSH-PREF-009 edit (`supabase/tests/database/36_push_preferences.sql`). That story declares `closes_deferred: [DW-548]`. Precondition: epic 11 story 2 has shipped, so neither the app nor `send-push` reads or writes either column, and both installed shells run a bundle from it or later. Before the drop, read the hosted catalog of `push_preferences` for dependents, read-only (AGENTS.md, Known pitfalls).
- Decision (2026-11-06): the story that removes the mood and interaction cases from `tests/unit/stores/signOutClearsAccountState.test.ts` also splits that file by subject, so each file it leaves is under the 1,000-line limit of TEA's write-time hook (rule H5, `.claude/hooks/tea-enforce.cjs`; ledger DW-466). The file is 1,069 lines on main and 1,088 once epic 6's cases land, and removing the mood and interaction cases alone would leave it barely under the limit. That story also removes the file from `excludeGlobs` in `.tea/enforce-config.json`, which excludes it from the hook until the split lands.
- Decision: 2026-12-04 (owner, after the deferred-work round) the story that removes the mood, poke and kiss cases from `supabase/functions/send-push/handler.test.ts` also splits that file by subject, so each file it leaves is under AGENTS.md's 1,000-line limit for a test file (ledger DW-599). The file is 1,628 lines on main (`wc -l` at `3e2c7f1f`); its section for moods, photos, pokes and kisses is lines 430 to 597, photo and shared cases included, and more mood, poke and kiss cases sit outside it (for example lines 1061 to 1070), so even deleting that whole section leaves 1,460 lines, past the limit. TEA's write-time hook does not check this file (`testGlobs` in `.tea/enforce-config.json` name only `tests/` and `src/`), so that story's verify counts the lines of each file it leaves. The split files sit beside `handler.pushedStreak.test.ts` and share `handlerTestKit.ts`. That story declares `closes_deferred: [DW-599]` in its plan.
- Decision: 2026-12-04 (owner) the story that splits `tests/unit/stores/signOutClearsAccountState.test.ts` (Decision 2026-11-06 above) declares `closes_deferred: [DW-603]` in its plan. DW-603 is the ledger's open entry for that file, 1,173 lines on main (`wc -l` at `e3b82a62`); DW-466, which that decision names, is closed.
- Waits on epic 14 because: its story 1 moves Love Notes off react-window, leaving the mood Timeline (`MoodHistoryTimeline.tsx`) its last user.
- Decision: 2026-11-30 (owner) the story that deletes the mood Timeline also uninstalls `react-window` and `react-window-infinite-loader` from `package.json`, once no file imports either (epic 14 leaves both installed).
- Waits on epic 17 because: its story 5 changes `send-push/payload.test.ts`, beside the mood, poke and kiss builder tests this epic deletes.
- Waits on epic 18 because: both add migrations and regenerate the database types, story 18.1's no-push check may land in `tests/api/push-love-note-trigger.spec.ts`, where this epic deletes a mood case, and story 18.2's live edit event may go through the shared Realtime registry this epic removes moods from.
- Waits on epic 19 because: story 19.1 uninstalls react-virtuoso from `package.json` and `package-lock.json`, where this epic uninstalls react-window, and changes the kept Love Notes place (`NoteThreadPlace`) that `tests/unit/stores/signOutClearsAccountState.test.ts` builds, the file this epic splits. Decision: 2026-12-05 (PO) epic 19 is built before this epic.
- Waits on epic 16 because: it changes the sign-out code and log-out tests, start-up and sign-in, the shell's push handling and send-push's both-answered push, which this epic's deletions touch too. Decision: 2026-12-02 (owner, through the coordinator) epic 16 is built before this epic.
