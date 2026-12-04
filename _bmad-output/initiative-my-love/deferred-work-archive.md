### DW-1: Calendar vs Timeline date grouping mismatch (UTC vs local)

origin: migrated from legacy ledger ("From: Mood Tracker State Issues (2026-03-20)"), 2026-08-17
location: mood Calendar and Timeline views
reason: The Calendar and Timeline groupings disagreed about which day a mood belongs to because one grouped by UTC date and the other by local date, so the same mood could appear on different days in the two views.
status: done 2026-03-20
archived: 2026-09-25
resolution: Picked up in A+B patch

### DW-2: Stale visit events on Home dashboard

origin: migrated from legacy ledger ("From: Mood Tracker State Issues (2026-03-20)"), 2026-08-17
location: Home dashboard event cards
reason: The Home dashboard showed visit events that had already passed, because the event cards were hardcoded and had no expiry; the fix was folded into the dynamic events feature rather than patched in place.
status: done 2026-03-20
archived: 2026-09-25
resolution: Superseded by dynamic events feature (Goal C), tracked as DW-3

### DW-3: Dynamic events system

origin: migrated from legacy ledger ("From: A+B Patch (2026-03-20)"), 2026-08-17
location: Home dashboard event cards
reason: Replace hardcoded home dashboard event cards with user-managed events: new Supabase table, CRUD UI for adding, editing and deleting events, and dynamic timer cards that auto-hide once the event has passed. Full feature build spanning DB migration, service, store slice and UI components, so it was deferred as its own piece of work rather than done inside the A+B patch.
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: All five spec-dynamic-events stories are status: 'done' and the feature merged as PR #268 (a375671): supabase/migrations/20260818000002_create_events_table.sql creates public.events with RLS via get_my_partner_id(), src/types/database.types.ts:55 carries the events row type, src/services/eventsService.ts and src/stores/slices/eventsSlice.ts ship the service and slice (composed at src/stores/useAppStore.ts:7), src/components/Settings/EventsSettings.tsx is the CRUD UI rendered at src/components/Settings/Settings.tsx:161, src/App.tsx:609 filters to non-passed events and :680 maps them as store-driven cards, and `visits` no longer appears anywhere in src/config/relationshipDates.ts.
decision: 2026-08-17 Couple-shared Supabase events table — Build user-managed events backed by Supabase so both partners see the same events. Add a migration creating an `events` table (owner user id, couple/partner visibility, label, event timestamp, optional description, icon kind, created/updated timestamps) with RLS policies matching the pattern used by the existing mood and photo tables, regenerate src/types/database.types.ts, add an events service alongside src/services/, add an `eventsSlice` to src/stores/slices/ and compose it into src/stores/useAppStore.ts, and add a Settings CRUD UI modelled on src/components/Settings/AnniversarySettings.tsx. Then replace the hardcoded `RELATIONSHIP_DATES.visits` render at src/App.tsx:547-555 with store-driven cards, and auto-hide events once they have passed instead of showing "Event passed" (src/components/RelationshipTimers/EventCountdown.tsx:158). Keep the existing birthday and wedding cards working; migrate the two literal visits in src/config/relationshipDates.ts:48-61 as seed data rather than deleting user-visible cards outright. This is the largest of the three options and should be sequenced migration + service + slice first, UI second, if it does not fit one session.

### DW-4: CI never applies migrations to production

origin: migrated from legacy ledger ("From: Mood Duplicate Entries (2026-07-26)"), 2026-07-26
location: .github/workflows/supabase-migrations.yml
source_spec: _bmad-output/implementation-artifacts/spec-mood-duplicate-log-entries.md
reason: Migrations are never applied to production by CI — `.github/workflows/supabase-migrations.yml` only validates them against a throwaway local Supabase, so any schema change the app depends on must be applied by hand or the deployed frontend breaks against an unmigrated database.
status: done 2026-08-17
archived: 2026-09-25
resolution: already resolved: .github/workflows/deploy.yml:23 adds a `migrate:` job (environment: production) that runs `supabase link --project-ref` (:40) and `supabase db push` (:61) on push to main (:4-5), with `build` gated behind `needs: migrate` (:64) — added by commit 67f73791 "ci: apply Supabase migrations before deploying the frontend" (2026-07-26); supabase-migrations.yml is still PR-only validation, but it is no longer the only path to production.

The workflow is named "Supabase Migration Validation"; its steps are checkout, Setup
Supabase CLI, Start Supabase local, Apply migrations, Validate RLS policies, Check for
security advisories, Stop Supabase, Migration Summary. There is no `supabase link` and no
`supabase db push`, and it triggers only on `pull_request` (paths `supabase/migrations/**`,
`supabase/config.toml`) and `workflow_dispatch` — never on push to main. Confirmed impact:
with the frontend's `on_conflict=user_id,created_at` upsert, a production database lacking
`moods_user_id_created_at_key` rejects every insert with `ERROR: there is no unique or
exclusion constraint matching the ON CONFLICT specification` (reproduced against the local
database by dropping the constraint). Pre-existing condition, not caused by the mood
duplicate-entries story; the constraint was applied to production manually to unblock it.

### DW-5: Pending moods are not scoped to the signed-in user

origin: migrated from legacy ledger ("From: Mood Stale Sync Discards Edit (2026-07-26)"), 2026-07-26
location: src/sw.ts
source_spec: _bmad-output/implementation-artifacts/spec-mood-stale-sync-discards-edit.md
reason: Pending moods are not scoped to the signed-in user, so after a sign-out/sign-in on a shared device the service worker uploads the previous user's unsynced moods into the new user's account.
status: done 2026-08-17
archived: 2026-09-25
resolution: already resolved: src/sw-db.ts:62 `export async function getPendingMoods(userId: string)` filters at :66 `return allMoods.filter((mood) => !mood.synced && mood.userId === userId);` and src/sw.ts:232 calls `getPendingMoods(authToken.userId)` — commit 1b37a76c scoped the worker's read, ebaf370e (2026-08-03) made the param required (closing the omit-to-read-everyone trapdoor) and reset syncStatus on sign-out; regression tests at tests/unit/services/swDbScoping.test.ts:77 "returns only the named user's unsynced rows" and :122 "fails closed rather than open when the owner is missing".

`src/sw.ts` builds its request as `moodSyncPayload(mood, authToken.userId)` — the owner comes
from the stored auth token, not from `mood.userId`. `src/api/auth/actionService.ts` clears the
auth token on sign-out but nothing clears the `moods` object store, and `getPendingMoods()`
(`src/sw-db.ts`) filters only on `!mood.synced`, never on user. So user A's pending mood text
and note are written under user B's `user_id`, and B's partner sees them. Change detection
cannot catch it: `moodSyncFingerprint` deliberately excludes `user_id`
(`src/services/moodSyncPayload.ts`), so the record fingerprints as unchanged and is flagged
clean. Pre-existing — the SW read `authToken.userId` before that story too; the story only
moved the payload construction into a shared module. Likely fix: skip records whose
`mood.userId` does not match the token's user, and clear or reassign the store on sign-out.

### DW-6: updateMood's split-transaction read/write can clobber a freshly synced supabaseId

origin: migrated from legacy ledger ("From: Mood Stale Sync Discards Edit (2026-07-26)"), 2026-07-26
location: src/services/BaseIndexedDBService.ts:181
source_spec: _bmad-output/implementation-artifacts/spec-mood-stale-sync-discards-edit.md
reason: `moodService.updateMood` still reads and writes across two IndexedDB transactions, so a UI edit landing mid-sync can overwrite the `supabaseId` that `markAsSynced` just recorded.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: the two-transaction shape in BaseIndexedDBService.update is still there, but the only consequence is a dropped local supabaseId that moodApi.create's upsert on (user_id, created_at) (src/api/moodApi.ts:83) silently re-resolves to the same row on the next pass — nothing either person can see or lose.

`markAsSynced` is now a single `readwrite` transaction, but `updateMood` still calls
`super.update`, which is `db.get` at `src/services/BaseIndexedDBService.ts:181` and `db.put` at
`:188` with an `await` between them. If `markAsSynced` commits in that gap, `updateMood` writes
back `{...staleItem, ...updates}` carrying the pre-sync `supabaseId: undefined`, discarding the
server id. The sync lock does not cover this — it serialises sync *batches*, not a plain UI
edit against the service worker's batch. Consequence is a lost server id, not lost data or a
duplicate row: the next pass takes the upsert path and `(user_id, created_at)` resolves it to
the same row. Fix would be giving `updateMood` the same single-transaction shape.

### DW-7: handleNetworkError promises "Your changes will be synced when you're back online", which is false for events — there is no offline queue, IndexedDB mirror or retry.
origin: spec-deferred 67d2bdb34631
location: src/api/errorHandlers.ts:94
source_spec: `2-events-service-and-store-slice.md`
severity: medium
reason: src/api/errorHandlers.ts:94-95 composes that sentence for every offline throw. Pre-existing and repo-wide, not caused by this story: interactionService.ts:111 emits the same text for partner interactions, which are equally Supabase-only (AGENTS.md:65). eventsService's module header already routes EventWriteError around the helper for exactly this reason; the offline guards still use it because the story's Boundaries mandate moodApi's idiom verbatim.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-offline-message-honesty
resolution-undo: 5c46b35490321cbf6fdd6bc5255a477608d829bd27ecbf075ab278ce08b5c8f2 2026-08-19 7374617475733a206f70656e

### DW-8: A CHECK-constraint violation (23514) is unmapped, so an over-length label or description reaches the user as raw Postgres constraint text.
origin: spec-deferred d44dacbe0efd
location: src/api/errorHandlers.ts:62
source_spec: `2-events-service-and-store-slice.md`
severity: medium
reason: The errorMessages map in src/api/errorHandlers.ts:62-70 covers 23505, 23503, 23502, 42501, 42P01, PGRST116 and PGRST301 — no 23514 — so the fallback `Database error: ${error.message}` applies. The table enforces char_length(label) <= 100 and char_length(description) <= 500, and nothing rejects a blank label (char_length('') = 0 passes). Input validation belongs to story 5's form; story 1's triage log already carried the blank-label observation forward to that story.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-check-constraint-error-mapping
resolution-undo: cb693b6131bc19853836c66541daaed38f371857c1a417872aed38cbb28440ec 2026-08-19 7374617475733a206f70656e

### DW-9: eventsService.getEvents applies no limit or pagination.
origin: spec-deferred 25448caba914
location: src/services/eventsService.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: integration-points.md section 1 names photoService.getPhotos(limit = 50, offset = 0) as the signature shape to mirror, and moodApi caps its reads. The read grows with the couple's whole event history. Harmless at a couple's scale today, and a limit would interact with the soonest-first ordering.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-read-cap-and-pagination
resolution-undo: 529326357e46ff317c67b4b965b0aadeeac222881428309d7abbd8fad3749743 2026-08-19 7374617475733a206f70656e

### DW-10: Two events on the same date have no deterministic order.
origin: spec-deferred 3c6d3601f0c8
location: src/services/eventsService.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: The read orders on event_date alone, and Postgres leaves ties unspecified, so same-day cards can swap position between reloads. A secondary key such as created_at would fix it.
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: src/services/eventsService.ts:261 adds `.order('created_at', { ascending: true })` after the event_date order, with the comment at :258-260 naming DW-10 by id — commit 44188ba 'fix(events): pin same-day event order with a created_at tiebreak'; src/stores/slices/eventsSlice.ts:69 mirrors the same tiebreak client-side so a write holds the server's position.

### DW-11: Overlapping loadEvents calls are last-writer-wins; the guard compares userId only.
origin: spec-deferred 27d87ebc0b13
location: src/stores/slices/eventsSlice.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: The identity guard catches an account switch but not two in-flight loads for the same account, where an older response can overwrite a newer list. No caller triggers this yet — nothing mounts loadEvents until story 3 — so the state is currently unreachable.
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: src/stores/slices/eventsSlice.ts:87 declares a module-scoped monotonic `latestLoadId`, :112 captures `const loadId = ++latestLoadId` per call, and both the success path :125 and the error path :134 bail with `if (loadId !== latestLoadId) return;` — so a superseded same-user load abandons its own resolution. Commit 0417813 'fix(events): abandon a stale same-user load instead of racing the newer one'.

### DW-12: A double-submitted addEvent creates two rows.
origin: spec-deferred 3ef25a69c45f
location: src/stores/slices/eventsSlice.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: Deliberate at the data layer: public.events carries no idempotency_key column and no UNIQUE constraint, so AGENTS.md:59's retryable-INSERT rule has nothing to key on and the story forbids automatic retry. Guarding a double submit is story 5's form (disable the button while the write is open).
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: The events form's submit button carries `disabled={isSaving}` at src/components/Settings/EventsSettings.tsx:812 (data-testid `events-form-submit` at :813) — the exact guard this entry assigned to story 5's form — added by commit dab5142 'feat(settings): manage events from Settings'; Cancel is disabled the same way at :803.

### DW-13: EventWriteError is unexported and EventWriteResult carries no machine-readable code, so callers must string-match English prose to tell "not yours" from a transport failure.
origin: spec-deferred 87c45d388242
location: src/services/eventsService.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: Story 5's UI needs different affordances for the two outcomes (refresh the list vs retry the write). The shape mirrors photosSlice's PhotoUploadResult, which has the same limitation, so changing it is a cross-slice decision.
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-write-error-codes
resolution-undo: a56e133f78fb9ed825473b5a7526f95d98b1b0ae337b60eaae078e8a484b671c 2026-08-20 7374617475733a206f70656e
decision: 2026-08-19 Add a code to events only — Export EventWriteError from src/services/eventsService.ts and widen EventWriteResult in src/stores/slices/eventsSlice.ts to carry a machine-readable discriminant — at minimum separating 'not yours / not found' from 'offline' from 'transport failure' — then switch src/components/Settings/EventsSettings.tsx off prose matching onto that code, choosing refresh-the-list versus retry-the-write affordances from it. Leave photosSlice's PhotoUploadResult exactly as it is and record in the eventsSlice module header that the two shapes now diverge deliberately, so a future reader does not 'restore' the symmetry.

### DW-14: A persisted blob that already contained an events key would be rehydrated; only moods is stripped on read.
origin: spec-deferred 09851f20d430
location: src/stores/useAppStore.ts:120
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: useAppStore.ts:111 records that partialize "stops NEW writes, but it does not govern reads", which is why the adapter deletes data.state.moods at :120-123. Verified by writing the assertion: it fails today. Not fixed here because the state is unreachable — no build has ever written events to localStorage, so unlike moods there is no installed base of bad blobs. It would become real only if a later story added events to partialize and then removed it again.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-persisted-events-key-strip
resolution-undo: ddb7df62ab97dd5914d84da1658d2bfa011c9cce356a202cdd1b9be1033c6c85 2026-08-19 7374617475733a206f70656e

### DW-15: A row with an unparseable event_date is silently dropped from the list with only a console.error; nothing surfaces to eventsError or any user-visible state.
origin: spec-deferred 27703d86d257
location: src/services/eventsService.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: toCoupleEvent (src/services/eventsService.ts) logs '[EventsService] Skipping event with unreadable event_date' and returns null on an unparseable date, and getEvents filters those nulls out with no further signal. Verified unreachable via any app-originated write today: createEvent and updateEvent both call parseEventDate on the input and throw EventWriteError before issuing any request, so only a direct SQL write (e.g. a literal 'infinity', which a Postgres date column accepts) could produce such a row.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: unreachable — createEvent (eventsService.ts:311) and updateEvent (:387) both reject an unparseable date before any write, so only direct SQL could create the row this branch drops.

### DW-16: A CHECK-constraint violation (23514) — including a blank or over-length label/description — is unmapped, so it reaches the user as raw Postgres text.
origin: spec-deferred f5a93068dc47
location: src/api/errorHandlers.ts:62
source_spec: `2-events-service-and-store-slice.md`
severity: medium
reason: Re-surfaced by this review pass's edge-case and blind-hunter layers; re-verified unchanged since the prior pass. The errorMessages map in src/api/errorHandlers.ts has no entry for 23514, so the generic 'Database error: ${message}' fallback applies. The table enforces char_length(label) <= 100 and char_length(description) <= 500, and nothing client-side rejects a blank label. Input validation is assigned to story 5's form.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-check-constraint-error-mapping
resolution-undo: cb693b6131bc19853836c66541daaed38f371857c1a417872aed38cbb28440ec 2026-08-19 7374617475733a206f70656e

### DW-17: Overlapping loadEvents calls are last-writer-wins; the identity guard compares userId only.
origin: spec-deferred d1a10b88a17a
location: src/stores/slices/eventsSlice.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: Re-surfaced by this review pass; re-verified unchanged since the prior pass. Two in-flight loads for the same account are not distinguished by the guard, so an older response can overwrite a newer list. No caller triggers this yet — nothing mounts loadEvents until story 3.
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: Verbatim re-file of DW-11 and fixed by the same change: src/stores/slices/eventsSlice.ts:87 declares the monotonic `latestLoadId`, :112 captures it per call, and :125 and :134 abandon a superseded same-user load's resolution. Commit 0417813 'fix(events): abandon a stale same-user load instead of racing the newer one'.

### DW-18: handleNetworkError's offline message promises a sync that cannot happen for events.
origin: spec-deferred a118de54f9a8
location: src/api/errorHandlers.ts:94
source_spec: `2-events-service-and-store-slice.md`
severity: medium
reason: Re-surfaced by this review pass; re-verified unchanged since the prior pass. src/api/errorHandlers.ts composes "Your changes will be synced when you're back online" for every offline throw; events have no offline queue, IndexedDB mirror or retry. Pre-existing and repo-wide (interactionService.ts emits the same text for partner interactions).
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-offline-message-honesty
resolution-undo: 5c46b35490321cbf6fdd6bc5255a477608d829bd27ecbf075ab278ce08b5c8f2 2026-08-19 7374617475733a206f70656e

### DW-19: EventWriteError is unexported and EventWriteResult carries no machine-readable code, so callers must string-match English prose to distinguish outcomes.
origin: spec-deferred 5652fe1c2471
location: src/services/eventsService.ts
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: Re-surfaced by this review pass; re-verified unchanged since the prior pass. Story 5's UI will need different affordances for different failure kinds (refresh vs retry); the shape mirrors PhotoUploadResult's same limitation.
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-write-error-codes
resolution-undo: a56e133f78fb9ed825473b5a7526f95d98b1b0ae337b60eaae078e8a484b671c 2026-08-20 7374617475733a206f70656e

### DW-20: Persistence omission from partialize only prevents new writes; a pre-existing persisted blob with an events key would still rehydrate.
origin: spec-deferred 0f9e6e1214d8
location: src/stores/useAppStore.ts:120
source_spec: `2-events-service-and-store-slice.md`
severity: low
reason: Re-surfaced by this review pass; re-verified unchanged since the prior pass. useAppStore.ts records that partialize "stops NEW writes, but it does not govern reads", which is why moods is stripped on read but events is not. Unreachable today since no build has ever written events to localStorage.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-persisted-events-key-strip
resolution-undo: ddb7df62ab97dd5914d84da1658d2bfa011c9cce356a202cdd1b9be1033c6c85 2026-08-19 7374617475733a206f70656e

### DW-21: Overlapping loadEvents() calls from rapid Home revisits have no in-flight/sequence guard, so an out-of-order response could show stale data for a moment.
origin: spec-deferred 5c30b7108a47
location: src/stores/slices/eventsSlice.ts:84-110
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
reason: eventsSlice.ts:84-110 (story 2, unchanged by this story) sets `events` unconditionally on success with no request-ordering check. Story 2's own deferred list already flagged this exact race as low severity and "unreachable... until story 3" — story 3's new useEffect in App.tsx is what makes it reachable for the first time, by calling loadEvents() on every return to Home. Fixing it means touching eventsSlice.ts, which is outside this story's Code Map/Tasks.
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: Story 3's Home effect (src/App.tsx:432 `void loadEvents()`) is the caller this entry said would make the race reachable, and the race is now guarded: src/stores/slices/eventsSlice.ts:87/:112/:125/:134 carry the monotonic `latestLoadId` so an out-of-order response is discarded rather than painted (commit 0417813). Story 5's spec cites the same fix at 5-manage-events-in-settings.md:144 — 'eventsSlice.ts:87,112,125 carries a monotonic latestLoadId so a superseded load abandons its own resolution'.

### DW-22: No cap or pagination on the events rendered on Home; the right-hand grid column grows unbounded against the fixed 2-card birthdays column.
origin: spec-deferred b8c2e0998b06
location: src/App.tsx (upcomingEvents.map)
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
reason: Extends story 2's own already-deferred "eventsService.getEvents applies no limit or pagination" item to the render layer. The codebase has a precedent for capping a similar list (`CountdownTimer anniversaries={...} maxDisplay={3}`, cited in integration-points.md:117), not applied here. Harmless at a couple's scale today.
status: done 2026-08-19
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-read-cap-and-pagination
resolution-undo: 529326357e46ff317c67b4b965b0aadeeac222881428309d7abbd8fad3749743 2026-08-19 7374617475733a206f70656e

### DW-23: EventCountdown's data-testid is derived from label text with no uniqueness guarantee, so a future user-created event labeled "Wedding" would collide with the fixed Wedding card's testid.
origin: spec-deferred 17f1ada12518
location: src/components/RelationshipTimers/EventCountdown.tsx
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
reason: EventCountdown.tsx's `data-testid={"event-countdown-" + label.toLowerCase().replace(/\s+/g,'-')}` is pre-existing, unchanged by this diff. Unreachable today since events aren't user-creatable until story 5's CRUD ships; becomes a real risk once it does.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: the testid is read only by Playwright specs that already avoid the collision by convention (tests/e2e/settings/events-crud.spec.ts:30-32); React keys on event.id, so a duplicate label renders two correct cards and costs the users nothing.

### DW-24: No test renders App.tsx at all, so its composition is exercised only by Playwright and a green `npm run test:unit` says nothing about it.
origin: spec-deferred 657f5db9659f
location: src/App.tsx
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
reason: Grepped every test file for an import of `src/App`: no match. App.tsx's filter + getEventsSlotView call + JSX ternary + loadEvents effect are covered only by tests/e2e/home/events.spec.ts, which needs `supabase start`. Pre-existing: App.tsx has never had a unit or component test, and this story did not introduce the gap. Adding one means bringing a store-and-auth-mocking harness into scope.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: App.tsx's composition is covered in CI by tests/e2e/home/events.spec.ts and its only extracted logic is unit-tested at EventCountdown.test.tsx:209-253, so the missing component test buys nothing for the cost of a store-and-auth mocking harness.

### DW-25: Follow-up review still recommended for 3 after the damping cap was spent
origin: review-budget-followup
location: n/a
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
reason: The follow-up-review damping cap (limits.max_followup_reviews = 1) was spent with the story finalized (status: done, verify green) while the review pass still recommended an independent follow-up. The work was committed by bmad-loop run 20260818-153303-cf19; this entry preserves the lingering recommendation for a deliberate later review.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: Story 3's code was independently reviewed after the cap was spent: PR #268 merged 2026-08-19 with a claude review comment and five successful claude-code-review runs, and this sweep re-verified its deferred findings against the current tree.
decision: 2026-08-19 Close — since reviewed in PR #268 — Story 3's code was independently reviewed after the cap was spent: PR #268 merged 2026-08-19 with a claude review comment and five successful claude-code-review runs, and this sweep re-verified its deferred findings against the current tree.

### DW-26: A save that fails while the first load is still in flight makes the list paint a false "we couldn't load your events" notice after that load succeeds.
origin: spec-deferred 110da53662a7
location: src/components/Settings/EventsSettings.tsx (load effect) + src/stores/slices/eventsSlice.ts
source_spec: `5-manage-events-in-settings.md`
severity: low
reason: The load-failure flag is read once from the shared `eventsError` key in loadEvents()'s .finally, and `addEvent` writes its own failure into that same key (eventsSlice.ts, addEvent catch tail). The header Add button renders before the load settles, so a save can fail inside the load's flight window and leave the key non-null when the successful load reads it. The list itself still renders correctly; only the notice is wrong. The root cause is that one `eventsError` key serves loads and all three writes with no per-call token, which lives in eventsSlice.ts — a file this story's Never list forbids editing.
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-error-attribution
resolution-undo: 967f607d893782fd21a702cf860f2384988b9ba6aceeda5267c395049534142b 2026-08-20 7374617475733a206f70656e

### DW-27: Once the Settings events load fails, nothing re-fires it: the notice and the empty list persist until the user reloads the page.
origin: spec-deferred 289bbe236935
location: src/components/Settings/EventsSettings.tsx (load effect deps)
source_spec: `5-manage-events-in-settings.md`
severity: low
reason: The mount effect's deps are [userId, loadEvents]. App.tsx's otherwise identical Home effect deliberately adds isOnline, commented "coming back online re-fires the load, so the offline error card clears without leaving Home." There is no retry control, and clearEventsError (exported from eventsSlice.ts) still has zero production callers. This story's intent-contract specifies "A mount effect keyed on `userId`", so closing the gap means widening what the intent asked for.
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-settings-load-retry
resolution-undo: 433cb6cdb4b7a3a109c2c9469796fa50d337228f20bc12a5857dcfafb8a9ccf3 2026-08-20 7374617475733a206f70656e

### DW-28: The three primary buttons this section adds are white text on `bg-pink-500`, which measures 3.58:1 against the 4.5:1 WCAG AA requirement.
origin: spec-deferred d52fd5748eef
location: src/components/Settings/EventsSettings.tsx:255, :296, :813 (root cause: the shared bg-pink-500 button style, 17 sites in 9 files)
source_spec: `5-manage-events-in-settings.md`
severity: medium
reason: Measured twice and independently. The parked axe run at `_bmad-output/test-artifacts/atdd-scaffolds-5-manage-events-in-settings/e2e-events-accessibility.spec.ts` reports impact "serious" on `events-settings-add` and `events-form-submit` -- "insufficient color contrast of 3.58 (foreground color: #ffffff, background color: #f6339a ... Expected contrast ratio of 4.5:1". Computing the relative luminance of #f6339a by hand gives (1.0 + 0.05) / (0.24294 + 0.05) = 3.58, the same number. A third instance nobody scanned carries the identical class string: `events-settings-empty-add` at EventsSettings.tsx:296. The axe scaffold seeds a row before every scan, so the empty state never renders and that button was never measured -- a developer following the checklist, which lists only :255 and :813, ships two fixed buttons and one unfixed one. The root cause is not this story's markup. `grep -rn "bg-pink-500" src/ | grep -c "text-white"` is 17, across 9 files, including the sibling AnniversarySetting
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-pink-primary-button-contrast
resolution-undo: 1f1ce66048fcb7a2fbfadd78a511a0aa0175348f683c99cc90ca35cd1aef7178 2026-08-20 7374617475733a206f70656e
decision: 2026-08-19 Darken the shared token app-wide — Move every white-on-pink primary button to a darker pink across all 17 sites in 9 files so the app stays visually uniform and passes AA everywhere at once. Pick the shade by measurement rather than assumption — Tailwind v4 resolves its palette through oklch, so pink-500 renders as #f6339a rather than the v3 hex, and the chosen replacement must be re-measured against white to confirm it clears 4.5:1 before the change lands. Include EventsSettings.tsx:296, the empty-state Add button the axe scaffold never reaches, and extend the parked accessibility scan so the empty state is scanned too. This changes the app's primary button colour on every screen, so confirm the new shade looks right in both light and dark mode.

### DW-29: A write that lands while the first load is still in flight is discarded by that load, so a saved edit or a new event silently reverts on screen.
origin: spec-deferred a015b45b45be
location: src/stores/slices/eventsSlice.ts (loadEvents resolution) exposed by src/components/Settings/EventsSettings.tsx
source_spec: `5-manage-events-in-settings.md`
severity: medium
reason: `loadEvents` replaces the list wholesale on resolution -- `set({ events, eventsIsLoading: false })` at eventsSlice.ts, guarded only by `latestLoadId` against other loads, never against writes. `addEvent` / `editEvent` mutate `events` in place the moment their own request resolves. So a write that resolves inside the load's flight window is overwritten by the server list the load captured before that write landed. The reachable form is not the empty-list one. `slot` is `'list'` whenever `events.length > 0`, and `events` survives view changes -- so a user who loads Home (App's effect populates `events`) and then opens Settings sees a fully rendered list with Edit and Delete live while EventsSettings' own mount load is still outstanding. An edit accepted in that window reverts visually when the load resolves, and the row is durably changed on the server, so nothing on screen says a write succeeded. This is the success-path twin of DW-26, and it has the same root cause and the same blocker
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-error-attribution
resolution-undo: 967f607d893782fd21a702cf860f2384988b9ba6aceeda5267c395049534142b 2026-08-20 7374617475733a206f70656e

### DW-30: Roughly 4,000 lines of measured tests shipped in this change set are matched by no test runner and execute nowhere.
origin: spec-deferred cb64960af166
location: _bmad-output/test-artifacts/ (9 test files, 23 tests)
source_spec: `5-manage-events-in-settings.md`
severity: low
reason: `_bmad-output/test-artifacts/` holds 6 ATDD scaffolds and 3 automation files. `vitest.config.ts` includes only `tests/**` and `src/**`, and Playwright's three projects set testDir to `./tests/e2e`, `./tests/api` and `./tests/integration`, so nothing reaches them. Both TEA summaries say so plainly ("Nothing here is active until it is moved") and record the `git mv` commands that would activate them, along with measurements taken by copying each file to its target, running it, and removing it again. Two of the three defects this review confirmed were first surfaced by that parked tree, so the coverage is real rather than speculative. Activation is a deliberate operator decision, not a patch: `automation-summary.md` measures typecheck at 6 TS2883 errors without the generated files and 1 with them, so acceptance criterion 3 -- which pins the literal number six -- becomes false the moment the activation happens, and the one-line fix the summary proposes at `tests/support/merged-fixtures.ts:
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-activate-parked-event-tests
resolution-undo: 17ce3b66d18c0b51d563a4a8722d775298fe4d3f3192f08273b06052a5fbaf4f 2026-08-20 7374617475733a206f70656e
decision: 2026-08-19 Activate the parked tests — Run the git mv sequence recorded at automation-summary.md:594-600, helper first, then remove the test.skip markers each file's header and the ATDD checklist enumerate. Apply the one-line tests/support/merged-fixtures.ts fix the summary proposes, then rewire the six other files onto tests/support/helpers/events.ts as automation-summary.md:616 describes. Measure typecheck before and after rather than trusting the recorded numbers — the six-error TS2883 baseline is recorded as an artifact of the loop's worktree layout and this repo is not a worktree — and update story 5's acceptance criterion 3 in the same change so it no longer pins a count the activation invalidates. Every activated file must actually run and pass in its new home before the change is finished.

### DW-31: markAsViewed resolves successfully when its UPDATE matches zero rows, so a row the caller may not update is reported as marked.
origin: spec-deferred 1a8de2676ad0
location: src/api/interactionService.ts:379
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
reason: The UPDATE policy is `USING (auth.uid() = to_user_id)` (supabase/migrations/20251206024345_remote_schema.sql:316-321), so RLS filters a non-recipient's update into a zero-row success with no error. src/api/interactionService.ts:379-400 checks only `error`, never the row count, and interactionsSlice.markInteractionViewed then decrements unviewedCount regardless. This is the same silent-RLS class eventsService guards with 'Event not found or not yours to edit' (src/services/eventsService.ts:413). Not reachable through today's UI: handleAnimationComplete only passes rows from getUnviewedInteractions, which already filters toUserId === userId. Pre-existing; untouched by this change.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: the only caller passes ids already filtered to rows the signed-in user received, so the UPDATE can never match zero rows, and the count it guards is ephemeral anyway.

### DW-32: getInteractionHistory, getUnviewedInteractions and markAsViewed have no isOnline() guard, so an offline caller gets a mid-flight message.
origin: spec-deferred 1effec975be0
location: src/api/interactionService.ts:282
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
reason: Only sendInteraction guards (src/api/interactionService.ts:156). The other three go straight into the try, so offline they surface '[InteractionService.<method>] Network error: Failed to fetch. Check your internet connection.' rather than naming the offline state. Truthful either way after this change, so this is specificity, not honesty. Adding guards is new behavior and was excluded by this spec's Never list.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: every caller of these three methods discards the error, so the less-specific offline wording is never shown to either person.

### DW-33: The write-error class and networkFailure builder now exist in two copies, one per Supabase-only feature.
origin: spec-deferred fb1db7ca9280
location: src/api/interactionService.ts:76
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
reason: src/services/eventsService.ts:108-127 and src/api/interactionService.ts:53-79 carry the same class shape and a byte-identical networkFailure body. Copying was what the intent asked for ('the same treatment eventsService applied'), but a third Supabase-only feature would make extraction worth doing. eventsService.ts:120-122 already records that rewording the shared helper is cross-feature work.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: pure source duplication with byte-identical behavior (eventsService.ts:124-127 and interactionService.ts:76-79), invisible to both users, and the entry's own extraction trigger — a third Supabase-only feature — has not occurred.

### DW-34: The new interactionService test file covers the failure surface only; the success paths of the three read/update methods stay untested.
origin: spec-deferred 498cf9493c5a
location: tests/unit/api/interactionService.test.ts:129
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
reason: tests/unit/api/interactionService.test.ts asserts happy paths for sendPoke/sendKiss only. getInteractionHistory, getUnviewedInteractions and markAsViewed appear solely in rejection tests, and the fake builder's or(), order() and range() are deliberate no-ops, so the history read's predicate, ordering and pagination are not exercised at all. Those methods are unchanged by this diff, so the gap is pre-existing rather than introduced.
status: done 2026-08-19
archived: 2026-09-25
resolution: already resolved: The three success paths now have their own describes: tests/unit/api/interactionService.test.ts:335 "describe('getInteractionHistory — what the read actually returns', () => {" with :360 "it('returns interactions in both directions and nobody else’s'", :366 "it('returns the newest first'", :372 "it(

### DW-35: subscribeInteractions has no error handling — a failed subscribe only logs its status and the returned unsubscribe still looks healthy.
origin: spec-deferred 0f06e1c320a7
location: src/api/interactionService.ts:225
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
reason: src/api/interactionService.ts:253-255 passes a logger into .subscribe() and never surfaces CHANNEL_ERROR or TIMED_OUT to the caller. It also calls supabase.channel() directly, which AGENTS.md already records as a repo-wide teardown pitfall; the missing error path is the half AGENTS.md does not cover. Unchanged by this diff.
status: done 2026-08-20
archived: 2026-09-25
resolution: resolved by sweep bundle dw-interaction-subscribe-error-surfacing
resolution-undo: 2b166d2a835fd67e36fae399847dd6a6dbf4ddc63c28d08a577652ead0c14b78 2026-08-20 7374617475733a206f70656e

### DW-36: The SQLSTATE lookup walks Object.prototype, so a code of toString, constructor, valueOf or hasOwnProperty returns an inherited function and renders it to the user as the error message.
origin: spec-deferred d3c350f0c7d6
location: src/api/errorHandlers.ts:72
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: low
reason: `errorMessages` is a bare object literal (src/api/errorHandlers.ts:62) and the lookup is `errorMessages[error.code] || ...` (:72), both unchanged by this story. Measured with node against a literal of the same shape: code 'toString' yields "function toString() { [native code] }", 'constructor' yields "function Object() { [native code] }", and '__proto__' yields "[object Object]". Each is truthy, so the fallback never runs and the string is interpolated straight into the user-facing message. `Object.hasOwn(errorMessages, error.code)` or `Object.create(null)` closes it. error.code comes from the response body, and tests/e2e/settings/events-crud.spec.ts:413-425 shows arbitrary PostgREST bodies are injectable.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: reaching the prototype walk needs a server-sent `error.code` of `toString`/`constructor`/`__proto__`, but every code reaching errorHandlers.ts:73 comes off a PostgREST body (five-char SQLSTATE or PGRSTnnn) and nothing in src/ builds a PostgrestError by hand — the only demonstrated route is a Playwright route stub.

### DW-37: Sibling SQLSTATEs that also carry raw Postgres text are still unmapped, so the same leak class this story closed for 23514 remains open for them.
origin: spec-deferred 4115baed8bbf
location: src/api/errorHandlers.ts:62-70
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: medium
reason: After this change the map covers 23505, 23503, 23502, 23514, 42501, 42P01, PGRST116 and PGRST301. Still falling through to `Database error: ${error.message}`: 22001 (string data right truncation), 22007 and 22P02 (invalid input syntax, which render the rejected literal verbatim), 23P01, 40001, 57014, PGRST202 and PGRST204. public.events.event_date is `date not null` (supabase/migrations/20260818000002_create_events_table.sql:20), so a malformed date is a 22007 on a live column.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: every listed SQLSTATE is unreachable in this app — no varchar(n) and no exclusion constraints in the schema, dates validated client-side before the request (eventsService.ts:313, :388), no .rpc() call routed through handleSupabaseError, and deploy.yml:91 gates build behind migrate — and the worst outcome is ugly-but-truthful text shown only to th

### DW-38: Four CHECK-carrying write paths never reach handleSupabaseError, so the SQLSTATE map cannot protect them however many codes it maps.
origin: spec-deferred 613aa9858056
location: src/services/photoService.ts, src/services/scriptureReadingService.ts, src/api/partnerService.ts, src/stores/slices/notesSlice.ts
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: medium
reason: Only three modules import handleSupabaseError (measured with `grep -rln handleSupabaseError src/`): src/api/moodApi.ts:14, src/api/interactionService.ts:23, src/services/eventsService.ts:39. The non-adopters each handle rejections themselves: photoService.ts rethrows the raw insertError, scriptureReadingService.ts interpolates `Failed to submit reflection: ${error.message}`, notesSlice.ts swallows the error into a flag, and partnerService.ts throws hand-written Errors. The CHECK constraints on photos (20251203190800_create_photos_table.sql:18,24), scripture ratings (20260128000001_scripture_reading.sql:65), love_notes and partner_requests (20251206024345_remote_schema.sql:93,105,109,113) sit behind those paths. Pre-existing routing, not introduced here.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-check-error-path-consistency
resolution-undo: e6195a259cb9d15982632c3e6d4cddb9316f11afe7e8f29ae8f4aac5e9a2e827 2026-09-11 7374617475733a206f70656e

### DW-39: A PostgrestError with a missing or empty message takes the fallback and surfaces the bare string "Database error: " with nothing after the colon.
origin: spec-deferred e9534049eabc
location: src/api/errorHandlers.ts:72
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: low
reason: The fallback at src/api/errorHandlers.ts:72 interpolates error.message unconditionally. tsconfig.app.json sets no noUncheckedIndexedAccess, so an absent code is typed as string and silently takes the same branch. Nothing in the repo covers either case. Pre-existing; the new tests scope to 23514 per the story intent.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-empty-database-error-fallback
resolution-undo: e3a692278d474f40ee244679eb6d6ad33513dc3e08354984bb02e9c81c6da4b3 2026-09-11 7374617475733a206f70656e

### DW-40: SoloReadingFlow.test.tsx is flaky under the full suite, failing about one run in five while passing in isolation.
origin: spec-deferred ef241b3821d3
location: src/components/scripture-reading/__tests__/SoloReadingFlow.test.tsx
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: low
reason: Measured during this story's verification. `npm run test:unit` was run five times: four reported 91 files / 1358 tests passed; one reported "1 failed | 1357 passed" on "SoloReadingFlow > Story 2.3: Daily Prayer Report > treats partner as complete when session-level reflection exists". The file run alone (`npx vitest run src/components/scripture-reading/__tests__/SoloReadingFlow.test.tsx`) passed 113/113 three times consecutively. This story touches only src/api/errorHandlers.ts and tests/unit/api/errorHandlers.test.ts, neither of which SoloReadingFlow imports.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-solo-report-test-synchronization
resolution-undo: 1fab1f23a7e64ee869a98f06387b24c37f5d019856a0b920ead1e0a39c18af1f 2026-09-11 7374617475733a206f70656e

### DW-41: Settings has no way to reach events the read cap truncates, so past roughly 50 past events the oldest ones become uneditable from the UI.
origin: spec-deferred 9ee0fff5525a
location: src/components/Settings/EventsSettings.tsx, src/stores/slices/eventsSlice.ts:116
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: medium
reason: `EventsSettings.tsx` renders the store array unfiltered and calls `loadEvents()` with no arguments; `eventsSlice.loadEvents` calls `eventsService.getEvents()` bare, so both windows take the default `limit = 50, offset = 0`. Measured with `grep -rn "getEvents(" src tests`: the only production call site is `src/stores/slices/eventsSlice.ts:116`. The screen's own comment states why the list must stay unfiltered — a mistyped year is "the only place a mistyped year can be seen and corrected" — and a year typed wrong into the deep past is exactly the row the descending past window drops first. This change documents the bound in both files; closing it needs a "load more" control and a `loadEvents` that takes limit/offset, which the spec's Boundaries put out of scope.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-41
resolution-undo: 11a3495e84f703f2c798e725ed4ccea80dcb1f63e9048f8904475ed7271cc247 2026-09-12 7374617475733a206f70656e
decision: 2026-09-12 Build Settings pagination — Add an explicit Settings history-loading control with store/service paging and a reliable indication that more rows exist. Preserve Home's upcoming-event behavior, ownership guards, and mutation replay, and prove that an event beyond 50 past rows can be loaded and edited. Coordinate the associated visibility and metadata behavior described by DW-44 and DW-46.
decision: 2026-09-11 Keep pagination deferred
decision: 2026-09-11 Defer pagination

### DW-42: A row whose date cannot be parsed still consumes a slot inside the capped window before it is dropped client-side, so garbage can push a real event off the page.
origin: spec-deferred 6ae6d93ad3e8
location: src/services/eventsService.ts
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
reason: `getEvents` caps in the database (`.range`) and drops unreadable rows in JS afterwards (the `toCoupleEvent`/`filter` pair), so an `event_date` of `infinity` — a value a Postgres `date` column accepts, and which `parseEventDate` is written to reject — counts against `limit` and returns one fewer usable event. The covering test for unreadable rows runs at the default limit of 50, where the effect is invisible. Same shape as `photoService.getPhotos`, which also caps server-side and filters after. Closing it means over-fetching and re-capping client-side.
status: done 2026-09-12
archived: 2026-09-25
resolution: closed by human decision: Retain the strict raw-row read budget and accept that dates rejected during conversion can leave a partially filled page.
decision: 2026-09-12 Accept sparse capped pages — Retain the strict raw-row read budget and accept that dates rejected during conversion can leave a partially filled page.

### DW-43: Three separate literals encode the single product decision "how many countdown cards a column shows".
origin: spec-deferred 9fcc81a217ea
location: src/App.tsx, src/components/DailyMessage/DailyMessage.tsx:366, src/utils/countdownService.ts:49
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
reason: `HOME_MAX_EVENT_CARDS = 3` in `src/App.tsx`, `maxDisplay={3}` passed at `src/components/DailyMessage/DailyMessage.tsx:366`, and `count: number = 3` in `getUpcomingAnniversaries` (`src/utils/countdownService.ts:49-51`). The new constant's JSDoc cites the other two as its precedent but does not share a value with them, so changing the product decision means finding all three. Unifying them is a cross-feature refactor the intent does not reach.
status: done 2026-09-12
archived: 2026-09-25
resolution: closed by human decision as obsolete: Commit 32c583f8fe021a93a74e11c91aefbde77835ca8c intentionally raised Home to six event cards while anniversary countdowns retain three (src/App.tsx:84-93; src/components/DailyMessage/DailyMessage.tsx:366; src/utils/countdownService.ts:51). These are distinct display choices, so the original single-limit consolidation is no longer needed. No runtime change.
decision: 2026-09-12 Close as obsolete — Preserve six Home event cards and three anniversary countdowns; do not unify the limits.

### DW-44: An event saved with a date beyond the past read window appears in Settings immediately and then silently disappears on the next load.
origin: spec-deferred 6e4344fda920
location: src/stores/slices/eventsSlice.ts (addEvent), src/components/Settings/EventsSettings.tsx
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: medium
reason: Verified path, both halves read this session: `eventsSlice.addEvent` inserts the created row into the store unconditionally — `set((state) => ({ events: sortByDate([...state.events, created]) }))` — while `loadEvents` re-reads a bounded window (`getEvents()` bare, so `limit = 50` per side). A couple with more than 50 past events who corrects or adds a deep-past date therefore sees the row in Settings, and the next `loadEvents()` drops it because the descending past page no longer reaches it. The row is not lost — it is in the table — only invisible. Distinct from the "no way to reach truncated rows" item: that one is about rows the user never sees, this one is about a row the user just saw confirmed. Closing it needs the same "load more" plumbing, or an in-range check at save time.
status: done 2026-09-12
archived: 2026-09-25
resolution: already resolved: Commit 690cfcad3c4a248856e34dd778c73bb09bf70d78 (2026-09-12) implements the approved saved-row reachability: src/stores/slices/eventsSlice.ts:245 appends history pages and :307/:336 records successful add/edit upserts; src/components/Settings/EventsSettings.tsx:609 exposes the partial-list notice and Load more history control. tests/e2e/settings/events-history-pagination.spec.ts:55 and :93 cover editing and adding beyond 50 past rows, reloading, loading history, and editing saved values again. Reload returns to initial windows, with an explicit path back to saved rows, as approved and documented at _bmad-output/implementation-artifacts/spec-dw-41-settings-event-history-pagination.md:102.
decision: 2026-09-12 Preserve saved-row access — Add Settings paging and post-save reconciliation that keeps an out-of-window saved event reachable after reload without rejecting valid past dates. Coordinate the history-loading path with DW-41 and truncation metadata with DW-46, preserving bounded Home reads and session ownership. Verify adding and editing a row beyond 50 past events, then reloading and locating it for another edit.
decision: 2026-09-11 Keep pagination deferred
decision: 2026-09-11 Defer pagination

### DW-45: The two-window read is two requests, so a row whose date is edited across today between them can come back in neither page, or come back as the pre-edit copy.
origin: spec-deferred b8ca2f59b73d
location: src/services/eventsService.ts (getEvents merge)
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
reason: `getEvents` issues the upcoming and past windows through `Promise.all` and reconciles only the "returned by BOTH" case, dropping one copy to avoid a duplicate React key. Two other outcomes exist and are now named in the code comment: the row lands in NEITHER page (past answered before the edit, upcoming after, or the reverse), and the copy kept is the pre-edit one, so an already-passed event renders as upcoming. Both need a partner editing an event across today's boundary during a load, and both correct themselves on the next `loadEvents()`. Closing either means abandoning the two-window read for a single request — the shape the Design Notes deliberately chose against — or comparing `updated_at` between copies, which the column supports but is client-maintained (`20260818000002_create_events_table.sql`, comment on `public.events.updated_at`).
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: Both outcomes need a partner editing an event across today's boundary during a load and both correct themselves on the next loadEvents(); eventsService.ts:369-380 already names them in place for the next reader.
decision: 2026-08-19 Accept the race as documented — Both outcomes need a partner editing an event across today's boundary during a load and both correct themselves on the next loadEvents(); eventsService.ts:369-380 already names them in place for the next reader.

### DW-46: Neither window requests a row count, so nothing can tell that truncation happened — which the deferred "load more" control would need.
origin: spec-deferred 3eedd014be6b
location: src/services/eventsService.ts (both window queries)
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
reason: Both reads are plain `.select('*')` with no `{ count: 'exact' }`, so the service, the store and any future affordance have no "there are more" signal; `logger.debug('[EventsService] Fetched events:', events.length)` cannot distinguish 50 events from 50 of 300. The already-recorded Settings "load more" item names the control and the `limit`/`offset` plumbing it needs, but not the fact that the data to drive its enabled state is not fetched. A count also cannot go anywhere today: the intent's Never list forbids a store-shape change and a second store action.
status: done 2026-09-12
archived: 2026-09-25
resolution: already resolved: Commit 690cfcad3c4a248856e34dd778c73bb09bf70d78 (2026-09-12) adds the approved bounded-lookahead metadata and consumer: src/services/eventsService.ts:268 defines per-window cursor/hasMore, :285 derives continuation from the raw 51st row, and :324 returns bounded pages with metadata; src/stores/slices/eventsSlice.ts:253 stores pagination and src/components/Settings/EventsSettings.tsx:301 consumes both hasMore flags for the history control. tests/unit/services/eventsService.test.ts:381 verifies empty, exact-50, and truncated-51 windows on both sides.
decision: 2026-09-12 Add paging metadata and consumer — Define per-window continuation metadata and carry it through the events service and store to a Settings paging control. Choose a count or bounded lookahead strategy with explicit semantics, preserve existing ordering and Home behavior, and verify empty, exact-limit, and truncated windows. Coordinate this contract change with the history-access behavior in DW-41 and DW-44.
decision: 2026-09-11 Keep metadata deferred
decision: 2026-09-11 Defer pagination

### DW-47: The new API spec re-issues the production query chain by hand, so the two copies can drift if a change is made to both.
origin: spec-deferred 71695d066668
location: tests/api/events-read-window.spec.ts, src/services/eventsService.ts
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
reason: `tests/api/events-read-window.spec.ts` cannot import `eventsService`: `src/api/supabaseClient.ts` reads `import.meta.env`, a Vite build-time substitution with no value under the Playwright runner. Its `readEventWindows` therefore mirrors the `gte`/`lt`/`order`/`range` chain by hand, and already diverges in one respect — it computes `offset + limit - 1` with none of production's clamping. The containment is real and was re-verified this pass: mutating the production chain fails `tests/unit/services/eventsService.test.ts`, whose `backend.queries` assertions pin the exact bounds, orderings and range. What is uncovered is a change made in production AND mirrored here incorrectly. Closing it means making the chain injectable — passing a client into a shared function both the service and the spec call — which is a production design change the intent does not reach.
status: done 2026-08-19
archived: 2026-09-25
resolution: closed by human decision: eventsService.test.ts pins the production chain's bounds, orderings and range, so only a change mirrored incorrectly into the API spec escapes, and no user-facing behaviour depends on the duplication.
decision: 2026-08-19 Accept the mirror; the unit test contains it — eventsService.test.ts pins the production chain's bounds, orderings and range, so only a change mirrored incorrectly into the API spec escapes, and no user-facing behaviour depends on the duplication.

### DW-48: The read-side strip covers the `events` key only; a persisted blob carrying `eventsIsLoading` or `eventsError` would still rehydrate those two.
origin: spec-deferred ed3babe6b83b
location: src/stores/useAppStore.ts:74
source_spec: `spec-dw-14-20-persisted-events-key-strip.md`
severity: low
reason: `STALE_PERSISTED_KEYS` (src/stores/useAppStore.ts:74) lists `moods` and `events`. A blob carrying `eventsIsLoading: true` would rehydrate it, and `loadEvents` bails at `if (!requestedBy) return;` (src/stores/slices/eventsSlice.ts:118) *before* raising the flag — so on a signed-out start nothing clears it until the next sign-in, leaving a stranded loading state. `eventsError` would likewise show a stale banner. Neither carries couple data, so this is not the disclosure class DW-14/DW-20 describe, and both are the same unreachability class as the original entries: no build has ever written any events key to localStorage. Excluded from this change on the authority of the bundle intent, which names the `events` key alone ("Strip a stale `events` key out of the persisted blob on read").
status: done 2026-09-11
archived: 2026-09-25
resolution: closed by human decision: Preserve the existing persistence scope: no shipped build wrote these transient events flags, as documented in the source spec's Design Notes.
decision: 2026-09-11 Retain the deliberate exclusion — Preserve the existing persistence scope: no shipped build wrote these transient events flags, as documented in the source spec's Design Notes.

### DW-49: An invalid-response write can already have landed, but Settings still offers the same write control and a create retry can duplicate the event.
origin: spec-deferred db701c73ed1f
location: src/components/Settings/EventsSettings.tsx:872
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: medium
reason: This behavior predates the bundle: every failure previously left Save enabled. The new `invalid-response` code now identifies it, but choosing a distinct safe affordance was not part of the events-only refresh-versus-retry decision. `createEvent` can throw after insert when the returned row cannot be converted, while Settings routes every code except `not-found` to Save/Delete.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-49
resolution-undo: 5978483b28512c6b5e1f3ce7a7cecad6eb9f4cce3c4aa2f746285eb1c55c8e39 2026-09-12 7374617475733a206f70656e
decision: 2026-09-12 Refresh before another write — Give invalid-response save failures an explicit uncertain-save explanation and replace immediate Add/Update retry with reconciliation through the existing events refresh flow. Prevent resubmission from that failed form, preserve offline and transport retry behavior, and cover create/update recovery and refresh failure.
decision: 2026-09-12 Keep recovery deferred
decision: 2026-09-11 Keep recovery deferred
decision: 2026-09-11 Defer the recovery choice

### DW-50: The EventsSlice interface comment says `eventsError` is raised only by loads even though writes also park messages there.
origin: spec-deferred ce0f9f82f812
location: src/stores/slices/eventsSlice.ts:54
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: low
reason: The contradiction existed at the baseline: addEvent, editEvent, and removeEvent already set `eventsError` on failure while the state-field comment called it load-only. The current bundle preserves that behavior and documents the result-shape divergence elsewhere in the module header.
status: done 2026-09-11
archived: 2026-09-25
resolution: already resolved: Commit 9fef9c7 makes eventsError load-only: src/stores/slices/eventsSlice.ts:19 documents ownership and write actions at :266-342 no longer set that field.

### DW-51: A load outcome can be misreported when an event write settles in the narrow window before Settings snapshots the shared error field.
origin: spec-deferred a61e4d489ca9
location: src/components/Settings/EventsSettings.tsx:130
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: medium
reason: This shared-state race predates this bundle and is already identified in the component tests as DW-26. `loadEvents` resolves without its own outcome, so `recordLoadOutcome` reads `eventsError`, which write actions can independently clear or replace before that read. A successful load can therefore show a failure banner, or a failed load can appear successful.
status: done 2026-09-11
archived: 2026-09-25
resolution: already resolved: Commit 9fef9c7 adds call-owned EventLoadResult at src/stores/slices/eventsSlice.ts:45-49, returns outcomes at :241-255, and src/components/Settings/EventsSettings.tsx:148-155 reads result.status instead of the shared error field.

### DW-52: Invalid-response writes keep the write control even though the mutation may already have landed.
origin: spec-deferred 7567c0b98908
location: src/components/Settings/EventsSettings.tsx:872
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: medium
reason: The behavior predates this bundle, but the coded result makes the ambiguity explicit. Create and update can throw `invalid-response` only after a successful response is missing or cannot be converted; Settings routes every non-`not-found` code back to Save or Update, so create can duplicate a committed event and update can retry without reconciling the stale list.
status: done 2026-09-11
archived: 2026-09-25
resolution: closed by human decision: Duplicate recovery concern retained by open DW-49; consolidation does not approve implementation or accept the behavior.
decision: 2026-09-11 Consolidate under DW-49 — Duplicate recovery concern retained by open DW-49; consolidation does not approve implementation or accept the behavior.
decision: 2026-09-11 Defer the recovery choice

### DW-53: Transport wrapping drops the original non-PostgREST network error as an Error cause.
origin: spec-deferred 2d2ac9a00a50
location: src/services/eventsService.ts:147
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: low
reason: The pre-existing `networkFailure` helper creates a new message-only Error. `writeTransportFailure` now wraps only that message, so the original error identity, stack, and transport metadata remain unavailable for diagnostics even though PostgREST wrapping preserves its mapped error as `cause`.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-transport-error-cause
resolution-undo: 3dd40b40769bee717376c7b1b12a8e1da3afdbc2619c849abc2abf476b1e51bf 2026-09-11 7374617475733a206f70656e

### DW-54: User-id-only event load ownership can admit a pre-sign-out response after signing back into the same account.
origin: spec-deferred f281396e181b
location: src/stores/slices/eventsSlice.ts:210; src/App.tsx:441
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: medium
reason: `loadEvents` validates only `requestedBy` and `latestLoadId`. If account A signs out, signs back in as A, and the old request settles before the new mount effect increments the load id, both guards match and the prior-session response can own the reset list. App's local settled marker is also keyed only by user id. This path predates the bundle; the change preserves rather than introduces those guards.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-load-session-ownership
resolution-undo: 3b9cbe14c278fe58eeb36f2bec269a9c112a29bf26ee5e0dbaacf33079abba46 2026-09-11 7374617475733a206f70656e

### DW-55: A prior-session event load can still own state after signing back into the same account.
origin: spec-deferred d08cc52656ce
location: src/stores/slices/eventsSlice.ts:210; src/App.tsx:441
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: medium
reason: `loadEvents` continues to identify ownership with `requestedBy` and `latestLoadId`. If account A signs out and signs back in as A before the old request settles and before a successor load allocates a new id, both guards still match. The user-id-only guard predates this bundle; the reviewed change preserves it while adding call-owned outcomes and mutation replay.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-load-session-ownership
resolution-undo: 3b9cbe14c278fe58eeb36f2bec269a9c112a29bf26ee5e0dbaacf33079abba46 2026-09-11 7374617475733a206f70656e

### DW-56: A prior-session event load can still own the reset list after signing back into the same account.
origin: spec-deferred a52c0c10748d
location: src/stores/slices/eventsSlice.ts:210; src/App.tsx:441
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: medium
reason: `loadEvents` captures only `userId` and `latestLoadId`. A request started before sign-out can therefore pass both guards after the same user signs in again if the successor Home effect has not allocated a new load id yet. This ownership gap predates the reviewed change, which preserves the existing identity guards while adding per-call results and mutation replay.
status: done 2026-09-11
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-load-session-ownership
resolution-undo: 3b9cbe14c278fe58eeb36f2bec269a9c112a29bf26ee5e0dbaacf33079abba46 2026-09-11 7374617475733a206f70656e

### DW-57: A manual stale-row refresh can settle after Events Settings unmounts and call its local state setters.
origin: spec-deferred 0c21a7d01775
location: src/components/Settings/EventsSettings.tsx:185
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: low
reason: The mount load has a cancellation flag, but `refreshEvents()` awaits `loadEvents()` and then calls `recordLoadOutcome()` without an unmount guard. Navigating away during that request therefore reaches `setLoadFailed` and `setSettledForUserId` after unmount. The path and navigation warning predate this bundle; React discards the update, so the verified consequence is limited to development/test noise.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-refresh-unmount-guard
resolution-undo: 43f8322f8e9453ab7fae582d3293bad815aac27fdbba3dcfbf3ddf12734f027c 2026-09-12 7374617475733a206f70656e

### DW-58: Follow-up review still recommended for dw-events-error-attribution after the damping cap was spent
origin: review-budget-followup
location: n/a
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: low
reason: The follow-up-review damping cap (limits.max_followup_reviews = 1) was spent with the story finalized (status: done, verify green) while the review pass still recommended an independent follow-up. The work was committed by bmad-loop run 20260819-202616-75cc; this entry preserves the lingering recommendation for a deliberate later review.
status: done 2026-09-12
archived: 2026-09-25
resolution: already resolved: Independent Claude review on PR #270 explicitly traced eventsSlice mutation replay, overlapping loads, and account transitions: https://github.com/Sallvainian/My-Love/pull/270#issuecomment-5351724351. Its embedded run 34668191072 completed successfully on 2026-09-12 at head f5a9fa62dd7df285e867cddb1e1df061852c787a, after the 2026-09-11 keep-open decisions; verified run metadata and read the complete matching review. The reviewed implementation includes src/stores/slices/eventsSlice.ts:169 (ordered replay), :248 (load reconciliation), and src/components/Settings/EventsSettings.tsx:169 (call-owned load outcome); PR #270 merged as 5b755b14.
decision: 2026-09-11 Keep recommendation open
decision: 2026-09-11 Keep the review recommendation

### DW-59: The translucent own-photo badge can still miss WCAG AA over a bright photo.
origin: spec-deferred c395d4263ff0
location: src/components/PhotoGallery/PhotoGridItem.tsx:100
source_spec: `spec-dw-28-pink-primary-button-contrast.md`
severity: medium
reason: `bg-pink-600/90` composites to approximately `#e91a84` over white, which is about 4.27:1 against the badge's small white text. The same image-dependent contrast issue was pre-existing with `bg-pink-500/90`; DW-28 improves the token but does not make this non-button overlay opaque.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-own-photo-badge-contrast
resolution-undo: ec432d0278a3fa08017a373672da1b3036f4a4639752cce7124810859e34903d 2026-09-12 7374617475733a206f70656e

### DW-60: The UI/SQL validation mirror test compares against the original create migration, not the effective constraint after all migrations have run.
origin: spec-deferred eb5b0fb56687
location: tests/unit/components/eventsValidationMirrors.test.ts:23
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: `tests/unit/components/eventsValidationMirrors.test.ts` reads the constraint from `20260815010000_create_events.sql`. A future migration could tighten or replace that constraint while this guard remained green, allowing the UI and deployed database rules to drift. No later events migration currently changes the constraint, so this is a test-maintainability risk rather than a current behavior defect.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e

### DW-61: Repeated date-helper calls can derive different calendar anchors if a seeding batch crosses local midnight.
origin: spec-deferred 07bf0f3e8d6a
location: tests/support/helpers/events.ts:179
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: `isoDateDaysFromNow` creates a fresh `Date` on every call. Multi-row tests call it repeatedly, so a run spanning midnight could produce dates based on different days. The older factory avoids this by accepting one shared anchor, but consolidating these helper APIs is outside the bundle's explicit move-and-rewire surface.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-test-date-anchors
resolution-undo: 97b97851d902cda684f6d7a952dfa833a050c31e1b11ef4ff6bbc3cda802a21c 2026-09-12 7374617475733a206f70656e

### DW-62: Historical story acceptance criteria AC4 and AC6 still pin obsolete test totals and the pre-activation file boundary.
origin: spec-deferred 0bff1e60324b
location: _bmad-output/specs/spec-dynamic-events/stories/5-manage-events-in-settings.md:244
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: Story 5 AC4 names a historical 1238-test baseline and only two EventsSettings suites; AC6 limits non-artifact changes to five original story files. Activating the parked runner files necessarily invalidates both descriptions. The bundle authorizes the exact AC3 rewrite only, and review policy requires changes to other specification assertions to be deferred instead of patched during review.
status: done 2026-09-11
archived: 2026-09-25
resolution: closed by human decision: AC4 and AC6 describe the original story change; DW-30 separately records the expanded activated test inventory and verification.
decision: 2026-09-11 Preserve the historical contract — AC4 and AC6 describe the original story change; DW-30 separately records the expanded activated test inventory and verification.

### DW-63: The validation drift guard reads the original events migration instead of the effective schema after every migration.
origin: spec-deferred 8995c6651fba
location: tests/unit/components/eventsValidationMirrors.test.ts:38
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: `tests/unit/components/eventsValidationMirrors.test.ts` extracts constraints from `20260818000002_create_events_table.sql`. A later migration could replace or tighten a constraint without changing that source file, leaving the guard green while the deployed database and UI differ. No later events migration currently changes these constraints.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e

### DW-64: Repeated event-date helper calls can use different calendar anchors across local midnight.
origin: spec-deferred f5a669342ad5
location: tests/support/helpers/events.ts:177
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: `isoDateDaysFromNow` creates a new `Date` on each invocation. A multi-row setup that crosses local midnight can therefore derive rows from different base days. The anchored `coupleEvents` factory avoids this, but consolidating both helper contracts is separate work.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-test-date-anchors
resolution-undo: 97b97851d902cda684f6d7a952dfa833a050c31e1b11ef4ff6bbc3cda802a21c 2026-09-12 7374617475733a206f70656e

### DW-65: Story 5 acceptance criteria AC4 and AC6 describe the pre-activation test totals and file boundary.
origin: spec-deferred 7792fe01375e
location: _bmad-output/specs/spec-dynamic-events/stories/5-manage-events-in-settings.md:242
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: AC4 retains the historical 1238-test baseline and names only the two original EventsSettings suites, while AC6 limits non-artifact changes to the five story files. Activating the parked API, E2E, component, and unit coverage makes both statements stale. The affected file is an agent-context specification, so review policy defers rather than edits it.
status: done 2026-09-11
archived: 2026-09-25
resolution: closed by human decision: AC4 and AC6 describe the original story change; DW-30 separately records the expanded activated test inventory and verification.
decision: 2026-09-11 Preserve the historical contract — AC4 and AC6 describe the original story change; DW-30 separately records the expanded activated test inventory and verification.

### DW-66: The validation drift guard reads one historical migration instead of the effective constraint installed by the complete migration chain.
origin: spec-deferred 4abe4f39af4c
location: tests/unit/components/eventsValidationMirrors.test.ts:38
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: `tests/unit/components/eventsValidationMirrors.test.ts` compares UI constants with `20260818000002_create_events_table.sql`. If a later migration tightens or replaces a constraint, the guard still compares against the obsolete source and can stay green while the form accepts input that the deployed database rejects.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e

### DW-67: The icon extractor can silently omit database values containing non-letter characters.
origin: spec-deferred 0fdd766222cc
location: tests/unit/components/eventsValidationMirrors.test.ts:98
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: The drift guard extracts icons with `'([a-z]+)'`. A later value such as `party-hat` does not match, so a database-only addition can be absent from `dbIcons` and leave the equality assertion green even though the UI does not offer the admitted value.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e

### DW-68: The validation mirror checks constant declarations but not the validation branches that consume them.
origin: spec-deferred aa42fa28a662
location: tests/unit/components/eventsValidationMirrors.test.ts:68
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: The guard proves that `LABEL_MAX_LENGTH` and `DESCRIPTION_MAX_LENGTH` match the migration, but a future edit can validate against a different literal while retaining those constants for messages or another use. Existing boundary tests cover rejection at 101 and 501, not acceptance at the exact database limits.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e

### DW-69: Repeated date-helper calls can anchor one setup batch to different local days at midnight.
origin: spec-deferred 48f645dfe7e2
location: tests/support/helpers/events.ts:177
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: `isoDateDaysFromNow` creates a new `Date` for every call. Multi-row setup in the activated API and E2E suites invokes it repeatedly, so a batch crossing local midnight can receive dates derived from different calendar anchors.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-test-date-anchors
resolution-undo: 97b97851d902cda684f6d7a952dfa833a050c31e1b11ef4ff6bbc3cda802a21c 2026-09-12 7374617475733a206f70656e

### DW-70: The anonymous-write isolation check can fail on a stale row from an interrupted prior run.
origin: spec-deferred 1f8f5181ea11
location: tests/api/events-wire-contract.spec.ts:247
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: The first wire-contract test queries the fixed `ANON_ATTEMPT_LABEL` without clearing the worker pair first. A prior run terminated before teardown can leave that label behind, so the final zero-row assertion can fail even though the anonymous POST wrote nothing.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-wire-contract-fidelity
resolution-undo: c4828021067babf12116479690590415b10721d96a8ca12d9d16f45a0fc9e054 2026-09-12 7374617475733a206f70656e

### DW-71: Outsider account cleanup ignores a returned deletion error when sign-in setup fails.
origin: spec-deferred 588dd42563e8
location: tests/support/helpers/rls-security.ts:64
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
reason: `createOutsiderClient` catches a failed sign-in and awaits `cleanup()`, but the Supabase admin deletion reports ordinary failures through its returned `error` field. That response is not checked on this setup-failure path, so the throwaway auth account can remain while only the sign-in error is reported.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-outsider-setup-cleanup-errors
resolution-undo: 0ff32d336aaa8e746d9aea6f42cd2b250588938c82ff6e059de3598a09c53c07 2026-09-12 7374617475733a206f70656e

### DW-72: The test-local event row schema accepts undeclared response columns despite its exact-schema claim.
origin: spec-deferred ebb7963b5d9c
location: tests/api/events-wire-contract.spec.ts:141
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: Zod objects strip unknown keys by default. Because `EventRowSchema` is not strict, a new PostgREST column returned by `select=*` is accepted even though the surrounding test prose says the schema mirrors the events table column for column.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-wire-contract-fidelity
resolution-undo: c4828021067babf12116479690590415b10721d96a8ca12d9d16f45a0fc9e054 2026-09-12 7374617475733a206f70656e

### DW-73: The persistence suite header overstates reload coverage for the cleared-description case.
origin: spec-deferred 5000b9059f98
location: tests/e2e/settings/events-persistence.spec.ts:6
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: The file header says every row is read after a real reload, but DE.5-E2E-006 observes the pass-through PATCH response and resulting Settings and Home state without reloading. The behavior assertion remains valid, but the suite-level description is inaccurate.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-source-test-contract-comments
resolution-undo: a76a4c8413ab1f9522820a2ace3807a71cfccc9190e72bb3e41b1435e26c2a3c 2026-09-12 7374617475733a206f70656e

### DW-74: Story 5 acceptance criteria AC4 and AC6 remain pinned to the pre-activation test inventory and file boundary.
origin: spec-deferred 41994f83a590
location: _bmad-output/specs/spec-dynamic-events/stories/5-manage-events-in-settings.md:242
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
reason: AC4 names the historical 1238-test baseline and only the original EventsSettings suites, while AC6 permits only five story files outside artifacts. The activated API, E2E, component, unit, and shared-helper changes make both statements stale. Review policy requires deferring changes to this agent-context specification.
status: done 2026-09-11
archived: 2026-09-25
resolution: closed by human decision: AC4 and AC6 describe the original story change; DW-30 separately records the expanded activated test inventory and verification.
decision: 2026-09-11 Preserve the historical contract — AC4 and AC6 describe the original story change; DW-30 separately records the expanded activated test inventory and verification.

### DW-75: Incoming interaction callbacks can still write records from a previous account after the active user changes or teardown begins.
origin: spec-deferred cdf80216e859
location: src/stores/slices/interactionsSlice.ts:223
source_spec: `spec-dw-35-interaction-subscribe-error-surfacing.md`
severity: high
reason: The pre-existing record callback in interactionsSlice calls addIncomingInteraction without checking the captured user or the subscription's active flag. A queued record from the old channel can therefore repopulate shared store state after an account switch. This was not introduced by DW-35's new status callback.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-interaction-record-ownership
resolution-undo: 36085192bfdd9a00d2e10275fcf8718ec07ee7b516b36fc6c20e3e9e0882adaa 2026-09-12 7374617475733a206f70656e

### DW-76: The subscribeInteractions JSDoc example does not match the method's required arguments.
origin: spec-deferred 81acc5a7d387
location: src/api/interactionService.ts:216
source_spec: `spec-dw-35-interaction-subscribe-error-surfacing.md`
severity: low
reason: The example already omitted userId before this change and now also omits the status callback, so copied sample code does not typecheck. It is pre-existing documentation debt outside DW-35's runtime error surface.
status: done 2026-09-11
archived: 2026-09-25
resolution: already resolved: Commit fb19de6f89d8faa6861f622a40a2f8c425485805 (docs(api): correct interaction subscription example, 2026-09-11) updated src/api/interactionService.ts:220-230 to pass userId, the record callback, and the status callback, matching the required signature at src/api/interactionService.ts:236-240.

### DW-77: The existing error-handler test header incorrectly says four callers never import the handler.
origin: spec-deferred daacdcd2980b
location: tests/unit/api/errorHandlers.test.ts:16-20
source_spec: `spec-dw-39-empty-database-error-fallback.md`
severity: low
reason: tests/unit/api/errorHandlers.test.ts:16-20 contains this unchanged inventory. photoService.ts:396-397, partnerService.ts:192-193, scriptureReadingService.ts:332-333, and notesSlice.ts:519-520 now use handleSupabaseError for selected CHECK errors. The stale inventory can mislead maintainers assessing existing coverage; it predates DW-39.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-source-test-contract-comments
resolution-undo: a76a4c8413ab1f9522820a2ace3807a71cfccc9190e72bb3e41b1435e26c2a3c 2026-09-12 7374617475733a206f70656e

### DW-78: Errors that omit message or code entirely can bypass database classification in service callers.
origin: spec-deferred e6d9258059df
location: src/api/errorHandlers.ts:122-130
source_spec: `spec-dw-39-empty-database-error-fallback.md`
severity: low
reason: isPostgrestError requires code, message, and details properties to exist. MoodApi.create and EventsService.createEvent use that unchanged guard before conversion. An omitted-message object therefore bypasses handleSupabaseError, while an explicitly present undefined, null, empty, or whitespace message reaches the fixed fallback. This pre-existing classifier behavior is distinct from DW-39's specifically identified unconditional interpolation in handleSupabaseError; the change does not claim to fix routing.
status: done 2026-09-12
archived: 2026-09-25
resolution: closed by human decision: Treat malformed omitted-field database responses as unsupported without a demonstrated project response, consistent with prior exclusions of synthetic server-error scenarios.
decision: 2026-09-12 Exclude malformed envelopes — Treat malformed omitted-field database responses as unsupported without a demonstrated project response, consistent with prior exclusions of synthetic server-error scenarios.

### DW-79: Auth token persistence may race between overlapping auth events and the duplicate action-service writes.
origin: spec-deferred 5d23934f706e
location: src/api/auth/sessionService.ts:onAuthStateChange; src/api/auth/actionService.ts:signIn,signOut; src/sw-db.ts:storeAuthToken,clearAuthToken
source_spec: `spec-dw-54-55-56-event-load-session-ownership.md`
reason: sessionService and actionService both write/delete the current service-worker token, and neither associates those operations with a generation. Those writers and their asynchronous IndexedDB opens predate this bundle. Reversing mocked promise completion does not demonstrate reversed real IndexedDB commits; establishing the reported late-clear outcome requires a controlled trace of actual IndexedDB operations plus actionService signOut/signIn overlap. Earlier auth delivery alone does not establish the claimed regression.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-79
resolution-undo: 977f0a57bd3de369e757ae7c4e0d16f435a03d43904b8da6a9062c4a084f34f8 2026-09-12 7374617475733a206f70656e
decision: 2026-09-12 Trace real token persistence overlap — Build a controlled browser regression harness that exercises the actual sw-db IndexedDB implementation alongside overlapping actionService signOut/signIn and auth notifications. Record operation dispatch, transaction creation, commit order, and the final current-token owner without exposing token contents. Establish whether a stale operation can overwrite or delete the newer token before choosing a persistence-coordination change.
decision: 2026-09-12 Keep pending stronger evidence
decision: 2026-09-11 Keep pending stronger evidence

### DW-80: A replacement same-user session without an observed sign-out is not distinguished from a same-session update.
origin: spec-deferred 883a7daa57da
location: src/stores/slices/authSlice.ts:setAuthUser; src/api/auth/sessionService.ts:onAuthStateChange
source_spec: `spec-dw-54-55-56-event-load-session-ownership.md`
severity: medium
reason: setAuthUser receives user identity rather than a server session identifier, and same-user notifications deliberately preserve ownership. The previous implementation also accepted these loads. The bundle explicitly repairs requests crossing sign-out and same-account sign-in; replacement sessions without that transition are a separate pre-existing boundary.
status: done 2026-09-11
archived: 2026-09-25
resolution: closed by human decision: Accept user identity plus observed sign-out/account transitions as the ownership boundary; same-user notifications preserve load ownership and no incorrect same-account result has been demonstrated.
decision: 2026-09-11 Preserve the current boundary — Accept user identity plus observed sign-out/account transitions as the ownership boundary; same-user notifications preserve load ownership and no incorrect same-account result has been demonstrated.

### DW-81: A delayed initial getSession result can overwrite a newer auth-listener identity.
origin: spec-deferred 70b954c2c502
location: src/App.tsx:checkAuth
source_spec: `spec-dw-54-55-56-event-load-session-ownership.md`
severity: medium
reason: App's checkAuth applies its awaited result whenever the component is mounted, without checking whether an auth notification arrived in the meantime. A stale null or different-user snapshot can overwrite the listener's newer state. Both this initialization branch and its missing notification guard are unchanged from the baseline.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-auth-bootstrap-notification-order
resolution-undo: 30550be193d560a0999139ba0de7bc8c278b2e00d6da154dbe892975020e2218 2026-09-12 7374617475733a206f70656e

### DW-82: The interactions slice header incorrectly describes its cross-slice dependencies as self-contained.
origin: spec-deferred 37d6cf07740f
location: src/stores/slices/interactionsSlice.ts:10
source_spec: `spec-dw-75-interaction-record-ownership.md`
severity: low
reason: The baseline already read authSlice.userId for sends, history, and subscriptions while its header said "None (self-contained)". The record callback now also reads authSessionVersion. This pre-existing documentation mismatch can mislead a developer composing an isolated slice fixture about the auth state it requires; production behavior is unaffected.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-source-test-contract-comments
resolution-undo: a76a4c8413ab1f9522820a2ace3807a71cfccc9190e72bb3e41b1435e26c2a3c 2026-09-12 7374617475733a206f70656e

### DW-83: EventsSettings counts UTF-16 code units while PostgreSQL char_length counts Unicode characters.
origin: spec-deferred 40fa82030481
location: src/components/Settings/EventsSettings.tsx:689
source_spec: `spec-dw-60-63-66-67-68-events-validation-guard-fidelity.md`
severity: medium
reason: The unchanged submit handler uses trimmedLabel.length and trimmedDescription.length. Measured 100 repeated emoji have JavaScript length 200 and PostgreSQL char_length 100, so the form rejects some values admitted by the existing database CHECK. This predates this bundle, which explicitly preserves production validation. The new boundary tests characterize the existing limits with ASCII and do not establish Unicode equivalence.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-events-unicode-character-limits
resolution-undo: 0be197926a87be6e2c1fbbaed78db765bec7e69a592d2449494dfec36cb22e27 2026-09-12 7374617475733a206f70656e
decision: 2026-09-12 Match PostgreSQL character counts — Count Unicode code points in the event form's trimmed label and description validation while retaining the existing 100/500 database limits, icons, and trimming behavior. Align any counters or input restrictions with that rule and add exact-limit and limit-plus-one tests using supplementary-plane emoji and combining characters for the shared add/edit submission path. Keep the database schema unchanged and verify the form accepts the same character counts as PostgreSQL.

### DW-84: The helper's existing time-of-day arithmetic can skip a calendar day in a late-evening DST gap.
origin: spec-deferred 7ad2fd885b7b
location: tests/support/helpers/events.ts:180
source_spec: `spec-dw-61-64-69-event-test-date-anchors.md`
severity: low
reason: Reproduced with TZ=America/Nuuk: local 2026-03-27 23:30 plus one day using the helper's unchanged setDate arithmetic yields 2026-03-29, while eventDateFrom's local-midnight constructor yields 2026-03-28. The target 23:30 falls in a skipped DST hour. Baseline revision 6afb20e2b69485307ecb25fac7c59f0e86ab45af uses the same time-preserving arithmetic, so this is a pre-existing calendar issue rather than the independent-clock defect resolved by this bundle. Current unit coverage runs in America/New_York, where its spring/fall DST cases pass.
status: done 2026-09-12
archived: 2026-09-25
resolution: resolved by sweep bundle dw-event-helper-calendar-day-offsets
resolution-undo: f1f54829eeec8a92362ccf7d56827785f3782bece2e52d1232ce15cc31764d98 2026-09-12 7374617475733a206f70656e

### DW-85: The forward DELETE migration is only ever verified on a fresh replay, where the row it deletes never exists.
origin: spec-deferred ee22b3cb6330
location: supabase/migrations/20260912000000_remove_claude_bot_password_row.sql:13
source_spec: `1-contain-the-exposed-bot-credential.md`
severity: low
reason: supabase/tests/database/22_claude_bot_config_no_secret.sql runs against a db reset database whose edited seed never inserts test_password, so the DELETE in 20260912000000_remove_claude_bot_password_row.sql matches nothing there; the migration was hand-verified inside a rolled-back transaction (insert placeholder row, apply, before=1 after=0) and the repo has no pattern for replaying one migration against pre-seeded state. Settle by running `select count(*) from public.claude_bot_config where key = 'test_password'` against the linked project after the next deploy and expecting 0.
status: done 2026-09-15
archived: 2026-09-25
resolution: verified against the linked project after the deploy, exactly as this entry asked: `select count(*) from public.claude_bot_config where key = 'test_password'` returns 0. Read-only, and only the count is recorded here — the repo is public.

### DW-86: AGENTS.md carries no durable prose about the bot credential being provisioned out of band or the rotation command.
origin: spec-deferred 77116e136280
location: AGENTS.md (Running and verifying)
source_spec: `1-contain-the-exposed-bot-credential.md`
severity: low
reason: AGENTS.md says durable prose goes in that block, but the rotation procedure (fnox set -p age CLAUDE_BOT_PASSWORD, then fnox exec -- node scripts/provision-claude-bot.mjs) lives only in script and migration comments and an out-of-repo memory note. Fix edits an agent-context file, so it is recorded rather than applied here.
status: done 2026-09-13
archived: 2026-09-25
resolution: AGENTS.md (Running and verifying) now carries the rotation line: update CLAUDE_BOT_PASSWORD in fnox.toml, then `fnox exec -- node scripts/provision-claude-bot.mjs`. Added by the 2026-09-13 bmad-project-context refresh.

### DW-87: The retry's re-subscribe cannot rejoin an errored channel at all, because the SDK gates the whole of subscribe() on the channel already being closed.
origin: spec-deferred 7f2be02c1cc5
location: src/hooks/useRealtimeMessages.ts `handleStatus`, the CHANNEL_ERROR retry (baseline d3306502:260; :190-196 was the SUBSCRIBED snapshot comment, not the retry)
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: medium
reason: node_modules/@supabase/realtime-js/dist/module/RealtimeChannel.js:134 wraps the entire join body in `if (this.channelAdapter.isClosed())` and otherwise returns `this`. After a CHANNEL_ERROR the state is `errored`, not closed, so the retry at useRealtimeMessages.ts is a no-op however many times it fires. Pre-existing and untouched by this story: the baseline retry had the identical shape, and passing `handleStatus` (patched this pass) fixes only the reporting half. Settle by removing and reopening the channel on retry rather than re-subscribing the same object, with a test that drives a real CHANNEL_ERROR.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-realtime-channel-rejoin-lifecycle
resolution-undo: 0cc4137f6b281b58f559fe5e6b090ec351e5bf79bc001829e38a38cee52e68d1 2026-09-14 7374617475733a206f70656e

### DW-88: getPartnerId() returning null for a transient error is indistinguishable from "unlinked", and would drop every note and mood for the life of the channel.
origin: spec-deferred 2f395306ff06
location: src/api/supabaseClient.ts:128-136
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
reason: src/api/supabaseClient.ts:128-136 returns null on any PostgREST error, and both receivers treat a null snapshot as "trust nothing". A snapshot taken at join would then stay null until the next SUBSCRIBED. I could not show the program reaches this: the users query and the Realtime socket address the same host, so a network failure denies the join too and the retry path runs. Settle by reproducing a PostgREST-only failure (for example a 500 injected at /rest/v1/users) while the websocket stays healthy, and observing whether notes stop arriving.
status: done 2026-09-14
archived: 2026-09-25
resolution: already resolved: Resolved by 6fe1fdad and 467e020c: src/api/supabaseClient.ts:180 lookupPartnerId now returns {status:'error',reason} instead of null for a PostgREST failure (:205-210), resolvePartnerLookupForDelivery retries three times with backoff (:222-243), and both receivers restore the previous snapshot rather than muting -- src/hooks/useRealtimeMessages.ts:159-162 (if lookup.status === 'error' then partnerIdRef.current = previous; return) and src/api/moodSyncService.ts:492-495 (if lookup.status === 'error' then entry.partnerId = previous; return). The permanent drop the entry describes is closed.

### DW-89: The Array.isArray guard was adopted at the three broadcast-facing mood sites and not at the four siblings that share the identical idiom.
origin: spec-deferred c4d4e08547c9
location: src/stores/slices/moodSlice.ts:384
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: low
reason: src/stores/slices/moodSlice.ts:384, src/components/MoodHistory/MoodDetailModal.tsx:91, src/components/MoodHistory/CalendarDay.tsx:72 and src/components/MoodTracker/MoodTracker.tsx:170 still use `x && x.length > 0` ahead of an unconditional MOOD_CONFIG[allMoods[0]] deref. No broadcast reaches them: moodSlice's transform consumes moodApi.fetchByUser output, already parsed by MoodArraySchema, and the MoodHistory pair read the offline-first IndexedDB path. Pre-existing hardening rather than a hole this story opened. Settle by deciding whether the IndexedDB read path needs the same guard and covering it in the shape of src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-mood-array-shape-guards
resolution-undo: db52fa9894ee31ba5b66017c3aac8ac433ce45263c21a54d94782f0a1386fd0a 2026-09-14 7374617475733a206f70656e

### DW-90: No E2E drives the app's own Realtime clients in a browser against the new policies; live evidence stops at the raw SDK.
origin: spec-deferred 4e2d371094d1
location: tests/e2e/notes/love-notes.spec.ts
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: low
reason: tests/api/couple-broadcast-authorization.spec.ts builds its own createClient identities and calls join()/httpSend() directly; it imports neither useRealtimeMessages, moodSyncService, sendEphemeralBroadcast nor the store, and tests/e2e/notes/love-notes.spec.ts and tests/e2e/partner/partner-mood.spec.ts mention neither realtime nor broadcast. The policy predicates themselves are measured because the spec builds the same topic strings and the same session-based clients, but the composition shipped to users is covered only by mocked unit tests. Pre-existing for both features. Settle with a two-context E2E in the shape of the togetherMode scripture specs.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-realtime-browser-e2e
resolution-undo: 5c15a4b3473ab95dce8d5efbbfbf9ea1f4df3395307ef5d5fdbbbf666e03049e 2026-09-14 7374617475733a206f70656e

### DW-91: An effect re-run that lands while the previous run's un-awaited removeChannel is still deregistering is handed the dying channel.
origin: spec-deferred 76257cdda80f
location: src/hooks/useRealtimeMessages.ts, the effect cleanup's removeChannel (baseline d3306502:311; :215-232 was the backoff block, not the cleanup)
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: low
reason: useRealtimeMessages' cleanup calls supabase.removeChannel without awaiting it, and src/api/realtimeSocket.ts documents that the registry entry is dropped later still, from the _onClose hook, so supabase.channel(topic) in the replacement run can return the leaving object whose subscribe() is a silent no-op. Pre-existing: the baseline cleanup had the same shape, and the new `cancelled` guard covers only the subscribe-after-unmount half. Settle by awaiting the leave the way moodSyncService's closingMoodChannels registry does.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-realtime-channel-rejoin-lifecycle
resolution-undo: 0cc4137f6b281b58f559fe5e6b090ec351e5bf79bc001829e38a38cee52e68d1 2026-09-14 7374617475733a206f70656e

### DW-92: getSignedInUserId() returning null for a transient getSession error is read as "the account changed", which mutes the mood channel until a fresh subscriber re-arms it.
origin: spec-deferred e08d417d905d
location: src/api/supabaseClient.ts:81-92
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
reason: src/api/supabaseClient.ts:81-92 returns null on any getSession error or throw, and refreshChannelIdentity (src/api/moodSyncService.ts:455-460) treats `null !== entry.ownerUserId` as an account change and nulls the partner snapshot. Only the next SUBSCRIBED or a new subscriber's `entry.partnerId = partnerIdAtJoin` restores it, and an already-joined channel emits no further SUBSCRIBED. I could not show the program reaches this: refreshChannelIdentity runs only from the SUBSCRIBED arm, i.e. moments after the same session authorized the private join, so a session read that fails while that join succeeds is not demonstrated. Same shape as the getPartnerId ambiguity already recorded. Settle by injecting a getSession failure while the websocket stays healthy and observing whether partner moods stop arriving.
status: done 2026-09-14
archived: 2026-09-25
resolution: already resolved: Resolved by aa2357ca and e611f45d: src/api/supabaseClient.ts:111 lookupSignedInUser returns {status:'error',reason} rather than null for a getSession failure (:117-120), and src/api/moodSyncService.ts:510-531 verifyChannelOwner returns true on session.status === 'error' -- logging 'Session read was inconclusive; not treating it as an account change' -- so a transient session read is no longer read as an account change and no longer mutes the channel.

### DW-93: The PKCE callback is never exercised against the deployed site: no real Google consent round-trip, and the hosted redirect-URL allow list was not read.
origin: spec-deferred 5ada678c7e15
location: src/api/auth/actionService.ts:119 (redirectTo) / hosted project xojempkrugifnaveqtqc
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: medium
reason: The hosted project issues the PKCE authorize redirect (measured: HTTP 302 to accounts.google.com with response_type=code), but completing consent needs a Google account this session does not hold and no authorized integration provides. Separately, /auth/v1/authorize does not validate redirect_to up front -- a deliberately bogus https://not-allowed.example.com/steal returned the same 302 with no error parameter -- so the allow list is not readable from here and the Supabase MCP exposes no auth settings endpoint. The local substitute (tests/api/pkce-code-exchange.spec.ts) mints a real GoTrue code and proves only the initiating client redeems it. Settle by completing one real Google sign-in on https://sallvainian.github.io/My-Love/ after deploy.yml ships this, confirming the session lands and the URL returns with ?code=.
status: done 2026-09-15
archived: 2026-09-25
resolution: closed by human decision: One real Google sign-in on https://sallvainian.github.io/My-Love/ confirmed the session landed with ?code=; hosted redirect allow-list was read.
decision: 2026-09-15 Operator completes the hosted sign-in, then close — One real Google sign-in on https://sallvainian.github.io/My-Love/ confirmed the session landed with ?code=; hosted redirect allow-list was read.
decision: 2026-09-15 Keep open until a hosted Google sign-in is recorded

### DW-94: A PKCE sign-in cannot complete where localStorage is unavailable, which the previous implicit flow tolerated.
origin: spec-deferred 33150c174af6
location: src/api/supabaseClient.ts:59
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
reason: With site data blocked or in a private window, supportsLocalStorage() is false and the SDK falls back to an in-memory store, which a full-page redirect to the provider wipes along with the verifier; the returning ?code= then finds nothing and is ignored. Under the old implicit flow the fragment carried the tokens, so the same browser signed in for that tab. Password sign-in is unaffected either way. Not fixed here: a cookie or sessionStorage adapter is new storage surface rather than a direct correction. Settle by deciding whether a private-window Google sign-in is supported, then adding an adapter or a stated limitation.
status: done 2026-09-14
archived: 2026-09-25
resolution: closed by human decision: Google sign-in requires site data to be enabled; password sign-in covers that browser, and persistSession would not survive a reload there either, so an adapter buys one session and adds new auth storage surface.
decision: 2026-09-14 State the limitation, no adapter — Google sign-in requires site data to be enabled; password sign-in covers that browser, and persistSession would not survive a reload there either, so an adapter buys one session and adds new auth storage surface.

### DW-95: A code callback that finds no verifier is ignored in silence, with nothing shown to the person who just came back from the provider.
origin: spec-deferred f540b6e377f9
location: src/App.tsx:229-296
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
reason: GoTrueClient.js:3356-3366 classifies such a URL as not-a-callback, so _initialize falls through to _recoverAndRefresh and the app renders the login screen with no explanation; measured in tests/unit/api/supabaseClientAuthFlow.test.ts, which asserts exactly that silence. Recoverable -- signing in again from this browser works -- and the fix is user-facing callback handling, which the story's contract excludes ("Never: add ... an exchangeCodeForSession call of our own"). Settle by deciding whether a "finish sign-in in the browser you started in" message is wanted, and where it would live given that the SDK owns callback classification.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-auth-callback-messages
resolution-undo: 45d33d5c56801a82a03ab02c9101da88d2a9561d993b000e83b939dfb8c7330f 2026-09-14 7374617475733a206f70656e
decision: 2026-09-14 Show a recoverable message — Detect a returning ?code= that produced no session and render a recoverable explanation on the login screen -- that sign-in has to be finished in the browser it was started in -- without adding an exchangeCodeForSession call of our own. Settle DW-96's provider-denial silence in the same handler and on the same surface, and replace the unit case that currently pins the silence.

### DW-96: The provider-denial callback is as silent as the missing-verifier one, and only the second was recorded.
origin: spec-deferred 34a72182aa5f
location: src/App.tsx:229-296
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
reason: GoTrueClient.js:3252-3259 throws AuthImplicitGrantRedirectError for any `#error=` URL before the flowType switch, _initialize returns it at :417, and nothing in src/App.tsx:229-296 reads _initialize's return value -- so a user who declines Google consent lands on the login screen with no explanation. Pre-existing: the implicit flow behaved identically, so this story neither caused nor changed it. The unit case "preserves an existing session for an error callback" asserts the session and the request count, never the returned error. Settle together with the missing-verifier silence: decide whether a "sign-in was cancelled" message is wanted, and where it lives given that the SDK owns callback classification.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-auth-callback-messages
resolution-undo: 45d33d5c56801a82a03ab02c9101da88d2a9561d993b000e83b939dfb8c7330f 2026-09-14 7374617475733a206f70656e
decision: 2026-09-14 Show a cancelled-sign-in message — Read the SDK initialize outcome for an error callback and render a sign-in was cancelled message on the login screen, sharing one handler and one surface with DW-95's missing-verifier case, and extend the existing unit case to assert the returned error rather than only the preserved session.

### DW-97: Every redirect_to assertion runs where BASE_URL is "/", so the production "/My-Love/" base path is pinned nowhere.
origin: spec-deferred 90661930e678
location: tests/unit/api/supabaseClientAuthFlow.test.ts / tests/e2e/auth/google-oauth.spec.ts
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
reason: vite.config.ts:11 is `base: mode === 'production' ? '/My-Love/' : '/'` and playwright.config.ts:178 boots the dev server with `npx vite --mode test`, so both new assertions -- the unit case's `redirect_to` equality and the E2E's `appBaseUrl + '/'` -- only ever observe `/`. The byte-for-byte requirement the story pins is therefore verified at local origins alone. Not fixable from this session for the same reason the deployed-site verification is not. Recorded separately rather than folded into that entry, because the triage log of the previous pass said it had been grouped there and the text does not carry it. Settle by asserting the authorize URL's `redirect_to` once against a production-mode build, or by reading it during the outstanding deployed-site sign-in.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-production-base-redirect-assertion — closed on the unit half only, and by a substituted mechanism. This entry's `location:` named two files; `tests/e2e/auth/google-oauth.spec.ts:68` still reads `expect(authorizeParams.get('redirect_to')).toBe(appBaseUrl + '/')` and was deliberately excluded, the story's Never recording that "the deployed-origin round-trip stays operator work under DW-93". The reason text asked this be settled by asserting `redirect_to` against a production-mode build or by reading it during the outstanding deployed-site sign-in; what shipped is neither, but a stubbed `BASE_URL` under happy-dom bound to `vite.config.ts` through `loadConfigFromFile`. That is unit-level evidence, not deployed-site evidence, and DW-93 still carries the hosted half. Recorded here rather than left in the bundle's triage log (DW-126).
resolution-undo: 9a82e817c408383cfb4ee4e071886a4e6b282feec426a7f3d34cf8aab443dba0 2026-09-14 7374617475733a206f70656e

### DW-98: Whether an installed PWA returns from Google consent into the same storage partition that wrote the verifier was not established.
origin: spec-deferred 194da630c317
location: src/api/supabaseClient.ts:59-77
source_spec: `3-require-browser-initiated-auth-callbacks.md`
reason: Unverified. vite.config.ts:71 declares `display: 'standalone'`, and signInWithGoogle navigates the current context with window.location.href, which on the platforms checked keeps the round trip inside the app's own context and storage. What was not measured is an actual installed-PWA Google sign-in on a platform that hands OAuth to a separate browser context: there the returning `?code=` would find no verifier and be ignored, where the old implicit fragment carried the tokens themselves. Same failure mode as the private-window entry, a different trigger. Settle by completing one Google sign-in from the installed PWA on iOS and Android after deploy; if it fails, the fix is a storage adapter or a stated limitation, not a change to the flow type.
status: done 2026-09-15
archived: 2026-09-25
resolution: closed by human decision: Installed-PWA Google sign-in is an unmeasured sibling of DW-94; Google requires the same storage partition that wrote the verifier, and password sign-in covers a handoff to another browser context. No adapter.
decision: 2026-09-15 Close; extend DW-94's limitation without measuring — Installed-PWA Google sign-in is an unmeasured sibling of DW-94; Google requires the same storage partition that wrote the verifier, and password sign-in covers a handoff to another browser context. No adapter.
decision: 2026-09-15 Keep open until iOS and Android PWA sign-in are measured

### DW-99: storageService.getMessage / updateMessage / deleteMessage / toggleFavorite still reach any row in the messages store by id with no ownership check.
origin: spec-deferred f5bbde9a7366
location: src/services/storage.ts:157,227-276
source_spec: `7-partition-custom-messages-by-account.md`
severity: medium
reason: Verified at src/services/storage.ts:157 (getMessage returns any row) and :256-260 (toggleFavorite reads through it then writes isFavorite with no owner check). Pre-existing: none of these four were introduced or altered by this story, and the intent's Always list names only getAllMessages and getMessagesByCategory. Not reachable from the UI today because the ids a component can offer now come from the scoped `messages` array, but the service surface remains unscoped for any future caller.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-message-store-ownership-scoping
resolution-undo: ea1805a2ada35a4f2bffdb6ddfe19f128423b1fb03cc6e8e6f4e08bc94b3c14d 2026-09-14 7374617475733a206f70656e

### DW-100: messagesSlice.toggleFavorite set()s after an await with no identity capture or recheck.
origin: spec-deferred 50b8808c997c
location: src/stores/slices/messagesSlice.ts:130-148
source_spec: `7-partition-custom-messages-by-account.md`
severity: medium
reason: Verified at src/stores/slices/messagesSlice.ts:130-148: `await storageService.toggleFavorite(messageId)` is followed by an unguarded set() writing both `messages` and `messageHistory.favoriteIds`. Pre-existing and outside the seven actions the intent enumerates; AGENTS.md records the guard as copy-pasted at 19 sites with uneven coverage. A switch landing mid-flight appends the outgoing account's message id to the incoming account's favoriteIds.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-store-identity-guard-gaps
resolution-undo: 5ed869dbc9cc632ed55dafb4788b27e92f4377b334530e348b14959aaeb28d6d 2026-09-14 7374617475733a206f70656e

### DW-101: settingsSlice.initializeApp reads get().userId live at two points separated by an await, with no identity capture or recheck around its set({ messages }).
origin: spec-deferred c9cd7a4ea314
location: src/stores/slices/settingsSlice.ts:126,141
source_spec: `7-partition-custom-messages-by-account.md`
severity: low
reason: Verified at src/stores/slices/settingsSlice.ts:126,141 with set() at :143,:147 and get().updateCurrentMessage() at :151. Caused by this story (the argument is new), but initializeApp is guarded by a module-level isInitialized flag and an App-level ref, so it runs once per page load and no reachable interleaving was demonstrated. It is now the only messages writer without the guard idiom this story introduced elsewhere.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-store-identity-guard-gaps
resolution-undo: 5ed869dbc9cc632ed55dafb4788b27e92f4377b334530e348b14959aaeb28d6d 2026-09-14 7374617475733a206f70656e

### DW-102: The intent's I/O matrix states outcomes at three surfaces (service, store, UI) but the tests occupy two; the "AdminPanel shows none" half of row 1 is unasserted.
origin: spec-deferred cd5ea7d12745
location: src/components/AdminPanel/AdminPanel.tsx:26-30
source_spec: `7-partition-custom-messages-by-account.md`
severity: low
reason: No AdminPanel component test exists anywhere under tests/, and no E2E spec covers admin or custom messages. The store chain that would carry it (customMessagesLoaded: false re-firing AdminPanel.tsx:26-30) is verified to exist by reading, not by test. Story :73 sanctions this ("AdminPanel needs no change if the slice signature stays"), so it is a gap against the verbatim matrix rather than a deviation from the plan.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: tests/unit/components/AdminPanel.accountData.test.tsx renders the real AdminPanel over real fake-IndexedDB services and the real store, asserting A/B/A ownership at the UI surface the matrix named.

### DW-103: DeleteConfirmDialog calls deleteCustomMessage without await or catch, so a rejected delete closes the dialog as if it succeeded and surfaces as an unhandled rejection.
origin: spec-deferred 3c0512dcb4a2
location: src/components/AdminPanel/DeleteConfirmDialog.tsx:21-24
source_spec: `7-partition-custom-messages-by-account.md`
severity: low
reason: Verified at src/components/AdminPanel/DeleteConfirmDialog.tsx:21-24 (`deleteCustomMessage(message.id); onConfirm();`) against src/stores/slices/messagesSlice.ts:497-500, which re-throws. The missing await is pre-existing — messagesSlice re-threw before this story and BaseIndexedDBService.delete already threw on a DB error — but deleteForUser adds two new throw cases (signed out via requireOwner, and a row owned by someone else). Neither new case is reachable from the dialog today: the ids it offers come from the owner-scoped `customMessages` list and AdminPanel renders only behind a session. Settle by driving deleteCustomMessage through a rejection in a component test.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: DeleteConfirmDialog now awaits the deletion, blocks dismissal and duplicate submits while it is pending, and surfaces an accessible failure with retry/cancel instead of closing as if it succeeded. Covered by AdminPanel.accountData.test.tsx.

### DW-104: An unnamed partner is rendered as their full email address in the chat, while the own-name path falls back to the email prefix.
origin: spec-deferred a5c51df004b8
location: src/api/supabaseClient.ts (getPartnerDisplayName)
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
reason: getPartnerDisplayName returns the stored display_name verbatim and LoveNotes renders it. For a profile still carrying the trigger's email seed that value IS the email. Pre-existing: this function is untouched by story 8 and behaved identically before, because the old trigger also seeded display_name from the email. The fix is to share one seed-fallback classification between the own-name and partner-name readers.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-display-name-edit-and-fallback
resolution-undo: 2a5be6a21fc8557ab95cbf923102fd327464ac93f3ac85eee86f2e3bd7896463 2026-09-14 7374617475733a206f70656e

### DW-105: If a public.users row were ever absent while its auth user exists, the setup modal could never be satisfied, and the users INSERT policy now has no client caller.
origin: spec-deferred 05606ebe644a
location: src/components/DisplayNameSetup/DisplayNameSetup.tsx (zero-row branch)
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: medium (unverified)
reason: lookupOwnDisplayName maps PGRST116 to `unset`, which opens the modal, while DisplayNameSetup's plain UPDATE cannot create the row and `id` is outside the new column grant. No reachable path to that state was demonstrated: public.users.id is REFERENCES auth.users(id) ON DELETE CASCADE and no client code deletes profiles. What would settle it: whether any operator or admin path deletes a public.users row without deleting the auth user. The intent requires the INSERT policy be left untouched, so removing the now-callerless policy is out of scope here regardless.
status: done 2026-09-14
archived: 2026-09-25
resolution: closed by human decision: No client or cascade path produces a profile row without an auth user, the modal surfaces a visible error rather than failing silently, and the INSERT policy is deliberately pinned by supabase/tests/database/25_profile_name_email_ownership.sql:150-153.
decision: 2026-09-14 Unreachable; keep the policy — No client or cascade path produces a profile row without an auth user, the modal surfaces a visible error rather than failing silently, and the INSERT policy is deliberately pinned by supabase/tests/database/25_profile_name_email_ownership.sql:150-153.

### DW-106: Hosted evidence for the migration has not been recorded.
origin: spec-deferred 930d06819af2
location: n/a
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
reason: The story's execution list asks for a hosted refused email PATCH, a hosted own-name change, and green FN-GRANT checks against the hosted project. The migration reaches that project only through .github/workflows/deploy.yml on merge, so this evidence cannot be produced before the branch lands. Outstanding operator action.
status: done 2026-09-15
archived: 2026-09-25
resolution: closed by human decision: Hosted evidence substituted by local profile-name-email-ownership.spec.ts and pgTAP FN-GRANT checks; deploy.yml migrate has run on main after story 8.
decision: 2026-09-15 Close; accept local tests plus a successful db push — Hosted evidence substituted by local profile-name-email-ownership.spec.ts and pgTAP FN-GRANT checks; deploy.yml migrate has run on main after story 8.

### DW-107: The acceptance criterion "the name shows in chat after reload" is not covered end to end.
origin: spec-deferred 02bb20c02356
location: tests/e2e/auth/display-name-setup.spec.ts
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
reason: display-name-setup.spec.ts asserts the saved profile row and the app container after reload but never navigates to love notes; OwnDisplayName.test.tsx covers the chat rendering with getOwnDisplayName mocked. Closing this needs a partner-linked dedicated account, which the setup spec's throwaway nameless account does not have.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-display-name-edit-and-fallback
resolution-undo: 2a5be6a21fc8557ab95cbf923102fd327464ac93f3ac85eee86f2e3bd7896463 2026-09-14 7374617475733a206f70656e

### DW-108: The ledger entry migrated from this story's second deferred item lost its severity when it was written to deferred-work.md.
origin: spec-deferred 67f592004a06
location: _bmad-output/implementation-artifacts/deferred-work.md (DW-105)
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
reason: Verified by reading the block: `### DW-105` in _bmad-output/implementation-artifacts/deferred-work.md goes straight from `source_spec:` to `reason:` with no `severity:` line, while DW-104, DW-106 and DW-107 each carry `severity: low`. This spec's frontmatter records that same item as `severity: medium (unverified)`, so DW-105 is the only non-low severity of the four and it is the one the ledger dropped. Not repaired here: this run was instructed not to modify, re-open or rewrite existing ledger entries -- the orchestrator owns them. Raised through this list because it is the only channel back to the owner.
status: done 2026-09-15
archived: 2026-09-25
resolution: DW-105's `severity: medium (unverified)` restored. Confirmed against the source spec's frontmatter before writing it: the deferred item whose `location:` is `src/components/DisplayNameSetup/DisplayNameSetup.tsx (zero-row branch)` carries that value at `_bmad-output/specs/spec-security-remediation/stories/8-separate-profile-names-from-auth-identity.md:37`.

### DW-109: A phx_leave answered 'error' leaves the channel stuck in `leaving`, yet removeChannel still resolves, so the leave-wait clears and the reopen is handed a channel whose subscribe() is gated shut.
origin: spec-deferred ab6f498a5c7a
location: src/hooks/useRealtimeMessages.ts `releaseNoteChannel`
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: medium
reason: @supabase/phoenix assets/js/phoenix/channel.js:247-249 wires the close hook to "ok" and "timeout" only, so an 'error' leave never reaches `closed` and never runs `socket.remove(this)`. @supabase/realtime-js dist/module/RealtimeChannel.js:604-612 still resolves 'error', and RealtimeClient.js:254-259 skips `teardown()` unless the status is 'ok'. The same hole exists in moodSyncService's closingMoodChannels, which the intent told this work to mirror, so fixing it here alone would diverge the two. The `.catch()` in releaseNoteChannel guards a rejection the SDK never produces, and the test that exercises it uses a shape the real client cannot return.
status: done 2026-09-15
archived: 2026-09-25
resolution: REFUTED, and the refutation pinned rather than asserted. The wedged-channel state is unreachable on the installed @supabase/phoenix 0.4.5: `leave()` sets `state = leaving` (channel.js:242) before testing `canPush()` (:251), and `canPush()` requires `isJoined()` (:188, :326), so the check is always false and `leavePush.trigger("ok", {})` fires locally and synchronously. The close hook runs, `socket.remove(this)` runs, and `removeChannel` sees 'ok'. Measured: a leave the server never answers still resolves 'ok', still closes the channel, still removes it from the registry, and the next `channel(topic)` builds a fresh object. The sub-claim that both `.catch()`s guard a rejection the SDK cannot produce is TRUE and was acted on — `unsubscribe()` resolves 'ok' | 'timed out' | 'error' with no rejection path (RealtimeChannel.js:604-612) — so both comments now say the catch is a belt rather than the mechanism, and the test that drove a rejection is labelled as defensive. tests/unit/api/realtimeLeaveContract.test.ts turns red if an SDK bump reintroduces the wait.

### DW-110: CLOSED remains an unhandled terminal status, so a close the hook did not ask for leaves the topic permanently silent with no retry scheduled.
origin: spec-deferred 2b5328606176
location: src/hooks/useRealtimeMessages.ts `handleStatus`
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: medium
reason: subscribe() wires `_onClose(() => callback(CLOSED))` (@supabase/realtime-js dist/module/RealtimeChannel.js:148), but handleStatus retries only CHANNEL_ERROR and TIMED_OUT. Pre-existing: the baseline hook ignored CLOSED too. Any fix must distinguish the hook's own deliberate leave from a close it did not initiate, since ignoring CLOSED is load-bearing for the release path.
status: done 2026-09-15
archived: 2026-09-25
resolution: CONFIRMED and fixed. `RealtimeChannel.js:148` delivers CLOSED to the subscribe callback and `handleStatus` branched only on SUBSCRIBED, CHANNEL_ERROR and TIMED_OUT, so a close the app did not ask for left the topic silent for the rest of the mount with nothing logged. CLOSED now routes into the existing backoff. The entry's warning that ignoring CLOSED is load-bearing for the release path is not hypothetical — every deliberate leave produces one too, measured in realtimeLeaveContract.test.ts — so two guards separate them using state that already existed: the cleanup lowers `subscriptionActive` and the retry nulls `channelRef` before releasing, and `subscribe` is wrapped per channel so a status can be attributed. Written independently of `useScripturePresence`, which AGENTS.md forbids copying. Scoped to this entry's stated location: `moodSyncService` reports the same status but has no retry mechanism to route it into, raised as DW-138.

### DW-111: This is a third uncoordinated per-topic leave registry, against the repo's stated direction to route Realtime work through a shared one.
origin: spec-deferred 5770bf9b09b4
location: src/hooks/useRealtimeMessages.ts `closingNoteChannels`
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
reason: moodSyncService.ts:149 and ephemeralBroadcast.ts already hold their own; interactionService and the scripture hooks still take none. AGENTS.md says to route new Realtime work through moodSyncService's refcounted registry and never call supabase.channel() directly. Extracting the pair into realtimeSocket.ts would cover the whole channel namespace. Pre-existing duplication, widened rather than created by this change.
status: done 2026-09-14
archived: 2026-09-25
resolution: closed by human decision: Three registries is accepted pre-existing duplication; the realtime-note-channel-lifecycle bundle keeps useRealtimeMessages and moodSyncService in sync by applying the same leave fix to both, and ephemeralBroadcast's send chains serve a different purpose.
decision: 2026-09-14 Accept the duplication and close — Three registries is accepted pre-existing duplication; the realtime-note-channel-lifecycle bundle keeps useRealtimeMessages and moodSyncService in sync by applying the same leave fix to both, and ephemeralBroadcast's send chains serve a different purpose.

### DW-112: realtimeSocket.ts's header rationale quotes SDK behaviour that no longer matches the installed realtime-js, and this change newly depends on it.
origin: spec-deferred c8dd2018bb24
location: src/api/realtimeSocket.ts:1-46
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
reason: The header quotes `RealtimeClient.js:213-219` disconnecting as soon as the last channel is removed. In 2.116.0 removeChannel only tears down on 'ok' (dist/module/RealtimeClient.js:254-259); the disconnect moved to `_remove` -> `_schedulePendingDisconnect`, with `_disconnectOnEmptyChannelsAfterMs` defaulting to 2x heartbeatIntervalMs (:646-647), and `channel()` cancels it (:340). The ~100ms window the helper waits out is likely unreachable on a rejoin now. The gate is cheap and harmless; the comment justifying it should be re-verified.
status: done 2026-09-15
archived: 2026-09-25
resolution: CONFIRMED, and worse than filed. `realtimeSocket.ts:7-10` quoted `if (this.channels.length === 0) { this.disconnect(); }`, which no longer exists: `removeChannel` only tears down on 'ok' (RealtimeClient.js:254-260), the disconnect moved to `_remove` -> `_schedulePendingDisconnect` and is deferred by `_disconnectOnEmptyChannelsAfterMs`, which defaults to twice the 25s heartbeat and is not overridden here — a 50 SECOND window, not ~100ms — and `channel()` cancels it on reopen (:340). `_setConnectionState` is gone entirely, taking the 100ms fallback timer with it, and `isDisconnecting()` now reads WebSocket.CLOSING directly. The header is rewritten against 2.116.0. `waitForSocketReady` is KEPT: the race it was written for is unreachable on a rejoin, but it still describes a genuinely closing socket, which sign-out produces, and it costs one boolean read. `moodSyncService`'s matching docblock carried the same stale citations and is corrected alongside.

### DW-113: Giving up after five retries is entrenched with no exit and no signal to the UI, and closingNoteChannels is unobservable from tests.
origin: spec-deferred a9a9ffc293cb
location: src/hooks/useRealtimeMessages.ts `handleStatus` max-retry branch, and the hook's return value
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
reason: handleStatus returns after the max-retry check, leaving the errored channel in channelRef and in client.channels, and the hook returns {} so no consumer can tell the feed is dead; moodSyncService at least keeps lastStatus and replays it. closingNoteChannels is unexported, so a wedged entry and an empty map look identical from outside the module. Pre-existing give-up behaviour: the baseline had the same five-retry ceiling and the same empty return value.
status: done 2026-09-15
archived: 2026-09-25
resolution: fixed in all three halves. The retry ceiling released nothing, leaving the dead channel in `channelRef` and in the client registry — and since a join is gated on the channel being closed, that made the topic unjoinable by any later consumer, not just this hook; it is handed back now. The hook returned `{}`, so its one terminal state was invisible; it now reports a status, `useLoveNotes` passes it through, and `LoveNotes` renders it when the feed is reconnecting or has given up. `closingNoteChannels` stays unexported: the reported status is what makes the wedged state observable, which is what the entry was actually asking for, and the existing leave-wait cases already observe the registry indirectly.

### DW-114: Both DW ledger entries' `location:` fields point at the wrong code, so a future reader reconciling the bundle against the ledger lands in the wrong block.
origin: spec-deferred 35b1312c2b70
location: this ledger, DW-87 and DW-91 `location:` fields (the bundle intent that carried the correct citations was `.bmad-loop/runs/20260914-114531-81a7/`, which is gitignored and no longer readable)
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
reason: Against baseline d3306502, DW-87's cited src/hooks/useRealtimeMessages.ts:190-196 is inside the SUBSCRIBED snapshot comment, not the retry; DW-91's :215-232 is the backoff block, not the cleanup. The intent prose citations (:260, :311, :174) do match the baseline verbatim, and the implementation followed the prose. Not fixed here: this run is directed not to edit the deferred-work ledger.
status: done 2026-09-15
archived: 2026-09-25
resolution: DW-87's and DW-91's `location:` fields corrected, and re-pointed at symbols with the baseline noted rather than bare line numbers, since the file has changed since d3306502 and a number alone would go stale again. This entry's own location is repaired under DW-115.

### DW-115: The `location:` fields this bundle wrote into the DW ledger are unreliable: one points into a gitignored run directory that cannot be opened later, and the rest land on comment lines or carry no line
origin: spec-deferred 169b5ae59949
location: _bmad-output/implementation-artifacts/deferred-work.md
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
reason: DW-114's location is `.bmad-loop/runs/20260914-114531-81a7/bundles/realtime-channel-rejoin-lifecycle/intent.md`, but `.gitignore` lists `.bmad-loop/runs/`, and AGENTS.md records that a deleted run directory is unrecoverable -- so the one entry whose whole subject is "location fields point at the wrong code" files a location a future reader cannot open. In the same append, DW-111's `src/hooks/useRealtimeMessages.ts:69` is a comment line (the registry it describes is the `const closingNoteChannels` declaration below it), DW-109's `:79-96` starts on a blank docblock line and runs past the end of `releaseNoteChannel`, and DW-110 and DW-113 carry no line range while DW-87, DW-91, DW-109, DW-111 and DW-112 all do. Not repaired here: this run is directed not to modify, re-open or rewrite ledger entries, and the orchestrator owns them.
status: done 2026-09-15
archived: 2026-09-25
resolution: the six `location:` fields corrected. DW-109, DW-110, DW-111 and DW-113 now name symbols rather than line numbers or nothing, which is what survives an edit to the file. DW-114's location no longer points into `.bmad-loop/runs/`, which is gitignored and, per AGENTS.md, unrecoverable once deleted — it names this ledger and records that the bundle intent carrying the correct citations is no longer readable.

### DW-116: The ledger's own reason text states that the run must not edit the ledger, while the same change rewrites two entry statuses and appends six new entries to it.
origin: spec-deferred e17ee324ad13
location: _bmad-output/implementation-artifacts/deferred-work.md
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
reason: DW-114's reason reads "Not fixed here: this run is directed not to edit the deferred-work ledger", and the DW-105 entry above it reads "this run was instructed not to modify, re-open or rewrite existing ledger entries -- the orchestrator owns them"; the same diff sets DW-87 and DW-91 to `status: done 2026-09-14` with `resolution:` and `resolution-undo:` lines and appends DW-109 through DW-114. Both statements are true of different edits -- the run does not touch OTHER entries, while its own done-markers and new entries are exactly what it is supposed to write -- but neither says so, so the next reader meets a file that contradicts itself. Needs a sentence distinguishing the edits the run owns from the ones it does not; the orchestrator owns that text.
status: done 2026-09-15
archived: 2026-09-25
resolution: a paragraph at the top of this file now states which edits a run owns — its own entries' status/resolution, and its own appends — and which belong to the orchestrator. The contradiction the entry describes was real and both halves were true of different edits; what was missing was anyone saying so.

### DW-117: An eighth site, src/services/moodSyncPayload.ts:58, reads MoodEntry.moods with the same bare truthy-plus-length idiom and was left unguarded.
origin: spec-deferred 717f9a6f63ec
location: src/services/moodSyncPayload.ts:58
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
reason: `const moodTypes = mood.moods && mood.moods.length > 0 ? mood.moods : [mood.mood];` reads the same field as the seven converted sites. Its output is both the sync request body (src/api/moodSyncService.ts:197, src/sw.ts:169) and the change-detection fingerprint (moodSyncPayload.ts:85-86), so a truthy non-array would be sent to the server verbatim. Pre-existing and outside this bundle's four named sites: it feeds a payload, not a MOOD_CONFIG deref. No local writer can produce a non-array today -- addMoodEntry takes MoodType[] (moodSlice.ts:38). Every existing test feeds it a real array or undefined.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: src/services/moodSyncPayload.ts now projects through the shared normalizer (normalizeMoodValues) and throws before the network on a row with no recognized values, replacing the bare truthy-plus-length idiom.

### DW-118: The guard tests the container, not the elements: a genuine MoodType[] holding an unknown mood string still throws at every one of the seven sites.
origin: spec-deferred cc319fe80d55
location: src/components/MoodHistory/MoodDetailModal.tsx:152, src/components/MoodHistory/CalendarDay.tsx:103
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: medium
reason: MoodDetailModal.tsx:152-157 runs `MOOD_CONFIG[m].icon` per element, CalendarDay.tsx:103 runs `MOOD_CONFIG[primaryMood].bgColor`, and MoodTracker.tsx renders `selectedMoods.map((m) => MOOD_CONFIG[m].label)`. Array.isArray says nothing about element validity. The Supabase path is protected by MoodTypeSchema, but the IndexedDB path that feeds these three components applies no schema. Pre-existing and identical at the three sites that adopted the guard earlier, so not caused by this change. What would settle reachability: whether a stored IndexedDB row can hold a mood string outside the MOOD_CONFIG keys -- for example a retired mood key left behind by an older app version.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: src/types/moods.ts is one canonical twelve-key vocabulary with element-level validation; all seven consumers normalize through it, so an unknown mood string can no longer reach a MOOD_CONFIG lookup. Covered by tests/unit/services/moodNormalization.test.ts and the display cases in moodArrayGuards.test.tsx.

### DW-119: The offline-first IndexedDB read path normalizes nothing, so the three components that read it each carry their own per-consumer guard instead.
origin: spec-deferred 7af76122fac6
location: src/services/moodService.ts:255
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
reason: moodSlice.loadMoods (moodSlice.ts:160-171) calls moodService.getAllForUser (src/services/moodService.ts:255-264), which filters by userId and returns raw rows with no shape check, and the same is true of getMoodsInRange as called from MoodHistoryCalendar.tsx:81. The Supabase side is normalized at its boundary; the larger path is not. Deferred rather than fixed because the intent scoped this bundle to four named consumer sites and framed the work as defensive hardening at those sites.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: the offline-first IndexedDB read path normalizes at the service boundary — moodService display reads return normalized copies and hide wholly invalid rows, while the raw pending queues keep them for accounting — so the per-consumer guards are no longer each component’s own problem.

### DW-120: DW-117 dismisses itself with an argument DW-119 contradicts: moodSyncPayload is fed from the unvalidated IndexedDB path, not from addMoodEntry, so its real exposure is higher than filed.
origin: spec-deferred 23b5564b69a8
location: src/services/moodSyncPayload.ts:58, src/api/moodSyncService.ts:337
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: medium
reason: DW-117 argues "No local writer can produce a non-array today -- addMoodEntry takes MoodType[]". That reasons about the writer's signature, but the read path is IndexedDB: src/api/moodSyncService.ts:337 `const unsyncedMoods = await moodService.getUnsyncedMoods(currentUserId);` feeds :186 `const moodInsert: MoodInsert = moodSyncPayload(mood, mood.userId);`. That is the same path DW-119 says normalizes nothing. Either the IndexedDB path can hold a non-array -- in which case moodSyncPayload ships it into the request body and the change fingerprint, a worse outcome than a render crash -- or it cannot, in which case the four guards this bundle added are equally unreachable. The two entries argue from mutually exclusive premises. Secondary: the cited signature is at moodSlice.ts:39, not :38 (:38 is the comment `// Actions`), and reads `MoodEntry['mood'][]`. Not fixed here: the intent forbids touching moodSyncPayload.ts:58, and this run is directed not to edit the ledger.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: the contradiction is settled the way this entry framed it. moodSyncPayload is fed from the IndexedDB path, so it validates there: the shared payload/fingerprint projection now normalizes and fails before either writer sends. Closed together with DW-117 and DW-119 rather than as separate work.

### DW-121: Nothing pins the Array.isArray idiom, so the consistency this bundle bought decays on the next PR that copies the surviving truthy form.
origin: spec-deferred 40c86f3fe220
location: eslint.config.js, src/services/moodSyncPayload.ts:58
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
reason: The change's only stated value is that "a reader copying the idiom can no longer copy the wrong one", but the wrong one is still in the tree: src/services/moodSyncPayload.ts:58 reads `const moodTypes = mood.moods && mood.moods.length > 0 ? mood.moods : [mood.mood];`. No lint rule, no-restricted-syntax entry, or grep-based test enforces the invariant. Not fixed here: any enforcement is config surface beyond the intent's "one-expression shape guard per site", and the rule would immediately flag the one line the intent forbids touching.
status: done 2026-09-15
archived: 2026-09-25
resolution: SUPERSEDED, no lint rule added. The entry's premise is that the wrong idiom survives at `src/services/moodSyncPayload.ts:58`, `mood.moods && mood.moods.length > 0 ? mood.moods : [mood.mood]`. Commit 5dd934b0 replaced that line with `normalizeMoodValues(mood.mood, mood.moods)`; `grep -rn "\.moods && .*\.moods\.length" src/` now returns nothing, and the single array-shape decision lives at `src/types/moods.ts:29`. There is no surviving form to copy, so the rule would pin an invariant that already has exactly one home.

### DW-122: Seven hand-rolled copies of one expression and four separate MOOD_CONFIG definitions mean DW-118's element validation would need four key sets rather than one.
origin: spec-deferred 0ac06de3be9c
location: src/components/MoodHistory/CalendarDay.tsx:23, src/components/MoodTracker/MoodTracker.tsx:57
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
reason: All seven guarded sites hand-roll `Array.isArray(x) && x.length > 0 ? x : [fallback]`: moodSlice.ts:394, CalendarDay.tsx:79, MoodDetailModal.tsx:97, PartnerMoodView.tsx:673, PartnerMoodDisplay.tsx:112, MoodTracker.tsx:177, MoodHistoryItem.tsx:44. MOOD_CONFIG is itself defined four times -- MoodDetailModal.tsx:27, CalendarDay.tsx:23, PartnerMoodView.tsx:35, MoodTracker.tsx:57 (measured with grep). A single normalizeMoods() would collapse the expression and turn DW-118 into a one-line change. Not fixed here: the intent scopes this to a one-expression shape guard per site and forbids type-level changes, so extracting a shared normalizer is a different piece of work.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: src/types/moods.ts holds the single normalizer and vocabulary; the seven hand-rolled copies of the expression now call it. The four MOOD_CONFIG definitions are kept deliberately — they carry different per-surface icons and styling — but are typed against the one MoodType.

### DW-123: The sibling private-broadcast path, mood-updates:<partnerId>, still has no browser-level Realtime coverage; DW-90 is closed for love notes only.
origin: spec-deferred de21e27d0575
location: tests/e2e/partner/partner-mood.spec.ts
source_spec: `spec-dw-90-realtime-browser-e2e.md`
severity: low
reason: src/api/moodSyncService.ts:257 runs the same composition (private topic, sendEphemeralBroadcast, store, UI) under the same policy migration 20260912010000_private_couple_broadcast_policies.sql, whose predicates cover both prefixes. grep -c "realtime\|broadcast" tests/e2e/partner/partner-mood.spec.ts returns 0, and the only other tests/e2e files mentioning realtime are the interaction specs, whose own header states they do not exercise live Realtime. Pre-existing: this story's intent names one deliverable, "sends a love note from one context and asserts it arrives live in the other", so the mood leg was never in scope for it.
status: done 2026-09-15
archived: 2026-09-25
resolution: tests/e2e/partner/partner-mood-realtime.spec.ts, the sibling of the notes spec DW-90 produced. Two contexts from this worker's own pooled pair, the receiver parked until PartnerMoodView reports SUBSCRIBED on the console, the 202 asserted before the UI, and the receiving page never reloaded. Verified non-vacuous: with the sender untouched and the receiver listening for a different event name, the send still answers 202 and the delivery assertion fails.

### DW-124: `resetPasswordForEmail` composes the same `origin + BASE_URL` prefix as the Google flow, but its composed link is asserted at no base, production or dev.
origin: spec-deferred 6d932a2a3909
location: src/api/auth/actionService.ts:97
source_spec: `spec-dw-97-production-base-redirect-assertion.md`
severity: low
reason: `src/api/auth/actionService.ts:97` is ``redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}reset-password` ``, and the path join is correct only because `BASE_URL` ends in `/`. Measured: `grep -rn "reset-password" tests/ src/` (excluding `tests/e2e-archive/`) returns that one source line and nothing under `tests/`; the only other reference, `src/api/auth/__tests__/authServices.test.ts:41`, registers `resetPasswordForEmail` as a mock and never inspects its options. Pre-existing: the DW-97 intent names only the authorize URL's `redirect_to`, so this change neither caused nor exposed it. Settle by adding a sibling case that stubs `BASE_URL` to the production base and asserts the reset link is `http://localhost:3000/My-Love/reset-password`.
status: done 2026-09-15
archived: 2026-09-25
resolution: a sibling case in tests/unit/api/supabaseClientAuthFlow.test.ts pins the composed reset link at the production base, copying the authorize-URL case's `loadConfigFromFile` binding and env leak guard, and capturing `redirect_to` from the recover request rather than restating the template. Verified: dropping BASE_URL from `actionService.ts:97` turns it red.

### DW-125: `navigationSlice.setView`'s production branch and `App.getRoutePath`'s base-stripping branch read the same `import.meta.env.BASE_URL` this story pinned for the authorize URL, and neither branch is
origin: spec-deferred 198ce5879b5a
location: src/stores/slices/navigationSlice.ts:63, src/App.tsx:179-180
source_spec: `spec-dw-97-production-base-redirect-assertion.md`
severity: medium
reason: `src/stores/slices/navigationSlice.ts:63` is `const fullPath = base === '/' ? basePath : base.slice(0, -1) + basePath;` and `src/App.tsx:179-180` is `if (base !== '/' && pathname.startsWith(base)) { return pathname.slice(base.length - 1); }`. Both are production-only branches: every test runs at `BASE_URL === '/'`, which takes the other arm each time. Demonstrated by the review's verification-gap layer -- rewriting `navigationSlice.ts:63` to `base + basePath` and `App.tsx:180` to `return pathname;` left `npx vitest run` at 91 files / 1705 passed, both mutants green. On the deployed site those two edits emit `/My-Love//photos` and then fail base-stripping on reload, so no `currentView` arm matches and the app resets to home. E2E cannot reach it either: `playwright.config.ts:178` is `command: 'npx vite --mode test'` and `vite.config.ts:11` serves `/` off production. Pre-existing: this story's intent names only the authorize URL's `redirect_to` and its Never forbids touching `src/`, so
status: done 2026-09-15
archived: 2026-09-25
resolution: both production branches now covered, and the cause fixed rather than the symptom. They are inverse operations that lived in different files with nothing asserting either, which is why the round trip — the property that actually matters — could not be expressed at all; they are now `withBasePath` and `stripBasePath` in `src/utils/basePath.ts`, used by both call sites. tests/unit/utils/basePath.test.ts stubs BASE_URL to the production base with hard-coded expectations rather than interpolating it on both sides. Both mutants the entry named now fail. This is unit-level evidence, not deployed-site evidence: no browser runs at the production base, and DW-93 still carries the hosted half.

### DW-126: DW-97's ledger entry names two files and is closed whole, but only the unit half was addressed and the resolution line records neither the carve-out nor the substituted settle mechanism.
origin: spec-deferred 59ad7c8a9014
location: _bmad-output/implementation-artifacts/deferred-work.md (DW-97)
source_spec: `spec-dw-97-production-base-redirect-assertion.md`
severity: low
reason: DW-97's `location:` is `tests/unit/api/supabaseClientAuthFlow.test.ts / tests/e2e/auth/google-oauth.spec.ts` and its reason covers `both new assertions`. Verified: `tests/e2e/auth/google-oauth.spec.ts:68` still reads `expect(authorizeParams.get('redirect_to')).toBe(appBaseUrl + '/');` and this story's Never excludes it deliberately (`the deployed-origin round-trip stays operator work under DW-93`). Separately, DW-97's reason ends `Settle by asserting the authorize URL's redirect_to once against a production-mode build, or by reading it during the outstanding deployed-site sign-in.` -- what shipped is a stubbed `BASE_URL` under happy-dom bound to `vite.config.ts` via `loadConfigFromFile`, which is neither. The rationale for accepting that substitution lives only in this spec's triage log, not in the ledger a later sweep reads. Not fixable from this session: the orchestrator owns ledger entry status and resolution text, and this story's Never forbids editing the ledger. Settle by
status: done 2026-09-15
archived: 2026-09-25
resolution: DW-97's resolution line rewritten to record both the E2E carve-out and the substituted settle mechanism. See that entry.

### DW-127: storageService.updateMessage merges `updates` unfiltered, so a caller who may see a row can reassign its owner or convert a shared daily row into a private one.
origin: spec-deferred 33d30b016bed
location: src/services/storage.ts:275
source_spec: `spec-dw-99-message-store-ownership-scoping.md`
severity: medium
reason: src/services/storage.ts:275 writes `{ ...message, ...updates, id: message.id }`. The id is now pinned to the checked row, but `userId` and `isCustom` still pass straight through, so `updateMessage(myRowId, { userId: other }, me)` donates a row and `updateMessage(dailyId, { isCustom: true, userId: me }, me)` takes a shared bundled row out of the partner's rotation pool. Pre-existing: the unfiltered spread predates this change. The repo's stronger door already solves it with an explicit field allowlist at src/services/customMessageService.ts:335-342. No production caller passes arbitrary `updates` today — src/stores/slices/messagesSlice.ts:138 is the only production call of any of the four methods, and it calls toggleFavorite.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: storageService.updateMessage now requires signed-in ownership of a custom row and applies an editable-field allowlist, so protected fields including the owner cannot be reassigned, and a denied or missing write throws instead of silently succeeding.

### DW-128: Shared daily rows stay arbitrarily updatable and deletable by every caller, signed out included, because the by-id guard enforces visibility rather than ownership.
origin: spec-deferred 831a770c8b3c
location: src/services/storage.ts:261,291
source_spec: `spec-dw-99-message-store-ownership-scoping.md`
severity: medium
reason: src/services/storage.ts isVisibleTo returns true unconditionally for `!isCustom` rows, so `deleteMessage(dailyId, null)` and `updateMessage(dailyId, { text }, B)` both succeed. The rule had to be visibility for toggleFavorite — Home favorites the daily message through it (src/components/DailyMessage/DailyMessage.tsx:157) — but updateMessage and deleteMessage have no production caller and were widened on that same rationale. The repo holds both rules at once: tests/unit/services/customMessageService.ownership.test.ts:326 asserts the same daily row is NOT editable through customMessageService. A deleted daily row does not heal: src/stores/slices/settingsSlice.ts:129 re-seeds only when the whole visible set is empty. Settle by deciding whether the two callerless writers should take customMessageService's stricter isOwnedBy rule (src/services/customMessageService.ts:110).
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: readable shared daily rows are separated from writable owned custom rows. Generic update and delete enforce ownership rather than visibility; favoriting no longer routes through updateMessage and has its own account-keyed write.

### DW-129: One row-level isFavorite flag is shared by every account on a device, so each partner sees and can clear the other's favorited daily messages.
origin: spec-deferred c98a4ba7aa0c
location: src/types/index.ts:21
source_spec: `spec-dw-99-message-store-ownership-scoping.md`
severity: medium
reason: src/types/index.ts:21 gives Message a single `isFavorite` boolean and the bundled daily rows are shared by both accounts, so toggleFavorite on a daily row writes a flag the partner reads. Pre-existing and schema-level — the fix is per-account favorite storage, well past this change's service boundary.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved on branch fix/account-data-mood-validation: favorites moved to a dedicated message-favorites store keyed [messageId, userId] with a by-account index, added by the existence-gated v8→9 upgrade in dbSchema.ts. The one-time migration carries only known-owner custom favorites and never assigns unattributed shared flags; sign-out scrubs the projections and favoriteIds is no longer persisted or hydrated.
decision: 2026-09-14 Build per-account favorites — Move favorite state off the shared Message row onto per-account storage. Add a favorites store or index keyed on (messageId, userId) in src/services/dbSchema.ts alone, bumping DB_VERSION and gating the upgrade branch on whether the store exists rather than on oldVersion < N, and plan how the existing shared isFavorite booleans on daily rows are carried over or dropped. Then update storage.ts's toggleFavorite and getMessage, messagesSlice.ts's toggleFavorite and messageHistory.favoriteIds, and the UI readers including DailyMessage.tsx, and make sure the new account-scoped field is added to signedOutState() in authSlice.ts in the same commit so a sign-out does not leak it.
decision: 2026-09-14 Build per-account favorites — Move favorite state off the shared Message row onto per-account storage. Add a favorites store or index keyed on (messageId, userId) in src/services/dbSchema.ts alone, bumping DB_VERSION and gating the upgrade branch on whether the store exists rather than on oldVersion < N, and plan how the existing shared isFavorite booleans on daily rows are carried over or dropped. Then update storage.ts's toggleFavorite and getMessage, messagesSlice.ts's toggleFavorite and messageHistory.favoriteIds, and the UI readers including DailyMessage.tsx, and make sure the new account-scoped field is added to signedOutState() in authSlice.ts in the same commit so a sign-out does not leak it.

### DW-130: A display name can be set once at signup and never changed, because the only form that writes it is unreachable afterwards.
origin: operator report during post-merge verification of sweep 7, 2026-09-14
location: src/App.tsx:581
severity: medium
reason: `DisplayNameSetup` is the only UI that writes `display_name`, and src/App.tsx:581 renders it only when `needsDisplayName`, which src/App.tsx:301 sets solely on `result.status === 'unset'`. Nothing under src/components/Settings/ references display_name, so once a name is chosen there is no route back to that form. The backend already supports the change and needs no work: policy `users_update_self_safe` is `USING ((select auth.uid()) = id)`, `authenticated` holds UPDATE on only (display_name, updated_at) on the hosted project, and DisplayNameSetup.tsx:102-108 already issues `.update({ display_name, updated_at }).eq('id', user.id)`. The work is a settings entry point that reopens that form prefilled with the current name -- no schema, migration or grant change. Any edit surface must keep the write-side refusal of a name equal to the account email (DisplayNameSetup.tsx:85), because supabaseClient.ts:373-376 classifies a stored name equal to SEED_FALLBACK_NAME or the account email as 'unset' and would otherwise re-prompt the user forever. Related: DW-104, where a partner who never chose a name renders as their full email address in the love-notes chat.
status: done 2026-09-14
archived: 2026-09-25
resolution: resolved by sweep bundle dw-display-name-edit-and-fallback
resolution-undo: 2a5be6a21fc8557ab95cbf923102fd327464ac93f3ac85eee86f2e3bd7896463 2026-09-14 7374617475733a206f70656e

### DW-131: A `?code=` whose exchange fails in the browser that started the flow -- the ordinary expired-or-reused code -- still ends on the login screen with nothing to read.
origin: spec-deferred 1af676a73b92
location: src/api/supabaseClient.ts:161
source_spec: `spec-dw-95-96-auth-callback-messages.md`
severity: medium
reason: `getAuthCallbackOutcome` returns null for it (`src/api/supabaseClient.ts:161`, the `error ||` half of the guard), and a unit case now pins that answer. Pre-existing: every callback was silent before this change, and the bundle scoped the fix to exactly two outcomes, so naming a third is a product decision rather than a correction. Probably the most common real callback failure. Settle by deciding whether a third recoverable message is wanted and what it should say.
status: done 2026-09-15
archived: 2026-09-25
resolution: a third outcome, `code-expired`, with its own copy. The branch is wider than the name — any exchange failure lands there, a GoTrue 5xx included — and the message still names expiry because the recovery is identical whichever it was, and copy vague enough to cover every cause would be indistinguishable from `provider-error`. An error on a load carrying no callback at all stays silent, as before. Closes the incidental gap that `provider-error` had no render coverage.

### DW-132: A password sign-in that resolves with neither an error nor a session leaves the login screen with no feedback at all, and now also clears the callback notice.
origin: spec-deferred 50f5b0ba3a4a
location: src/components/LoginScreen/LoginScreen.tsx:88-103
source_spec: `spec-dw-95-96-auth-callback-messages.md`
reason: `LoginScreen.handleSubmit` branches on `result.error` then `result.session` (`src/components/LoginScreen/LoginScreen.tsx:88-103`) with no else, and `setNoticeDismissed(true)` has already run. The dead-end branch predates this change; the change only adds the cleared notice. Unverified: nothing was found that makes `signInWithPassword` answer with neither, so the state may be unreachable. Settle by checking whether any GoTrue path (MFA challenge, unconfirmed identity) returns a null session with a null error, and adding an else branch if so.
status: done 2026-09-15
archived: 2026-09-25
resolution: REFUTED at the installed SDK, and guarded anyway. `dist/module/GoTrueClient.js:960-962` (the build Vite resolves; the CJS build is the same code at different offsets) substitutes an `AuthInvalidTokenResponseError` for exactly the null-session/null-error shape before it can reach a caller, and all four returns in `signInWithPassword` carry an error or a session — so the missing `else` is unreachable through auth-js 2.116.0. The `else` was added regardless, because `AuthResult` (src/api/auth/types.ts:8-12) declares both fields nullable and the SDK is pinned only by `^2.116.0`. Its test stubs `actionService.signIn`, our own boundary, rather than mocking an SDK state that cannot occur.

### DW-133: A third reader of `users.display_name` still renders a seeded partner's own email address as their name, on the partner-mood surface.
origin: spec-deferred 6ea62add7c44
location: src/api/partnerService.ts:88 (rendered at src/components/PartnerMoodView/PartnerMoodView.tsx:535,565,628)
source_spec: `spec-dw-104-107-130-display-name-edit-and-fallback.md`
severity: medium
reason: `partnerService.getPartner` builds `displayName: partnerRecord.display_name || partnerRecord.email || 'Partner'`, applying no seed rule, and that value reaches `partnerSlice` and is rendered as "<name>'s Moods" and "Connected with <name>". For the exact DW-104 couple -- a partner row still carrying `sync_user_profile()`'s email seed -- love notes now correctly shows 'Partner' while the partner-mood view still shows the full address from the same stored row. No test reaches that `||` chain: the store test stubs `getPartner` with fixtures that already carry a displayName, and the only spec rendering PartnerMoodView passes `partner: null`. Pre-existing and outside this bundle's intent, which names `getPartnerDisplayName` alone.
status: done 2026-09-15
archived: 2026-09-25
resolution: `partnerService.getPartner` now applies `isSeedFallbackName`, the predicate `getPartnerDisplayName` has used since DW-104, so the two readers of `PartnerInfo.displayName` cannot disagree again. Narrower than this first read: `partnerService.ts:155` (`searchUsers`) and `:274` (the request user map) still compose `display_name || email || 'Unknown'`, and `searchUsers` renders at `PartnerMoodView.tsx:426`. Those are deliberately left alone — in a list of people to search for and link with, the address is the identifier you are searching by, not a name standing in for someone you already know — but "the readers of that column" was too broad and is corrected. The `||` chain never fell through because the seed is a non-empty string in all three COALESCE cases. `getPartner` had no test at all; the new one repeats the sibling contract's seed table verbatim, and 9 of its 14 cases fail against the old chain.

### DW-134: Two sibling destructive buttons still fail WCAG AA contrast with white text on `bg-red-500`.
origin: spec-deferred b30b9041cf61
location: src/components/Settings/AnniversarySettings.tsx:207 and src/components/PhotoGallery/PhotoViewer.tsx:671
source_spec: `spec-dw-104-107-130-display-name-edit-and-fallback.md`
severity: low
reason: Measured against this repo's Tailwind 4.3.3 palette: `--color-red-500` is `oklch(63.7% 0.237 25.331)` = #fb2c36, which is 3.82:1 against #ffffff -- below the 4.5:1 AA floor, and the exact figure axe reported for the events delete-confirm button before it was moved to `bg-red-600` (#e7000b, 4.76:1) in this change. The same `bg-red-500` + `text-white` pairing remains on the anniversary reset button and the photo delete button. Neither sits under an axe scan today, so both are silently non-compliant. Pre-existing; only the events button was touched here because only it was under a scan this change's page-height increase brought into evaluation.
status: done 2026-09-15
archived: 2026-09-25
resolution: both buttons moved to bg-red-600/hover:bg-red-700, the precedent set in 2f56c7df. Computed from the installed palette and matching this entry's figures: red-500 is #fb2c36 at 3.82:1, red-600 is #e7000b at 4.76:1. No axe scan was added — AnniversarySettings carries no test ids and the one existing axe spec scopes itself away from that component on purpose — so the guard generalises instead: tests/unit/a11y/whiteOnColorContrast.test.ts measures every text-white + bg-<colour>-<shade> pairing in src/ against the palette read from node_modules at run time. Six pairings were already below the floor. Two are in the frozen scripture feature and excluded wholesale; four are recorded with measured ratios and raised as DW-139, DW-140, DW-141 and DW-142. Two of those four were invisible to the guard as first written — it matched only `className="…"` and read only Tailwind's built-in palette — which independent review caught before this landed.

### DW-135: initializeApp's mid-flight cases all change userId as well as authSessionVersion, so dropping the version half of stillCurrent() in settingsSlice stays green.
origin: spec-deferred c2486f7a296d
location: tests/unit/stores/settingsSlice.initializeApp.test.ts:215-335
source_spec: `spec-dw-100-101-store-identity-guard-gaps-2.md`
severity: medium
reason: The three mid-flight cases at settingsSlice.initializeApp.test.ts:215-335 set userId to USER_C or null whenever they bump authSessionVersion. toggleFavorite has a same-account re-login case; initializeApp does not. Pre-existing in 84e6c8ea, not introduced by this pass.
status: done 2026-09-15
archived: 2026-09-25
resolution: SUPERSEDED by commit dfca89a9, and verified by mutation rather than by reading. `tests/unit/stores/settingsSlice.initializeApp.test.ts` now carries a version-only case (userId unchanged, authSessionVersion bumped); deleting the version half of `stillCurrent()` turns three cases red.

### DW-136: No case changes identity a second time while the stale-path loadMessages() handoff is in flight, so deleting the inner pair recheck in the .then() stays green.
origin: spec-deferred 2102472b0dc6
location: src/stores/slices/settingsSlice.ts:163-165
source_spec: `spec-dw-100-101-store-identity-guard-gaps-2.md`
severity: low
reason: settingsSlice.ts:163-165 re-checks userId and authSessionVersion before updateCurrentMessage(). The three handoff cases settle the handoff under a still-current incoming identity. Pre-existing in 84e6c8ea.
status: done 2026-09-15
archived: 2026-09-25
resolution: SUPERSEDED by commit dfca89a9, verified by mutation. "withholds the handoff completion when a second version-only change lands" drives a second identity change while the handoff is in flight; deleting the inner recheck in the `.then()` turns it red.

### DW-137: Nothing makes the initializeApp stale-path handoff chain reject, so deleting its .catch() stays green. The test double's loadMessages also does not swallow errors the way production does.
origin: spec-deferred 8dae3341d08c
location: src/stores/slices/settingsSlice.ts:171-173
source_spec: `spec-dw-100-101-store-identity-guard-gaps-2.md`
severity: low
reason: settingsSlice.ts:171-173 attaches .catch() because nothing awaits the chain. settingsSlice.initializeApp.test.ts:124-132's loadMessages rethrows into that catch, unlike messagesSlice.ts:97-99 which swallows. Pre-existing in 84e6c8ea.
status: done 2026-09-15
archived: 2026-09-25
resolution: SUPERSEDED by commit dfca89a9, verified by mutation: deleting the `.catch()` turns "handles a thrown handoff completion without an unhandled rejection" red. The entry's second half was still true and is fixed — the test double's `loadMessages` rethrew where production swallows (messagesSlice.ts:105-107 — the `catch` block itself; `:104` is the line above it), which gave the chain a rejection route production does not have. It now swallows, and the mutant still dies, so the case was passing for the right reason.

### DW-138: moodSyncService reports an unsolicited CLOSED but has no rejoin for it, so a mood topic closed by the server stays silent for the life of the page.
origin: raised while closing DW-110, 2026-09-15
location: src/api/moodSyncService.ts `subscribeMoodUpdates`, the `.subscribe((status) => ...)` callback
severity: medium
reason: DW-110 was fixed at its stated location, `useRealtimeMessages`, where a CLOSED now routes into the hook's existing backoff. The mood path has the same hole and no backoff to route into: the subscribe callback records `lastStatus` and fans the status out to subscribers, and `PartnerMoodView.tsx:210` maps CLOSED to a `disconnected` indicator, but nothing reopens the channel. Measured against the installed SDK in tests/unit/api/realtimeLeaveContract.test.ts: a server-initiated `phx_close` moves the channel to `closed`, removes it from the client registry, and schedules no rejoin — so the partner's moods stop arriving until the view is remounted, with the indicator the only sign. Not fixed while closing DW-110 because building a retry loop in the refcounted registry is a different change from adding a branch to one that already exists, and DW-110's `location:` names the hook alone. Settle by giving the registry a bounded reopen, or by deciding the indicator is sufficient and recording that.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-dw-mood-channel-closed-rejoin
resolution-undo: 51b235da13de19eaafbd6598d967c09b0a0ea129dff00b8d127e53b16b7dc772 2026-09-15 7374617475733a206f70656e

### DW-139: A non-destructive badge pairs white text with bg-purple-500, at 4.12:1.
origin: raised while closing DW-134, 2026-09-15
location: src/components/InteractionHistory/InteractionHistory.tsx:183
severity: low
reason: `<div className="rounded-full bg-purple-500 px-3 py-1 text-xs font-medium text-white">`. Measured from the installed Tailwind palette: `--color-purple-500` is oklch(62.7% 0.265 303.9) = #ad46ff, 4.12:1 against white — below the 4.5:1 AA floor, and at `text-xs` it is small text, so the 3:1 large-text allowance does not apply. Pre-existing and outside DW-134, which named two destructive buttons. Allowlisted in tests/unit/a11y/whiteOnColorContrast.test.ts with its measured ratio, and that allowlist fails if the pairing is fixed without removing the entry. Settle by moving to purple-600 or darker, the way DW-28 moved the pink family and DW-134 the red.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-dw-badge-contrast-shades
resolution-undo: 8f95a4b0e2a9d093a35cedfb5015a1e19979fec05a43e48b1f65f7842ad21ff3 2026-09-15 7374617475733a206f70656e

### DW-140: The partner-mood action button pairs white text with bg-green-500, at 2.22:1.
origin: raised while closing DW-134, 2026-09-15
location: src/components/PartnerMoodView/PartnerMoodView.tsx:497
severity: medium
reason: `className="flex items-center gap-1 rounded-lg bg-green-500 px-3 py-2 font-medium text-white transition-colors hover:bg-green-600"`. Measured from the installed palette: `--color-green-500` is oklch(72.3% 0.219 149.579) = #00c950, 2.22:1 against white — less than half the AA floor and materially worse than the 3.82:1 that DW-134 was raised for. Not the worst in the tree, though this entry claimed so when first written: DW-141's coral-500 send button is 1.99:1. That claim was made while the contrast guard could not see the project's own palette, and is corrected here. Severity is medium rather than low on that ratio alone: measured from the same palette, green-600 is 3.22:1 and still fails, and green-700 is 4.94:1 and clears — so unlike the red family, where one step sufficed, this needs a two-step move and a look at how it reads next to the surrounding UI. Pre-existing and outside DW-134's two named buttons. Allowlisted in tests/unit/a11y/whiteOnColorContrast.test.ts with its measured ratio. Settle by moving to green-700 or darker, or by darkening the text instead of the ground.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-140
resolution-undo: 41a640e02e5ef2a3bfed871e706e818fa110f554685606288daf3cae7e548eb0 2026-09-15 7374617475733a206f70656e
decision: 2026-09-15 Darken the ground to green-700 / hover green-800 — Change the Accept button to bg-green-700 hover:bg-green-800 text-white, re-measure against the installed palette, and remove the PartnerMoodView.tsx:green-500 KNOWN_BELOW_FLOOR row so the honesty test stays true. Leave coral, purple, blue, and the primary gradient alone.

### DW-141: The love-notes send button pairs white text with bg-coral-500, at 1.99:1 — the worst contrast in the app, and not fixable by a shade bump.
origin: raised while closing DW-134, 2026-09-15
location: src/components/love-notes/MessageInput.tsx:269
severity: medium
reason: `className="bg-coral-500 hover:bg-coral-600 focus:ring-coral-500 disabled:hover:bg-coral-500 min-h-[44px] rounded-lg px-6 py-2 font-medium text-white ..."`. `coral` is a project colour, not a Tailwind one — `tailwind.config.js:20`, reached through `src/index.css:4` `@config '../tailwind.config.js'`. Measured from that file: `coral-500` is `#ffa07a`, 1.99:1 against white, less than half the 4.5:1 AA floor and worse than DW-140's green-500. This is the primary action of the love-notes screen. Unlike the red family, where DW-134 moved one step from 500 to 600, no step fixes it: measured across the whole ramp, coral-600 is 2.5:1, coral-700 is 2.95:1, coral-800 is 3.79:1, and only coral-900 (`#c44536`) clears at 4.94:1 — a colour far darker than the brand's coral. So this is a design decision, not a class edit: either the button stops being coral, or the label stops being white. Allowlisted in tests/unit/a11y/whiteOnColorContrast.test.ts with its measured ratio. Settle by choosing between a darker ground and dark text on coral.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-141
resolution-undo: 3a81584d964cd09861eb5d3d1b59ee312b892f68054f4b2bec7ae3c377aeb673 2026-09-15 7374617475733a206f70656e
decision: 2026-09-15 Keep coral-500; switch the Send label to dark text — Keep the brand coral-500 ground on the love-notes Send button and replace text-white with a dark text colour that clears 4.5:1 against #ffa07a. Remove the MessageInput.tsx:coral-500 KNOWN_BELOW_FLOOR row. Decide in the same session whether LoveNoteMessage and MessageList bg-[#FF6B6B] text-white stay as hex or join the same treatment.

### DW-142: The photo owner badge pairs white text with bg-blue-500/90 over a photograph, at 3.76:1 even before the photo shows through.
origin: raised while closing DW-134, 2026-09-15
location: src/components/PhotoGallery/PhotoGridItem.tsx:100
severity: low
reason: `photo.isOwn ? 'bg-pink-600 text-white' : 'bg-blue-500/90 text-white'` — the second arm only. Measured from the installed palette: `--color-blue-500` is oklch(62.3% 0.214 259.815) = #2b7fff, 3.76:1 against white at full opacity, below the 4.5:1 floor and below even the 3.82:1 that DW-134 was raised for; the badge is `text-xs`, so the large-text allowance does not apply. The true ratio is worse and not knowable from the class alone, because `/90` lets the photograph behind it through, and the opaque figure is the optimistic bound. The `isOwn` arm, `bg-pink-600` (#e60076), clears at 4.54:1 — so the two arms of one conditional disagree about the standard. Allowlisted in tests/unit/a11y/whiteOnColorContrast.test.ts. Settle by moving the second arm to blue-600 or darker, measured the same way the first arm evidently was.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-dw-badge-contrast-shades
resolution-undo: 8f95a4b0e2a9d093a35cedfb5015a1e19979fec05a43e48b1f65f7842ad21ff3 2026-09-15 7374617475733a206f70656e

### DW-143: The app's primary call-to-action is a gradient whose every point fails AA, in ten components, while its own hover state passes.
origin: raised while closing DW-134, 2026-09-15
location: src/components/DailyMessage/DailyMessage.tsx:133 and :260, src/components/WelcomeSplash/WelcomeSplash.tsx:110, src/components/WelcomeButton/WelcomeButton.tsx:46, src/components/PhotoGallery/PhotoGallery.tsx:309, src/components/ErrorBoundary/ErrorBoundary.tsx:67, src/components/ViewErrorBoundary/ViewErrorBoundary.tsx:61, src/components/AdminPanel/AdminPanel.tsx:149, src/components/AdminPanel/CreateMessageForm.tsx:230, src/components/AdminPanel/EditMessageForm.tsx:252
severity: medium
reason: One idiom, copied ten times: `bg-gradient-to-r from-pink-500 to-rose-500` with `text-white`. A gradient carries no `bg-<colour>-<shade>`, so it has never been measured by anything — it was outside tests/unit/a11y/whiteOnColorContrast.test.ts until that file learned to read `from-`/`via-`/`to-` stops, which is how this was found. Measured at both ends: `pink-500` is Tailwind's `#f6339a` at 3.58:1, and `rose-500` resolves to this project's own override `#f43f5e` (`tailwind.config.js:65`) at 3.67:1. Both are below the 4.5:1 AA floor, so every point along the sweep is, and `DailyMessage.tsx:260` is `text-xs`, where the large-text allowance does not apply either. The fix is already written in the tree and applied to the wrong state: several of these carry `hover:from-pink-600 hover:to-rose-600`, and those stops clear at 4.54:1 and 4.70:1 — so today the button becomes compliant only while the pointer is on it. Not fixed here: promoting the hover values changes the resting colour of the app's primary action in ten places, which is a design decision rather than a class edit, and DW-134 named two destructive buttons. Allowlisted as a group in that test, keyed by swatch with an expected count of ten each, so fixing some and not others turns it red. Settle by deciding whether the resting gradient becomes the 600 pair.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-143
resolution-undo: dd676099fa1be563a5689ab4e6a46363e0c539df80e00b09b29992dc1215c901 2026-09-15 7374617475733a206f70656e
decision: 2026-09-15 Promote resting stops to pink-600 / rose-600 everywhere the idiom appears — Change the resting gradient from from-pink-500 to-rose-500 to from-pink-600 to-rose-600 with text-white on all ten bg-gradient-to-r sites, plus PokeKissInterface.tsx:439 and src/index.css .btn-primary, in one change. Darken or drop the existing hover:from-pink-600 hover:to-rose-600 so hover is not lighter than rest. Clear both KNOWN_GRADIENT_BELOW_FLOOR counts together; do not ship a subset.

### DW-144: Own-message bubbles still drop below 4.5:1 while isSending applies opacity-70.
origin: spec-deferred 7390a9ee0dac
location: src/components/love-notes/LoveNoteMessage.tsx:276
source_spec: `spec-dw-141-love-notes-send-button-contrast.md`
severity: low
reason: LoveNoteMessage.tsx:276 already had `${isSending ? 'opacity-70' : ''}`. Group-composite of canvas gray-800 (30,41,57) on #FF6B6B at 0.7 over LoveNotes bg #FFF5F5 is 2.715:1. Pre-change white on the same stack was 2.07:1. Rest of the own bubble is 5.286:1. Removing the fade would change in-flight send UX this bundle did not restyle.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-144
resolution-undo: 61e3014acdf427ed3ea44edf2c0c87f856e373f0388f8ba816b0e287173aca1a 2026-09-15 7374617475733a206f70656e
decision: 2026-09-15 Drop opacity-70; keep the Sending... caption — Remove `${isSending ? 'opacity-70' : ''}` from LoveNoteMessage.tsx:276 so in-flight own bubbles stay at the measured rest 5.286:1. Keep the existing Sending... aria-live span, the #FF6B6B fill, text-gray-800, partner bubbles, and send/scroll/remove behaviour. Do not convert the hex ground to coral-500 or add a contrast-scanner hex matcher.

### DW-145: Admin panel title icon still pairs white text with the old pink-500 / rose-500 gradient.
origin: spec-deferred adccd24143eb
location: src/components/AdminPanel/AdminPanel.tsx:103
source_spec: `spec-dw-143-promote-resting-gradient-to-600.md`
severity: medium
reason: AdminPanel.tsx:103 is still `bg-gradient-to-r from-pink-500 to-rose-500` with a child span at :104 `text-xl text-white`. The scanner requires both utilities on the same literal, so this pairing is invisible. Intent named :149, not :103. Pre-existing; this change left it.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-dw-admin-title-icon-gradient-600
resolution-undo: f3c026f60b04855fe1eac063972140e27f6466a97ff4626e6347a8ad9e184001 2026-09-15 7374617475733a206f70656e

### DW-146: Sending... caption remains text-gray-400 on Love Notes #FFF5F5 at 2.433:1.
origin: spec-deferred b7c31fb127b5
location: src/components/love-notes/LoveNoteMessage.tsx:332
source_spec: `spec-dw-144-love-notes-sending-opacity.md`
severity: low
reason: LoveNoteMessage.tsx:332 is still `text-xs text-gray-400`. Installed --color-gray-400 oklch(70.7% 0.022 261.325) vs #FFF5F5 is 2.433:1. Pre-existing; the human chose to keep the existing caption.
status: done 2026-09-15
archived: 2026-09-25
resolution: resolved by sweep bundle dw-sending-caption-contrast
resolution-undo: c0cd6e970276c3ee6a22291708bddd699135932cedb36f245cc7fc9c74ca96e2 2026-09-15 7374617475733a206f70656e

### DW-147: Leftover scripture test docs and helpers still name deleted modules (tests/README.md tree, example-rpc, factories seed/cleanup, scripture-cache, reflection).
origin: spec-deferred 42650e8d0a15
location: tests/README.md:72-161
source_spec: `2-remove-scripture-from-the-application.md`
severity: medium
reason: Story 1 owns this rewrite. Chromium testDir is tests/e2e, so these files do not fail this story's verification and still typecheck. The e2e/scripture tree in tests/README.md was already stale after 820be2d2; this story's compile-graph deletes made more of that README false.
status: done 2026-09-16
archived: 2026-09-25
resolution: already resolved: 5238b226 rewrote tests/README.md; tests/README.md:67 "example-rpc.spec.ts # Admin-client events seed/cleanup", :85-91 list events factories/helpers with no scripture-cache or reflection, and rg finds zero scripture matches in that file

### DW-148: AGENTS.md still says five modules open my-love-db after scriptureReadingService was removed.
origin: spec-deferred 73f04c4b6c19
location: AGENTS.md:64
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
reason: Remaining openers are storage.ts, customMessageService.ts, moodService.ts, and sw-db.ts (four). Agent-context files are deferred by review policy rather than patched here.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-agents-md-stale-context
resolution-undo: 6a857189626a77e23877d3615f2c6bd8d1dd610b72319b687a5f0ed94145b639 2026-09-16 7374617475733a206f70656e

### DW-149: AGENTS.md still points the untypechecked render chain at App.tsx (~724); the surviving currentView arms are around :786-797.
origin: spec-deferred e7ea07c7c0dc
location: AGENTS.md:28
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
reason: The ~724 figure was already wrong before this story (render was near :805). Agent-context files are deferred by review policy.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-agents-md-stale-context
resolution-undo: 6a857189626a77e23877d3615f2c6bd8d1dd610b72319b687a5f0ed94145b639 2026-09-16 7374617475733a206f70656e

### DW-150: playwright.config.ts still explains shard policy with scripture specs sorting into one contiguous block.
origin: spec-deferred a843636f65c9
location: playwright.config.ts:102-105
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
reason: Those specs were already gone in 820be2d2. Story 5's invoke text owns rewriting playwright.config.ts:102-105.
status: done 2026-09-16
archived: 2026-09-25
resolution: Story 5 rewrote playwright.config.ts:102-105; the comment no longer says scripture specs sort into one contiguous block.

### DW-151: README.md still says 21 migrations; supabase/migrations/ has 38 files.
origin: spec-deferred 4d45bee2999d
location: README.md:118
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
reason: The 21 figure was already wrong before this story. The docs commit dropped scripture table names on that line and left the count.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-readme-migration-count
resolution-undo: c0657b4e23f010076c16d66c6e167b8c45b31c565f8f4166f07460ea6a137870 2026-09-16 7374617475733a206f70656e

### DW-152: tests/support/helpers/scripture-cache.ts and reflection.ts remain on disk with zero live importers; scripture-cache still calls indexedDB.deleteDatabase('my-love-db').
origin: spec-deferred 16a62f0fd06d
location: tests/support/helpers/scripture-cache.ts
source_spec: `3-drop-the-scripture-database-objects.md`
severity: low
reason: Story 1 leftover test helpers. tsconfig.test.json includes tests/ but nothing imports these files, so typecheck stays green. Story 1 owns leftover helper deletion.
status: done 2026-09-16
archived: 2026-09-25
resolution: already resolved: 5238b226 deleted tests/support/helpers/scripture-cache.ts and tests/support/helpers/reflection.ts; both paths are absent and nothing in tests/ or src/ imports them

### DW-153: tests/api/check-constraint-error-mapping.spec.ts still inventories scripture_reflections among uncovered CHECKs after the envelopes comment was updated to 13 rows.
origin: spec-deferred 3ecf2c676f0f
location: tests/api/check-constraint-error-mapping.spec.ts:93-95
source_spec: `3-drop-the-scripture-database-objects.md`
severity: low
reason: Sibling comment in check-constraint-envelopes.ts was amended in this story. tests/api/ is an epic leave-alone (story 1 invoke); the API spec comment is now stale relative to the dropped table.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-leftover-scripture-comments
resolution-undo: 32ee3f03777cb76a29ae46602a76a0ac800096833f47018609f42d291dcb58d0 2026-09-16 7374617475733a206f70656e

### DW-154: rls-security.ts and persisted-blob.ts comments still name scripture after the DB objects are gone.
origin: spec-deferred 9724daa27986
location: tests/support/helpers/rls-security.ts:4
source_spec: `3-drop-the-scripture-database-objects.md`
severity: low
reason: rls-security.ts:4 still says "scripture RLS security E2E tests"; persisted-blob.ts:17 still cites ./scripture-cache.ts. Story 1 leftover comment surgery; live callers are non-scripture.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-leftover-scripture-comments
resolution-undo: 32ee3f03777cb76a29ae46602a76a0ac800096833f47018609f42d291dcb58d0 2026-09-16 7374617475733a206f70656e

### DW-155: Successful openMyLoveDB connections never register idb blocking/versionchange, so the next version bump can hang on these long-lived holders the same way v9 hangs on the service worker.
origin: spec-deferred feef7bb9b913
location: src/services/dbSchema.ts:314-353
source_spec: `4-remove-the-scripture-indexeddb-object-stores.md`
severity: low
reason: Pre-existing: storage, mood, and customMessage also omitted blocking before this story. The new helper only adds blocked. A v11 bump would need blocking() { db.close() } (or equivalent) on the live handles.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-idb-live-handle-blocking
resolution-undo: 57b1be35c19d4c129fc00a01979c707214a8d5cfaceb76453d4f5955934dafd9 2026-09-16 7374617475733a206f70656e

### DW-156: STORE_NAMES core-names test still omits MESSAGE_FAVORITES, the fifth survivor.
origin: spec-deferred 92e581f40d1d
location: tests/unit/services/dbSchema.test.ts:566-571
source_spec: `4-remove-the-scripture-indexeddb-object-stores.md`
severity: low
reason: Pre-existing: the core it listed MESSAGES/PHOTOS/MOODS/SW_AUTH before this story. Deleting the scripture STORE_NAMES it did not add the favorites name.
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-store-names-favorites-test
resolution-undo: c92cd01649f5d33922d41bddc7ea9142b7324384e347795f1767cfa5799df86c 2026-09-16 7374617475733a206f70656e

### DW-157: window.confirm from the IndexedDB blocked listener is not a user gesture; some browsers may suppress the dialog and take the dismiss path.
origin: spec-deferred 85fc8e2635c1
location: src/services/dbSchema.ts:322-334
source_spec: `4-remove-the-scripture-indexeddb-object-stores.md`
reason: Unverified browser behavior. Would settle it: load a v9 profile in Safari iOS PWA with a held connection and see whether confirm appears. If it does not, init rejects with no prompt (medium if true).
status: done 2026-09-16
archived: 2026-09-25
resolution: resolved by sweep bundle dw-decision-dw-157
resolution-undo: 0456ae08d7694b93ce5b825997a769499223a36191d708b74de857b116d948c5 2026-09-16 7374617475733a206f70656e
decision: 2026-09-16 Replace confirm with an in-app reload dialog — Replace window.confirm in onUpgradeBlocked with an in-app reload dialog that does not depend on a user gesture, keeping accept=location.reload and dismiss=rejectAllPending.

### DW-158: tests/unit/services/dbSchema.test.ts still says five modules open this database after scriptureReadingService was removed.
origin: spec-deferred daeb1a075ba2
location: tests/unit/services/dbSchema.test.ts:303
source_spec: `spec-dw-148-149-agents-md-stale-context.md`
severity: low
reason: tests/unit/services/dbSchema.test.ts:303 "Five modules open this database". The test asserts moodService still creates messages indexes, not opener count. Pre-existing; the bundle surface was AGENTS.md.
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — comment five→four; test assertions unchanged

### DW-159: tests/e2e/navigation/tray.spec.ts cites the five-place registration bullet at AGENTS.md:25; that line is the Where things are heading and the bullet is :28.
origin: spec-deferred 5edb4251adcc
location: tests/e2e/navigation/tray.spec.ts:6
source_spec: `spec-dw-148-149-agents-md-stale-context.md`
severity: low
reason: tests/e2e/navigation/tray.spec.ts:6 "(AGENTS.md:25)". AGENTS.md:25 is "## Where things are"; the bullet is AGENTS.md:28 both before and after this change (no line shift).
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — tray.spec.ts citation AGENTS.md:25→:28; test body unchanged

### DW-160: tests/README.md:5 still says Vite 7 while package.json depends on Vite 8.
origin: spec-deferred adc3b5235ada
location: tests/README.md:5
source_spec: `spec-dw-151-readme-migration-count.md`
severity: low
reason: tests/README.md:5 "**Stack**: React 19 + Vite 7 + Supabase (39 migrations, RPCs, RLS policies, pgTAP)". package.json:87 `"vite": "^8.3.0"`. Pre-existing; this change only replaced 21 with 39 on that line.
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — tests/README.md stack line Vite 7→Vite 8

### DW-161: README.md:118 key-tables list still omits events.
origin: spec-deferred 81e09e60d583
location: README.md:118
source_spec: `spec-dw-151-readme-migration-count.md`
severity: low
reason: README.md:118 "Key tables: `users`, `moods`, `interactions`, `love_notes`, `photos`, and more." src/types/database.types.ts:55 `events:`. README.md:96 already lists `eventsSlice`. Pre-existing; intent replaced only the 21 figure.
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — README.md key-tables list now includes `events`

### DW-162: README.md project-structure supabase tree still omits functions/, config.toml, and seed.sql.
origin: spec-deferred 7e69a56ce63f
location: README.md:159-161
source_spec: `spec-dw-151-readme-migration-count.md`
severity: low
reason: README.md:159-161 lists only migrations/ and tests/. supabase/config.toml, supabase/functions/, and supabase/seed.sql exist on disk. Pre-existing; intent replaced only `# 21 SQL migrations`.
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — README.md supabase tree adds config.toml, functions/, and seed.sql; snippets/ omitted

### DW-163: The rewritten REJECTIONS comment still says the six uncovered CHECKs none of which route through the mapper, but photos, love_notes, and partner_requests write paths call handleSupabaseError on 23514.
origin: spec-deferred 026d18064ec4
location: tests/api/check-constraint-error-mapping.spec.ts:93-95
source_spec: `spec-dw-153-154-leftover-scripture-comments.md`
severity: low
reason: tests/api/check-constraint-error-mapping.spec.ts:93-95 "none of which route through the mapper". src/services/photoService.ts:22 imports handleSupabaseError; :396-397 maps 23514. src/stores/slices/notesSlice.ts:19 imports it; :519-520 maps 23514. src/api/partnerService.ts:16 imports it; :208-210 maps 23514. Pre-existing taxonomy also in check-constraint-envelopes.ts:70-73 (intent leave-alone). This rewrite only dropped scripture_reflections and seven→six.
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 2 — wire spec covers the six public CHECKs on photos, love_notes, and partner_requests; comments no longer claim they skip the mapper

### DW-164: Other live tests/api comments still cite deleted scripture specs.
origin: spec-deferred f4fcf4981e16
location: tests/api/events-wire-contract.spec.ts:90
source_spec: `spec-dw-153-154-leftover-scripture-comments.md`
severity: low
reason: tests/api/events-wire-contract.spec.ts:90 `tests/api/scripture-reflection-2.2.spec.ts:63-70`; :93 `SupabaseReflectionSchema` (:231-240); :327 `tests/api/scripture-reflection-rpc.spec.ts:258-266`. tests/api/events-write-wire-shape.spec.ts:53 `tests/api/scripture-reflection-rpc.spec.ts:260-266`. Intent closed the work to "the two remaining comments".
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — live tests/api comments drop deleted scripture spec paths; Prefer/204 explanation kept

### DW-165: STORE_NAMES core-names it is five independent toBe asserts, not an exact key set, so extra keys still pass.
origin: spec-deferred 7d861b21c35f
location: tests/unit/services/dbSchema.test.ts:695-699
source_spec: `spec-dw-156-store-names-message-favorites.md`
severity: low
reason: tests/unit/services/dbSchema.test.ts:695-699 five toBe lines. Pre-existing four-expect style; this change added MESSAGE_FAVORITES in the same form. Intent asked to add that expect, not Object.keys or toEqual of the whole map.
status: done 2026-09-16
archived: 2026-09-25
resolution: leftover hygiene Session 1 — STORE_NAMES core-names it is an exact key set (toEqual of the whole map); STORE_NAMES itself unchanged

### DW-166: Dock badge counts are never announced, because each dock button's aria-label overrides its content.
origin: spec-deferred spec-bottom-dock-navigation, 2026-09-22
location: src/components/Navigation/AppNavigation.tsx (dock button `aria-label={label}` and badge `<span aria-label=…>`)
source_spec: `spec-bottom-dock-navigation.md`
severity: low
reason: An `aria-label` on a `<button>` replaces its accessible name, so a badge span inside it (`aria-label="3 new items"`, no role) is not read out; a screen-reader user hears "Love Notes" with no count. The tray had the same pattern, so this predates the change, and it cannot be reached yet because no caller passes `badgeCounts` (grep over `src` finds only AppNavigation and its tests). Settle when badges are wired up: fold the count into the button's name (e.g. `Love Notes, 3 new items`) or use `aria-describedby`, and assert the name in the test.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit be5d7566): each dock button's accessible name now carries its badge count (e.g. 'Love Notes, 3 new items') and the badge span is aria-hidden; AppNavigation.test.tsx asserts the button name.

### DW-167: AGENTS.md lacks the --dock-clearance rule for fixed-bottom elements and the dock's five-slot limit.
origin: spec-deferred spec-bottom-dock-navigation, 2026-09-22
location: AGENTS.md "Where things are" / "Known pitfalls"
source_spec: `spec-bottom-dock-navigation.md`
severity: low
reason: The dock is `fixed` and `z-40`, so layout cannot see it. A new fixed-bottom button or full-height view that does not read `--dock-clearance` (src/index.css) ends up under the dock, and nothing typechecks that. The dock also has no room on a phone for a sixth item, so the next view has to go somewhere other than `DESTINATIONS`. Neither is written down for agents. Agent-context edits are deferred by the build workflow.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #333, squash-merged to main as 45fa2682: AGENTS.md 'Where things are' now states that bottom-anchored or full-height UI must reserve --dock-clearance and that the dock is full at five DESTINATIONS.

### DW-168: The PWA manifest keeps pink theme_color and background_color, so in dark mode the installed app launches on a pink splash and a pink status bar.
origin: spec-deferred ecc80ac034fc
location: vite.config.ts:69
source_spec: `1-style-kit-foundation-and-chrome.md`
severity: low
reason: vite.config.ts:69-70 set theme_color '#FF6B9D' and background_color '#FFE5EC'; index.html has no per-scheme theme-color meta. Pre-existing, and no spec-ui-refresh story names it, yet CAP-2 asks every surface to follow the OS theme.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 901b2d0b): index.html gains media-scoped theme-color metas (#fdf4f7 light, #0b0e14 dark, the kit page colour) and the manifest theme_color/background_color are #fdf4f7; the launch splash holds one colour, so it stays light. tests/unit/config/themeColor.test.ts pins both to --kit-page.

### DW-169: Birthday countdowns count whole 24-hour periods while event countdowns count calendar days, so the same date can read one day apart on Home now that the hh:mm:ss remainder is gone.
origin: spec-deferred 711080ac4f4d
location: src/components/RelationshipTimers/BirthdayCountdown.tsx
source_spec: `2-home-on-the-kit.md`
severity: medium
reason: BirthdayCountdown value = years*365 + days from calculateTimeDifference(now, nextBirthday); EventCountdown value = getCalendarDaysDiff(date, now). At noon on 10 March a 12 March birthday reads "1 day" while a 12 March event reads "2 days" (CountdownCards.test.tsx asserts the birthday case). Both formulas predate this story.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 6b6f408f): BirthdayCountdown counts calendar days with getCalendarDaysDiff like EventCountdown, sampling now before getNextBirthday; CountdownCards.test.tsx expects '2 days' at noon on 10 March and covers the 23-hour DST day.

### DW-170: Frustrated and Angry share the lucide Angry icon, so icon-only surfaces (calendar day cell, timeline icon strip, Partner MoodCard) cannot tell them apart now that per-mood colour is gone.
origin: spec-deferred 13d541c1c60e
location: src/constants/moodDisplay.ts
source_spec: `3-mood-on-the-kit.md`
severity: low
reason: MOOD_DISPLAY maps both to Angry, as MoodTracker.tsx did before this story; colour (red-500 vs rose-600) used to separate them in CalendarDay. Labels and aria-labels still differ. Choosing a new icon is a design call for the product owner.
status: done 2026-09-22
archived: 2026-09-25
resolution: already resolved: src/constants/moodDisplay.ts:42 maps angry to the lucide Flame icon (owner fix on PR #332, merged as f61cc0da), so Frustrated (Angry icon) and Angry no longer share one.

### DW-171: mood-kit.spec.ts Happy-tile test may flake if today's saved entry re-seeds the form after the test reads aria-pressed or clicks.
origin: spec-deferred 27ca4e8fc806
location: tests/e2e/mood/mood-kit.spec.ts
source_spec: `3-mood-on-the-kit.md`
reason: MoodTracker re-seeds the form whenever the moods array identity changes (sync-driven loadMoods); the test only awaits the first **/rest/v1/moods** response. Unverified whether a later loadMoods can land after it on a pool account with a saved entry for today; settle by instrumenting the ordering or by repeated runs.
status: done 2026-09-22
archived: 2026-09-25
resolution: resolved by PR #334 (squash-merged to main as 04997a9b; branch commit cbc607f5): instrumented, the race is unreachable -- each test starts on an empty IndexedDB moods store and nothing writes server moods into it, so MoodTracker never re-seeds. mood-kit.spec.ts drops the misleading network wait and dead deselect branch and asserts the empty-store precondition with expect.poll (60/60 before and after with --repeat-each=10).

### DW-172: The Love Notes error banner has no role or aria-live, so an error that appears without user action is shown but never announced; the realtime notice comment in LoveNotes.tsx claims it matches the
origin: spec-deferred eb2d2987cbcf
location: src/components/love-notes/LoveNotes.tsx (error banner)
source_spec: `4-love-notes-on-the-kit.md`
severity: low
reason: Pre-existing at baseline c9faed77: LoveNotes.tsx error banner motion.div carries no role/aria-live; this story only restyled it. Fix is role="alert" on the banner plus correcting the comment.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit be5d7566): the Love Notes error message carries role="alert" (on the text, so Dismiss is not announced) and the realtime-notice comment is corrected; LoveNotes.realtimeStatus.test.tsx finds it by role.

### DW-173: The white-on-colour contrast guard only matches palette shades (bg-<colour>-<shade>), so text-white on a kit token such as bg-partner or bg-fill is never checked in either theme.
origin: spec-deferred 2ef2e6965019
location: tests/unit/a11y/whiteOnColorContrast.test.ts:241
source_spec: `4-love-notes-on-the-kit.md`
severity: medium
reason: tests/unit/a11y/whiteOnColorContrast.test.ts:241 pattern ignores kit tokens introduced in story 1; this story shipped text-white on bg-partner at 2.72:1 in dark mode before review caught it. The guard should resolve the --kit-* values from src/index.css for both themes.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 6751a8a5): whiteOnColorContrast.test.ts reads the --kit-* values for both themes from src/index.css, matches bare kit token names, composites rgba tokens over the kit page and card grounds, judges the worse theme, and throws on an unparseable colour format.

### DW-174: The unviewed-count badge (the only path that marks an interaction viewed) is a pointer-only span inside the History button, so keyboard and screen-reader users cannot play or clear unviewed
origin: spec-deferred 3d9a6c589ed1
location: src/components/PokeKissInterface/PokeKissInterface.tsx (History button / notification-badge)
source_spec: `5-partner-on-the-kit.md`
severity: medium
reason: Pre-existing: before this story the badge was an onClick div nested inside the FAB button with the same stopPropagation pattern; the story preserved it on purpose (Design Notes). Enter/Space on the History button opens the sheet, never the badge. Fix needs a design decision: a sibling focusable badge button, or marking viewed from the history sheet.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit be5d7566): the unviewed badge is its own button beside History (same testid and handler), named 'Play 1 unviewed interaction' / 'Play the oldest of N unviewed interactions', reachable by keyboard and no longer nested in History.

### DW-175: whiteOnColorContrast guard cannot measure white text on kit tokens (bg-fill, bg-partner) in either theme.
origin: spec-deferred 0c2ed2d61a91
location: tests/unit/a11y/whiteOnColorContrast.test.ts
source_spec: `6-photos-on-the-kit.md`
severity: medium
reason: The guard's regex matches only palette swatches like bg-pink-600; a dark-mode white-on-#a78bfa badge (2.7:1) passed it until review caught it by screenshot.
status: done 2026-09-22
archived: 2026-09-25
resolution: duplicate of DW-173; fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 6751a8a5).

### DW-176: Deleting a photo in PhotoViewer leaves the gallery grid and its count stale.
origin: spec-deferred 8903a5279f13
location: src/components/PhotoGallery/PhotoGallery.tsx
source_spec: `6-photos-on-the-kit.md`
severity: medium
reason: PhotoGallery passes its local paginated photos to PhotoViewer, which deletes through the store (PhotoViewer.tsx:383-400); nothing removes the row from PhotoGallery's local list. Predates story 6.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit dbec2474): the store's deletePhoto returns whether it succeeded, the viewer advances only on success and calls onDeleted, and PhotoGallery drops the row and steps currentOffset back one so the next page neither skips nor repeats; deleting the last photo steps back, deleting the only one closes the viewer. PhotoGallery.pagination.test.tsx covers it.

### DW-177: PhotoViewer's inline delete confirm lacks role="dialog", aria-modal and aria-labelledby.
origin: spec-deferred da067f212c82
location: src/components/PhotoGallery/PhotoViewer.tsx:634
source_spec: `6-photos-on-the-kit.md`
severity: low
reason: The confirm renders inside the viewer's dialog without its own dialog semantics, unlike NoteRemoveConfirmation. Predates story 6.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 968f2cd8): PhotoViewer's inline delete confirm is role=dialog, aria-modal and labelled by its heading (photo-viewer-delete-title); existing focus and Escape handling kept.

### DW-178: whiteOnColorContrast.test.ts fails with ENOENT in loop worktrees.
origin: spec-deferred 2bc119a78139
location: tests/unit/a11y/whiteOnColorContrast.test.ts:99
source_spec: `6-photos-on-the-kit.md`
severity: low
reason: The worktree's node_modules has no tailwindcss/theme.css, so the guard cannot read the palette; it passes when tailwind is reachable.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 6751a8a5): the guard resolves tailwindcss/theme.css through createRequire(import.meta.url).resolve, so it runs in worktrees without their own node_modules.

### DW-179: A failed "load more" in the photo grid is silent, and the scroll trigger keeps retrying.
origin: spec-deferred e426c56252ea
location: src/components/PhotoGallery/PhotoGallery.tsx:187-193
source_spec: `6-photos-on-the-kit.md`
severity: medium
reason: loadMorePhotos sets error, but the grid branch never renders it (only the zero-photo branch does); hasMore stays true, so the subtitle keeps "20+" and the IntersectionObserver re-arms when isLoadingMore flips back. Same logic at the baseline; predates story 6.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit dbec2474): photoService.getPhotos threw nowhere -- it returned [] on failure, so a failed page read as the end of the album and the gallery's catch was dead. It now throws; the gallery keeps a separate loadMoreFailed state that pauses the observer and shows a 'Couldn't load more photos' alert row with Retry, and a failed first load shows the existing error card. AGENTS.md's example updated in the same PR.

### DW-180: The upload modal has no dialog semantics, focus trap or Escape handling.
origin: spec-deferred 02d7773d7b3f
location: src/components/PhotoUpload/PhotoUpload.tsx:192
source_spec: `6-photos-on-the-kit.md`
severity: medium
reason: PhotoUpload's panel has no role="dialog", aria-modal or aria-labelledby, and no useFocusTrap, unlike PhotoEditModal, PhotoDeleteConfirmation and NoteRemoveConfirmation. Absent at the baseline too; story 6 restyled it only.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 968f2cd8): the upload modal is role=dialog, aria-modal and labelled by its heading, uses useFocusTrap (Escape blocked mid-upload), and is tabIndex -1 with focus moved to the caption, Retry or the container on each step change so the trap survives the step swap. photoDialogsA11y.test.tsx covers it.

### DW-181: The photo viewer's "Photo N of M" counts only the loaded page, so it reads "of 20" for a larger album.
origin: spec-deferred 418cb2f2dae1
location: src/components/PhotoGallery/PhotoViewer.tsx:616
source_spec: `6-photos-on-the-kit.md`
severity: low
reason: PhotoViewer renders photos.length from the gallery's paginated list, while the gallery subtitle now shows "20+". Predates story 6.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit dbec2474): PhotoViewer takes hasMore from the gallery and reads 'Photo N of M+' (also in its screen-reader announcement) while more pages exist.

### DW-182: Error text in the photo upload, edit and delete dialogs is not announced to screen readers.
origin: spec-deferred 14867947b6db
location: src/components/PhotoUpload/PhotoUpload.tsx:375
source_spec: `6-photos-on-the-kit.md`
severity: low
reason: photo-upload-error, photo-upload-tag-error, photo-edit-modal-error and photo-delete-confirmation-error have no role="alert"; NoteRemoveConfirmation.tsx:203 has one. Absent at the baseline.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 968f2cd8): photo-upload-error, photo-upload-tag-error, photo-edit-modal-error and photo-delete-confirmation-error carry role=alert.

### DW-183: A grid tile's caption overlay shows on hover only, never on keyboard focus.
origin: spec-deferred 79999ad30b44
location: src/components/PhotoGallery/PhotoGridItem.tsx:128
source_spec: `6-photos-on-the-kit.md`
severity: low
reason: The overlay uses group-hover:opacity-100 with no group-focus-visible variant, so a sighted keyboard user never sees captions. Same at the baseline. The tile keeps the browser's default focus outline.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 968f2cd8): grid tiles have a focus-visible accent ring and the caption overlay shows on group-focus-visible as well as hover.

### DW-184: Anniversary add/edit and delete dialogs have no role="dialog", aria-modal, aria-labelledby, focus trap, Escape handling or focus return.
origin: spec-deferred 0c5b21a8cdf5
location: src/components/Settings/AnniversarySettings.tsx
source_spec: `7-settings-on-the-kit.md`
severity: medium
reason: Pre-existing at baseline cab49b09 (AnniversarySettings.tsx dialogs are plain motion.divs); EventForm and EventDeleteConfirmation in EventsSettings.tsx have all five via useFocusTrap.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 1731346a): both anniversary dialogs are role=dialog, aria-modal and labelled by their title, with useFocusTrap (Escape, Tab wrap, focus return); the delete dialog is its own AnniversaryDeleteConfirmation like EventDeleteConfirmation, and focus falls back to Add Anniversary once the row is gone. AnniversarySettings.a11y.test.tsx covers it.

### DW-185: About row shows a hard-coded "Version 1.0.0" while package.json says 0.0.0.
origin: spec-deferred 15e4df806f7d
location: src/components/Settings/Settings.tsx
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Pre-existing copy in Settings.tsx at baseline; the artboard also shows 1.0.0. A build-time version would need a Vite define.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 901b2d0b): package.json is 1.0.0 and vite.config.ts/vitest.config.ts define __APP_VERSION__ from it; the Settings About row renders it, pinned by Settings.kit.test.tsx.

### DW-186: Kit class strings live in src/components/Settings/kitClasses.ts while PhotoEditModal/PhotoDeleteConfirmation and SECTION_LABEL (MoodTracker, PartnerMoodView, Settings) keep their own copies.
origin: spec-deferred 9f0e4dc7db78
location: src/components/Settings/kitClasses.ts
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Photo dialogs already drifted (z-[70] and bordered header/footer vs z-50 and none). Story 8 (CAP-11, one dialog pattern) should move the module to a shared location and consume it.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit c418f091): kitClasses.ts moved to src/components/shared/, exports SECTION_LABEL (replacing the Settings, MoodTracker and PartnerMoodView copies), and PhotoEditModal, PhotoDeleteConfirmation and NoteRemoveConfirmation consume DIALOG_SCRIM/DIALOG_SURFACE with their own z-index. Bottom sheets (MoodDetailModal, InteractionHistory) and non-identical inline label copies were left on purpose.

### DW-187: Anniversary form field and save errors are not linked or announced (no aria-invalid, aria-describedby, role="alert").
origin: spec-deferred b1cf425c9ef7
location: src/components/Settings/AnniversarySettings.tsx
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Pre-existing at baseline cab49b09; EventForm in the same directory has all of them.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 1731346a): the label and date inputs carry aria-invalid and aria-describedby to their errors, field and save errors are role=alert, and editing a field clears its error (clearFieldError copied from EventsSettings).

### DW-188: Every anniversary row's Edit and Delete buttons share the accessible names "Edit anniversary" / "Delete anniversary".
origin: spec-deferred c812313e2e2f
location: src/components/Settings/AnniversarySettings.tsx
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Pre-existing labels (frozen by this story's spec); aria-describedby pointing at the row's h4 would distinguish them, as Events does with the label in the name.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 1731346a): row buttons are named 'Edit <label>' and 'Delete <label>', matching EventsSettings.

### DW-189: Kit input and unselected-option boundaries (ring-line on bg-field over bg-card) are about 1.1:1, below WCAG 1.4.11's 3:1.
origin: spec-deferred ed020dce1b27
location: src/components/Settings/kitClasses.ts
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Values come from the approved kit tokens (design-tokens.md line/field); the same pattern ships in story 6's PhotoEditModal. A kit-level decision.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 70202c10): new solid --kit-line-strong token (#987d90 light, #686e78 dark; 3.4-3.7:1 against field and card in both themes) used by fieldClass and by the inline field, textarea, unselected mood-tile and icon-option rings; card borders keep line. tests/unit/a11y/uiBoundaryContrast.test.ts pins the ratios.

### DW-190: Dialog backdrops pad with p-4 and ignore safe-area insets under viewport-fit=cover.
origin: spec-deferred a0c5d3a0813e
location: src/components/Settings/kitClasses.ts
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Pre-existing padding; DIALOG_BACKDROP now centralises it for Settings, so max(1rem, env(safe-area-inset-*)) would be a one-line fix.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit c418f091): the shared dialog scrim pads top and bottom with calc(1rem + env(safe-area-inset-*)); kitDialogs.test.tsx asserts it.

### DW-191: Anniversary delete dialog keeps Cancel enabled while a delete is in flight (Events disables it).
origin: spec-deferred 6f4debacd574
location: src/components/Settings/AnniversarySettings.tsx
source_spec: `7-settings-on-the-kit.md`
severity: low
reason: Pre-existing at baseline; AnniversarySettings delete Cancel has no disabled={isDeleting}.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 1731346a): while a delete or save is in flight, Cancel and Close are disabled and Escape and backdrop clicks are ignored; after a failure focus moves to Cancel or Save as in EventsSettings.

### DW-192: DisplayNameSetup input shows no danger ring while aria-invalid is true.
origin: spec-deferred d91f8052dfbf
location: src/components/DisplayNameSetup/DisplayNameSetup.tsx:268
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
reason: DisplayNameSetup.tsx passes fieldClass(false); the deleted DisplayNameSetup.css never styled aria-invalid either, so this predates the story. Login now uses fieldClass(Boolean(error)).
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 82ea3b25): DisplayNameSetup passes fieldClass(Boolean(error)), so the input shows the danger ring while aria-invalid is true.

### DW-193: ErrorBoundary fallback crashes if a non-Error value is thrown.
origin: spec-deferred b08454a7162b
location: src/components/ErrorBoundary/ErrorBoundary.tsx:46
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: medium
reason: render() calls this.state.error?.message.includes(...); a thrown string or plain object has no message, so .includes on undefined throws inside the root boundary's own fallback. Unchanged pre-existing lines.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 82ea3b25): ErrorBoundary and ViewErrorBoundary normalise a thrown non-Error in getDerivedStateFromError; tests throw a string and a plain object in both.

### DW-194: Kit dialogs (DisplayNameSetup included) cannot scroll when the panel is taller than a short viewport.
origin: spec-deferred 23630a5c419a
location: src/components/Settings/kitClasses.ts (DIALOG_BACKDROP / DIALOG_PANEL)
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
reason: DIALOG_BACKDROP is fixed and centred with no overflow, and DIALOG_PANEL has no max-height; with a landscape phone or an open keyboard the title or submit can sit off-screen. The deleted overlay CSS had the same shape.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit c418f091): max-h-full overflow-y-auto moved into the shared dialog surface (call-site copies removed), so delete dialogs and DisplayNameSetup scroll on a short viewport.

### DW-195: ErrorBoundary error message box has no height limit and centres monospace text.
origin: spec-deferred 5ea90f06a664
location: src/components/ErrorBoundary/ErrorBoundary.tsx:66
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
reason: The box has no max-h/overflow or text-left (ViewErrorBoundary has both); a long message pushes the buttons down. Pre-existing layout.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 82ea3b25): the ErrorBoundary message box is max-h-24 overflow-auto text-left, matching ViewErrorBoundary.

### DW-196: "Loading your data..." screen has no test on its kit heart.
origin: spec-deferred 557c699cba97
location: src/App.tsx:657
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
reason: Only the auth loader is asserted (tests/unit/App.eventsSession.test.tsx:271-274); no test renders App with isLoading true, so the data loader could regress to an emoji unnoticed.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit cbc607f5): App.eventsSession.test.tsx renders App with isLoading true and asserts the data loader's kit heart and no emoji.

### DW-197: "Contact admin" stays enabled while the Google redirect is pending.
origin: spec-deferred c33cdad02a59
location: src/components/LoginScreen/LoginScreen.tsx:320
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
reason: The button is disabled={isLoading} only, so during "Redirecting to Google..." a click shows the sign-up message beside a spinning Google pill. Pre-existing condition.
status: done 2026-09-22
archived: 2026-09-25
resolution: fixed by PR #334 (squash-merged to main as 04997a9b; branch commit 82ea3b25): the email and password inputs and Contact admin are disabled while the Google redirect is pending.

### DW-198: The pre-kit theme system is dead code that still writes the old pink/gold palette inline on <html>.
origin: reviewer note during PR #334 (group E), verified 2026-09-23
location: src/utils/themes.ts, src/App.tsx:447-452, src/stores/slices/settingsSlice.ts (setTheme, themeName, customization)
severity: low
reason: applyTheme() sets --color-primary/-secondary/-background/-text/-accent and two gradients inline on <html> on every settings change; nothing in src/ or the compiled CSS reads them, setTheme has no caller and no theme picker exists. Inline style beats :root, so a future plain @theme token or var(--color-accent) would silently pick up #FF6B9D/#FFD700. Three E2E specs use the inline --color-primary as a settings-loaded signal.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commits b01f3333, eb14acc8): src/utils/themes.ts, the applyTheme effect, setTheme and the themeName/customization settings fields are removed; old saved settings have both keys stripped on load (persist version unchanged), and three E2E specs no longer wait on --color-primary.

### DW-199: Playing the last unviewed interaction from the Partner badge drops keyboard focus to <body>.
origin: reviewer note during PR #334 (group D), verified 2026-09-23
location: src/components/PokeKissInterface/PokeKissInterface.tsx:351-374
severity: medium
reason: The badge renders only while unviewedCount > 0 with no exit animation; after the overlay ends and markInteractionViewed resolves, the count reaches 0 and the focused badge unmounts. Nothing moves focus, so the next Tab restarts from the top. Reproduced with userEvent at count 1; at count 2 focus stays.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commit 695e47c6): the badge records whether it had focus when playback starts, and once the last unviewed interaction is marked viewed and the badge unmounts, focus moves to History if it had fallen to <body>.

### DW-200: The Partner unviewed badge is a 20x20px tap target 2px from History.
origin: reviewer note during PR #334 (group D), verified 2026-09-23
location: src/components/PokeKissInterface/PokeKissInterface.tsx:356
severity: low
reason: h-5 min-w-5 with ml-0.5; the kit's icon buttons are 44px (kitClasses.ts ICON_BUTTON). Borderline on WCAG 2.5.8's spacing exception for counts 1-9. The badge is the only way to mark an interaction viewed, so a missed tap opens History or does nothing.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commits 44f82dde, de06c2e9): an invisible ::after grows the badge's tap area from 20x20 to about 38x36 without overlapping History, and the pulse ring no longer takes pointer events; E2E DW-200-E2E-001 hit-tests both edges.

### DW-201: In an album of 41 or more photos, "load more" loads photos 21-40 and the gallery then snaps back to the first 20.
origin: reviewer note during PR #334 (group H), verified 2026-09-23
location: src/components/PhotoGallery/PhotoGallery.tsx:147-174
severity: high
reason: The refresh effect treats storePhotos.length > photos.length as "a photo was uploaded" and reloads page one. The store loads 50 rows (photosSlice.ts:194, photoService.ts:244) while the gallery pages by 20, so the counts never match: every album over 20 refetches page one once, and every album over 40 collapses to 20 after page two. Photos 41+ are unreachable. Reproduced with fetches 20@0, 20@0, 20@20, 20@0.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commit f024f043): the gallery refreshes page one only when the store's newest photo is missing from its list, not when the store simply holds more rows, so load-more reaches every page; pagination tests serve a 60-photo album against a 50-row store.

### DW-202: A photo rejected by validation (over 25 MB, or an unsupported format) shows no error in the upload dialog.
origin: reviewer note during PR #334 (group H2), verified 2026-09-23
location: src/components/PhotoUpload/PhotoUpload.tsx:52-54, 309, 422-430
severity: low
reason: handleFileSelect sets the error and stays in the select step, but the role="alert" error block renders only inside the preview/error branch. The file input's value is not reset, so picking the same file again fires nothing. Reproduced with a 30 MB JPEG.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commit 541475ee): the upload dialog's role="alert" error also renders in the select step, and the file input is reset on rejection so the same file can be picked again.

### DW-203: After the first upload into an empty album, keyboard focus falls to <body> when the upload dialog closes.
origin: reviewer note during PR #334 (group H2), verified 2026-09-23
location: src/hooks/useFocusTrap.ts:92-100, src/components/PhotoGallery/PhotoGallery.tsx:314-339
severity: low
reason: useFocusTrap restores focus to the opener only while it is still connected. The empty-state Upload button unmounts when the first photo appears in the grid, and nothing supplies a surviving target such as the header Upload button.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commit 66bc0e89): useFocusTrap takes an optional fallbackFocusRef used only when the opener is gone; App passes the gallery header's Upload button to PhotoUpload.

### DW-204: The photo carousel, its edit and delete dialogs, and the usePhotos hook are unreachable dead code.
origin: investigation of DW-201 to DW-203, verified 2026-09-23
location: src/components/PhotoCarousel/, src/components/PhotoEditModal/, src/components/PhotoDeleteConfirmation/, src/hooks/usePhotos.ts, photosSlice selectPhoto/clearPhotoSelection/selectedPhotoId/updatePhoto
severity: low
reason: App.tsx mounts PhotoCarousel, but the store's selectedPhotoId is set only by selectPhoto calls inside PhotoCarousel itself; the gallery opens PhotoViewer from local state. PhotoEditModal and PhotoDeleteConfirmation are rendered only by the carousel, so caption editing is unreachable. usePhotos has no consumers.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commits f3febcb1, 043e0a38, d6460ce7, 4cb59592, 211646ef): PhotoCarousel, PhotoCarouselControls, PhotoEditModal, PhotoDeleteConfirmation and usePhotos are deleted, with the store's selectedPhotoId/selectPhoto/clearPhotoSelection/updatePhoto, photoService.updatePhoto/getPhoto, the unread isUploading/uploadProgress flags and upload progress callback, the uncalled IndexedDB photo methods and exportData, storageService.clearAllData and SupabasePhotoSchema. The IndexedDB photos object store is kept (removing it needs a DB_VERSION bump). AGENTS.md's null-on-read example now cites partnerService.getPartner.

### DW-205: The upload dialog's 3-second auto-close timer is never cleared, so it can close or reset a newly reopened upload.
origin: reviewer note while reviewing DW-201 to DW-203, verified 2026-09-23
location: src/components/PhotoUpload/PhotoUpload.tsx:123-125
severity: low
reason: handleUpload schedules setTimeout(handleClose, 3000) after success without storing it. Closing by hand and reopening within 3s lets the stale timer close the new session (even mid-upload, bypassing the disabled Close) and revoke the old preview URL instead of the new one, leaking the new one.
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commit 6c359304): the success auto-close is an effect keyed on [isOpen, step] with a cleanup, so any close cancels it; PhotoUpload.autoClose.test.tsx reopens within 3s and asserts the new session survives.

### DW-206: Tapping outside the photo upload dialog does nothing, unlike every other kit dialog.
origin: reviewer note while reviewing DW-205, verified 2026-09-23
location: src/components/PhotoUpload/PhotoUpload.tsx:233-250
severity: low
reason: The close handler sits on the backdrop (fixed inset-0 z-50), but the modal wrapper that follows it is also fixed inset-0 z-50 and later in the DOM, so it takes every click outside the panel and has no handler. NoteRemoveConfirmation, AnniversarySettings and EventsSettings close on an outside tap via handleBackdropClick (target === currentTarget, blocked while a write is in flight).
status: done 2026-09-23
archived: 2026-09-25
resolution: fixed by PR #335 (squash-merged to main as b16661fe; branch commit 24b26ee4): the full-screen overlay that centres the panel now owns the outside-tap close (target === currentTarget, ignored mid-upload), like the other kit dialogs; E2E DW-206-E2E-001 taps the corner once the overlay covers it.

### DW-207: `partnerSlice.loadPendingRequests` and `searchUsers` re-check only `userId` after their await, not `{ userId, authSessionVersion }` as AGENTS.md requires.
origin: code review during bmad-build of story 1 (PR #340), 2026-09-23
location: src/stores/slices/partnerSlice.ts:213-265
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/1-shared-per-account-local-copy-foundation.md
severity: low
reason: Pre-existing guards seen during story 1 review (re-indented, not changed); a same-account re-login mid-request would pass the check. Outside story 1's scope.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): loadPendingRequests and searchUsers capture { userId, authSessionVersion } and re-check both after the await, with same-account re-login tests.

### DW-209: AGENTS.md should say that any new account-owned IndexedDB store or local-copy kind must be deleted in `authSlice.deleteAccountData`.
origin: code review during bmad-build of story 2 (PR #341), 2026-09-23
location: AGENTS.md (Known pitfalls, the signedOutState() rule)
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/2-anniversaries-favorites-custom-messages-on-foundation.md
severity: low
reason: Sign-out deletes on-disk account data through deleteAccountData, which the my-love-account-owner marker drives on a no-session boot, but the pitfall covers only in-memory signedOutState(), so the next account-owned store could leak across accounts on a shared device. An agent-context edit, so deferred.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): AGENTS.md "Maintained by hand" now says an account-owned IndexedDB store or localStorage key is deleted on sign-out only once added to authSlice.deleteAccountData (queues of unsent writes excepted).

### DW-210: The AGENTS.md data-model pitfall sits inside the generated `bmad:context` block, so a context refresh may revert its offline-copy wording.
origin: code review during bmad-build of story 7 (PR #347), 2026-09-23
location: AGENTS.md:72 (between <!-- bmad:context --> at :1 and <!-- /bmad:context --> at :74)
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/7-poke-and-kiss-history-offline.md
severity: low
reason: Story 7 review finding 13: the line now says interactions keep a local copy (and later stories added love notes, the note queue and photos), but the next context refresh may put back "partner interactions are Supabase-only". Moving it outside the generated block is an agent-context edit, so deferred.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): the data-model pitfall moved out of the generated bmad:context block into "Maintained by hand".

### DW-211: AGENTS.md's IndexedDB pitfall miscounted the modules that open `my-love-db`.
origin: code review during bmad-build of story 8 (PR #348), 2026-09-24
location: AGENTS.md (IndexedDB schema pitfall); tests/unit/services/dbSchema.test.ts
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/8-love-notes-readable-offline.md
severity: low
reason: It said "Four modules" while more open it (grep -rln "openMyLoveDB|openDB(" src on 2026-09-24); the count was stale before story 8 added imageCache.ts. An agent-context edit, so deferred.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed on PR #348 in 78eeac5f. Six modules open it, not seven: BaseIndexedDBService is abstract and opens nothing itself. AGENTS.md names the six and the dbSchema.test.ts comment matches; story 9 (#349) added noteQueue, and both now say seven.

### DW-212: The per-account image cache never evicts love-note images: a removed note's image stays on the device and every note image viewed stays cached until sign-out.
origin: Claude review of PR #348 at c5e8bfaa (run 35961530433), 2026-09-24
location: src/services/imageCache.ts:83; src/stores/slices/notesSlice.ts:1205
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/8-love-notes-readable-offline.md
severity: medium
reason: Non-blocking review suggestion. Story 10 (#350) added eviction only when storage refuses a write and only for photo images, so love-note images are still never dropped. Suggested fix: delete [userId, image_url] when a removal is confirmed, and cap love-note images by dropping the oldest savedAt rows over a limit on write.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): removeNote deletes the removed note's cached image once the server confirms and the session is unchanged; owner chose to keep every other viewed note image (no cap). Known leftover: a download still in flight when its note is removed can re-cache that one image.

### DW-213: A failed love note cannot be dismissed, and a server-rejected queued note comes back on every reload until a Retry succeeds.
origin: code review during bmad-build of story 9 (PR #349), 2026-09-24
location: src/hooks/useLoveNotes.ts:123; src/components/love-notes/LoveNoteMessage.tsx:78
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/9-love-note-text-saved-offline-and-sent-later.md
severity: medium
reason: removeFailedMessage is exposed by useLoveNotes but no component calls it, and LoveNoteMessage offers removal only for notes without a tempId; this was already true for in-memory failed notes, and since story 9 a rejected queued note also stays in note-queue. Rare, because MessageInput validates content first. Fix: a Remove action on the failed-note row that calls removeFailedMessage.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): a failed note shows the trash icon and the same confirmation; confirm calls removeFailedMessage (note and note-queue row), which refuses while a Retry is in flight or the note is sending again.

### DW-214: With two tabs open, a queued note that the other tab's send got rejected showed "Waiting to send" with no Retry in this tab.
origin: follow-up to the two-tab fix on PR #349 (e2e17896), 2026-09-24
location: src/stores/slices/notesSlice.ts (confirmNotesSentElsewhere)
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/9-love-note-text-saved-offline-and-sent-later.md
severity: low
reason: confirmNotesSentElsewhere confirmed a note whose row another tab sent, but skipped a row still queued and now failed. Rare: needs two tabs and a server rejection.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed on main in f6cfcc6f (pushed with f9963b73, which adds love_notes.written_at so a late note shows when it was written, and 65daa75b, which retries a transient send failure on a 5/10/20/40/60 s backoff); the note is marked failed so Retry shows, with no banner since only the rejecting tab knows the error code.

### DW-215: When storage is full, the background photo fill re-downloads the same refused photo on every later pass.
origin: Claude review of PR #350 at 0c1b68f0 (run 36019833211), 2026-09-24
location: src/services/photoImageCache.ts:236-259
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/10-all-photos-viewable-offline.md
severity: low
reason: Every pass (signed-in start, reconnect, each gallery open) reaches the uncached photo, downloads it, is refused again and stops, spending one full-size download per trigger, on mobile data too if the switch allows it. Deferred as non-blocking: only on a full device, one photo per trigger. Fix: remember the refused { userId, storage_path } in module state and stop before downloadPhoto; clear it whenever a photo image is deleted (the loadPhotos prune, deletePhoto, or an eviction).
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): the fill remembers a refused photo and stops before downloading it again; cleared by any photo image delete (deletePhotoImages), eviction, successful write or session end, and not recorded when room was freed mid-search.

### DW-216: The AnniversarySettings a11y test "after a successful delete removes the opener, focus lands on Add Anniversary" is flaky.
origin: CI on PR #351 (failed once, the rerun passed), 2026-09-24
location: src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx:152
source_spec: none
severity: low
reason: Fails about 3 times in 35 local runs and was the only unit test to fail in that window, so a red unit-test stage can be this test and not a real regression. Cause not yet found: the focus assertion runs straight after the dialog leaves, so either the test checks too early or focus is restored late.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #353 (72e094d4): focus is restored in a passive effect cleanup a task after the dialog unmounts, so the test (and three siblings with the same mechanism) now polls with waitFor; 0/100 failures after, from 1/40.

### DW-217: Some offline sentences are still written by hand instead of built with `offlineMessage()`, so their wording can drift.
origin: code review during bmad-build of story 11 (PR #356), 2026-09-24
location: src/components/PokeKissInterface/PokeKissInterface.tsx (~:177, :213); the interaction service; src/services/eventsService.ts (five places)
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
reason: Story 11 added `offlineMessage()` in `src/services/accountDataError.ts` but left the older literal "You are offline. …" copies in place; they match today. Fix: build each with `offlineMessage()` so the wording has one source.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): the eight hand-written offline sentences are built with offlineMessage(); deleting an event offline now says "to delete".

### DW-218: A custom-message import that fails partway saves some rows on the server but does not show them until the next refresh.
origin: code review during bmad-build of story 11 (PR #356), 2026-09-24
location: src/stores/slices/messagesSlice.ts (importCustomMessages)
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
reason: `importCustomMessages` reloads `customMessages` only after `customMessageService.importMessages` succeeds, so a mid-loop failure (offline or otherwise) skips the reload, and the alert does not report the partial count. Predates story 11, which only changed the alert text.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): an import that stops after saving rows reloads them and throws CustomMessagesImportError; the Admin panel says "Import stopped after X of Y messages." with the reason.

### DW-219: Offline, the note rate-limit check runs before the connection check, so an offline Retry at the limit shows no message and an offline picture send shows "Failed to send. Try again.".
origin: independent review after the story 11 build (PR #356), 2026-09-24
location: src/stores/slices/notesSlice.ts:1162, :1435; src/components/love-notes/LoveNoteMessage.tsx:431
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: medium
reason: `checkRateLimit()` runs first in `sendNote` and `retryFailedMessage`, and the rate-limit error escapes `onRetry`, which has no catch. Notes queued offline count toward the limit. Predates story 11. Fix: run the offline check before the rate-limit check in both, and catch in `onRetry`.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): offline refusals come before the rate limit, notes queued offline are not counted, and retryFailedMessage shows its errors instead of throwing.

### DW-220: An offline `fetchNotes` clears an existing love-notes error banner before its offline guard, and with notes on screen nothing replaces it.
origin: independent review after the story 11 build (PR #356), 2026-09-24
location: src/stores/slices/notesSlice.ts:781, :796
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
reason: `set({ notesIsLoading: true, notesError: null })` at :781 runs before the `knownOffline()` guard at :796, and `keepThreadClear` then leaves `notesError` null. Predates story 11. Low impact: fetches mostly run on mount or on `online`.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): an offline fetchNotes keeps a banner already showing and clears only a stale load banner.

### DW-221: Older love notes may be requested when the reader is near the bottom of the thread, not the top, which could page through the whole history.
origin: independent review after the story 11 build (PR #356), 2026-09-24
location: src/components/love-notes/MessageList.tsx:226-231, :254, :417
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: medium
reason: The infinite loader's row count is `notes.length + 1` (:254) while the List's is `notes.length` (:417), and `isRowLoaded` treats index `notes.length`, one past the newest note, as the unloaded row (:226-231). Read from code only (UNVERIFIED in a browser); confirm with a thread longer than `NOTES_PAGE_SIZE` before fixing.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): row 0 is the loader row, so older notes load at the top; the reader keeps their place, nothing loads on open, and one page loads per trip.

### DW-222: Partner lookups (`GET /rest/v1/users?select=partner_id`) still go out while offline on the Photos and Love Notes screens.
origin: independent review after the story 11 build (PR #356), 2026-09-24
location: n/a
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
reason: The header of `tests/e2e/offline/needs-a-connection.spec.ts` records these background lookups after going offline, which is why that spec's request check is narrowed to writes on those screens. The caller is not identified. A read, so outside CAP-4.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): lookupPartnerId answers an offline error without the query when navigator.onLine is false; the e2e spec asserts no partner lookup on Photos and Love Notes.

### DW-223: scripts/clear-caches.js is a paste-into-the-console snippet that nothing runs or documents
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: scripts/clear-caches.js:1
source_spec: none
severity: low
reason: Knip reports it as an unused file. It is a browser-console snippet ("Usage: Copy and paste this entire script into the browser console", scripts/clear-caches.js:11), it has never been in a package.json script (`git log -S clear-caches -- package.json` is empty), and its only mentions were in the generated docs tree deleted in cc496717; no workflow, config, AGENTS.md, CLAUDE.md or README references it. Fix: delete the file; nothing else changes.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): file deleted.

### DW-224: scripts/post-deploy-check.cjs lost its only caller when hosting moved to Cloudflare Workers
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: scripts/post-deploy-check.cjs:1
source_spec: none
severity: low
reason: Knip reports it as an unused file. Its only reference was the `postdeploy` npm script, which #325 (ae661b86) removed along with gh-pages; since then nothing in package.json, .github/workflows, AGENTS.md, CLAUDE.md or README.md runs it, and its own usage text still says `node scripts/post-deploy-check.js` although the file is `.cjs` (scripts/post-deploy-check.cjs:20). The deploy workflow's own health-check job already covers what it checked (HTTP status, JS bundle, manifest, Supabase connection: .github/workflows/deploy.yml:162-261). Fix: delete the file; nothing else changes.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): file deleted.

### DW-225: scripts/validate-messages.cjs is never run and no longer works against the message file
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: scripts/validate-messages.cjs:1
source_spec: none
severity: low
reason: Knip reports it as an unused file. It has never been in a package.json script (`git log -S validate-messages -- package.json` is empty), no workflow or doc runs it, and running it today prints "Found: 26 messages" and "SOME VALIDATIONS FAILED" because its one-line regex (scripts/validate-messages.cjs:19-20) no longer matches the multi-line objects in src/data/defaultMessages.ts, which holds 365 messages; the uniqueness it checked is already covered by tests/unit/services/bundledMessageKeys.test.ts:14-18. Fix: delete the file; nothing else changes.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): file deleted.

### DW-226: src/components/PartnerMoodView/index.ts is a barrel nobody imports
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/components/PartnerMoodView/index.ts:1
source_spec: none
severity: low
reason: Knip reports it as an unused file. Every consumer imports the component file directly: App's lazy import (src/App.tsx:43), tests/unit/api/partnerService.check.test.tsx:32, and the component tests' `../PartnerMoodView` (src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx:23), which resolves to PartnerMoodView.tsx, not the folder. Fix: delete the file; nothing else changes.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): file deleted.

### DW-227: tests/support/helpers/index.ts is imported only by the frozen e2e archive
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: tests/support/helpers/index.ts:1, tests/README.md:87, tests/support/helpers/events.ts:4
source_spec: none
severity: low
reason: Knip reports it as an unused file. Its only importer is tests/e2e-archive/scripture-reflection-original.spec.ts:15, which AGENTS.md:14 marks as frozen and excluded from tsconfig.test.json and every Playwright project (and it already asks the barrel for names it does not export); live specs import `navigateTo` from `support/helpers/navigation` directly (e.g. tests/e2e/auth/logout.spec.ts:14), and none of the barrel's own helpers (generateTestEmail, formatTestDate, getTestId, clickAndNavigate, fillForm, expectToast, randomString) is imported anywhere (the two `fillForm` hits are unrelated local functions). Fix: delete the file, drop its line from the tree in tests/README.md:87, and reword the comment at tests/support/helpers/events.ts:4-6 that explains the barrel.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): file deleted, with its README line and the events.ts comment.

### DW-228: eventsource and dotenv are installed but nothing imports them
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: package.json:40, package.json:70
source_spec: none
severity: low
reason: Knip reports `eventsource` as an unused dependency and `dotenv` as an unused devDependency. `eventsource` was added in 9b8acec2 as a Node EventSource polyfill for the PocketBase test setup, which no longer exists; `dotenv` was last imported by scripts/setup-test-users.js (removed in 1f290762) and secrets now come from fnox. Neither name appears in src, tests, scripts, configs or workflows, `npm ls` shows both only as top-level entries, and no installed package declares either as a peer dependency. Fix: `npm uninstall eventsource dotenv` so package.json and package-lock.json both drop them.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): eventsource removed. dotenv kept: @seontechnologies/playwright-utils requires it without declaring it (CI failed without it), so knip.json ignores it.

### DW-229: @types/dompurify and @types/react-window are deprecated stubs for libraries that ship their own types
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: package.json:61, package.json:65
source_spec: none
severity: low
reason: Knip reports both as unused devDependencies. Both installed packages contain only a README and a package.json whose `deprecated` field reads "This is a stub types definition. dompurify (react-window) provides its own type definitions, so you do not need this installed."; dompurify 3.4.15 ships dist/purify.cjs.d.ts and react-window 2.3.1 ships dist/react-window.d.ts, which is what src/utils/messageValidation.ts:13 and src/components/love-notes/MessageList.tsx:24 already resolve. Fix: `npm uninstall @types/dompurify @types/react-window`, then run the typecheck to confirm.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): both stubs removed.

### DW-230: the service worker imports five workbox packages that package.json does not list
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/sw.ts:21, src/sw.ts:23, src/sw.ts:24, src/sw.ts:25, src/sw.ts:26, package.json:89
source_spec: none
severity: medium
reason: Knip reports workbox-cacheable-response, workbox-expiration, workbox-precaching, workbox-routing and workbox-strategies as unlisted; src/sw.ts:21-26 imports them directly, but they are installed only because vite-plugin-pwa pulls in workbox-build 7.4.1 and npm happens to hoist its children (`npm ls`), so a change in that plugin's dependency tree could break the service worker build or give the worker a different workbox copy than the listed workbox-core. Only workbox-core is listed (package.json:89, devDependencies, added in 2eb94ad6). Fix: add the five packages to devDependencies next to workbox-core, at the same 7.4.x range, so the whole set moves together.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): the five workbox packages are listed in devDependencies.

### DW-231: two unit tests import @supabase/realtime-js, which package.json does not list
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/hooks/__tests__/useRealtimeMessages.rejoin.test.ts:23, tests/unit/api/realtimeLeaveContract.test.ts:34
source_spec: none
severity: low
reason: Knip reports `@supabase/realtime-js` as unlisted in both files; it is present only as a dependency of @supabase/supabase-js 2.116.0. @supabase/supabase-js re-exports it whole (`export * from "@supabase/realtime-js"` in its dist/index.mjs:8 and dist/index.d.mts:6), and importing `RealtimeClient` from either package gives the identical class, while neither test mocks @supabase/supabase-js (they mock the app's supabaseClient module). Fix: change both imports to `import { RealtimeClient, type RealtimeChannel } from '@supabase/supabase-js'`, which keeps the tests on the exact realtime-js copy the app runs; adding realtime-js to package.json instead would let the two versions drift apart.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): both tests import RealtimeClient from @supabase/supabase-js.

### DW-232: supabaseSchemas.ts carries user, interaction and message schemas and types that nothing uses
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/api/validation/supabaseSchemas.ts:52, src/api/validation/supabaseSchemas.ts:66, src/api/validation/supabaseSchemas.ts:77, src/api/validation/supabaseSchemas.ts:125, src/api/validation/supabaseSchemas.ts:147, src/api/validation/supabaseSchemas.ts:159, src/api/validation/supabaseSchemas.ts:171, src/api/validation/supabaseSchemas.ts:193, src/api/validation/supabaseSchemas.ts:219, src/api/validation/supabaseSchemas.ts:225, src/api/validation/supabaseSchemas.ts:231-241
source_spec: none
severity: low
reason: Knip reports InteractionArraySchema, UserArraySchema and the types SupabaseUser, SupabaseInteraction, SupabaseMessage, UserInsert, UserUpdate, MoodUpdate, InteractionInsert and InteractionUpdate as unused; none of these names appears outside this file in src or tests, and `git log -S` shows the two array schemas were never referenced outside it. The schemas they are built from (SupabaseUserSchema, UserInsertSchema, UserUpdateSchema, MoodUpdateSchema, SupabaseInteractionSchema, InteractionInsertSchema, InteractionUpdateSchema, SupabaseMessageSchema) are used only by those exports, so Knip hides them now (ignoreExportsUsedInFile) and will report them once the types go. Fix: delete all eighteen; keep UUIDSchema, TimestampSchema, SupabaseMoodSchema, MoodInsertSchema, MoodArraySchema, SupabaseMood and MoodInsert, which moodApi, moodSyncService, broadcastSchemas and the mood components use.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): the unused schemas and types are deleted; the mood ones stay.

### DW-233: the RelationshipTimers barrel re-exports BirthdayCountdown, which no one imports through it
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/components/RelationshipTimers/index.ts:5
source_spec: none
severity: low
reason: Knip reports `BirthdayCountdown` as an unused export of the barrel. App imports only BirthdayWeddingCards, EventCountdown, getEventsSlotView, getUpcomingEventCards and TimeTogether from it (src/App.tsx:6-12); BirthdayCountdown is imported directly by BirthdayWeddingCards.tsx:24 and its test, and three App tests mock the direct path (e.g. tests/unit/App.callbackNotice.test.tsx:71). Fix: delete the re-export line; the component itself stays.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): re-export removed.

### DW-234: defaultMessages.ts exports a messagesByCategory map that nothing reads
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/data/defaultMessages.ts:1668-1675
source_spec: none
severity: low
reason: Knip reports `messagesByCategory` as an unused export; the name appears nowhere else in src, tests or scripts, and the only consumers of the file read the combined list (src/data/defaultMessagesLoader.ts:10, tests/unit/services/bundledMessageKeys.test.ts:9). Fix: delete the object and its comment; the per-category arrays stay because the combined list spreads them. The named/default duplicate in the same file is handled with the other duplicate exports.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): messagesByCategory removed.

### DW-235: the hooks barrel re-exports the NetworkStatus type, which no one imports through it
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/hooks/index.ts:8
source_spec: none
severity: low
reason: Knip reports the `NetworkStatus` type as unused; consumers of the barrel take only `useFocusTrap` and `useNetworkStatus` (e.g. src/components/shared/NetworkStatusIndicator.tsx:22), and `NetworkStatus` is referenced only inside src/hooks/useNetworkStatus.ts:18 and :42 where it is declared. Fix: change the line to `export { useNetworkStatus } from './useNetworkStatus';`; the interface stays exported from its own module.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): re-export narrowed to useNetworkStatus.

### DW-236: shouldTriggerCelebration and the helper only it uses are dead since the midnight fix
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/utils/countdownService.ts:13, src/utils/countdownService.ts:26, src/utils/countdownService.ts:115
source_spec: none
severity: low
reason: Knip reports `shouldTriggerCelebration` as an unused export. Its only caller, CountdownTimer.tsx, stopped using it in b6ed2c13 ("anniversary card turns to Today! at midnight"), which replaced it with `remaining === null`; `calculateTimeRemaining` (line 26) and the `TimeRemaining` interface (line 13) are used only by it (line 116), so Knip hides them now and would report them next. No test covers any of the three. Fix: delete all three; the rest of countdownService stays.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): shouldTriggerCelebration, calculateTimeRemaining and TimeRemaining removed.

### DW-237: PhotoUploadInputSchema has had no consumer since the validation barrel was removed
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/validation/schemas.ts:65-73
source_spec: none
severity: low
reason: Knip reports `PhotoUploadInputSchema` as an unused export; the name appears nowhere else in src or tests, and #166 (4cafa0c3) removed its last reference (a barrel re-export and its inferred type). Photo uploads are typed by the separate `PhotoUploadInput` interface (src/services/photoService.ts:70), which does not use the schema. Fix: delete the schema and its comment block.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): schema removed.

### DW-238: the test envelope AUTHENTICATED_EVENTS_ICON_CHECK has never been imported
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: tests/support/check-constraint-envelopes.ts:134-138
source_spec: none
severity: low
reason: Knip reports it as an unused export. It was added with the check-constraint sweep (b8f77db0), but no test has ever imported it: the unit test imports the label, interactions and moods envelopes plus SERVICE_ROLE_EVENTS_ICON_CHECK (tests/unit/api/checkConstraintMapping.test.ts:43-51), and the icon constraint is exercised against the live database instead (tests/api/check-constraint-error-mapping.spec.ts:320-337). Fix: delete the constant and its doc comment.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): constant removed.

### DW-239: tests/support/fixtures/index.ts re-exports expect, which nobody takes from there
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: tests/support/fixtures/index.ts:135
source_spec: none
severity: low
reason: Knip reports `expect` as an unused export. The file's only importer is tests/support/merged-fixtures.ts:20, which takes `test` alone and re-exports its own `expect` (tests/support/merged-fixtures.ts:85), the entry point specs are told to use (merged-fixtures.ts:5); no other fixture file re-exports expect. Fix: delete line 135.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): re-export removed.

### DW-240: eight modules export the same thing both as a named export and as the default
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: src/api/supabaseClient.ts:591, src/components/AdminPanel/AdminPanel.tsx:220, src/App.tsx:47, src/components/love-notes/FullScreenImageViewer.tsx:128, src/components/love-notes/ImagePreview.tsx:133, src/components/love-notes/LoveNotes.tsx:264, src/components/love-notes/MessageList.tsx:428, src/components/love-notes/NoteRemoveConfirmation.tsx:249, src/data/defaultMessages.ts:1660, src/data/defaultMessages.ts:1677, src/data/defaultMessagesLoader.ts:10, tests/unit/services/bundledMessageKeys.test.ts:9
source_spec: none
severity: low
reason: Knip reports 8 duplicate exports (X|default) and flags the love-notes defaults, plus the named `defaultMessages`, as unused. The repo's style is named exports: seven of App's eight lazy imports unwrap a named export with `.then((m) => ({ default: m.X }))` (src/App.tsx:36-64). The defaults of supabaseClient and the five love-notes components have no importer and no test mock supplies a `default` key; the two defaults in use are AdminPanel (App's lazy import at src/App.tsx:47, while its test imports the named one) and defaultMessages (the loader's `module.default` and one test's default import). Fix: delete the eight `export default` lines, switch src/App.tsx:47 to `.then((m) => ({ default: m.AdminPanel }))`, and switch defaultMessagesLoader.ts:10 to return `module.defaultMessages` and bundledMessageKeys.test.ts:9 to `import { defaultMessages }`.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): the eight default exports removed; App, the messages loader and its test use the named exports.

### DW-241: knip.json ignores four folders that Knip already skips through .gitignore
origin: Knip findings audit (knip.json from #352), 2026-09-24
location: knip.json:11-14
source_spec: none
severity: low
reason: Knip 6.38.0 prints "Configuration hints: Remove from ignore" for `.claude/**`, `.agents/**`, `_bmad/**` and `_bmad-output/**`. Knip honours .gitignore, which already excludes `.claude`, `.agents/`, `_bmad/*` and `_bmad-output/` (.gitignore:70, :73, :115 and :149), and none of the four folders has a tracked JS or TS file. The #352 commit message explains the other ignore entries but not these four. Fix: remove the four entries, then run Knip once in the main checkout (where those folders exist on disk) to confirm neither a new finding nor the hint appears; if they do appear there, keep the entries and record why in the commit instead.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): the four ignore entries (and #362's prettier entry, which only hid a stale node_modules) removed.

### DW-242: AGENTS.md data-model paragraph says nothing about custom messages and favorites
origin: story 12 review (spec-unified-data-storage), 2026-09-24
location: AGENTS.md, "Maintained by hand", first bullet
source_spec: `_bmad-output/specs/spec-unified-data-storage/stories/12-move-custom-messages-and-favorites-onto-the-foundation.md`
severity: low
reason: Story 12 moved custom messages and favorites onto the per-account `message-data` local copy (writes online-only and server first; bundled favorites matched to local ids by text hash once seeded; custom ids kept by `serverId`, new ids from `nextCustomId`, never reused). The paragraph that lists each feature's data model still omits them, so an agent cannot learn the model there. Fix: add one sentence to that paragraph. Routed to defer because it edits an agent-context file.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): sentence added to the AGENTS.md data-model paragraph.

### DW-243: The app animates with framer-motion, which has been renamed to the motion package.
origin: outdated-syntax audit, 2026-09-24
location: vite.config.ts:39
source_spec: none
severity: low
reason: framer-motion 13.4.0 is installed; its README says to install `motion` (13.4.3 is the npm latest), imported from `'motion/react'`. The swap touches 35 imports in 34 files, 40 `vi.mock('framer-motion')` calls (84 references in total) and the manual-chunk regex at vite.config.ts:39. Needs care, not mechanical: it swaps a dependency and every mock path changes. Verify with the unit suite, a build (chunk split) and the e2e suite.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): moved to motion (motion/react) in every import and vi.mock; the vendor-animation chunk matches both packages.

### DW-244: Tailwind is still configured partly through the v3-style tailwind.config.js, most of which is unused.
origin: outdated-syntax audit, 2026-09-24
location: src/index.css:4, tailwind.config.js, tests/unit/a11y/whiteOnColorContrast.test.ts:147, tests/unit/config/styleKitSweep.test.ts:158
source_spec: none
severity: low
reason: src/index.css:4 loads the JS config with `@config`, a v3 compatibility path in Tailwind 4.3. Only the hex `rose` scale (5 class uses in 3 files, e.g. AdminPanel.tsx), `font-serif` (8) and `font-sans` (1, plus an `@apply`) are used; all 7 animations and their keyframes are unused, and its `heartBeat` keyframes share a name with the ones in src/index.css. Fix: move the used values into `@theme`, delete the file and the `@config` line. Needs care: the two tests listed read tailwind.config.js by regex and must read the CSS theme instead; confirm colours with the contrast test and a visual check.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): theme moved into an @theme block in src/index.css and the config deleted; built CSS unchanged, heart pulse kept at 1.1.

### DW-245: The sign-in listener passes an async callback to onAuthStateChange, a pattern Supabase has deprecated.
origin: outdated-syntax audit, 2026-09-24
location: src/api/auth/sessionService.ts:63
source_spec: none
severity: low
reason: supabase-js 2.116 deprecates awaiting inside the onAuthStateChange callback (the async overload); TypeScript silently picks the non-deprecated overload, so no tool flags it. Fix: keep the callback synchronous and start the token store/clear work from it without awaiting. Needs care: the order between the auth notification and token persistence is deliberate (the service worker reads the stored token), so pin the current order with a test before changing it.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): the listener is synchronous and queues token writes per subscription in arrival order; unit and e2e specs updated.

### DW-246: A failed older-notes fetch while online can retry in a loop while the reader stays at the top of the thread.
origin: DW-221 fix during the deferred-work clear-out, 2026-09-24
location: src/components/love-notes/MessageList.tsx (loadMoreRows and the useInfiniteLoader wiring)
source_spec: none
severity: low
reason: A failed `fetchOlderNotes` while the browser reports online flips `isLoading` true then false, which changes `loadMoreRows`' identity, so react-window-infinite-loader forgets the header row it already asked for and asks again while it is still in range. Before the DW-221 fix the same loop ran at the bottom of the thread. Read from code and the mocked-List tests only (UNVERIFIED in a browser). Fix: remember a failed older-page request (for example until the notes or the connection change) and do not re-request while it stands.
status: done 2026-09-24
archived: 2026-09-25
resolution: fixed in #363 (b557bad2): MessageList asks once per first note and again after the reader scrolls away and back.

### DW-247: planImport's own "Unsupported export version" check is unreachable because the import schema accepts only version 1.0.
origin: spec-deferred fb06d3399a77
location: src/services/customMessageService.ts:313
source_spec: `1-make-every-test-able-to-fail.md`
severity: low
reason: src/validation/schemas.ts:139 is z.literal('1.0'), so a 2.0 file is refused by the schema ("Invalid version. Please select a valid option.") before src/services/customMessageService.ts:313-315 runs; no test reaches that message. Pre-existing, not caused by this story.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): the unreachable version branch in customMessageService.planImport is deleted; CustomMessagesExportSchema's z.literal('1.0') is the one check.

### DW-248: authServices tests restore their console.error spy only at the end of each test, so a failing test leaves console.error silenced for later tests.
origin: spec-deferred c286f2f5216b
location: src/api/auth/__tests__/authServices.test.ts
source_spec: `1-make-every-test-able-to-fail.md`
severity: low
reason: src/api/auth/__tests__/authServices.test.ts calls errorLog.mockRestore() as the last statement (pattern predates this story); vitest.config.ts sets no restoreMocks. Cleanup-on-failure belongs to story 4 (H4).
status: done 2026-09-26
archived: 2026-11-26
resolution: already fixed in c2933427 (PR #375): authServices.test.ts:127-131 restores every spy in afterEach(vi.restoreAllMocks); no inline mockRestore remains.

### DW-249: The stale playwright-utils deviation comment in events-persistence.spec.ts survives in the submitNewEvent docblock.
origin: spec-deferred 4ba33866b90d
location: tests/e2e/settings/events-persistence.spec.ts:122
source_spec: `1-make-every-test-able-to-fail.md`
severity: low
reason: corrections.md lists it (real waitForResponse calls are at 135/177/208/338); it is a recorded-deviation (M9) item owned by story 6, not a story-1 category.
status: done 2026-09-26
archived: 2026-11-26
resolution: already fixed in c2933427 (story 6, 9e4b271f): the submitNewEvent docblock at events-persistence.spec.ts:123-129 no longer names a deviation or waitForResponse.

### DW-250: interactionsSubscription.test.ts drains a fixed 2-3 microtasks before asserting, which may pass vacuously if the async chain is longer.
origin: spec-deferred 64dd49e27fb0
location: tests/unit/stores/interactionsSubscription.test.ts:394
source_spec: `1-make-every-test-able-to-fail.md`
reason: Unit advisory marks it UNVERIFIED (lines ~394-401, 439-443, 498-508). Settle by lengthening the chain in the SUT locally and checking the negative assertions still fail. Timing work is owned by story 2.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): the three one-step `await partnerLookups.at(-1)` waits are macrotask flushes; mutation (bug + one extra await in the slice) now fails the test the old wait let pass.

### DW-251: getDateLabel counts elapsed ms / 86400000 from local midnight, so just after spring-forward it labels yesterday "Today".
origin: spec-deferred b2f5f39a2d35
location: src/utils/moodGrouping.ts:66
source_spec: `1-make-every-test-able-to-fail.md`
severity: medium
reason: src/utils/moodGrouping.ts:66; found during planning (now = 2026-03-09 00:30 EDT gives diff 0 for Mar 8). Story 1's rewritten tests avoid DST; story 2 owns the DST row at src/utils/__tests__/moodGrouping.test.ts:8.
status: done 2026-09-26
archived: 2026-11-26
resolution: already fixed in c2933427 (G6): moodGrouping.ts:71-75 compares Date.UTC stamps of the local dates with Math.round; DST rows in moodGrouping.test.ts:64-78; reproduced under TZ=America/New_York at 2026-03-09 00:30 -> Mar 8 'Yesterday'.

### DW-252: Fixed `await Promise.resolve()` hop counts remain in realtimeLeaveContract and moodSyncSubscription (fireReopen / replacement-SUBSCRIBED).
origin: spec-deferred 74ecfb5c4a83
location: tests/unit/api/realtimeLeaveContract.test.ts:200; tests/unit/api/moodSyncSubscription.test.ts:947
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
reason: Same fragility as the interactionsSubscription advisory fixed here; no catalog row names them. Found during implementation.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): drains directly after advanceTimersByTimeAsync removed (it already yields a native macrotask); the realtimeLeaveContract negative case waits a macrotask.

### DW-253: dateUtils getDaysSince and formatMessageTimestamp share the elapsed-ms / 24 h DST flaw fixed in moodGrouping (G6).
origin: spec-deferred d4bd7164a9b7
location: src/utils/dateUtils.ts:61
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: medium
reason: Both floor (todayMidnight - dayMidnight) / 86400000; the day after spring-forward that is 23 h, so yesterday's items read as today. No row's test exposes them; fixing needs new coverage (SPEC non-goal).
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): calendarDaysBetween in dateUtils.ts (Date.UTC of local components, Math.round) now backs getDaysSince, formatMessageTimestamp, moodGrouping.getDateLabel and getCalendarDaysDiff; six DST rows failed before the fix.

### DW-254: e2e waitForLoadState('networkidle') gates on pages with an open Realtime socket.
origin: spec-deferred 1fe048f751f0
location: tests/e2e/notes/love-notes-realtime.spec.ts:152; tests/e2e/partner/partner-mood-realtime.spec.ts:152
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
reason: Advisory timing item; it is a readiness gate owned by story 3 (M1/readiness).
status: done 2026-09-26
archived: 2026-11-26
resolution: already fixed in c2933427 (story 3, 193537b5): no waitForLoadState('networkidle') remains outside tests/e2e-archive; the two sites now await the specific read's 200. Premise also wrong: Playwright's network-idle counts frame._inflightRequests only, and WebSockets are tracked separately, so an open Realtime socket never blocked it.

### DW-255: dbSchema.test.ts fails about 1 run in 4 under --sequence.shuffle, also before this story.
origin: spec-deferred 301cde1beb10
location: tests/unit/services/dbSchema.test.ts
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: medium
reason: An earlier case leaves happy-dom window.location invalid, so importing src/api/supabaseClient.ts throws Invalid URL. Test isolation, owned by story 4 (H4).
status: done 2026-09-26
archived: 2026-11-26
resolution: already fixed in c2933427: afterEach vi.unstubAllGlobals() in dbSchema.test.ts and the split files; pre-PR copy failed 8/20 shuffled seeds, current files 0/20.

### DW-256: useRealtimeMessages keeps one real setImmediate as its unhandled-rejection checkpoint.
origin: spec-deferred 59c6de880162
location: src/hooks/__tests__/useRealtimeMessages.test.ts:1181
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
reason: It is the only signal Node gives before reporting an unhandled rejection; not a catalog row. Pre-existing.
status: done 2026-09-26
archived: 2026-11-26
resolution: accepted, not a sleep: Node emits unhandledRejection only after a macrotask boundary and vitest fakes setImmediate by default, so the real setImmediate (now useRealtimeMessages.retriedJoin.test.ts:449) is a safety net for the rejection checkpoint; mutation (catch rethrows) still fails both checkpoint tests. Kept.

### DW-257: interceptNetworkCall routes in partner-kit / partner-mood are still registered asynchronously and may race page.goto.
origin: spec-deferred a98e5c01b508
location: tests/e2e/partner/partner-kit.spec.ts:91; tests/e2e/partner/partner-mood.spec.ts:55
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
reason: Pre-existing: playwright-utils registers the route inside an async test.step. This story made a miss fail loudly (awaited with a 15 s timeout) instead of silently; guaranteeing registration before goto needs an awaited page.route (M9, story 6) or a library hook.
status: done 2026-09-26
archived: 2026-11-26
resolution: accepted: fulfillOn is an alias of interceptNetworkCall, whose route registration runs inside test.step, but every matched URL is a REST read sent after HTML, modules and auth bootstrap, and a miss throws after the awaited 15 s timeout rather than passing silently. An awaited page.route with a deviation comment remains available if a hard guarantee is ever wanted.

### DW-258: Review: dateUtils formatMessageTimestamp / getDaysSince DST mislabel (same as the earlier dateUtils item).
origin: spec-deferred e2f980c69ff1
location: src/utils/dateUtils.ts:204
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: medium
reason: Blind Hunter re-raised it; pre-existing app bug not exposed by any row test.
status: done 2026-09-26
archived: 2026-11-26
resolution: duplicate of DW-253 (same functions, same flaw); resolved with it.

### DW-259: Review: the remaining real setImmediate in useRealtimeMessages contradicts the literal AC 'no setImmediate waits remain'.
origin: spec-deferred 35aa4b255079
location: src/hooks/__tests__/useRealtimeMessages.test.ts:1181
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
reason: Edge Case Hunter claim finding; pre-existing test design, not a catalog row.
status: done 2026-09-26
archived: 2026-11-26
resolution: duplicate of DW-256; closed with it.

### DW-260: Same-class timing sites with no catalog row may still be scored by a re-review (hop-count drains, fixed act loops, live-clock start dates, lastWelcomeView stamps).
origin: spec-deferred 4c7cadc73a15
location: n/a
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
reason: UNVERIFIED. Intent auditor listed realtimeLeaveContract, photoImageCache, EventsSettings hop counts; PhotoGridItem.recovery and usePhotoImage act loops; couple-start-date.spec.ts:89 and couple-settings-offline.spec.ts:110,161 start dates; lastWelcomeView = Date.now() in 33 e2e files. The e2e advisories mark the last two 'not fired'. Settle by running bmad-testarch-test-review on each folder.
status: done 2026-10-29
archived: 2026-11-26
resolution: settled 2026-10-29 by the fresh bmad-tea-test-review runs (tests/e2e and tests/api + tests/integration on 2026-10-28, src and tests/unit on 2026-10-29): none of the four reports has an H1, H2, M1 or M6 row (epic retrospective A6).

### DW-261: Returning to Settings mid-test by dock click is not gated on Settings' own mount read.
origin: spec-deferred 766cc171c57d
location: tests/e2e/settings/events-crud.spec.ts; tests/e2e/settings/events-persistence.spec.ts
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
severity: low
reason: events-crud (~164, ~201) and events-persistence (~324) click a row control right after navigateTo(settings) while the mount GET is in flight. Pre-existing and not an M1 row; row ids are stable, so the click still lands.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): returnToSettings() in tests/support/helpers/settings-screen.ts gates the dock return on Settings' own mount read (after Home's read settles); used in events-crud and events-persistence.

### DW-262: Non-retrying reads remain in touched specs outside the M1 rows.
origin: spec-deferred 5fb54d78dc27
location: tests/e2e/settings/events-history-pagination.spec.ts; tests/e2e/offline/love-notes-offline-send.spec.ts; tests/e2e/account-data/cross-device.spec.ts
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
severity: low
reason: events-history-pagination one-shot evaluateAll order check (~196-198) and hand-rolled waitForResponse; love-notes-offline-send allTextContents()/queuedContents (~143-148); cross-device textContent() (~85). None is named by an M1 row; they fall under M9 or other rows.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): recurseUntil around the events-history-pagination order check and the love-notes-offline-send queue reads; cross-device reads the favorite text after the 'Remove from favorites' assertion.

### DW-263: Navigating e2e specs with no M1 row were not audited, so a fresh re-review may still score M1 somewhere.
origin: spec-deferred 3454ff3c90a8
location: tests/e2e/
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
reason: About 25 navigating spec files carry no M1 row and are untouched. Settle by running bmad-testarch-test-review on tests/e2e/.
status: done 2026-10-29
archived: 2026-11-26
resolution: settled 2026-10-29: the fresh 2026-10-28 bmad-tea-test-review run on tests/e2e has no M1 row (epic retrospective A6).

### DW-264: account-data.spec.ts A/B/A favorites fails about 1 run in 6 on a 406 partner-record read during sign-out/sign-in switching.
origin: spec-deferred a50ae7184099
location: tests/e2e/account-data/account-data.spec.ts; src/api/partnerService.ts
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
severity: medium
reason: Reproduced on the unchanged baseline spec (git show ad5115cd copy, --repeat-each=6: 1 failed with the same GET 406 users?select=id,email,display_name,birthday). Looks like the partner lookup (single()) racing a sign-out; app-side, not caused by this story.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): getPartner(userId), lookupPartnerId and lookupOwnDisplayName read with maybeSingle and re-check the session after each read through a shared sessionMismatch helper, answering error (never unlinked/unset) when the session ended or changed; the partner display-name read uses maybeSingle; the users?select=partner network-monitor exclusion is removed and the fake-token specs stub the partner reads.

### DW-265: Catch-then-cleanup teardown is skipped when Playwright times the test out.
origin: spec-deferred 7cc3807d2e26
location: tests/api/*.spec.ts; tests/e2e/auth/display-name-setup.spec.ts
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: A timeout abandons the test body, so cleanup placed after a catch never runs (the display-name-setup `renamed` docblock explains this). Affected sites: display-name-setup nameless accounts (~102, ~164); couple-broadcast-authorization outsiders; interaction-authorization; interaction-record-ownership (~64/~97); profile-name-email-ownership; events-write-wire-shape `runWithPairCleanup`. Fixing it means moving each cleanup to `test.afterEach`. No H4 row or corrections item names these; found by a planning audit.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #377 (squash 6be94f31): tests/support/fixtures/cleanup.ts adds cleanup.defer(label, fn), torn down LIFO in its own 60 s slot with a 15 s limit per fn, depending on page/apiRequest/supabaseAdmin so order can't be wrong; every body cleanup in tests/api and tests/e2e moved onto it. Proof: an injected hang left the throwaway account and row on the old code and removed both on the new.

### DW-266: Seeding helpers leak what they already created when a later step of the seed fails.
origin: spec-deferred 5b4d24474152
location: tests/e2e/offline/photos-offline.spec.ts; tests/e2e/offline/birthdays-wedding-offline.spec.ts; tests/e2e/auth/implicit-fragment-rejection.spec.ts
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: photos-offline `seedPhotos` (~111-143) leaks objects and rows because `seeded` is assigned only once the helper returns. birthdays-wedding-offline `setValues` (~118, ~180) makes three writes before its `try`. implicit-fragment-rejection `createForeignSession` (~40-43) throws after creating the account. Found by a planning audit; no row names them.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #377 (squash 6be94f31): seedPhotos, birthdays-wedding-offline setValues and implicit-fragment-rejection createForeignSession defer each undo before or right after the step that creates it.

### DW-267: birthdays-wedding resets the pair to null instead of restoring its prior values, and leaves the couple_settings row in place.
origin: spec-deferred f41bef60c847
location: tests/e2e/settings/birthdays-wedding.spec.ts:33
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: `resetPair` (~33-52) sets both birthdays and wedding_date to null. The couple_settings row is the pair's one shared settings row, and couple-start-date also upserts it, so the row is not an entity created by the test. It is left in a neutral state.
status: done 2026-09-26
archived: 2026-11-26
resolution: false premise: global setup never writes birthdays or wedding_date (global-setup.ts:83/117/123), the spec resets to null at start and asserts 'Not set yet', and home-kit asserts 'Date TBD'; null IS the untouched state, and restoring prior values would re-plant a failed run's leak. couple-start-date and couple-settings-offline delete the couple_settings row before use.

### DW-268: love-notes-offline-send teardown deletes while the page is back online, so a queued note can still flush after the delete.
origin: spec-deferred c7445457a073
location: tests/e2e/offline/love-notes-offline-send.spec.ts:205
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: The `finally` block runs `setOffline(false)` before `deleteNotes`. This only happens when the test fails partway through the flush. The fix would close the page, or keep it offline, before deleting. Found by a planning audit.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #377 (squash 6be94f31): the deferred teardown closes the page's context first (guarding unrouteAll on a closed page), deletes by stamp, re-queries after 2 s and asserts nothing remains.

### DW-269: The shuffled-order guarantee is checked only by hand; no CI or npm script runs vitest shuffled.
origin: spec-deferred bc655d22f0e1
location: .github/workflows/test.yml; package.json
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: medium
reason: Found by the verification-gap review. `test:unit` and CI's `test:unit:coverage` run in declaration order, which passed even before this story. Reverting `resetAllMocks` or `unstubAllGlobals` would pass CI again. The fix is a fixed-seed `vitest run --sequence.shuffle --sequence.seed=1` step in `test.yml` or `scripts/ci-local.sh`. This story's spec forbids config changes.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): test:unit:coverage runs --sequence.shuffle with the seed from SEED (github.run_number in CI, printed and replayable, default 1); ci-local.sh adds a shuffled run. restoreMocks: true in vitest.config.ts prevents the spy-leak class outright.

### DW-270: The G6 e2e teardowns still sit in `finally` blocks, which a Playwright timeout skips.
origin: spec-deferred 20515cd268c8
location: tests/e2e/account-data/cross-device.spec.ts; tests/e2e/account-data/account-data.spec.ts; tests/e2e/offline/account-data-offline-copy.spec.ts; tests/e2e/offline/love-notes-offline-send.spec.ts
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: Found in review. The `finally` teardowns in cross-device, the account-data mood test, the three account-data-offline-copy tests and love-notes-offline-send run only when the body throws, not when it times out. G5 moved note deletion to `test.afterEach` for this reason; these were not moved. The first deferred entry names this same class for the api specs.
status: done 2026-09-26
archived: 2026-11-26
resolution: closed with DW-265 in PR #377 (squash 6be94f31) (duplicate class).

### DW-271: The account-data mood teardown checks the delete's error but not how many rows it deleted.
origin: spec-deferred cb54a952fffc
location: tests/e2e/account-data/account-data.spec.ts:292
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: This predates the story. The delete, keyed on `user_id` plus `created_at`, would also answer `error: null` if its filter matched nothing. G5's note teardown checks the count for this reason.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #377 (squash 6be94f31): the account-data mood delete selects ids and soft-checks exactly one row when the save committed; sibling by-id deletes use the count-checked deleteRowById (tests/support/helpers/teardown.ts).

### DW-272: Isolation advisories that carry no rule id are fixed by no story.
origin: spec-deferred 3d5f22cdb7d6
location: tests/unit/services/customMessageService.ownership.test.ts:82; tests/api/check-constraint-error-mapping.spec.ts:241
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: Found by the intent audit. None has an H4 id: - unit: `customMessageService.ownership.test.ts:82` replaces `globalThis.indexedDB` and never restores it; `accountDataSlices.test.ts` has console.error spies. - api: the `check-constraint-error-mapping.spec.ts:241-280` fixed-per-worker leak advisory. - e2e: the "readers that rely on other tests' try/finally restores" advisory (home-kit, mood-kit, persisted-events-strip, photos-offline). Story 4's intent is H4 rows plus the corrections items.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed: unit part in PR #376 (restoreMocks: true; indexedDB via vi.stubGlobal), api/e2e part in PR #377 (squash 6be94f31) (per-run probe ids and labels plus an exact-row deferred delete in check-constraint-error-mapping; writer cleanup survives timeouts; mood-kit comment corrected).

### DW-273: Two specs outside this diff still throw a bare `AggregateError`, which hides the assertion it wraps in Playwright reports.
origin: spec-deferred fe232ea2e183
location: tests/api/interaction-record-ownership.spec.ts:108; tests/e2e/auth/display-name-setup.spec.ts:154
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
reason: `interaction-record-ownership.spec.ts` (~108) and `display-name-setup.spec.ts` (~154, ~229) predate this story and are outside its sites. The new `throwCollected` helper (`tests/support/helpers/collected-failures.ts`) is the fix.
status: done 2026-09-26
archived: 2026-11-26
resolution: false premise on the installed Playwright 1.63.0: TestInfo records each AggregateError child as its own error (workerProcessEntry.js visit(child) over error.errors, since 1.61), and every configured reporter reads errors. Stale rationale comments in collected-failures.ts and rls-security.ts are corrected with DW-265.

### DW-274: A LoveNoteMessage image-cache session test failed once under full-suite load.
origin: spec-deferred 05ac70a1571d
location: src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:452
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: medium
reason: Seen during this story's verification. "drops a cache read that resolves after a sign-out and back in (new session)" reported that `createObjectURL` was called once. It then passed 8 of 8 runs alone, a full `test:unit` rerun, and 15 shuffled seeds. The file is untouched by this story; this is timing nondeterminism, story 2's class.
status: done 2026-09-26
archived: 2026-11-26
resolution: already fixed in c2933427: the test waits for the image spinner before switching session and pins mockReadCachedImage to one call; 0/30 idle, 0/30 under load. The leftover .animate-spin lookup is switched to love-note-image-loading with the DW fixes PR.

### DW-275: LoginScreen's empty-fields check cannot be reached from the UI, so its kit test covers it only through a raw form submit.
origin: spec-deferred 2ff2ecdd08c8
location: src/components/LoginScreen/LoginScreen.tsx:107
source_spec: `5-drive-component-tests-through-user-event.md`
severity: low
reason: The submit button is disabled while either field is empty (src/components/LoginScreen/LoginScreen.tsx:276), and a browser refuses implicit submission when the default button is disabled. The "Please enter both email and password" branch (LoginScreen.tsx:107-110) runs only under a synthetic submit event, which LoginScreen.kit.test.tsx:97 keeps with a same-line reason. Pre-existing: either the branch is dead code or the test premise needs a product decision.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): the unreachable empty-fields branch in LoginScreen is deleted; the kit error-surface test reaches its error through user-event with no synthetic submit.

### DW-276: The 2026-10-29 src re-review scored two of the commented raw submits this story kept as M5 rows.
origin: spec-deferred 2b1d4cbb8c95
location: src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:90; src/components/shared/__tests__/kitSurfaces.test.tsx:409
source_spec: `5-drive-component-tests-through-user-event.md`
reason: The registry's M5 rule (criteria-registry.md:169) has no exemption mechanism. The folder-run workers did not score fireEvent.submit past native validation, click-without-focus cases, img error or window online (test-review-target-src.md:398), which covers most kept lines, but the same-batch refresh.click() pairs in EventsSettings.test.tsx were scored (folder row at :1422 at 92f1c517). Settle by running bmad-testarch-test-review on src/ and tests/unit/ and reading the M5 rows. Rescoped 2026-10-29 (epic retrospective A6): the fresh src run scores exactly two M5 rows, both `fireEvent.submit` calls that get past native `minLength` so the component's own length rule runs; tests/unit has none. Both are Medium, outside the epic's Boundaries. The reviewer's fix for each: prefill or type a name that passes native `minLength={3}` but fails the component's trimmed 3-30 rule (for example `'ab '`), then submit with `user.click`.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e

### DW-277: AGENTS.md does not record that user-event hangs under Vitest fake setTimeout without both advanceTimers and a jest-global shim.
origin: spec-deferred 4656b1984f27
location: AGENTS.md
source_spec: `5-drive-component-tests-through-user-event.md`
severity: low
reason: Testing Library only recognises Jest fake timers (jestFakeTimersAreEnabled checks a `jest` global plus setTimeout.clock, which vi's faked setTimeout carries). PhotoUpload.autoClose.test.tsx needed userEvent.setup({ advanceTimers }) and vi.stubGlobal('jest', …); the next file that fakes setTimeout will hit the same hang. The fix edits an agent-context file.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): AGENTS.md 'Maintained by hand' records the user-event hang under a faked setTimeout and both remedies.

### DW-278: The two offline reconnect-read waits now resolve on the first matching GET, so a failed read in that window would throw where waitForResponse skipped it.
origin: spec-deferred 45ba081d0688
location: tests/e2e/offline/interactions-offline-copy.spec.ts:164; tests/e2e/offline/love-notes-offline-copy.spec.ts:252
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
reason: interceptNetworkCall observe mode resolves on the first matching request and throws "No response received" when that request fails. page.waitForResponse ignored failed requests. The arm is set while offline, just before goOffline(false). To settle it, confirm the app sends no interactions or love_notes_visible GET between the arm and the reconnect (it passed 3 runs). If one can fail there, keep waitForResponse with a deviation comment.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #377 (squash 6be94f31) (25c9db41): a fetchNotes started by the page load can still be in its partner lookup when the device goes offline, so its love_notes_visible read goes out offline and fails inside the arm window (logged 2/30 locally). Both reconnect waits (love-notes-offline-copy, interactions-offline-copy) now use page.waitForResponse on method, URL and ok() with a deviation comment; forced race: old wait 10/10 failed, new 30/30 passed; 120/120 clean.
reopened: 2026-09-26 -- the "false premise" closure was wrong: PR #377 burn-in shard 3 (run 36234555916) failed love-notes-offline-copy.spec.ts:222 with "NetworkInterceptError: No response received for the request" on the Observe GET **/rest/v1/love_notes_visible?* wait.

### DW-279: No fresh TEA re-review has confirmed the M9 fixes: recurseUntil call sites never name recurse, the deviation comments sit on the line above, and one reason repeats about 30 times.
origin: spec-deferred d55a2645e7e9
location: tests/support/helpers/recurse.ts; tests/e2e/; tests/api/
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
reason: The registry row says the comment must be "on the line"; the mandate's Deviation Protocol says "a one-line comment above the code", and the diff follows the mandate. CAP-5's gate is a fresh bmad-testarch-test-review run on tests/e2e and tests/api reporting zero M9 and L9 rows. Running it settles this.
status: done 2026-10-29
archived: 2026-11-26
resolution: settled 2026-10-29: the fresh 2026-10-28 bmad-tea-test-review runs on tests/e2e and on tests/api + tests/integration have no M9 or L9 row (epic retrospective A6).

### DW-280: The favorites waits in account-data-offline-copy now resolve on the first matching GET, so a failed or cancelled read in the arm window would throw where waitForResponse skipped it.
origin: spec-deferred bc6e87ea2a2b
location: tests/e2e/offline/account-data-offline-copy.spec.ts:209; tests/e2e/offline/account-data-offline-copy.spec.ts:231; tests/e2e/offline/account-data-offline-copy.spec.ts:268
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
reason: Same mechanism as the reconnect-read entry above, at two more sites. At ~231 the arm is set while offline, just before goOffline(false). At ~209 and ~268 the arm is set just before page.reload(), so a favorites refresh from the first load that is sent after the arm would be cancelled by the reload. Observe mode then gets a null response() and throws "No response received". To settle it, confirm that no FAVORITES_READ can be sent inside either window. If one can, keep waitForResponse with a deviation comment, or await the first-load read before arming. The spec passed in this run.
status: done 2026-09-26
archived: 2026-11-26
resolution: reload sites already fixed in c2933427 (87d8ce25): the cold-start FAVORITES_READ is awaited before arming, and a cold start sends exactly one (messagesSlice.ts refresher waits for seeding; authSessionVersion changes only with the user). Reconnect site is a false premise: fetchFavoriteKeys requireOnline() and messagesSlice isOnline() guards.

### DW-281: Hand-rolled page.on request/response listeners and a page.waitForEvent('requestfailed') have no deviation comment, and the acceptance grep does not look for them.
origin: spec-deferred c7c485ff65ff
location: tests/e2e/ (page.on('request'|'response'|'requestfinished'|'requestfailed') sites); tests/e2e/settings/events-history-pagination.spec.ts:241
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
reason: These are pre-existing and none of the 50 M9 rows names them, but a fresh bmad-testarch-test-review might flag them as M9. Sites: display-name-setup ~173, partner-mood-realtime ~152-159, love-notes-realtime ~144-151, needs-a-connection ~95, account-data-offline-copy ~312, photos-offline ~328, and events-history-pagination ~241 (waitForEvent). The mandate lists page.on('response') under the network-error-monitor row. To settle it, run the CAP-5 re-review and check whether it reports any of these sites.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): a `// playwright-utils deviation:` comment sits on the line above every hand-rolled page.on / waitForEvent network listener (12 lines, 8 files) and the auth-bootstrap fixture's stub.

### DW-282: account-data.spec still asserts response.ok() on the body-matched mood save wait instead of the exact status.
origin: spec-deferred c53bfe914423
location: tests/e2e/account-data/account-data.spec.ts:299
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
severity: low
reason: This is pre-existing: line 262 at the baseline, and the story only added a deviation comment above the wait. The story's exact-status rule was applied only to converted waits. `.ok()` accepts any 2xx, so the test proves slightly less than an exact 201 would. The fix is to assert the status the run returns (expected 201 for the POST upsert; confirm it on a run).
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): the mood repair save asserts status 201 (a 200 control failed with 'Received: 201').

### DW-283: A fresh TEA re-review may flag M2/L6 instances that no catalog row names, such as the couple-settings server answer built about seven times in tests/unit/stores/coupleSettings.test.ts.
origin: spec-deferred 99dfd8ac8662
location: tests/unit/stores/coupleSettings.test.ts
source_spec: `7-build-test-data-through-factories-and-name-magic-values.md`
reason: This story fixed every catalog row. It did not sweep the files for repeated shapes or literals that no row names. The implementer noted the coupleSettings server answer, `{ relationshipStart, weddingDate }`, as one such repeat. To settle it, run bmad-testarch-test-review on tests/unit, src, tests/e2e and tests/api + tests/integration, and count the M2/L6 rows it reports.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): serverAnswer() beside linked() in coupleSettings.test.ts replaces the seven repeated answers.

### DW-284: Lines that no catalog row names still carry the story's defect kinds in files this story edited, so a fresh TEA re-review may flag them.
origin: spec-deferred af8d5ee23b56
location: src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx, tests/unit/App.eventsSession.test.tsx, and the other files listed
source_spec: `8-fix-names-selectors-markers-and-test-structure.md`
reason: This story fixed catalog rows only; its spec forbids sweeping unnamed lines. Reviewers found these leftovers: - LoginScreen.kit.test.tsx finds the wordmark and tagline with getByText, although login-wordmark and login-tagline now exist. - App.eventsSession.test.tsx still has 8 getByText('Loading...') lookups. - Several "should ..." test names remain in MessageInput, LoveNoteMessage, useNetworkStatus, backgroundSync, ImagePreview and FullScreenImageViewer. - Some e2e selectors still use structure: h3 + div, h3 ~ span, firstElementChild and [data-testid^=...] prefixes. - Other lookups: dbSchema getBlockedDialog uses querySelector, AnniversarySettings.writes uses queryByText, FullScreenImageViewer finds its overlay by tagName, and LoveNotes.realtimeStatus uses getByText('Connected'). - photoDialogsA11y has two tests with the same name, and a PhotoImageStates if (confirm) step can silently not run. - Names that state constants, such as "names the database 'my-love-db'", might count as L5.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): countdown parts, panels and tiles found by test id (17 sibling selectors, 3 firstElementChild), 8 'Loading...' lookups by auth-loading-screen, wordmark/tagline by test id, dbSchema dialog by role, the PhotoImageStates `if (confirm)` step is an assertion (the Delete button is provably gone), implementation-named tests renamed. Kept: LoveNotes.realtimeStatus getByText('Connected') (the line deliberately has no role or id), `.locator('h3')` card labels and data-testid prefix selectors; the photoDialogsA11y duplicate-name item was false (different describes). The e2e checker run (DW-263/279) judges what remains.

### DW-285: PhotoViewer.focus resets deletePhotoMock inline at the end of each pending-delete test, so a failed assertion leaves a pending mockReturnValue for later tests.
origin: spec-deferred e4f57b3211b4
location: src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx
source_spec: `8-fix-names-selectors-markers-and-test-structure.md`
severity: low
reason: The original single test used the same inline mockReset. Splitting it into two tests doubled the number of places this can happen. It matters only after a test has already failed, where it can cause cascading failures. The fix is an afterEach(() => deletePhotoMock.mockReset()) in that describe.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): one afterEach resets deletePhotoMock in PhotoViewer.focus; the ten inline resets are gone.

### DW-286: src/stores/slices/authSlice.ts:98 still names loaderIdentityGuards.test.ts, which this story split into loaderIdentityGuards.*.test.ts; the comment is app code, which this story may not touch.
origin: spec-deferred 088b893a1578
location: src/stores/slices/authSlice.ts:98
source_spec: `9-split-oversize-test-files.md`
severity: low
reason: The comment reads "are covered by `loaderIdentityGuards.test.ts`". That file no longer exists; its tests are in the seven loaderIdentityGuards.*.test.ts files. SPEC.md limits app-code changes to test hooks and bug fixes, so the comment was left as is.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): the authSlice comment names tests/unit/stores/loaderIdentityGuards.*.test.ts.

### DW-287: EventsSettings.errorIsolation, .focus, .lifetime and .pagination still keep their own copies of helpers that eventsSettingsKit.tsx now exports (makeEvent, renderSection, fillForm and others).
origin: spec-deferred 2c4526a62b93
location: src/components/Settings/__tests__/EventsSettings.{errorIsolation,focus,lifetime,pagination}.test.tsx
source_spec: `9-split-oversize-test-files.md`
severity: low
reason: The duplication predates this story: each sibling hand-copied the harness from EventsSettings.test.tsx. This story created the shared kit, but its spec forbade editing the siblings. The copies differ in places (the setStore behaviour, and makeEvent signatures in lifetime and pagination), so consolidating them is a separate change.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): the .focus and .errorIsolation suites import the byte-equivalent helpers from eventsSettingsKit.tsx; lifetime/pagination and each suite's setStore keep their differing variants.

### DW-288: Coverage counts non-test helper modules under src/**/__tests__/ as app source, and this story adds two (eventsSettingsKit.tsx, realtimeMessagesKit.ts).
origin: spec-deferred df7482a0823c
location: vitest.config.ts coverage.exclude
source_spec: `9-split-oversize-test-files.md`
severity: low
reason: vitest.config.ts coverage.exclude lists only src/**/*.test.ts(x), so a helper in a __tests__ folder counts toward coverage as covered app code. src/components/PhotoGallery/__tests__/fakePhotoStore.ts already did this before this story. The fix is a config change: add 'src/**/__tests__/**' to coverage.exclude.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #376 (squash 273fbf2c): coverage.exclude adds src/**/__tests__/**; the three harness files no longer appear in coverage-final.json and thresholds hold.

### DW-289: InteractionHistory labels a poke "Yesterday" by elapsed hours, not calendar days.
origin: orchestrator triage 2026-09-26
location: src/components/InteractionHistory/InteractionHistory.tsx:69
source_spec: n/a
severity: low
reason: formatTimestamp floors (now - date) / 86400000, so "Yesterday" means 24-48 hours ago: a poke from 23:00 yesterday reads as "Xh ago" at 08:00, while love-note and mood timestamps use calendar days (dateUtils). Found during the DW-253 investigation; it is an elapsed-time label by design, so whether it should switch to calendar days is a consistency choice, not a DST bug.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #378 (squash): InteractionHistory day labels count calendar days via calendarDaysBetween; minutes stay elapsed and hours show only within today. Tests failed 5/9 before.

### DW-290: LoginScreen's "Password must be at least 6 characters" branch is probably unreachable for typed input.
origin: orchestrator triage 2026-09-26
location: src/components/LoginScreen/LoginScreen.tsx:118
source_spec: n/a
severity: low
reason: The password input carries minLength={6} (:285) and the form has no noValidate, so native constraint validation should block a typed short password before the submit handler runs, the same way `required` made the empty-fields branch dead (DW-275). UNVERIFIED: tooShort applies only to user-edited values, so confirm in a browser before deleting.
status: done 2026-09-26
archived: 2026-11-26
resolution: kept, not dead: a Playwright check showed typed, pasted and fill() values are blocked by native tooShort, but a value set by script (as a password manager or autofill can) skips it and reaches the branch, which then shows the message. The branch stays.

### DW-291: playwright-utils' interceptNetworkCall fixture drops the timeout option.
origin: orchestrator triage 2026-09-26
location: node_modules/@seontechnologies/playwright-utils/dist/esm/intercept-network-call/intercept-network-call-fixture.js
source_spec: n/a
severity: low
reason: The fixture forwards only { method, url, fulfillResponse, handler } to interceptNetworkCall, so a timeout passed through the fixture is silently ignored; specs that need one call the standalone function (fulfillOn in tests/support). Upstream library issue; nothing in this repo is broken while specs use fulfillOn.
status: done 2026-09-26
archived: 2026-11-26
resolution: won't fix here -- upstream library behaviour. Nothing in this repo is affected: specs needing a timeout call the standalone function through fulfillOn (tests/support), and the fixture's dropped option is documented there. Raise with @seontechnologies/playwright-utils if it matters again.

### DW-292: sendPartnerRequest's "This user already has a partner" check can never fire, because RLS hides the target's row.
origin: orchestrator review 2026-09-26
location: src/api/partnerService.ts:222-231
source_spec: n/a
severity: low
reason: The read `users.select('partner_id').eq('id', toUserId).single()` targets a user who is neither the caller nor their partner; the users SELECT policy returns own and partner rows only, so the answer is always PGRST116 (HTTP 406), targetUserRecord is null, and the message is unreachable. Whether a partnered target is refused server-side (partner_requests policy or accept_partner_request) was not checked. With the users?select=partner monitor exclusion gone, a future e2e that sends a real request without skipNetworkMonitoring will trip on the 406.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #378 (squash): the target-row read (always hidden by RLS, always 406) is removed; accept_partner_request already refuses the link ('One or both users already have a partner', confirmed locally), and acceptPartnerRequest now shows that as a readable message. The own-row read uses maybeSingle plus the sessionMismatch re-check.

### DW-293: partnerService.hasPartner has no callers.
origin: orchestrator review 2026-09-26
location: src/api/partnerService.ts (hasPartner)
source_spec: n/a
severity: low
reason: Nothing in src or tests calls it; partnerSlice has its own hasPartner() over store state. The DW-264 fix had to add a userId parameter only to keep it compiling. Dead code to delete.
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #378 (squash): partnerService.hasPartner deleted.

### DW-294: Partner search cannot find anyone, because the users SELECT policy hides every row but the caller's own and their partner's.
origin: orchestrator review 2026-09-26
location: src/api/partnerService.ts searchUsers (~:152-194); users SELECT policy "Users can view self and partner profiles"
source_spec: n/a
severity: high
reason: searchUsers queries users directly with email/display_name ilike, and its comment says "RLS policy allows authenticated users to search", but the only SELECT policy (local and hosted, read from pg_policies 2026-09-26) is id = auth.uid() OR id = get_my_partner_id() OR partner_id = auth.uid(). An unlinked user's search therefore returns nothing, so a new couple cannot connect through the app. E2E specs stub the search response, which is why nothing caught it. The fix is a SECURITY DEFINER search RPC (a migration), which needs a product decision on what a search may reveal about other accounts (exact-email match only vs substring on email/name).
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in PR #379 (squash 35cbd323): searchUsers calls the new SECURITY DEFINER find_partner_by_email, which matches the exact sign-in email only (case-insensitive, trimmed) and returns no row, an unlinked account's id and name, or is_taken with no id or name. The unstubbed E2E tests/e2e/partner/partner-connect.spec.ts covers found, taken, missing and self.

### DW-295: A partner request to someone already partnered is accepted at insert and stays pending forever.
origin: orchestrator review 2026-09-26
location: supabase partner_requests INSERT policy; src/api/partnerService.ts sendPartnerRequest
source_spec: n/a
severity: low
reason: The partner_requests INSERT policy checks only the sender (WITH CHECK auth.uid() = from_user_id), and the client cannot see the target's partner_id (DW-292), so the request is inserted. The recipient never sees it (the connect UI is hidden once linked) and the sender sees it pending indefinitely; accept_partner_request would refuse it. Refusing at insert needs a migration (a check on the target's partner_id inside a SECURITY DEFINER function or trigger).
status: done 2026-09-26
archived: 2026-11-26
resolution: fixed in the app by PR #379 (squash 35cbd323), not at insert: find_partner_by_email returns no id for an account that already has a partner, so the Connect screen can no longer send it a request, and accept_partner_request already declines every other pending request of both users when a couple links, so a request sent before its target linked elsewhere does not stay pending either. The INSERT policy is unchanged, so only a request inserted outside the app, with a partnered user's id, still stays pending, in the sender's own list.

### DW-296: A received partner request shows only the name the sender chose, and one tap on Accept links the accounts for good, so a stranger can pose as the partner.
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
location: src/components/PartnerMoodView/PartnerMoodView.tsx:586 (name) and :595 (Accept)
source_spec: n/a
severity: medium
reason: The card renders `other_display_name ?? other_email`, so once a sender sets a display name their email is never shown, and Accept calls acceptPartnerRequest with no confirmation. The link cannot be undone: the client cannot update partner_id and there is no unlink RPC. Since #379 any signed-in account that knows the recipient's email can send a request, so a stranger who names themselves after the partner gets the couple's notes, moods and photos after one tap. Fix: always show other_email on received (and sent) requests, and confirm before Accept, naming that email.
status: done 2026-10-28
archived: 2026-11-26
resolution: won't fix -- accepted 2026-10-28 by the owner: the owner and their partner are the app's only users and are already linked to each other, and a received request is shown and accepted only while the recipient has no partner (accept_partner_request refuses a link to anyone who already has one), so no stranger can reach either account. Reopen if other couples are ever invited to use the app.

### DW-297: Partner search matches an email address nobody proved they own, so an account registered with the partner's address before they sign up is offered as the partner.
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
location: supabase/migrations/20260926000000_find_partner_by_email.sql (the users.email match); hosted Auth email-confirmation setting
source_spec: n/a
severity: medium
reason: find_partner_by_email matches public.users.email with no check of auth.users.email_confirmed_at. Local supabase/config.toml has enable_confirmations = false; the hosted setting is UNVERIFIED, though the hosted auth users' aggregate fits auto-confirm. The fix has two parts in order: the owner turns on email confirmations for the hosted project in the Supabase dashboard, then a migration filters on email_confirmed_at IS NOT NULL (under auto-confirm the filter alone changes nothing).
status: done 2026-10-28
archived: 2026-11-26
resolution: won't fix -- accepted 2026-10-28 by the owner: the owner and their partner are the app's only users and are already linked to each other, and the partner already has an account under their own address, so it can no longer be claimed first; the hosted email-confirmation setting stays as it is. Reopen if other couples are ever invited to use the app.

### DW-298: The "request accepted" broadcast can be missed, and the sender then sees the link only after a reload.
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
location: src/hooks/usePartnerLinkListener.ts:30-37 (gate) and :49-58 (subscribe); src/api/moodSyncService.ts subscribeMoodUpdates
source_spec: n/a
severity: medium
reason: The partner_linked broadcast is ephemeral and never replayed, and three paths leave the listener's channel unjoined when it arrives. (1) It joins only after loadPartner answers unlinked, and subscribeMoodUpdates awaits the session, the partner lookup, setAuth and the socket first. (2) Every loadPartner sets isLoadingPartner, which turns settledUnlinked false and releases the subscriber, so on Home and Love Notes the channel is torn down and re-joined on every start, reconnect and Partner-tab mount, while the Partner tab's own subscriber passes no onPartnerLinked. (3) It passes no onStatusChange, so a Realtime reconnect never re-reads the partner. Fix: on each SUBSCRIBED call lookupPartnerId() and loadPartner() only when it answers linked (calling loadPartner directly loops through the gate), and gate on partner === null && !partnerLoadError once the first load has settled.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-partner-link-listener-rearm
resolution-undo: 557e899a12936f0cb7f42633f9a2e20bad2908fd238445bf694e1a34e5e9c84b 2026-10-29 7374617475733a206f70656e

### DW-299: get_my_pending_partner_requests returns the name and email of the other side even when that account already has a partner.
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
location: supabase/migrations/20260926010000_my_pending_partner_requests.sql (the select); partner_requests INSERT policy
source_spec: n/a
severity: low
reason: The reviewer's rolled-back probe inserted a pending request to a linked user's id (the INSERT policy checks only auth.uid() = from_user_id, the gap DW-295 leaves at the database), and the RPC then returned that user's name and email, undoing the is_taken redaction in find_partner_by_email. The linked target never sees the request, so the sender can keep it pending and keep reading the target's current name. Fix: null both columns when the other side has partner_id IS NOT NULL, or refuse at insert a request to a partnered account or from a partnered caller, through a SECURITY DEFINER helper.
status: done 2026-10-28
archived: 2026-11-26
resolution: won't fix -- accepted 2026-10-28 by the owner: the owner and their partner are the app's only users and are already linked to each other, and find_partner_by_email never returns the id of an account that already has a partner, so reading either one's name and email this way needs their internal id from elsewhere. Reopen if other couples are ever invited to use the app.

### DW-300: Partner search tells any signed-in caller whether an email has an account and whether its owner has a partner, with no rate limit.
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
location: supabase/migrations/20260926000000_find_partner_by_email.sql (is_taken)
source_spec: n/a
severity: low
reason: A documented design choice in #379, not a defect: find_partner_by_email answers is_taken to any authenticated caller, and PostgREST does not rate-limit the call, so with open signup anyone can bulk-check addresses for an account and a relationship. Needs an owner decision: rate-limit the call, or report a taken account the same way as a missing one.
status: done 2026-10-28
archived: 2026-11-26
resolution: won't fix -- accepted 2026-10-28 by the owner: the owner and their partner are the app's only users and are already linked to each other, and the search is kept as #379 designed it, because its "already connected with a partner" answer is the one that would reveal an unexpected link. Reopen if other couples are ever invited to use the app.

### DW-301: Two OfflineError tests in offlineErrorHandler.test.ts assert the same default fields, so "creates an error with default message" proves nothing that "is an instance of Error" does not.
origin: spec-deferred b4fe790b514f
location: tests/unit/utils/offlineErrorHandler.test.ts:15
source_spec: `tickets/epic-test-review-remediation/tickets/story-fix-the-2026-10-03-tests-unit-findings-plan.md`
severity: low
reason: At the baseline both tests already asserted name, isRetryable and the default message (per-field toBe at :17-20, toMatchObject at :32-37); only the operation string differs, and only the second adds toBeInstanceOf(Error). The L7 conversion made the overlap visible but did not create it.
status: done 2026-10-28
archived: 2026-11-26
resolution: fixed 2026-10-28: "is an instance of Error" now asserts only toBeInstanceOf(Error), and "creates an error with default message" keeps the name, operation, isRetryable and default-message checks; removing `extends Error` from OfflineError fails only the instanceof test. 2026-10-29: the epic retrospective (R1, A2) found the same overlap in the withOfflineCheck describe, where 'includes operation name in thrown error' was a subset of 'throws OfflineError when offline'; it is now a second operation inside that test, and the file's two hand-typed offline messages use OFFLINE_RETRY_MESSAGE.

### DW-302: AdminPanel's failed-delete test checks that an alert appears, not what it says.
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
location: tests/unit/components/AdminPanel.accountData.test.tsx:264
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: 'reports a failed delete accessibly and leaves cancel enabled' asserts only getByRole('alert') toBeInTheDocument, so an empty alert or one with the wrong message passes. Fix: assert the alert's text.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e

### DW-303: upload-love-note-image-limits checks x-ratelimit-remaining only against the limit, which holds by construction.
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
location: tests/api/upload-love-note-image-limits.spec.ts:134
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: medium
reason: After one accepted upload the case asserts Number(remaining) < RATE_LIMIT_MAX_UPLOADS and that the header equals the body's count, because other cases in the worker share the minute window. A counter that never decrements still passes. Fix: read the count before and after a second upload in the same case and assert it fell by exactly one.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e

### DW-304: LoveNoteMessage's retry test cannot see the forceRefresh argument.
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4); plan 1.13 Residual risks (A6)
location: src/components/love-notes/__tests__/LoveNoteMessage.test.tsx (the image-service mock); src/services/loveNoteImageService.ts:235
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: The file's mock of the image service forwards only the path, so a retry that reused the cached signed URL instead of passing forceRefresh = true would pass. Fix: let the mock record its second argument and assert true on the retry.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e

### DW-305: PokeKissInterface's useState setter spy has no positive control while the component is mounted.
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
location: src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx:7-25
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: stateSetterCalls observes every useState setter so the unmount cases can assert no late update. No case shows the spy records a set while mounted, so a spy that recorded nothing would pass the same negative checks. Fix: assert at least one recorded set before unmount.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e

### DW-306: The loaderIdentityGuards.events leak checks use JSON.stringify(state), which cannot see inside an Error, Map or Set.
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
location: tests/unit/stores/loaderIdentityGuards.events.test.ts:414,476,495,513,529
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: JSON.stringify writes an Error, a Map and a Set as {}, so the previous account's label or failure text held in one of those shapes would not be found. Fix: serialize with a replacer that expands them, or assert the specific fields.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e

### DW-307: events.spec.ts hard-codes the plural "days" in the expected countdown.
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
location: tests/e2e/home/events.spec.ts:142-144
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: The expected text is `${FUTURE_MEETUP.daysFromNow - 1} days`, while eventCountdownHelpers.ts:60 writes "1 day" for one, so setting daysFromNow to 2 fails against correct output. Fix: build the expected text with the same singular rule.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e

### DW-308: notesSlice.idempotency takes a note's tempId before the queue drain settles.
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
location: tests/unit/stores/notesSlice.idempotency.test.ts:287,308,339,360
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: The retries read store.getState().notes[0].tempId without first waiting for the drain, so the cases depend on that row not having been replaced yet. Fix: wait for the drain to settle, then read the key.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e

### DW-309: usePhotoImage.test.ts shares one hoisted PHOTO object across tests.
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
location: tests/unit/hooks/usePhotoImage.test.ts:20-22
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: The store mock and every beforeEach put the same object in photos, so a test or hook that mutated it would leak into the tests after it in shuffled order. Fix: put a fresh copy in the store in beforeEach.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e

### DW-310: photoImageCache.test.ts settles a fill by joining a second run, which relies on the module's private coalescing.
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4); plan 1.13 Residual risks (A4)
location: tests/unit/services/photoImageCache.test.ts:598,649
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: "Joining the run settles any fill a wrong resume started" holds only while requestPhotoImageFill coalesces overlapping calls into one run, an internal detail; and plan 1.13 notes that a resume deferred by two or more microtasks starts after the join and goes uncaught. Fix: settle on an observable signal, such as the cached notice or the download mock's settled calls.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e

### DW-311: settleNameLookups never settles when the own-name lookup rejects.
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
location: src/components/love-notes/__tests__/OwnDisplayName.test.tsx:87; src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:94
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: The helper waits for getPartnerDisplayName, which LoveNotes asks only after the own-name branch, so a case whose own-name lookup rejects fails on a waitFor timeout that names the wrong lookup. The helper is also pasted into both files (DW-313). Fix: wait on both lookups' settled results.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e

### DW-312: Two auth specs pin "the login screen is gone" in two different ways.
origin: epic-test-review-remediation retrospective 2026-10-29 (R5, A4)
location: tests/e2e/auth/login.spec.ts:135; tests/e2e/auth/bootstrap-notification-order.spec.ts:188,218
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: login.spec asserts toHaveCount(0) on the login-screen test id, while bootstrap-notification-order asserts not.toBeVisible(), which also passes when the screen is still mounted but hidden. Fix: use one form for the one contract in both specs.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e

### DW-313: Shared test fixtures and constants were invented file by file during the epic; one refactor story should consolidate them.
origin: epic-test-review-remediation retrospective 2026-10-29 (D-dup1 to D-dup7, P-div1, A5)
location: see reason
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: (1) Three photo-row builder patterns: six src files spread createPhotoInsert with an unexplained file_size: 68, photosSlice.localCopy.test.ts casts as SupabasePhoto, loaderIdentityGuards.photos uses a third. (2) Four copies of the hoisted vi.mock('react') useState observer (EventsSettings.pagination, EventsSettings.lifetime, PokeKissInterface, LoveNoteMessage). (3) SQLSTATE constants declared per file (CHECK_VIOLATION_CODE, NOT_NULL_VIOLATION, INSUFFICIENT_PRIVILEGE, CONNECTION_FAILURE), with '23514' and '08006' still literal in places. (4) loadFailure() adopted in three EventsSettings files; five siblings build { status: 'failure', error } by hand. (5) settleNameLookups pasted into OwnDisplayName.test.tsx and LoveNotes.realtimeStatus.test.tsx. (6) dbSchema.v15MessageData.test.ts hard-codes the store list storageSchema.test.ts holds as ALL_STORES. (7) Ten hand-rolled IndexedDB opens across nine e2e specs read stores savedLocalCopy cannot; logout.spec.ts:28, love-notes-offline-send.spec.ts:52 and photos-offline.spec.ts:61 skip the indexedDB.databases() guard. (8) stalePersistedMood() still defaults anchor to new Date() (tests/support/helpers/persisted-blob.ts:180), relied on by persisted-events-strip.spec.ts:214. Fix as one story: shared photo-row factories, a react-state-spy module, a SQLSTATE constants module, loadFailure everywhere, a love-notes test kit, one ALL_STORES, a guarded generic IndexedDB store reader, and a required anchor.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-shared-test-fixture-consolidation
resolution-undo: 22822117b68bd746577b22173040aca409577ba4671f1daaa8fc98c208919c3b 2026-10-29 7374617475733a206f70656e

### DW-314: No audit checks that a full e2e run leaves behind no rows it created.
origin: epic-test-review-remediation retrospective 2026-10-29 (S4, A8)
location: tests/support/auth/worker-pool.ts; tests/e2e/
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: medium
reason: R3's success clause "a full e2e run leaves behind no rows it created" was verified only for three love_notes content prefixes across the specs story 1.4 changed (plan 1.4 Verification). PR #377 moved cleanup into fixture teardown, but no full run has been audited across tables. Fix: a post-run check that counts the rows the worker-pool accounts own in each seeded table before and after a full run.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-e2e-leftover-row-audit
resolution-undo: e8079d4aacc37483c3f121fc445fe62d877dd171df3ac0b5b397ab71b1b36ac0 2026-10-29 7374617475733a206f70656e

### DW-315: A history read that started before a poke was marked as seen can undo the mark when it answers, so the badge comes back.
origin: investigation of the partner-connect poke flake 2026-10-29
location: src/stores/slices/interactionsSlice.ts (markInteractionViewed; loadInteractionHistory)
source_spec: n/a
severity: low
reason: markInteractionViewed sets viewed: true only after the server confirms, but loadInteractionHistory replaces the whole list with its answer, so an answer read before the mark carries viewed: false and puts the poke back in the unviewed count until the next read. Reads run on signed-in start, on reconnect, when History opens and, since the poke catch-up fix, each time the Partner tab's subscription is confirmed; the mark is written when the poke animation completes (PokeKissInterface.tsx:289). Read from the code, not reproduced. Fix: note the ids marked viewed while a read is in flight, as readsInFlight does for accepted rows, and keep viewed: true for them when the answer lands.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-interaction-viewed-read-race
resolution-undo: 72a6b01666ede192297badccb8fbc90e19ec25f8443762e8246c2745fddcfa79 2026-10-29 7374617475733a206f70656e

### DW-316: About ten corrections.md items were never re-checked against the code, so Done when 2 is unproven for them.
origin: epic-test-review-remediation retrospective 2026-10-29 (S2)
location: _bmad-output/initiative-my-love/tickets/epic-test-review-remediation/corrections.md
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: The retrospective checked about 30 of the file's roughly 40 items against HEAD and found every one resolved, but it does not list which ones it checked. It names the items it did not re-check one by one: the four false positives (notesSlice.offlineQueue.test.ts:312 M3, coupleSettingsService.test.ts:157 L7, DisplayNameSetup.test.tsx:183 L5, MoodHistoryTimeline.test.tsx:68 L3), EventsSettings.test.tsx:1493, EventsSettings.focus.test.tsx:363 and useNetworkStatus.test.ts:321-341. Settle by checking every item in corrections.md against HEAD, locating each by content because its line numbers predate the epic, and recording each as resolved or still open with its location. Fix what is still open under the epic's Constraints: a fix keeps or strengthens what the test proves, and a verified false positive gets a harmless change so the rule stops firing.
status: done 2026-10-29
archived: 2026-11-26
resolution: already resolved: All seven items the retrospective left unchecked are resolved at HEAD, located by content: notesSlice.offlineQueue.test.ts:147-189 split the M3 reconnect test into five single-subject tests (254dbd93); coupleSettingsService.test.ts:155-162 uses one rejects style and keeps toBeInstanceOf(AccountDataError); DisplayNameSetup.test.tsx:187 is named for behaviour ('offline: refuses before reading the session or writing...'); MoodHistoryTimeline.test.tsx:76 reads notes via the mood-note test id; EventsSettings :1493 moved to EventsSettings.reconciliation.test.tsx:346 asserting the loadingDuringRetry column; EventsSettings.focus.test.tsx:412-418 asserts openerSurvives and loadingAfterRefresh unconditionally; useNetworkStatus.test.ts:332,338 asserts vi.getTimerCount() 1 then 0. Spot re-checks of the rest also hold (login.spec.ts:138-163 signs in and checks the stored session across reload; token-persistence-overlap.spec.ts:238-239 pins the action-started list; love-notes.spec.ts:27 deletes sent notes; moodGrouping.test.ts has no 86400000; updateCurrentMessageStaleCache.test.ts pins NOW).

### DW-317: Decision record D1 (e2e page clocks anchor at the live day, never a fixed date) is only half written down where agents read it.
origin: epic-test-review-remediation retrospective 2026-10-29 (S6, D1)
location: tests/support/helpers/events.ts:190-205 (clockAnchor)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
reason: clockAnchor's JSDoc already records that the anchor is the latest local noon at or before now, so it sits behind real time and never ahead, because a page clock ahead of the session's mint time makes supabase-js refresh the token. It does not record why a fixed calendar date was rejected: plan 1.2's Review Triage Log (story-remove-clock-timing-and-async-nondeterminism-plan.md:235) says a fixed date "would put the page clock arbitrarily far behind server timestamps" and collide unique created_at rows across reruns. The retrospective proposed a separate adr-e2e-page-clock-anchors-at-the-live-day.md beside the helper, but AGENTS.md keeps durable agent-facing prose in AGENTS.md and forbids generated documentation files. So add the missing reason to clockAnchor's JSDoc, and, if every e2e spec that seeds calendar-day rows must use clockAnchor, say so in one AGENTS.md line, rather than adding a new file.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e

### DW-318: Sign-out leaves the outgoing account's synced mood rows on the device.
origin: AGENTS.md context refresh 2026-10-29
location: src/stores/slices/authSlice.ts:47-67 (deleteAccountData); src/services/moodService.ts
source_spec: n/a
severity: low
reason: deleteAccountData() deletes the outgoing account's local copies and cached images and nothing else. Its JSDoc keeps "unsynced `moods` rows" for their owner to send on the next sign-in, and AGENTS.md ("Maintained by hand", sign-out rule) allows only a queue of unsent writes to stay. But the `moods` store holds synced rows (`synced: true`) beside the queue, and those stay too. The app never shows them to the next account, because every read is scoped by userId (moodService.getAllForUser), but they remain in the device's IndexedDB, unlike every other per-account copy. Nothing records keeping them on purpose: 771a93b7 says sign-out "keeps queued moods", and DW-5 (archived) proposed clearing the store before its fix scoped the reads instead. Fix: in deleteAccountData, also delete the outgoing user's `moods` rows whose `synced` is true, and keep every `synced: false` row. Nothing is lost, because the signed-in backfill (moodSlice.ts:575-590) pages through the whole server history and refills the store. Cover the boot with no session that the `my-love-account-owner` marker drives, and decide what to do with a row whose sync finishes after sign-out and marks it synced.
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-synced-moods-signout-delete
resolution-undo: bec72ab16700c1eded375e3e02307c506b8c273be1c6fcc7faa6ebc0a5a14733 2026-10-29 7374617475733a206f70656e

### DW-319: A mood row the service worker's background sync marks synced after sign-out stays on the device until that account's next sign-out there.
origin: spec-deferred 77375ef75a5a
location: src/sw-db.ts:97 (markMoodSynced); src/stores/slices/authSlice.ts (deleteAccountData)
source_spec: `plan-dw-synced-moods-signout-delete.md`
severity: low
reason: sw-db.ts markMoodSynced has no session check, and discardAccountState clears the my-love-account-owner marker on sign-out, so when another account signs in next, nothing deletes the row. Reads stay scoped by userId, so the row is never shown to that account. The intent accepted "the row is left for the next deletion"; recording it so a sweep sees it.
status: done 2026-10-29
archived: 2026-11-26
resolution: closed by human decision: Accepted residual: the row is never read by another account and is deleted at its owner's next sign-out on the device.
decision: 2026-10-29 Close: accept the residual row as the approved intent did — Accepted residual: the row is never read by another account and is deleted at its owner's next sign-out on the device.

### DW-320: The same JSON.stringify(state) leak check, blind to Error/Map/Set, is used outside the events file.
origin: spec-deferred b8c7828c1182
location: tests/unit/stores/loaderIdentityGuards.moods.test.ts:214
source_spec: `plan-dw-store-service-test-determinism.md`
severity: low
reason: grep finds it at tests/unit/stores/loaderIdentityGuards.moods.test.ts:214,242, loaderIdentityGuards.partner.test.ts:225,251,322,395 and signOutClearsAccountState.test.ts:340,479,555,563; DW-306 names only the events file. They can adopt serializedStore() from loaderIdentityGuardsFixture.ts.
status: done 2026-10-29
archived: 2026-11-26
resolution: duplicate of DW-321, which lists every location here and more; tracked there.

### DW-321: Complete list of the leak checks outside the events file that still use plain JSON.stringify on store state (it supersedes the incomplete item above).
origin: spec-deferred a4946ac45884
location: tests/unit/stores/loaderIdentityGuards.customMessages.test.ts:284
source_spec: `plan-dw-store-service-test-determinism.md`
severity: low
reason: These are blind to an Error, Map or Set, as DW-306 was. Found with `grep -rn "JSON.stringify(" tests/unit` on 2026-10-29. On useAppStore, so they can adopt serializedStore() from loaderIdentityGuardsFixture.ts: - loaderIdentityGuards.moods.test.ts:214,242 - loaderIdentityGuards.partner.test.ts:225,251,322,395 - loaderIdentityGuards.customMessages.test.ts:284,326,395 - loaderIdentityGuards.notes.test.ts:232,271 - loaderIdentityGuards.photos.test.ts:277,341,472 - loaderIdentityGuards.messages.test.ts:251,559 - signOutClearsAccountState.test.ts:340,479,555,563,646 On a local store or a slice of state, so they need the replacer to take a value: - interactionsSubscription.test.ts:634,656 - notesSlice.localCopy.test.ts:517 - partnerSlice.localCopy.test.ts:213 - notesSlice.sessionGuard.test.ts:216 - settingsSlice.initializeApp.test.ts:307,392,447,470 - notesSlice.localCopyWrites.test.ts:174
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-leak-check-serialized-store
resolution-undo: 80c135a45c09b0270df5e1f44af4223ebd5ce9cde626d4c69b7c9b5915e434ba 2026-10-29 7374617475733a206f70656e

### DW-322: upload-love-note-image's 10-per-minute-per-user rate limit is kept in isolate memory, so it is not enforced once one user's requests spread across isolates.
origin: spec-deferred cdcdf5b24fcb
location: supabase/functions/upload-love-note-image/handler.ts:113-115
source_spec: `plan-dw-e2e-assertion-precision.md`
severity: medium
reason: rateLimitStore is a module-level Map; two consecutive uploads over the wire failed a decrement assertion 9 of 9 serial runs locally (edge-runtime 1.77.8, policy = "per_worker"). Whether hosted functions spread one user's requests the same way is UNVERIFIED. Fix needs an owner decision on a shared store (DB table or RPC).
status: done 2026-10-29
archived: 2026-11-26
resolution: resolved by sweep bundle dw-love-note-upload-shared-rate-limit
resolution-undo: 45d6f6c51380300a04d0a207ec090ed080e768bd967ac55b5520acba78842457 2026-10-29 7374617475733a206f70656e
decision: 2026-10-29 build: shared database counter — keep each user's upload count in a database table, checked and incremented atomically by one RPC the function calls, so every isolate enforces the same 10-per-minute limit.

### DW-323: Google sign-in cannot work inside the native iOS shell.
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
location: src/api/auth/actionService.ts:116-125
severity: medium
reason: signInWithGoogle runs Supabase's OAuth redirect inside the page, and in the shell the page is a WKWebView on capacitor://localhost. Google refuses sign-in from embedded web views (from memory, UNVERIFIED on iOS 27), and redirectTo is built from window.location.origin, which is capacitor://localhost there, so the callback could not return to the app either. Fix: in the shell, open the provider in the system browser (ASWebAuthenticationSession, e.g. via @capacitor/browser) and return through a custom URL scheme or Universal Link that hands the session to supabase-js. Email and password sign-in is unaffected.
status: done 2026-10-29
archived: 2026-11-26
resolution: fixed on fix/native-google-sign-in: in the shell, signInWithGoogle (src/api/auth/nativeGoogleSignIn.ts) opens the provider in ASWebAuthenticationSession through the app-local NativeAuth plugin (ios/App/App/NativeAuth.swift) and exchanges the returned code in the web view; dev.sallvain.mylove://auth-callback was added to the hosted redirect allow list on 2026-10-29.

### DW-324: Password-reset emails sent from the native shell link to capacitor://localhost.
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
location: src/api/auth/actionService.ts:96-98
severity: medium
reason: resetPasswordForEmail builds redirectTo from window.location.origin, which is capacitor://localhost in the shell, so the emailed link points nowhere a mail app can open. Fix: in the shell, use the site's https origin (the reset then completes on the website), or add a Universal Link that opens the app's reset-password view.
status: done 2026-10-29
archived: 2026-11-26
resolution: unreachable: resetPassword has no caller in the UI (only actionService.ts and the re-export in authService.ts), and the app has no reset-password view, so the shell never sends a reset email. Revisit when a reset UI is added: the redirect must then return to the app, like Google sign-in's dev.sallvain.mylove://auth-callback.

### DW-325: Haptics do nothing on iPhone, in the PWA and in the native shell alike.
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
location: src/utils/haptics.ts; src/hooks/useVibration.ts
severity: low
reason: Both call navigator.vibrate, which Safari on iOS does not implement (from memory, UNVERIFIED on iOS 27), so the mood-save and love-note vibrations never fire on iPhone. The shell can fix it with @capacitor/haptics behind a check that the installed shell has the plugin (an older shell installed before the plugin was added will not).
status: done 2026-10-29
archived: 2026-11-26
resolution: fixed 2026-10-29 on fix/native-haptics. Every buzz now goes through playHaptic in src/utils/haptics.ts, which in the native shell plays Apple's haptics through @capacitor/haptics (success and error as notification haptics, a selection as a light impact, an arriving love note as a medium one) and elsewhere keeps navigator.vibrate. useVibration and the incoming-note buzz in useRealtimeMessages route through it. The home-screen PWA on iPhone is unchanged (still no navigator.vibrate).

### DW-326: The native shell still shows Capacitor's default splash screen.
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
location: src/components/Navigation/AppNavigation.tsx; ios/App/App
severity: low
reason: The shell exists so the five DESTINATIONS can move into iOS's right-hand system column on iPhone Duo (folded and inner landscape), as Instagram, Netflix and others do; iOS keeps web content out of that column, so only a native UITabBar/TabView gets there. Research: _bmad-output/initiative-my-love/research-iphone-duo-pwa-support/. Not yet proven that a native tab bar around one shared WKWebView lands in the column; prove that first. The shell also still has Capacitor's default app icon and splash. 2026-10-30: the owner's Duo shows the current shell drawing web content into the column (index.html has set viewport-fit=cover since 2026-08-18), so the premise that only a native tab bar reaches it no longer holds; the dock half is now epic-iphone-duo-native-tab-bar (retitled iPhone Duo Side-Column Dock), which moves the app's own HTML dock into the column. Open here: the default app icon and splash. 2026-10-31: the app icon is now the Two Hearts mark (public/icons/icon.svg rendered at 1024, fix/ios-app-icon); only Capacitor's default splash remains open. 2026-11-02: fix/ios-splash replaces the splash with the mark centred on the SplashBackground colour set (the --kit-page light and dark values). It is unseen: on the iPhone Duo simulator iOS draws no launch screen for this app at all, before or after the change (splashboardd: "Estimated size (29900800) is over limit (25000000)", the same figure for both images, so it does not depend on the image), and the launch shows black. Close this once the owner has seen the mark on their phone after the next reinstall; if the phone shows black too, the cause is that limit, not the image.
status: done 2026-11-02
archived: 2026-11-26
resolution: fix/ios-splash (#445) put the Two Hearts mark on the launch screen, centred on the SplashBackground colour set. Owner, 2026-11-02, after a reinstall from main: the phone shows the hearts. The simulator's black launch is the simulator's own limit, not seen on the phone. The app loads fast enough that the hearts show for under a second; the owner is fine with that.
decision: 2026-11-02 build-outside-loop — the splash becomes the Two Hearts mark (public/icons/icon.svg, as fix/ios-app-icon made the icon) on the app's light and dark background colours; done interactively, because the launch screen shows only after a reinstall and a person has to look at it.

### DW-327: The dock's unseen-count badges are never fed, so the dock never shows one.
origin: raised 2026-10-29 while slicing epic-iphone-duo-native-tab-bar
location: src/App.tsx (`<AppNavigation>`); src/components/Navigation/AppNavigation.tsx (`badgeCounts`)
severity: low
reason: AppNavigation renders a badge per destination from its `badgeCounts` prop, but its only caller in App.tsx passes none, so no badge has ever shown. The owner parked badges until a feature supplies real counts; when it does, the column dock from epic-iphone-duo-native-tab-bar shows them too.
status: done 2026-11-02
archived: 2026-11-26
resolution: moved to the backlog story that is now `_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-update-bell-s-dot-turns-red.md` (epic 12 story 5). On 2026-11-29 the owner ruled out any count or dot on the dock; the story kept only the bell dot's red, and every notification moved into the header's bell (epic 12, Every Notification in the Bell). The owner had wanted unread counts on the dock buttons, which is a feature, not a defect.
decision: 2026-11-02 move-to-backlog — owner, 2026-11-02.

### DW-328: The column rule's "both side insets non-zero means no column" case is unmeasured on a non-Duo iPhone.
origin: raised 2026-10-30 by the quick review of epic-iphone-duo-native-tab-bar story 7 (the side-column detection spike)
location: _bmad-output/initiative-my-love/tickets/epic-iphone-duo-native-tab-bar/tickets/story-find-how-the-web-code-learns-the-side-column-s-position-and-plan.md (Findings, detection method)
severity: medium (unverified)
reason: Story 7's rule gives the page a column only when exactly one of env(safe-area-inset-left/right) is non-zero, because a notched or Dynamic Island iPhone in landscape is expected to inset both sides; the shell allows landscape on iPhone (Info.plist) and index.html sets viewport-fit=cover. The iPhone 18 Pro simulator rendered the readout build blank on iOS 27.0 and 27.2, so no non-Duo iPhone was measured. If such an iPhone inset only one side, story 2 would draw a column dock there. Proven by reading both side insets in the shell on a non-Duo iPhone simulator in each landscape direction; story 2's verify names a non-Duo iPhone simulator but not landscape.
status: done 2026-10-30
archived: 2026-11-26
resolution: measured 2026-10-30 by epic-iphone-duo-native-tab-bar story 9 through scripts/sim-driver/sim with story 7's readout, in the shell on the iPhone 17 simulator (iOS 27.2), which renders it: portrait 62/0/34/0 (T/R/B/L, page 402x874), landscape-primary (device landscapeLeft) 0/62/20/62 and landscape-secondary (device landscapeRight) 0/62/20/62 (page 874x402). Both side insets are non-zero in each landscape, so the exactly-one-side rule gives this iPhone no column and story 2 keeps its bottom dock there.

### DW-329: The sim driver's work dir is shared, so two runs on simulator clones would clobber each other.
origin: raised 2026-10-30 by the quick review of epic-iphone-duo-native-tab-bar story 9 (the simulator driver)
location: scripts/sim-driver/sim (WORK, sync_stage, ensure_runner, drive, SERVE_PID); AGENTS.md, Maintained by hand (the sim driver line)
severity: medium
reason: AGENTS.md says to run one Duo story at a time "or each on its own xcrun simctl clone", but every sim invocation defaults to the one $SIM_DRIVER_WORK: sync_stage empties $WORK/stage/tree, ensure_runner removes $WORK/runner/src, the app's derived data is always $WORK/derived/app, every drive step writes and then parses $WORK/logs/drive.log, and serve.pid is a single file. Two stories driving two clones at once would wipe each other's stage and runner and read each other's drive output. Fix by keying the work dir's per-run parts on the device UDID, or by having the AGENTS.md line and the sim header require a separate SIM_DRIVER_WORK per clone; deferred because the review workflow routes agent-context edits to the ledger.
status: done 2026-10-31
archived: 2026-11-26
resolution: fixed 2026-10-31 by epic-iphone-duo-native-tab-bar story 4 (the refactor sweep): scripts/sim-driver/sim's default work dir is now ~/Library/Caches/my-love-sim-driver/<checkout name>-<8 hex of the checkout's path hash>, so two stories in two worktrees, each on its own simulator clone, never share a stage, runner, derived data, log or serve.pid, and a worktree no longer runs a runner another worktree built; SIM_DRIVER_WORK still overrides it. AGENTS.md's sim-driver line says so, and that each concurrent story needs its own clone and serve-update port. Checked on the iPhone Duo simulator: build, the runner build and every drive step ran in the worktree's own folder.

### DW-330: The sim driver's default work dir is shared by every run, so two stories driving two simulator clones at once (which AGENTS.md now allows) would clobber each other's stage, runner, drive log and
origin: spec-deferred 9ebb86d180dd
location: scripts/sim-driver/sim (WORK, sync_stage, ensure_runner, drive, SERVE_PID); AGENTS.md Maintained by hand
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-the-simulator-driver-is-a-repo-tool-plan.md`
severity: medium
reason: sync_stage empties $WORK/stage/tree, ensure_runner removes $WORK/runner/src, the app's derived data is always $WORK/derived/app, drive writes and parses $WORK/logs/drive.log, and serve.pid is one file; none is keyed on the device. The fix edits AGENTS.md (or keys the work dir on the UDID), so it is deferred; recorded as DW-329 in the deferred-work ledger.
status: done 2026-10-31
archived: 2026-11-26
resolution: duplicate of DW-329 (the same review finding, carried in from story 9's plan frontmatter); fixed by the same change: fixed 2026-10-31 by epic-iphone-duo-native-tab-bar story 4 (the refactor sweep): scripts/sim-driver/sim's default work dir is now ~/Library/Caches/my-love-sim-driver/<checkout name>-<8 hex of the checkout's path hash>, so two stories in two worktrees, each on its own simulator clone, never share a stage, runner, derived data, log or serve.pid, and a worktree no longer runs a runner another worktree built; SIM_DRIVER_WORK still overrides it. AGENTS.md's sim-driver line says so, and that each concurrent story needs its own clone and serve-update port. Checked on the iPhone Duo simulator: build, the runner build and every drive step ran in the worktree's own folder.

### DW-331: A browser that reports one small side inset (likely Android Chrome in landscape with a one-sided display cutout, under viewport-fit=cover) would get the column form, with 44 px buttons spilling out of
origin: spec-deferred a700fe97b803
location: src/hooks/useSideColumn.ts (sideColumnFromInsets); src/components/Navigation/AppNavigation.tsx (column capsule width)
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-the-dock-becomes-a-capsule-in-the-side-column-without-coveri-plan.md`
severity: medium
reason: sideColumnFromInsets switches to the column form for any single non-zero side inset, and the capsule is exactly w-[env(safe-area-inset-left|right)] while each button is w-11 (44 px); index.html sets viewport-fit=cover. Unverified: no Android device or emulator was measured. Settle it by reading env(safe-area-inset-left/right) in Android Chrome in landscape on a punch-hole phone; if one side is non-zero and small, add a minimum column width (for example a button's 44 px) to the rule, which the ticket's "exactly one non-zero" wording does not settle. (declared severity: medium (unverified))
status: done 2026-11-02
archived: 2026-11-26
resolution: already resolved by ab3b0abb (2026-10-30): sideColumnFromInsets takes the column form only from a 44 px inset, and since ee0edd39 the capsule is 40 px, so a small one-sided Android cutout keeps the bottom dock; found by the 2026-11-02 ledger triage.

### DW-332: The sim driver's signin appends to whatever the login fields already hold, so a retry after a failed first attempt types onto the leftover email and is refused.
origin: spec-deferred 45d95a4edb9e
location: scripts/sim-driver/RunnerUITests/Drive.swift:59
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-settings-is-the-sixth-button-in-the-column-dock-plan.md`
severity: medium
reason: scripts/sim-driver/RunnerUITests/Drive.swift signIn taps the first web text field and calls typeText(email) with no clear first. In story 8's run `sim signin` exited 1 on its first try right after `sim build` on both the Duo and the iPhone 17 simulators (no assertion message in the drive log); on the iPhone 17 the retry produced `…comsest.example.com` and "Invalid email or password", and only `xcrun simctl terminate` plus `sim launch` recovered. The first-try failure itself is not yet explained.
status: done 2026-10-31
archived: 2026-11-26
resolution: fixed 2026-10-31 by epic-iphone-duo-native-tab-bar story 4 (the refactor sweep): Drive.swift's signIn relaunches the shell (terminate, activate) when either login field holds text other than its placeholder, so a retry types into an empty form; clearing by keystrokes was tried and failed, because the leftover email overflows the field and no tap puts the cursor at its end. sim's drive prints the log's last 15 lines when a failed step has no error: or XCTAssert line, so a first-try failure like story 8's is no longer silent; it did not recur on the iPhone Duo simulator, where each of four sign-in attempts made straight after `sim build` reached and filled the form. Checked there: a wrong-password sign-in, then sim signin, exited 0 after relaunching, while the same sequence with the previous Drive.swift ended in "Invalid email or password".

### DW-333: Story 8's column-form clause on AGENTS.md's "A new view is registered in five hand-maintained places" line sits inside the bmad:context managed block, so a context refresh may drop it.
origin: spec-deferred 4aaacfef0310
location: AGENTS.md:27
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-settings-is-the-sixth-button-in-the-column-dock-plan.md`
severity: low
reason: AGENTS.md lines 1-2 open the managed block ("edits inside this block are replaced on refresh") and it closes at line 90; the edited bullet is line 27. The Maintained-by-hand dock paragraph carries the same fact outside the block, so the rule survives there, but a refresh that rewrites line 27 from older wording would again say Settings is never a dock item. Fix by having the next refresh keep the column-form exception, or by dropping the clause from line 27 and relying on the hand-maintained paragraph; deferred because the fix edits agent-context files.
status: done 2026-10-31
archived: 2026-11-26
resolution: fixed 2026-10-31 by epic-iphone-duo-native-tab-bar story 4 (the refactor sweep): AGENTS.md's view-registration line no longer states where Settings sits; it points to the dock paragraph under Maintained by hand, outside the managed block, which carries both forms. A refresh that rewrites the line has no Settings fact to get wrong.

### DW-334: The sim driver cannot switch Device Hub's window, so `ax` reaches a non-Duo simulator only after someone selects it there.
origin: raised 2026-10-31 by epic-iphone-duo-native-tab-bar story 4 (the refactor sweep), from story 9's and story 2's residual risks
location: scripts/sim-driver/sim (cmd_rotate, the pose and state commands, every `ax` call)
severity: low
reason: `ax` drives the device whose window Device Hub shows, and sim takes --device but never selects that device in Device Hub, so on an iPhone 17 beside the Duo, `sim rotate` and `sim state` act on whichever phone the window shows. Story 2 switched the window with System Events selecting the sidebar row for its iPhone 17 rotations and switched it back to the Duo afterwards, by hand; story 8 used the iPhone 17 in portrait only and recorded no switch. Fix by having sim select --device's row in Device Hub before an `ax` call (and saying so in its help), or by refusing when `ax state`'s device is not --device. 2026-11-02 triage: `ax` 0.2.2's help and error strings suggest that with --device it looks up that device's window and exits 4 ("No Device Hub window shows X") rather than acting on another phone, and that Device Hub can hold several device windows; neither is checked on a simulator. Absorbs DW-337: settle both with one hand test (boot a clone beside the Duo, open both in Device Hub, run `sim --device <clone> rotate` with the Duo in front); if ax refuses or drives the right window, the fix is wording only (AGENTS.md's sim-driver line says each clone needs its own Device Hub window, plus a clearer sim error), else sim selects --device's row first. Outside the loop: needs a simulator and edits AGENTS.md.
status: done 2026-11-02
archived: 2026-11-26
resolution: checked on the simulators 2026-11-02, no driver change needed. With the iPhone Duo and an iPhone 17 (iOS 27.2) booted and Device Hub showing one window per device (File > New Window, then the device selected in that window's sidebar), `sim --device <iPhone 17> rotate` with the Duo's window in front turned only the iPhone 17 (unknown to landscapeLeft) and left the Duo in portrait. With no window showing the iPhone 17, `ax` refused it ("No Device Hub window shows iPhone 17 …") instead of acting on the Duo. AGENTS.md's sim-driver line now says each concurrent device needs its own Device Hub window.

### DW-335: AGENTS.md's "never write an email address into `_bmad-output/`" rule cannot be followed as written: fictional fixture addresses and the required commit trailer already break it.
origin: raised 2026-10-30 by the quick review of epic-iphone-duo-native-tab-bar story 9 (rejected there, because the fix edits that build's own plan); recorded 2026-10-31 by story 4 (the refactor sweep)
location: AGENTS.md (Policy, the public-repo line; inside the generated block)
severity: low
reason: AGENTS.md Policy says never to write an email address into `_bmad-output/`. The two addresses are fictional (`test.example.com`, local stack only) and also appear in scripts/sim-driver/sim, provision.ts and AGENTS.md itself, and other epics' plans and findings files in `_bmad-output/` already hold fictional test addresses, so whether the rule covers fictional fixture addresses is the owner's call. The line sits inside the plan's `<intent-contract>`, which only a person may change; if the rule covers them, replace the addresses there with "the sim driver's two fixture accounts", or reword the Policy line to exempt fictional `test.example.com` fixtures. 2026-11-02 triage: the cited line in story 9's plan was already reworded by 31eafa9b; 19 addresses remain in 10 tracked _bmad-output files (7 at test.example.com, 8 at example.com, 4 noreply@anthropic.com), and every commit carries the required noreply@anthropic.com trailer.
status: done 2026-11-02
archived: 2026-11-26
resolution: AGENTS.md's public-repo Policy line now forbids real addresses only: addresses at RFC 2606 reserved names (example.com, example.org, example.net and their subdomains, *.test, *.example, *.invalid) and the commit trailer's noreply@anthropic.com are allowed, any other address counts as real. Edited in place in the generated block, as the owner decided; the fixture addresses in _bmad-output need no change.
decision: 2026-11-02 reword-rule — owner, 2026-11-02: the Policy line forbids real addresses only; addresses at reserved domains (example.com, example.org, *.test, *.invalid, RFC 2606) and the commit trailer noreply@anthropic.com are allowed, any other address counts as real. The line sits in AGENTS.md's generated block, so the edit goes through bmad-project-context, outside the loop; with it, the fixture addresses in story-partner-requests-push-plan.md:49 and elsewhere need no change.

### DW-336: The sim driver's old shared folders at the cache root are orphaned since the work dir became per checkout.
origin: raised 2026-10-31 by the quick review of epic-iphone-duo-native-tab-bar story 4 (the refactor sweep), which moved the default work dir (DW-329)
location: ~/Library/Caches/my-love-sim-driver (stage/, runner/, derived/, logs/, serve/, serve.pid at its root)
severity: low
reason: Before story 4 every checkout used ~/Library/Caches/my-love-sim-driver itself; it now uses a <checkout>-<hash> folder inside it, so the root-level stage/, runner/, derived/, logs/ and serve/ (about 1.6 GB on 2026-10-31, mostly the stage's node_modules and derived data) are read by no code path. Story 4 ran unattended and left them, since deleting is the owner's call. Fix: once no update server started by the old driver runs (`pgrep -fl ThreadingHTTPServer` prints nothing), delete those five folders and serve.pid from the cache root, keeping every <checkout>-<hash> folder and any folder another session made there.
status: done 2026-11-02
archived: 2026-11-26
resolution: already resolved: on 2026-11-02 the cache root holds only per-checkout folders (no stage/, runner/, derived/, logs/, serve/ or serve.pid) and `pgrep -fl ThreadingHTTPServer` prints nothing; found by the 2026-11-02 ledger triage.

### DW-337: AGENTS.md's sim-driver line says concurrent Duo stories may each run in their own worktree on their own simulator clone, but the driver's `ax` commands may reach only the device Device Hub's window
origin: spec-deferred f5609f6c2d08
location: AGENTS.md, Maintained by hand (the sim-driver line); scripts/sim-driver/sim (cmd_rotate and the ax calls)
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-refactor-sweep-plan.md`
severity: medium
reason: Story 9's residual risks say a non-Duo phone is reachable by ax only while Device Hub's window shows it, and sim never selects --device's window (DW-334); pose, rotate, state, background and screenshot all go through ax. The "each on its own xcrun simctl clone" wording predates this change (story 9); story 4 split the work dir per checkout, which removes the shared-files clash only. Unverified: whether Device Hub can show two device windows at once and ax then drives each by --device. Settle it by booting a clone beside the Duo, opening both in Device Hub, and running `sim --device <clone> rotate` while the Duo's window is in front; if the clone does not rotate, AGENTS.md's line must say one Duo story at a time until DW-334 is fixed. The fix edits AGENTS.md, so it is deferred. (declared severity: medium (unverified))
status: done 2026-11-02
archived: 2026-11-26
resolution: duplicate of DW-334, which now carries both the driver fix and the AGENTS.md wording; one cause (sim never selects --device in Device Hub).

### DW-338: The sim driver's `center` reads Notification Center past one screen unreliably: its scroll-and-merge code is unproven and can merge, split or cut short groups
origin: spec-deferred story-3.12 review
location: scripts/sim-driver/RunnerUITests/Notify.swift (center, merge, screenGroups)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-and-taps-notifications-plan.md`
severity: medium
reason: Story 12's review found, by reading the code, that the multi-screen path has four faults. The read-and-scroll loop stops after 30 screens and still exits 0 with partial groups. Groups on different screens count as one when they share any notification text, so two threads with identical wording merge, and duplicates collapse. A stacked cell that is never reachable is reported as one notification. `merge`'s return value is unused, although the plan said to scroll "until none is new". center is unchanged since 4c089033 and story 3.14's 8-group runs used that code, but the multi-screen path has never run. The owner moved the multi-group case to story 3.14 on 2026-10-31; 3.14 reads up to 8 groups unfolded in portrait, on one screen, so these faults stay open past 8 groups. Settle it with a run of more groups than fit on the unfolded inner display, plus one thread whose expanded group is taller than a drag step.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sim-center-one-screen
resolution-undo: 2ecb451ec71336ba2dd3eb5040fb949b8b3ed6d86f65b7e6cff0c86cc597792d 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 one-screen-limit — owner, 2026-11-02: `center` reads one screen only and exits non-zero with a clear message when Notification Center holds more than fits (no ticket needs more than 8 groups); remove the multi-screen scroll-and-merge path, update `sim help` and test-center-exit.zsh, then close this and DW-345.

### DW-339: sim center's multi-screen read (scroll and merge) is unproven and can cut groups short, merge two threads with identical text, collapse duplicates, or count an unreachable stack as one notification.
origin: spec-deferred cbe0cc5a3421
location: scripts/sim-driver/RunnerUITests/Notify.swift (center, merge, screenGroups)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-and-taps-notifications-plan.md`
severity: medium
reason: By reading Notify.swift: the read-and-scroll loop stops at 30 screens and exits 0; cross-screen merge matches any shared text; an unreachable stacked cell is reported with count 1; merge's return value is unused. The scrolling code changed after its only 8-group run. The owner moved the multi-group case to story 3.14 (2026-10-31), which reads up to 8 groups on one unfolded screen, so these stay open past 8 groups. Recorded as DW-338. Settle with a run of more groups than fit on the unfolded inner display, including one group taller than a drag step.
status: done 2026-10-31
archived: 2026-11-26
resolution: duplicate of DW-338 (the same review finding, carried in from story 3.12's plan frontmatter); tracked there.

### DW-340: send-push claims a (note, device) row before the APNs call, so a sender killed mid-send drops that push and nothing retries
origin: spec-deferred story-3.1 review
location: supabase/functions/send-push/handler.ts
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium
reason: The handler inserts the push_requests row, then sends. If the isolate dies or times out between the two, the row blocks every later call for that note and device, and pg_net calls the sender once per insert, so no retry exists. A failed APNs answer releases its claim, but nothing calls again. Settle it with story 13's real APNs run and a choice between a pending state that a later call may retake and a retrier.
status: done 2026-11-02
archived: 2026-11-26
resolution: accepted by the owner: a push lost when send-push dies between its claim and the APNs call loses only the banner; the note itself still arrives in the app, and no failure has been seen.
decision: 2026-11-02 accept-and-close — owner, after the 2026-11-02 triage; no retrier and no pending state.

### DW-341: send-push treats a picture-only note as one with an image and blank text, but the real stand-in text is unverified
origin: spec-deferred story-3.1 review
location: supabase/functions/send-push/payload.ts (hasCaption)
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium (unverified)
reason: MessageInput.tsx sends '' for a picture-only note, while love_notes_content_check needs at least one character, and no substitute was found in notesSlice.ts. A non-blank stand-in would be pushed as the note's text instead of "Sent you a picture". Settle it by sending a picture-only note from the app against the local stack and reading the stored content.
status: done 2026-11-01
archived: 2026-11-26
resolution: settled by story 3.10's sweep from the code and the local database rather than a send from the app: no stand-in exists. `MessageInput.tsx` (`handleSend`) passes '' for a picture-only note, `notesSlice.sendNote` inserts it unchanged, and a rolled-back local insert of '' with an `image_url` fails `love_notes_content_check` (23514). So no picture-only note reaches `love_notes` from the app, and send-push's picture-only branch is reached only by rows a test inserts with ' '. The refused send is DW-363.

### DW-342: A send-push claim is inserted before the APNs call, so an isolate killed between claim and send drops that push for good, and nothing re-calls the sender for a released claim.
origin: spec-deferred a15d99cc6689
location: supabase/functions/send-push/handler.ts
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium
reason: handler.ts claims (note, token) before sending; pg_net fires once per insert and nothing retries. Settles with a real APNs run (story 13) and a decision on a pending state or a retrier.
status: done 2026-10-31
archived: 2026-11-26
resolution: duplicate of DW-340 (the same review finding, carried in from story 3.1's plan frontmatter); tracked there.

### DW-343: Picture-only detection assumes the stand-in text is blank; the composer sends an empty string and love_notes_content_check needs at least one character, so the real stand-in is unverified.
origin: spec-deferred 431bc8339dd8
location: supabase/functions/send-push/payload.ts (hasCaption)
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium
reason: MessageInput.tsx sends '' for a picture-only note; the table check requires char_length(content) >= 1; no substitute was found in notesSlice.ts. A non-blank stand-in would be pushed as text. Settle by sending a picture-only note from the app against the local stack and reading the row. (declared severity: medium (unverified))
status: done 2026-10-31
archived: 2026-11-26
resolution: duplicate of DW-341 (the same review finding, carried in from story 3.1's plan frontmatter); tracked there.

### DW-344: sim banner --tap cold on the unfolded Duo can miss once: the banner is gone before the tap reaches it
origin: spec-deferred story-3.14 review
location: scripts/sim-driver/RunnerUITests/Notify.swift (banner)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium
reason: In unfolded portrait, the first `sim banner FILE --host --tap cold` read the banner's label, printed `before tap: notRunning`, then failed with "Failed to tap NotificationShortLookView … No matches found": the banner had gone before the tap. The next three cold runs and the background run passed. `banner` was not changed by story 3.14, so this is pre-existing timing between the read, the state check and the tap, and a later story's unattended check could fail once on it. Settle it by running `--tap cold` ten times unfolded and folded; if misses recur, tap the element found at read time immediately, or re-wait for the banner before tapping.
status: done 2026-11-02
archived: 2026-11-26
resolution: not reproduced. `sim banner FILE --host --tap cold` ran 10 times folded and 10 times unfolded on the iPhone Duo simulator on 2026-11-02 and passed all 20; the driver is left as it is. Reopen if a cold tap misses again.

### DW-345: sim center drops "+N from <app>" summary cells; past 8 groups a summary may stand for groups that are not listed, undercounting silently
origin: spec-deferred story-3.14 review
location: scripts/sim-driver/RunnerUITests/Notify.swift (screenGroups, isSummary)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium (unverified)
reason: Story 3.14 found that on the first opening after a delivery Notification Center keeps a summary cell (body `phraseThatEnumeratesAllRemainingNotificationsInSection`, "+6 from Runner") beside the 8 expanded groups, and `center` printed it as a 9th group; `screenGroups` now ignores such cells unless they are stacked "Grouped" cells. With 8 groups every notification the summary stood for was also read as its own cell. Past 8 groups (the DW-338 multi-screen case) a summary might stand for notifications never listed, and dropping it would undercount with no warning. Settle it with the DW-338 run of more groups than fit the unfolded inner display, comparing the total count with the notifications pushed.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sim-center-one-screen
resolution-undo: 2ecb451ec71336ba2dd3eb5040fb949b8b3ed6d86f65b7e6cff0c86cc597792d 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 one-screen-limit — owner, 2026-11-02: settled with DW-338's one-screen limit; when a summary cell ("+N from <app>") is present, `center` reports it rather than dropping it silently, so an undercount is never quiet.

### DW-346: sim banner --tap cold on the unfolded Duo can miss once because the banner is gone before the tap reaches it.
origin: spec-deferred 4e4a0337de4b
location: scripts/sim-driver/RunnerUITests/Notify.swift (banner)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium
reason: First cold run in unfolded portrait: banner label read, before tap: notRunning, then "Failed to tap NotificationShortLookView ... No matches found"; the next three cold runs passed. banner is unchanged by this story, so the timing is pre-existing. Recorded as DW-344. Settle with ten cold runs unfolded and folded.
status: done 2026-10-31
archived: 2026-11-26
resolution: duplicate of DW-344 (the same review finding, carried in from story 3.14's plan frontmatter); tracked there.

### DW-347: center drops "+N from <app>" summary cells; past 8 groups a summary may stand for groups never listed, undercounting silently.
origin: spec-deferred 2e36cea7cace
location: scripts/sim-driver/RunnerUITests/Notify.swift (screenGroups, isSummary)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium
reason: At 8 groups every notification the summary stood for was also read as its own cell. Past 8 groups (DW-338) this is untested. Recorded as DW-345. Settle with the DW-338 run of more groups than fit the unfolded inner display, comparing the total count with the pushes. (declared severity: medium (unverified))
status: done 2026-10-31
archived: 2026-11-26
resolution: duplicate of DW-345 (the same review finding, carried in from story 3.14's plan frontmatter); tracked there.

### DW-348: center's coordinate-tap fallback logs nothing, and test-center-exit.zsh never stubs a phone with only Rotate Left, so neither path can be shown to work.
origin: spec-deferred c0f2e3e5b8e2
location: scripts/sim-driver/sim (rotate_to, center_restore); scripts/sim-driver/RunnerUITests/Notify.swift (tap)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium (unverified)
reason: No run so far has used either path. The 8-group runs passed, but nobody observed whether any tap went through displayInUse()'s coordinate fallback. The restore's rotate_to path through cmd_rotate on a phone with only Rotate Left (iPhone 17) was not run. If either is wrong, a read past a shrunk cell misses, or a phone is left turned. Settle it with one center run that taps a shrunk cell at the list's bottom edge on the unfolded Duo (log whether the fallback ran), and one center --host started in landscape on an iPhone 17 simulator, comparing ax state before and after. 2026-11-02 triage: the coordinate fallback (Notify.swift tap) logs nothing, so no run can show whether it was used, and test-center-exit.zsh never stubs a phone with only Rotate Left and no fold. This entry is the code half: log a line when the fallback taps, and add the Rotate-Left-only stub to test-center-exit.zsh. The two simulator runs move to DW-403.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sim-center-one-screen
resolution-undo: 2ecb451ec71336ba2dd3eb5040fb949b8b3ed6d86f65b7e6cff0c86cc597792d 2026-11-02 7374617475733a206f70656e

### DW-349: AGENTS.md's sim-driver clause says center puts the pose and orientation back, without sim help's exception for a folded landscape.
origin: spec-deferred 5cff3711aeb0
location: AGENTS.md (Maintained by hand, sim-driver paragraph)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: low
reason: sim help says a folded landscape comes back only when the shell, the host app, Settings or Safari was in front. With another app in front, center exits 1 after a good read and says why. The AGENTS.md clause states the restore with no exception, so an agent that reads only AGENTS.md expects the folded landscape back. The fix edits an agent-context file, so it is deferred rather than patched.
status: done 2026-11-01
archived: 2026-11-26
resolution: AGENTS.md's sim-driver clause now states the folded-landscape exception (story 3.10).

### DW-350: center leaves the Home Screen in front after a folded-portrait or unfolded start; only a folded-landscape start brings its front app back.
origin: spec-deferred 14bd1d434eba
location: scripts/sim-driver/sim (cmd_center, center_restore)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: low
reason: center presses Home before its read and again after it, as story 12's center already did at the baseline (sim:641 and sim:648 at c9bf63ec), so the shell or host app that was in front is not brought back. The new restore relaunches the front app only for a folded landscape, because only there is it needed for the orientation. Neither sim help nor AGENTS.md says the front app is not restored. A check that expects the shell in front after center finds the Home Screen.
status: done 2026-11-01
archived: 2026-11-26
resolution: documented in `sim help`'s center line and AGENTS.md's sim-driver clause (story 3.10). Behavior kept: only a folded-landscape start relaunches the front app, because only there does the orientation need it, and asking for the front app costs a runner step.

### DW-351: sim banner exits 130 on TERM as well as INT, while center now exits 143 on TERM.
origin: spec-deferred 05678d9d50dc
location: scripts/sim-driver/sim:600 (cmd_banner)
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: low
reason: banner's trap is `trap '[[ -n $STEP_PID ]] && kill $STEP_PID 2>/dev/null; exit 130' INT TERM` (sim:600), unchanged since the baseline c9bf63ec. center's traps set 130 for INT and 143 for TERM. A caller telling the two signals apart by exit code gets 130 from banner for both.
status: done 2026-11-01
archived: 2026-11-26
resolution: banner's trap is split: INT exits 130 and TERM 143, as center does (story 3.10).

### DW-352: Sign-out leaves the outgoing account's delivered notifications (love-note pushes and date reminders) in Notification Center, so the next person on a shared device can read them.
origin: spec-deferred story-3.2 plan
location: src/services/pushNotifications.ts (stopDevicePushes)
source_spec: `tickets/epic-push-notifications/tickets/story-sign-out-stops-a-device-s-pushes-plan.md`
severity: low
reason: Sign-out now removes the device's registration, unregisters from APNs and clears the badge, but the ticket does not ask for delivered notifications to go, and stopDevicePushes deliberately avoids the push plugin's removeAllDeliveredNotifications(), which rejects unless register() ran this launch. Each banner already delivered keeps its sender's name and note text in Notification Center after sign-out. Settle it in a later story with a native removal (UNUserNotificationCenter removeAllDeliveredNotifications) gated on its own plugin check, and a decision on whether a sign-out should empty the app's whole Notification Center group.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sign-out-clears-notifications
resolution-undo: b04da7f46545fbcaa346ae11efa04b980a6f5b208f9ab1392bb4755eae75bae2 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 clear-whole-group — owner, 2026-11-02: sign-out removes every delivered notification of the app, pushes and date reminders alike (retro L7), using @capacitor/local-notifications' removeAllDeliveredNotifications(), which needs no register() this launch, behind its own Capacitor.isPluginAvailable check; web-only, no new Swift. A simulator check of the shell is a follow-up outside the loop.

### DW-353: A push_devices row outlives the install or session that registered it (reinstall, offline sign-out, or a session ended elsewhere), and only an APNs 410 removes it, which may never come.
origin: review story-3.2
location: supabase/functions/send-push/handler.ts (410 branch, row selection); supabase/migrations/20261031000000_push_devices.sql (register_push_device); src/services/pushNotifications.ts (removePushRegistration); src/api/auth/actionService.ts (signOut everywhere); scripts/sim-driver (provision)
source_spec: `tickets/epic-push-notifications/tickets/story-sign-out-stops-a-device-s-pushes-plan.md`
severity: low
reason: Sign-out removes only the row for the token this install stored. An uninstall and reinstall gets a new APNs token, so the old row stays registered to the account. With a real APNs key the next send to it answers 410 and the sender deletes it; on the local stack there is no key, so the stale row stays, and every `sim build` (which uninstalls first) leaves one. Story 3.2's simulator check deleted one such row by hand before it ran. Settle it with a decision: either the driver clears the fixture accounts' push_devices rows when it provisions or reinstalls, or registration drops the account's other rows for this device (which needs a device identity APNs does not give). Absorbs DW-356 (an offline sign-out's old token: APNs answered 200 for about 30 minutes, never 410) and DW-384 (a session ended by the SDK or a global sign-out elsewhere leaves the row). Registration bumps updated_at on every online signed-in start with permission (App.tsx:443-449 -> register_push_device), not on a foreground return. "Sign out of all devices" removes only the calling device's row, so a lost phone keeps receiving love-note pushes until its app runs again (from the code; not checked on a device).
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sign-out-everywhere
resolution-undo: 051accdf846088fbef5b51bd6f3357876d3a16d827d043cb8100d2787d2fb8df 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 prune-and-sign-out-everywhere — owner, 2026-11-02, after Firebase's token-management guidance (timestamp each registration, prune stale ones, delete on an invalid-token answer): (1) send-push skips and deletes any push_devices row whose updated_at is older than one month; (2) "Sign out of all devices" deletes every push_devices row of the account through a SECURITY DEFINER RPC before the global sign-out (pgTAP for the RPC and its grants); (3) on the local stack, `sim provision` deletes the fixture accounts' push_devices rows so each `sim build` reinstall starts clean.

### DW-354: A reinstalled shell leaves its old token's push_devices row on the account; only the sender's APNs 410 cleanup removes it, which never runs on the local stack.
origin: spec-deferred 24a607eba37a
location: src/services/pushNotifications.ts (removePushRegistration); supabase/functions/send-push/handler.ts (410 branch)
source_spec: `tickets/epic-push-notifications/tickets/story-sign-out-stops-a-device-s-pushes-plan.md`
severity: low
reason: Sign-out removes only the stored token's row; a reinstall gets a new APNs token. The story's simulator check found one such stale row from story 1's install and deleted it by hand. Ledger DW-353.
status: done 2026-11-01
archived: 2026-11-26
resolution: duplicate of DW-353 (the same review finding, carried in from story 3.2's plan frontmatter); tracked there.

### DW-355: Every push to main now rebuilds both Edge Functions from the unpinned esm.sh import, so production functions can change with no reviewed change, and an esm.sh outage blocks a frontend-only site deploy.
origin: review story-3.3
location: .github/workflows/deploy.yml (functions job); supabase/functions/send-push/index.ts:19; supabase/functions/upload-love-note-image/index.ts:22
source_spec: `tickets/epic-push-notifications/tickets/story-every-edge-function-deploys-from-deploy-yml-plan.md`
severity: medium (unverified)
reason: Both entrypoints import `https://esm.sh/@supabase/supabase-js@2`, and `supabase functions deploy --use-api` resolves that on Supabase's side at every deploy. Story 3.3's ticket asks for every function on every run, and for `build` to need the function deploy, so a newer 2.x on esm.sh reaches production on the next frontend-only push, and an esm.sh or bundler outage stops the site deploy. test.yml leaves `index.ts` out of `deno test` to avoid exactly this CDN dependency. That the resolved version drifts between deploys is unverified; compare the deployed bundle's supabase-js version across two runs to settle it. To fix, decide between pinning the import to an exact version in both functions and deploying functions only when `supabase/functions/**` or `supabase/config.toml` changed (which needs the owner to amend the "every run" decision).
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-pin-edge-supabase-js
resolution-undo: c5ac684b11adaf4e0287144b8d69060bbd70dab23125f5b61f135345802238d2 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 pin-and-keep-every-run — owner, 2026-11-02: pin `https://esm.sh/@supabase/supabase-js@2` to one exact 2.x version in both entrypoints (the version package-lock.json resolves for the app is the natural choice); keep deploying every function on every run, so the deploy.yml job stays ungated.

### DW-356: A device that signs out offline leaves its old token's push_devices row, APNs keeps accepting pushes to that unregistered token with 200 instead of 410, so the sender never deletes it and sends to it on every note.
origin: story-3.13
location: supabase/functions/send-push/handler.ts (410 branch); src/services/pushNotifications.ts (removePushRegistration)
source_spec: `tickets/epic-push-notifications/tickets/story-pushes-arrive-through-apns-on-a-device-and-from-the-hosted-p-plan.md`
severity: low
reason: Story 3.13's device run on 2026-11-01: after two offline sign-outs, the iPhone got a new APNs token on each sign-in, and the fixture account kept both old rows. For about 30 minutes, APNs answered 200 to every push for them, never 410, while the phone showed nothing for them, so nothing leaked on screen. Each stale row costs one APNs request per note, and any further rows a reinstall leaves (DW-353) add to that. A row deleted only on a 410 may never be deleted. Settle it with a decision: prune a registration not re-registered within some age (registration bumps `updated_at` on every signed-in start), or have the client remove its previous token's row on the next online sign-in (it would need to keep that token across sign-out). Whether APNs ever answers 410 for these tokens is unverified; re-read the fixture rows' send results after a day.
status: done 2026-11-02
archived: 2026-11-26
resolution: merged into DW-353 (one stale push_devices problem with three causes: reinstall, offline sign-out, a session ended elsewhere); the owner chose one fix for all three there.

### DW-357: `src/types/database.types.ts` is not what AGENTS.md's regeneration command writes: since story 3.1 each regeneration has been reformatted to the file's style with the CLI's `ComputedFields: never` lines dropped, so the documented command now rewrites the whole file.
origin: review story-3.4
location: src/types/database.types.ts; AGENTS.md (Policy, the regeneration command)
source_spec: `tickets/epic-push-notifications/tickets/story-moods-photos-pokes-and-kisses-push-plan.md`
severity: low
reason: On 2026-10-31 with CLI 2.122, `supabase gen types typescript --local | grep -v '^Connecting to'` differed from the committed file by 1268 diff lines, both at the story's baseline (74897fd9) and after it. Story 3.4's diff to the file is only the `push_requests` columns and relationships, matching the migration. Stories 3.1, 3.2 and 3.4 all reformatted the output by hand, against "never hand-edit" and the Prettier rule against reformatting untouched code, because the raw output would rewrite the whole file. Settle it with a decision: commit the raw output once, as its own commit, and keep it raw from then on; or document the formatting step in AGENTS.md beside the command.
status: done 2026-11-01
archived: 2026-11-26
resolution: the CLI prints its types unformatted by design (it says to run oxfmt). `npm run db:types` now formats them with the pinned oxfmt (no semicolons, 80 columns), which reproduces the file's layout; the file was regenerated once with it, restoring the CLI 2.122 `ComputedFields: never` lines. CI's Database Tests job regenerates and fails on any difference, and the CI CLI pins moved to 2.122.0 to match.

### DW-361: A push that arrives while Love Notes is in front can leave its badge showing on a real iPhone, because the second badge clear waits a fixed 1 s that was measured only on the simulator.
origin: review story-3.8
location: src/hooks/useLoveNotesReadMarker.ts (FOREGROUND_BADGE_RECLEAR_MS)
source_spec: `tickets/epic-push-notifications/tickets/story-love-notes-stack-apart-and-the-badge-counts-unread-notes-plan.md`
severity: medium (unverified)
reason: The push plugin's willPresent tells the web view about the push and then returns the badge option, and iOS applies the payload's badge after the first clear. On the iPhone Duo simulator a second `AppBadge.clear()` 1 s later left the badge clear on every run. No device has been checked, and a slower one could apply the badge after the second clear; the badge would then show until Love Notes is next opened or brought to the front. Settle it on the owner's iPhone in story 3.11: with Love Notes in front, a note from the partner must leave the badge clear. If it does not, clear the badge natively (for example in a willPresent wrapper told by the web view that Love Notes is on screen) rather than lengthening the wait.
status: done 2026-11-01
archived: 2026-11-26
resolution: settled on the owner's iPhone in story 3.11: with Love Notes in front, a partner note showed no banner and left no badge, so the 1 s second clear held (story-push-ships-to-the-owner-s-iphone-plan.md, Result).

### DW-363: A picture-only love note sent from the app is refused by love_notes_content_check: the composer clears as if it sent, the note shows as failed, and Retry fails the same way
origin: story-3.10
location: src/components/love-notes/MessageInput.tsx (handleSend); src/stores/slices/notesSlice.ts (sendNote, picture path); supabase/migrations/20251206024345_remote_schema.sql (love_notes_content_check)
source_spec: `tickets/epic-push-notifications/tickets/story-refactor-sweep-plan.md`
severity: medium
reason: Found while settling DW-341. With no text, `handleSend` passes '' as the content beside the picture, and `sendNote` uploads the picture and then inserts '' unchanged. `love_notes_content_check` requires `char_length(content) >= 1`, so the insert fails with 23514. `sendNote` removes the uploaded object, sets `notesError` to `CHECK_CONSTRAINT_MESSAGE` ("Some values are not allowed - check length and format limits"), marks the note failed and returns without throwing, so `handleSend` fires the success vibration and clears the text and the picture as if the note had gone; the message shows only in Love Notes' page banner (`notes-error-banner`). `retryFailedMessage` re-inserts the same '' and fails the same way, so the note can never be sent. A rolled-back insert of '' with an `image_url` on the local stack, run on 2026-11-01, failed the constraint. No E2E or api spec sends a picture-only note through the app: the push spec inserts ' '. That the hosted constraint is the same is UNVERIFIED; read `pg_get_constraintdef` for `love_notes_content_check` read-only to settle it. Fixing it is a behavior change, outside a cleanup sweep, and needs a choice: allow empty content when `image_url` is set (a migration, plus `love_notes_visible` and every reader of `content`), or have the client send a stand-in, which send-push's `hasCaption` would then push as text.
status: done 2026-11-02
archived: 2026-11-26
resolution: moved to the P1 backlog bug `_bmad-output/backlog/bug-a-picture-only-love-note-never-sends.md`, which carries the reproduction and acceptance criteria; the hosted `love_notes_content_check` was read on 2026-11-02 and matches the migration (`char_length(content) >= 1 AND <= 1000`).

### DW-364: sim help and AGENTS.md say center "ends on the Home Screen, except that a folded-landscape start gets its front app back", which misses a landscape start on a phone with no pose and a front step that found no app.
origin: spec-deferred 608c912c1e07
location: scripts/sim-driver/sim (help, center line; cmd_center; center_restore); AGENTS.md (Maintained by hand, sim-driver paragraph)
source_spec: `tickets/epic-push-notifications/tickets/story-refactor-sweep-plan.md`
severity: low
reason: cmd_center asks for the front app whenever `$CENTER_POSE != unfolded && $CENTER_ORIENT != portrait`, which includes an empty pose (a phone with no pose, such as an iPhone 17). center_restore relaunches only when CENTER_FRONT is set and not `none`, so when `notify front` fails nothing is relaunched; center only says the folded landscape may not come back. Found by story 3.10's review. The fix edits AGENTS.md, so it is deferred: reword both to "a landscape start that is not unfolded gets back the shell, the host app, Settings or Safari when the front step found one".
status: done 2026-11-02
archived: 2026-11-26
resolution: `sim help` (center) and AGENTS.md's sim-driver paragraph now say a landscape start that is not unfolded (a folded Duo, or a phone with no pose) comes back only when the shell, the host app, Settings or Safari was in front, and that such a start gets that app back; behaviour unchanged.

### DW-365: `scripts/sim-driver/pending.py` checks no record-level schema marker, so an iOS release that keeps the pending archive's key names but changes their meaning would decode without error
origin: story-4.7
location: scripts/sim-driver/pending.py (pending, trigger_of)
source_spec: `tickets/epic-date-reminders/tickets/story-the-simulator-driver-lists-an-app-s-scheduled-reminders-plan.md`
severity: medium (unverified)
reason: Found by story 4.7's review. Each record in the fixture `PendingNotifications.plist` carries about 60 keys, `SchemaVersion` 11 and `TriggerRepeatInterval` 0 among them, but the mapper reads only the identifier, text, thread and trigger keys and fails loudly only when one of those is missing or holds an unknown shape. Whether an iOS release changes a key's meaning while keeping its name is UNVERIFIED. To settle it, decode a pending archive from a later simulator runtime (`python3 -I scripts/sim-driver/pending.py --raw FILE`) and compare it with the fixture. If it is real, the fix is to require the measured `SchemaVersion` and `TriggerRepeatInterval` 0.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sim-pending-schema-markers
resolution-undo: 29c914fde9708340ccb345f20f477c926e50327447685d7ef04c2cee1d2d3ad4 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 Require the markers now — In scripts/sim-driver/pending.py, require each record's SchemaVersion to equal the measured 11 and TriggerRepeatInterval to be 0, failing loudly (exit 1 with the record's identifier and the found value) otherwise, matching the decoder's existing fail-loudly rule; extend scripts/sim-driver/test-pending.zsh with fixtures for a changed SchemaVersion and a non-zero TriggerRepeatInterval.

### DW-366: AGENTS.md's sentence on `sim schedule`/`sim unschedule` omits two side effects: both launch the host app and bring it to the front, and `sim permission reset --host` uninstalls the host and so wipes its pending requests
origin: story-4.7
location: AGENTS.md (Maintained by hand, sim-driver paragraph); scripts/sim-driver/sim (host_apply, cmd_permission)
source_spec: `tickets/epic-date-reminders/tickets/story-the-simulator-driver-lists-an-app-s-scheduled-reminders-plan.md`
severity: low
reason: Found by story 4.7's review. `host_apply` runs `xcrun simctl launch --terminate-running-process` on the host, which leaves the host in front where a check may expect the shell, and `permission reset` runs `simctl uninstall`. Both appear in `sim help`, not in AGENTS.md. The fix edits AGENTS.md, so it is deferred: add both to the sim-driver paragraph.
status: done 2026-11-01
archived: 2026-11-26
resolution: story 4.4: AGENTS.md's sim-driver paragraph now says `schedule` and `unschedule` launch the host, leaving it in front of the shell, and that `sim permission reset --host` uninstalls the host and wipes its pending requests.

### DW-369: The AGENTS.md sentence on `sim schedule` does not say the host needs `sim permission allow --host` first, so a later story's first schedule exits 1 and has to be rerun.
origin: spec-deferred e0029a1bba77
location: AGENTS.md (Maintained by hand, sim-driver paragraph)
source_spec: `tickets/epic-date-reminders/tickets/story-the-simulator-driver-lists-an-app-s-scheduled-reminders-plan.md`
severity: low
reason: host_apply dies with "the host has no notification permission: run sim permission allow --host" when the host's result file reads "not authorized", and `sim help` says so, but AGENTS.md's sim-driver paragraph does not. The fix edits AGENTS.md, so it is deferred.
status: done 2026-11-01
archived: 2026-11-26
resolution: story 4.4: AGENTS.md's sim-driver paragraph now says `schedule` needs `sim permission allow --host` first.

### DW-370: On a first sign-in the launch plan can find notification permission not yet granted, and nothing re-plans once the person taps Allow until the next launch.
origin: spec-deferred ec751e5258fa
location: src/App.tsx:418-424, src/services/dateReminders.ts scheduleDateReminders
source_spec: `tickets/epic-date-reminders/tickets/story-the-planner-schedules-every-date-s-day-before-and-on-the-day-plan.md`
severity: low
reason: dateReminders.ts schedules only when checkPermissions().display is 'granted' and never prompts; story 3.1's alert is often still up when refreshLocalCopies() resolves on the first signed-in start. Story 4.6 owns the re-plan triggers (foreground, sign-in, date change). Whether its foreground trigger fires when the system permission alert closes is unverified; story 4.6 should check a re-plan after the first-sign-in permission answer.
status: done 2026-11-01
archived: 2026-11-26
resolution: story 4.6: App's push effect re-plans the date reminders, with the start's captured identity, when `startPushRegistration()` resolves 'registering' (the permission is granted), covered by `tests/unit/App.localCopyRefresh.test.tsx`.

### DW-371: The `sim help` text and the AGENTS.md sim-driver sentence say `sim dates kinds|many` replace only the seeded events, but they first clear both people's anniversaries, the pair's couple_settings row
origin: spec-deferred 356b1422e4d3
location: scripts/sim-driver/sim:67-75, AGENTS.md (sim-driver paragraph)
source_spec: `tickets/epic-date-reminders/tickets/story-the-planner-schedules-every-date-s-day-before-and-on-the-day-plan.md`
severity: low
reason: scripts/sim-driver/sim:71-72 reads "kinds and many first remove the seeded events"; AGENTS.md's sim-driver paragraph reads "replacing the seeded events"; scripts/sim-driver/dates.ts runs clearDates before kinds and many, as its own header states. The fix edits AGENTS.md, an agent-context file.
status: done 2026-11-01
archived: 2026-11-26
resolution: story 4.4: `sim help` and AGENTS.md now say `kinds` and `many` first do what `clear` does (both people's events and anniversaries, the pair's couple settings, both birthdays), and that their event and birthday writes send the other person date-change pushes (story 4.1's residual risk).

### DW-372: `sim pending` can report "nothing has been scheduled since ... installed" (and []) while requests are pending, because the simulator writes PendingNotifications.plist some time after `schedule`
origin: spec-deferred 533ac45bf375
location: scripts/sim-driver/sim cmd_pending
source_spec: `tickets/epic-date-reminders/tickets/story-the-planner-schedules-every-date-s-day-before-and-on-the-day-plan.md`
severity: low
reason: Found during this pass's simulator verification, not by a review lens. After the first sign-in and a network-off relaunch, `sim pending` 15 s after launch said the plist did not exist; the next launch's console showed LocalNotifications.getPending returning 11 pending requests. Later launches rewrote the plist within 25 s. A check that reads the list right after the first schedule on a fresh install can see a false empty list. Story 7's reader (scripts/sim-driver) could wait for the plist's mtime to pass the launch, as the previous pass did by hand.
status: done 2026-11-01
archived: 2026-11-26
resolution: story 4.4: documented, behaviour kept. `sim help`, pending.py's missing-file note and AGENTS.md say iOS writes PendingNotifications.plist some time after a schedule, after a fresh install's first one sometimes not until the app's next launch, so an empty or stale list read right after one is not proof (the earlier "up to about 25 s" bound was dropped by DW-382). A wait would need the schedule's time, which `sim pending` does not know.

### DW-373: A re-plan cancels only the ids `getPending` reports, so if a follow-up re-plan's `getPending` misses requests the previous run just scheduled, ids above the new N stay pending.
origin: spec-deferred 4cdc45753d6d
location: src/services/dateReminders.ts scheduleDateReminders
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-re-plan-on-every-change-stop-at-sign-out-stack-wit-plan.md`
severity: medium
reason: Quick review finding, verdict maybe-false. The plugin's `schedule` calls `center.add` and resolves without waiting for its completion (LocalNotificationsPlugin.swift:211-227), and this story makes back-to-back re-plans routine (single-flight follow-up, copy-write bursts). Whether a `getPendingNotificationRequests` issued right after can miss an `add` still in flight is undocumented. On the simulator in this pass, a delete took the list from 12 to 10 and both stale ids were cancelled, but a single run does not settle the race. To settle it, schedule N and then immediately run getPending in a loop on a device or simulator and check whether it ever lists fewer than N. The fix, if needed, is the sign-out cancel's id union (1..64 plus pending) in scheduleDateReminders' cancel step. (declared severity: medium (unverified))
status: done 2026-11-01
archived: 2026-11-26
resolution: `scheduleDateReminders` now cancels the same id union as `cancelDateReminders` (ids 1..64 plus every pending id, through `reminderIdsToCancel`), so a re-plan, and the story 4.3 Settings switch turned off, also cancels a fresh schedule the pending list has not caught up with. Whether iOS's `getPending` can lag an `add` stays unmeasured; the re-plan no longer depends on the pending list, though like the sign-out cancel it still assumes iOS applies a removal after an `add` already in flight (unverified).

### DW-374: `src/types/database.types.ts` gets each new table's block inserted in the committed file's style, because `supabase gen types typescript --local` on CLI 2.122.0 no longer reproduces the committed
origin: spec-deferred 8482db9d6aac
location: src/types/database.types.ts, AGENTS.md (Policy, database.types.ts)
source_spec: `tickets/epic-date-reminders/tickets/story-dates-marked-for-the-countdown-remind-a-month-and-a-week-bef-plan.md`
severity: low
reason: Quick review finding. On CLI 2.122.0 the command prints unformatted output, 621 lines against the committed 977, with `ComputedFields: never` in all 22 tables. A whole-file regeneration would rewrite every table's lines. Story 3.8 (b430cde6) and this story both inserted only their own table's block, which matches the generator's Row/Insert/Update shape. Settling it is a decision for the owner: either commit one full regeneration on the current CLI and run Prettier on that generated file, or amend the AGENTS.md rule. The rule edit touches an agent-context file.
status: done 2026-11-02
archived: 2026-11-26
resolution: duplicate of DW-357, fixed by 9717aa5d (`npm run db:types` formats with the pinned oxfmt and CI checks the committed file) and 5cc03752 (the missing ComputedFields line); story 4.3 then regenerated on the pinned CLI and changed only its own lines, and the types check passes on main.

### DW-375: The iOS simulator ignores a host clock jump until it is rebooted, and the sim driver has no step for it, so a check that moves the Mac clock to make a reminder fire sees nothing fire.
origin: story 4.8 simulator checks, 2026-11-01
location: scripts/sim-driver/sim
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
reason: Observed in story 4.8's first pass: with the Mac clock set to 11-02 08:58:30 by `sudo /bin/date`, the 8 reminders due at 09:00 stayed pending; after a simulator reboot at 08:57 all 8 fired at 09:00. Every firing check in that story rebooted the simulator by hand after each clock jump. A `sim` command that reboots the simulator (or sets the clock and reboots) would make the step repeatable. The device check in story 5 is unaffected.
status: done 2026-11-02
archived: 2026-11-26
resolution: `sim reboot` shuts the simulator down and boots it again (`simctl shutdown`, then `simctl bootstatus -b`), returning once it has booted; run it after each `sudo /bin/date` (plan-dw-375-376-sim-reboot-and-watch.md).

### DW-376: A date reminder firing while the shell is in the foreground was never observed; the plugin's default `willPresent` should show a banner, but no check confirms it.
origin: story 4.8 simulator checks, 2026-11-01
location: src/services/dateReminders.ts, @capacitor/local-notifications (willPresent presentation options)
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
reason: In every story 4.8 firing run the shell was backgrounded or terminated at 9:00, so only background delivery, the stacking in the one My Love group and the tap to Home were seen. Whether a reminder due while the shell is in front shows a banner (the plugin's default presentation) is unverified. A check needs the shell in front across 9:00, after the simulator reboot DW-375 describes: set the clock, `sim reboot`, `sim launch`, then `sim watch --front --for 180` started by 8:58, since the runner takes 6-12 s to start and first waits up to 20 s for any earlier banner to clear. `sim banner FILE --front` does not fit, because it pushes FILE and watches only 20 s.
status: done 2026-11-02
archived: 2026-11-26
resolution: observed on the iPhone Duo simulator 2026-11-02, after DW-390 shipped: with the shell (built from main at 646facdf) in front and the Mac clock set to 2026-11-04 08:55 followed by `sim reboot`, `sim watch --front` saw the banner at 09:00:02 ("MY LOVE, now, Tomorrow: Lake weekend"). The plugin's default presentation shows the banner in front. The sound was not heard: the simulator's audio is not checked.
decision: 2026-11-02 observe-with-sound — owner, 2026-11-02: keep the plugin's banner when the shell is in front, and give reminders a sound (DW-390); check both together in one device or simulator run after DW-390 ships and the shell is reinstalled. Outside the loop: the run moves the Mac clock with sudo.

### DW-377: An offline sign-out leaves the account's refresh token valid on the server indefinitely, because nothing revokes it once the device is back online and no session timebox is set.
origin: story 4.8 thorough review, 2026-11-01
location: src/api/auth/actionService.ts (signOut, retryable fallback); supabase/config.toml ([auth.sessions] commented out)
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
reason: The owner chose a device-only sign-out when the server is unreachable (story 4.8 decisions). The device deletes its stored session, so the token is gone from that phone; the server session stays usable by anyone who already holds the refresh token. Settling it means either a revoke of the previous refresh token at the next online start (the token would have to be kept somewhere after sign-out) or an `[auth.sessions]` timebox/inactivity timeout in the hosted project; the hosted setting is unverified.
status: done 2026-11-02
archived: 2026-11-26
resolution: accepted by the owner: the hosted project offers no session timebox or inactivity timeout on its plan (Auth settings show only access-token expiry 3600 s, refresh-token reuse interval 10 s and compromised-token detection on), and "Sign out of all devices" (d47ea7c5) revokes an orphaned session from any signed-in device.
decision: 2026-11-02 accept-and-close — owner, 2026-11-02; keeping the old refresh token after sign-out to revoke it later was rejected, because it leaves a credential on a shared device.

### DW-378: While the app runs on a stored session the SDK cannot use, Realtime channels may join with the publishable key and stay muted after the token renews.
origin: story 4.8 thorough review, 2026-11-01
location: src/api/interactionService.ts and src/stores/slices/interactionsSlice.ts (partner check after renewal, about :451-520); src/hooks/usePartnerMood.ts:89-96 (error never cleared); src/api/supabaseClient.ts (guard covers HTTP fetch only)
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
reason: The session guard wraps global.fetch, which the Realtime WebSocket never uses, so with a null INITIAL_SESSION channels join as anon until TOKEN_REFRESHED calls realtime.setAuth. 2026-11-02 triage: supabase-js re-sends the new token to joined channels and rejoins refused private ones, and a local-stack probe saw both the private mood channel and the interactions postgres_changes recover about 5 s after the token arrived. Mood (3f551b1b) and love notes (b64ceb38, ccf6ab2d) were since fixed. Two gaps remain, from reading the code: (1) pokes and kisses: the partner check stays empty after renewal because no second SUBSCRIBED fires, so live interactions are dropped as from no partner (interactionsSlice.ts:451-520); (2) usePartnerMood sets "Real-time connection lost. Refresh to reconnect." on CHANNEL_ERROR and never clears it on a later SUBSCRIBED, so the card stays on its error after delivery recovers. Fix both, with a local-stack E2E that blocks the token endpoint, lets the token renew, and sees a partner mood, note and poke arrive live.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-realtime-recovery-after-renewal
resolution-undo: db00046158db0bae449549e28442c6371d4363a2028fc0fa225a0e94cabb8016 2026-11-02 7374617475733a206f70656e

### DW-379: AGENTS.md does not yet state the session rules story 4.8 introduced.
origin: story 4.8 thorough review, 2026-11-01
location: AGENTS.md (Known pitfalls)
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
reason: Three rules a later agent needs are only in code comments: only an empty SDK session store means signed out (`readStoredSession`, `src/api/authStorage.ts`); `getSession` can return a stored session whose access token has expired while the server is unreachable, so code that sends `session.access_token` itself must expect a 401; and the session guard fails a data request with a synthetic `TypeError('Failed to fetch')` even when the network is up (the SDK's 60 s refresh cooldown, or GoTrue down). The edit touches an agent-context file, so it is deferred.
status: done 2026-11-01
archived: 2026-11-26
resolution: story 4.4: the three session rules are a Maintained-by-hand bullet in AGENTS.md (outside the generated block, so a context refresh keeps them).

### DW-380: A countdown mark on the partner's birthday is keyed `partner-birthday`, not by the partner, so after an unlink and a link to someone else it marks the new partner's birthday.
origin: story 4.2 residual risk, carried in by story 4.4, 2026-11-01
location: src/services/dateReminders.ts (MARK_KEYS); the countdown marks table and its local copy (story 4.2)
source_spec: `tickets/epic-date-reminders/tickets/story-dates-marked-for-the-countdown-remind-a-month-and-a-week-bef-plan.md`
severity: low
reason: Story 4.2 keys the fixed dates `relationship-start`, `wedding`, `own-birthday` and `partner-birthday`, so a mark outlives the link it was made under; the same holds for `relationship-start` and `wedding`, which are the couple settings of whichever pair the person is in. Whether a mark should carry over to a new partner is an owner decision; a fix would key the partner-scoped marks by the partner's id (or clear them in `accept_partner_request`) and needs a migration. Recorded only in the plan's residual risks until now.
status: done 2026-11-02
archived: 2026-11-26
resolution: closed as unreachable: the app has no unlink, and accept_partner_request refuses when either person already has a partner, so a role-keyed mark (partner-birthday, and equally relationship-start and wedding, retro finding L13) can never meet a second partner; reopen if an unlink is ever built.
decision: 2026-11-02 close-unreachable — owner, 2026-11-02; covers retro L13 too.

### DW-381: Offline, or after a failed read, Settings shows the "Date reminders" switch on (disabled) while the saved copy says off, because nothing seeds the store's push preferences from the `push-preferences` local copy.
origin: story 4.3 review (rejected there under its unchanged-load-behaviour rule), carried in by story 4.4, 2026-11-01
location: src/components/Settings/CountdownMarks.tsx (the switch's `?? true` default; PushSettings.tsx's six rows the same); src/stores/slices/settingsSlice.ts `loadPushPreferences`
source_spec: `tickets/epic-date-reminders/tickets/story-a-settings-switch-turns-date-reminders-off-plan.md`
severity: low
reason: `loadPushPreferences` returns early offline and the row renders `?? true`, the same as story 3.7's six push rows. Planning is unaffected, because the re-plan reads the copy, so no reminder is scheduled; only the switch's shown state is wrong. A fix seeds the store from the copy before the online read, for all seven rows, which is a load-behaviour change and not cleanup.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-push-preferences-saved-copy
resolution-undo: 56a0a8b609c0d775e125b17c47bb18a344e21e1a0204ed542d96495a1d8e50d6 2026-11-02 7374617475733a206f70656e

### DW-382: The docs this sweep added for DW-372 say iOS writes PendingNotifications.plist "up to about 25 s after a schedule", but no measurement bounds the lag on a fresh install's first schedule.
origin: spec-deferred 8a19bda4005c
location: AGENTS.md (Maintained by hand, sim-driver paragraph); scripts/sim-driver/sim (help, pending); scripts/sim-driver/pending.py (missing-file comment); _bmad-output/initiative-my-love/deferred-work.md
source_spec: `tickets/epic-date-reminders/tickets/story-refactor-sweep-plan.md`
severity: low
reason: DW-372 and story 4.1's plan record the only measurements: on the first schedule after a fresh install the plist still did not exist 15 s after launch and appeared only by the next launch; "within 25 s" was seen on later launches, timed from launch, not from the schedule. So a later agent can wait 25 s and still read a false empty list. Found by story 4.4's quick review. The fix rewords `sim help` (pending), the comment in scripts/sim-driver/pending.py, AGENTS.md's sim-driver paragraph and DW-372's resolution to drop the bound: "iOS writes the file some time after a schedule, on a first install sometimes not until the next launch, so an empty or stale list right after one is not proof". It edits AGENTS.md, so it is deferred. 2026-11-02 triage: rewording DW-372's resolution line is an orchestrator edit, so do it in the same interactive docs commit as the AGENTS.md change, not in a loop session.
status: done 2026-11-02
archived: 2026-11-26
resolution: `sim help` (pending), pending.py's missing-file note, AGENTS.md's sim-driver paragraph and DW-372's resolution drop the 25 s bound: iOS writes the file some time after a schedule, after a fresh install's first one sometimes not until the app's next launch.

### DW-383: A device clock far ahead of real time, online, makes supabase-js refresh the session in a loop until GoTrue answers 429, and the SDK then signs the device out.
origin: spec-deferred story-4-5-ship
location: src/api/auth/sessionService.ts; node_modules/@supabase/auth-js (GoTrueClient `_callRefreshToken`)
source_spec: `tickets/epic-date-reminders/tickets/story-date-reminders-ship-to-the-owner-s-iphone-plan.md`
severity: low
reason: Seen on the owner's iPhone on 2026-11-02 against production: with the clock five days ahead and Wi-Fi still on, every token the server issued already looked expired to the device, so it refreshed about 30 times in 3 s (06:11:49-52 UTC, all 200), then GoTrue answered 429 `over_request_rate_limit`. A 429 is not an `AuthRetryableFetchError`, and with the access token expired by the device's clock `_callRefreshToken` calls `_removeSession()`, which emits SIGNED_OUT. Only a wrong device clock reaches it, and iOS sets the clock itself unless the person turns that off. Settle it with a decision: accept it, or treat a 429 refresh like an unreachable server (keep the stored session) in the app's auth layer.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-session-device-relative-expiry
resolution-undo: ce31c7258ea1b5ae305ceb0e442d53638df4b42816fb54983de29c8dfd29184f 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 fix-device-relative-expiry — owner, 2026-11-02 (well-built clients tolerate a wrong device clock): in the app's session-guarded fetch wrapper (supabaseClient.ts createSessionGuardedFetch), strip expires_at from GoTrue token responses so auth-js computes expiry from expires_in on the device's own clock (@supabase/auth-js 2.118.0 lib/fetch.js:140); the server still checks expiry with its own clock. Unit-test a token response with expires_at days in the past and a clock days ahead; no refresh loop and no SIGNED_OUT.

### DW-384: A session that ends without the app's Sign out (a refresh the SDK gives up on, or a sign-out of all devices from elsewhere) leaves the device's push_devices row on the account.
origin: spec-deferred story-4-5-ship
location: src/services/pushNotifications.ts (removePushRegistration); src/api/auth/actionService.ts (signOut)
source_spec: `tickets/epic-date-reminders/tickets/story-date-reminders-ship-to-the-owner-s-iphone-plan.md`
severity: low
reason: Only the app's own Sign out calls `removePushRegistration()` while the session still exists. On 2026-11-02 two Claude Bot rows were left on production by sessions that ended otherwise (the DW-383 sign-out, and a global sign-out from the simulator); story 4.5's cleanup deleted them. The rows keep pushing to a device that is signed out of the account until APNs answers 410. Related to DW-353 (a reinstall's old row). Settle it with DW-353's decision on who removes a device's stale rows.
status: done 2026-11-02
archived: 2026-11-26
resolution: merged into DW-353 (one stale push_devices problem with three causes); the owner chose one fix for all three there.

### DW-385: AGENTS.md's sim-driver paragraph does not name `sim reboot` or `sim watch`.
origin: plan-dw-375-376-sim-reboot-and-watch review, 2026-11-02
location: AGENTS.md (Maintained by hand, the sim-driver paragraph)
source_spec: `plan-dw-375-376-sim-reboot-and-watch.md`
severity: low
reason: The paragraph lists the driver's notification commands and names `banner FILE --front` for watching while the shell is in front, which covers a push only. It does not say that a Mac clock jump needs `sim reboot` before a scheduled notification fires, or that `sim watch [--front] [--for SECONDS]` watches for a banner with nothing pushed. `sim help` lists both. The edit touches an agent-context file, so it is deferred. 2026-11-02: the same paragraph's `sim dates` sentence must also say that clear removes both people's countdown marks and resets the date-reminders switch once DW-397 lands.
status: done 2026-11-02
archived: 2026-11-26
resolution: AGENTS.md's sim-driver paragraph now names `sim watch [--front] [--for SECONDS]` (a banner with nothing pushed) and `sim reboot` (needed after each `sudo /bin/date` before a scheduled notification fires), and its `sim dates` sentence says clear also deletes both people's countdown marks and turns both people's date reminders back on.

### DW-386: "Sign out of all devices" reports success when only this device was signed out.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L1, 2026-11-02
location: src/api/auth/actionService.ts:99-109 (signOut, retryable fallback); src/components/Settings/Settings.tsx:548
severity: medium
reason: Settings refuses the row only when isOnline() is false. With the browser online but the auth server unreachable, signOut({ everywhere: true }) turns the AuthRetryableFetchError into error = null, or falls back to a local sign-out, and Settings reports success although the other devices stay signed in. The only test of { everywhere: true } uses error: null. It is in d47ea7c5, pushed without review.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sign-out-everywhere
resolution-undo: 051accdf846088fbef5b51bd6f3357876d3a16d827d043cb8100d2787d2fb8df 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 report-partial — owner, 2026-11-02: when the global sign-out meets a retryable error, sign this device out as now but tell the person the other devices could not be signed out and to try again online; add a test with a retryable error on { everywhere: true }. Fits one bundle with DW-353 and DW-387.

### DW-387: "Sign out of all devices" acts on one tap, with no confirmation.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L16, 2026-11-02
location: src/components/Settings/Settings.tsx (the row, d47ea7c5)
severity: low
reason: The row sits directly under Sign out, so one wrong tap signs the account out on every phone, simulator and browser.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sign-out-everywhere
resolution-undo: 051accdf846088fbef5b51bd6f3357876d3a16d827d043cb8100d2787d2fb8df 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 confirm-first — owner, 2026-11-02: a confirmation dialog, "Sign out on every device? You'll need to sign in again on each one.", with Cancel and Sign out everywhere.

### DW-388: App.tsx's auth-check comment says a present session means the callback outcome is null, which is false for an implicit-grant error redirect.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L17, verified 2026-11-02
location: src/App.tsx:262-266; src/api/supabaseClient.ts:200-206 (getAuthCallbackOutcome)
severity: low
reason: getAuthCallbackOutcome returns 'provider-error' or 'cancelled' for an AuthImplicitGrantRedirectError before it reads the session, so a signed-in person landing on an error redirect gets a notice, contrary to the comment. Decide while fixing whether a signed-in person should see that notice (getAuthCallbackOutcome already returns null for a code callback with a session); then make the code and the comment agree, with a unit test.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-auth-callback-comment
resolution-undo: e6ab390a78d48124a9fdc780e475154c434db77610befa807d870188423dccbc 2026-11-02 7374617475733a206f70656e

### DW-389: A device that is only resumed keeps planning date reminders from stale copies: a mark, switch or partner birthday changed elsewhere arrives only after a full restart or reconnect.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A6/L3, 2026-11-02
location: src/services/dateRemindersAtLaunch.ts:179-182 (visibilitychange re-plan); src/App.tsx:434 and :500 (copy refreshes); src/hooks/useRealtimeMessages.ts:711 (only TOKEN_REFRESHED listener)
severity: medium
reason: The epic defines open as every launch and every return to the foreground, but story 4.6's frozen intent says no server refresh on foreground, so visibilitychange re-plans from unchanged copies; copies refresh only on a signed-in start, on online, and when a view loads, and nothing refreshes after TOKEN_REFRESHED. So the partner changing their birthday, or the person marking a date on another device, reaches a resumed phone only at its next cold start.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-date-reminders-replan-timing
resolution-undo: bef106d32d6d3e89afddaca578b91d4c6b34a9a99e40b6aa110e3f7db7e29975 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 refresh-on-foreground — owner, 2026-11-02 (supersedes story 4.6's "no server refresh on foreground" for this purpose): on a return to the foreground while online, and after TOKEN_REFRESHED, refresh the seven date-reminder copies (throttled to at most once every few minutes) and then re-plan; offline it keeps planning from the saved copies.

### DW-390: Date reminders fire with no sound.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L2, 2026-11-02
location: src/services/dateReminders.ts (scheduleDateReminders); capacitor.config.ts (LocalNotifications); node_modules/@capacitor/local-notifications ios LocalNotificationsPlugin.swift:472-473, LocalNotificationsHandler.swift:35
severity: medium (unverified)
reason: scheduleDateReminders passes no sound, and the plugin sets content.sound only for a non-empty string, so reminders are most likely silent; story 4.5's device run did not record sound. In front, reminders use the plugin's default [.badge, .sound, .banner, .list] while pushes use presentationOptions ['badge'].
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-date-reminders-default-sound
resolution-undo: 4c116e065311b4a915de0daf0a0c2bc8378770ff6ce0121464318a44c7512fe7 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 default-sound-keep-banner — owner, 2026-11-02: reminders play the default notification sound (the plugin's supported way to request it), and a reminder due while the shell is in front keeps showing a banner. Unit-test the scheduled payload; the audible check on a device after a reinstall belongs to DW-376's run, outside the loop.

### DW-391: The love-notes re-arm can get stuck reconnecting when its openChannel rejects.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L4, 2026-11-02
location: src/hooks/useRealtimeMessages.ts:685-701 (rearm)
severity: low
reason: rearm() sets gaveUp = false and reports 'reconnecting' before openChannel; if that rejects, the catch only logs, so every later rearm() sees gaveUp false with a zero retry count and returns, and the feed stays reconnecting with no channel until Love Notes remounts. Fix: in the catch, restore gaveUp = true and report disconnected, with a test for a rejected openChannel. Fits one bundle with DW-378.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-realtime-recovery-after-renewal
resolution-undo: db00046158db0bae449549e28442c6371d4363a2028fc0fa225a0e94cabb8016 2026-11-02 7374617475733a206f70656e

### DW-392: Turning date reminders off cancels nothing while any other saved copy is missing.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A7, 2026-11-02
location: src/services/dateRemindersAtLaunch.ts:96 (planOnce)
severity: low
reason: planOnce returns before anything when any of the seven copies is null, so switching the reminders off while another copy is missing or malformed leaves every pending reminder scheduled, against R6 ("off cancels every scheduled reminder"). Fix: when the push-preferences copy says off, cancel without needing the other copies; unit-test it.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-date-reminders-off-cancels-alone
resolution-undo: ac06a2ca4ec8837963f0ec6925b2f1334207ebbcd80800986a1e27e7948e4d78 2026-11-02 7374617475733a206f70656e

### DW-393: A failed background refresh of the push settings disables an open Settings section.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L5, 2026-11-02
location: src/stores/slices/settingsSlice.ts:1024-1031 (loadPushPreferences catch)
severity: low
reason: Story 4.3 made loadPushPreferences the push-preferences refresher, so it runs on every signed-in start and reconnect; a failed read sets pushPreferences: null and pushPreferencesLoadFailed: true, and an open Settings section then shows its load failure and disables all seven rows although the saved copy is fine. Same function as DW-381: fix together, so a failed read falls back to the saved copy and only a missing copy shows the failure.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-push-preferences-saved-copy
resolution-undo: 56a0a8b609c0d775e125b17c47bb18a344e21e1a0204ed542d96495a1d8e50d6 2026-11-02 7374617475733a206f70656e

### DW-394: PushSettings.test.tsx asserts only that console.error was called.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A5, 2026-11-02
location: src/components/Settings/__tests__/PushSettings.test.tsx:357
severity: low
reason: The bare expect(console.error).toHaveBeenCalled() has passed vacuously twice when a newly mounted native module logged an unrelated error (4.6's local-notifications mock, 4.2's countdown-marks mock). Assert the expected message instead. Fits the DW-381 bundle.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-push-preferences-saved-copy
resolution-undo: 56a0a8b609c0d775e125b17c47bb18a344e21e1a0204ed542d96495a1d8e50d6 2026-11-02 7374617475733a206f70656e

### DW-395: The countdown marks list offers dates that can never schedule a reminder.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A4/L10, 2026-11-02
location: src/components/Settings/CountdownMarks.tsx:75-87; src/services/dateRemindersAtLaunch.ts:79-117 (planOnce); src/services/dateReminders.ts:193-285 (reminderDateEntries, planDateReminders, :263)
severity: low
reason: Two builders of the planner's input diverge: planOnce builds ReminderDates from the saved copies, CountdownMarks from the store, and each kind has its own eligibility rule, so the list offers rows the planner skips (an event tomorrow after 9:00 today, a relationship start dated today or later). Fix: one shared builder and eligibility rule for both, so the list shows only dates that can remind; unit-test the two examples.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-countdown-marks-list-matches-plan
resolution-undo: 96b338e4fac679710e3c04d2e8768cec101b1f4fe642204ed96b1344e5dcdbae 2026-11-02 7374617475733a206f70656e

### DW-396: The date reminders switch says "At 9:00 before each date.", but birthdays and anniversaries also remind on the day.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L11, 2026-11-02
location: src/components/Settings/CountdownMarks.tsx:40 (REMINDERS_HELPER)
severity: low
reason: The helper text describes only the day-before reminder.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-countdown-marks-list-matches-plan
resolution-undo: 96b338e4fac679710e3c04d2e8768cec101b1f4fe642204ed96b1344e5dcdbae 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 reword — owner, 2026-11-02: "At 9:00 the day before, and on the day for birthdays and anniversaries." Update any test that pins the old text.

### DW-397: `sim dates kinds|many|clear` leaves countdown marks and the date-reminders switch behind.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L6, 2026-11-02
location: scripts/sim-driver/dates.ts:53-63 (clearDates); scripts/sim-driver/sim (help, dates)
severity: low
reason: clearDates deletes events, anniversaries, couple_settings and birthdays but not countdown_marks or push_preferences.date_reminders, so leftovers from a 4.2 or 4.3 check change later seeds. Fix: delete both people's countdown_marks and reset date_reminders to true, and update `sim help`. The AGENTS.md sentence is DW-385's, outside the loop.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sim-dates-clear-marks
resolution-undo: bc6330b9d88371af0a1a8d44a6c0475988b2b4ec8826a2b408f3f7723e3dd3c7 2026-11-02 7374617475733a206f70656e

### DW-398: AGENTS.md does not warn that every date-reminder re-plan cancels every pending local notification.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L14, 2026-11-02
location: src/services/dateReminders.ts (reminderIdsToCancel); AGENTS.md (Known pitfalls)
severity: low
reason: reminderIdsToCancel adds every pending id, which is correct today because the shell schedules no other local notification (story 4.1's review), but a future local-notification feature would have its notifications cancelled on every re-plan. Accepted as design; the remedy is a pitfall line telling such a feature to reserve an id range or tag and narrow the cancel. Outside the loop: it edits AGENTS.md.
status: done 2026-11-02
archived: 2026-11-26
resolution: AGENTS.md (Maintained by hand) now warns that every re-plan cancels ids 1 to MAX_SCHEDULED_REMINDERS and every pending local notification, and that a new local-notification feature must reserve an id range or tag and narrow that cancel in the same change. Placed outside the generated block so a context refresh keeps it.

### DW-399: settingsSlice.ts has grown to 1116 lines with six registerLocalCopy kinds.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A2, 2026-11-02
location: src/stores/slices/settingsSlice.ts
severity: low
reason: It grew from 930 lines at 58da06ce as stories 4.2, 4.3 and 4.6 added the countdown-marks and push-preferences copies, readers, refreshers and setters. A split candidate (copy kinds and readers by domain), not broken; a refactor story if ever, not a sweep bundle.
status: done 2026-11-03
archived: 2026-11-26
resolution: story 5.3: settingsSlice.ts split into datesSlice, profileSlice and notificationsSlice; settingsSlice keeps start-up, device settings and onboarding; the anniversaries mirror's residue is DW-426.
decision: 2026-11-02 hold-for-settings-rework — owner, 2026-11-02: not a sweep bundle. Keep it open as an input to the owner's planned Settings page rework, which will decide how the slice splits; a sweep should leave it untouched until that work is planned.

### DW-400: The launch re-plan of date reminders waits for the slowest copy refresher, and the partner lookup has no request timeout.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L9, 2026-11-02
location: src/App.tsx:434; src/stores/slices/settingsSlice.ts:836-837
severity: low (unverified)
reason: The re-plan is chained onto refreshLocalCopies(), so a stalled connection the browser reports as online can hold the launch plan until a foreground return. Plausible from the code, not reproduced. Settle it with a unit test that stalls one refresher and checks when the re-plan runs; if it waits, plan from the saved copies first and re-plan after the refresh.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-date-reminders-replan-timing
resolution-undo: bef106d32d6d3e89afddaca578b91d4c6b34a9a99e40b6aa110e3f7db7e29975 2026-11-02 7374617475733a206f70656e

### DW-401: Date reminders may never fire on a device set to a non-Gregorian calendar.

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L12, 2026-11-02
location: node_modules/@capacitor/local-notifications ios LocalNotificationsPlugin.swift:576-579 (DateComponents with no calendar)
severity: low (unverified)
reason: The plugin builds DateComponents with no calendar, so a device on a Buddhist or Japanese calendar might read year 2026 in that calendar and the reminders never fire. Settle it on a simulator set to another calendar with `sim pending` after a schedule; outside the loop.
status: done 2026-11-02
archived: 2026-11-26
resolution: won't fix -- owner, 2026-11-02: neither the owner's nor the partner's phone uses a non-Gregorian calendar, so the case does not apply. Not checked on a simulator. Reopen if anyone using the app sets their phone to another calendar.

### DW-402: A lost phone keeps its scheduled date reminders after "Sign out of all devices".

origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L8, 2026-11-02
location: src/services/dateReminders.ts (cancel on sign-out)
severity: low
reason: Reminders are local to the phone and are cancelled only by its own JavaScript after it sees the sign-out, so up to 64 stay scheduled on a lost phone.
status: done 2026-11-02
archived: 2026-11-26
resolution: accepted by the owner; recorded so later retros stop re-flagging it.
decision: 2026-11-02 accept-and-close — owner, 2026-11-02: apps do not normally reach a lost phone's local notifications (a silent push is not reliably delivered); the remedy is Find My's Erase iPhone, and DW-353 stops new pushes.

### DW-403: center's restore on a Rotate-Left-only phone and tap(_:)'s coordinate fallback on the inner display have never been observed on a simulator.

origin: split from DW-348 by the 2026-11-02 ledger triage
location: scripts/sim-driver/sim (rotate_to, center_restore); scripts/sim-driver/RunnerUITests/Notify.swift (tap)
severity: medium (unverified)
reason: Needs two runs after DW-348 lands its fallback log line: one center run that taps a shrunk cell at the list's bottom edge on the unfolded Duo (read whether the fallback ran), and one `center --host` started in landscape on an iPhone 17 simulator, comparing `ax state` before and after (the iPhone 17 needs selecting in Device Hub, DW-334). Outside the loop.
status: done 2026-11-02
archived: 2026-11-26
resolution: checked on the simulators 2026-11-02. The restore on a Rotate-Left-only phone first failed: `ax state` says "pose: n/a" on the iPhone 17, so center tried to unfold it and died ("could not unfold"); test-center-exit.zsh's stub printed no pose line and so passed. Fixed at 646facdf (center treats n/a as no pose; the stub prints "pose: n/a" and fails without the fix). After the fix a `center --host` started in landscapeLeft with Settings in front ended in landscapeLeft. The coordinate fallback was never needed: in 10 runs with a stacked group placed 7th to 11th, XCUITest called the stack hittable every time and tapped it directly, so no fallback note was printed. The fallback stays as it is, unobserved.

### DW-404: A failed center's restore skips its "could not restore" report: when die's exit (nested below cmd_center) runs center's EXIT trap, zsh 5.9 ends the trap as soon as a function it calls directly
origin: spec-deferred 9f0d4541ec07
location: scripts/sim-driver/sim (center_restore, die); scripts/sim-driver/test-center-exit.zsh
source_spec: `plan-dw-sim-center-one-screen.md`
severity: low
reason: Reproduced in plain zsh 5.9: with `f() { trap restore EXIT; die; }` and `die() { exit 1; }`, `restore() { inner || print report; print after; exit 7; }` runs inner's whole body, then stops (exit 1, no "report", no "after"); with `exit 1` called in f directly it prints both and exits 7. In sim, center_restore's only direct function call is `rotate_to` (sim:824), so a failed read still turns the device back, but a restore failure on that path is never reported and CENTER_DONE is never set. In test-center-exit.zsh ax, xcrun and sleep are stub functions, so a failed read's restore stops at its first stubbed call; a phone read-fails case starting in landscape ended in portrait for that reason and was left out. Fix: call rotate_to in a subshell, `( rotate_to $CENTER_ORIENT )`, and make the stubbed restore checkable.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-sim-center-restore-subshell
resolution-undo: 52a3cbe47b39286c8cb6953e0f685f3409c738a1713e9c550f0323a99e5e80c8 2026-11-02 7374617475733a206f70656e

### DW-405: center's one-screen check (no stacked cell left, and neither a drag nor a swipe down the list moves a cell) has not been run on a simulator.
origin: spec-deferred f1809e113bbf
location: scripts/sim-driver/RunnerUITests/Notify.swift (center)
source_spec: `plan-dw-sim-center-one-screen.md`
severity: low
reason: The drag-then-swipe sequence is the one every passing 8-group run ended on, and those runs printed no extra stacked-cell group, so neither check should fire at 8 groups; a run with 8 groups (exit 0) and one with more than fit (exit 1 with the message) would prove it. Needs the Duo simulator, like DW-403.
status: done 2026-11-02
archived: 2026-11-26
resolution: run on the iPhone Duo simulator 2026-11-02, after two faults the first runs found were fixed at 646facdf (displayInUse() read SpringBoard's windows one query at a time and failed on a vanished index right after a burst of pushes; a fresh Notification Center at times opened with the new notifications in the bottom pile, so center read too few). Then: 7 groups with one stack of 2 exit 0 twice (the stack counted 2); 8 single groups exit 0; 14 groups exit 1 with "a drag down the list moved it (13 cells before, 14 after)". The Duo was put back folded and in portrait each time. The check counts every app's cells, not only the app's: DW-414.

### DW-406: After "Sign out everywhere", another device whose access token has not yet expired can re-register its push_devices row, so a lost phone opened within about an hour keeps receiving pushes until an
origin: spec-deferred 15f1bfb60d36
location: supabase/migrations/20261031000000_push_devices.sql (register_push_device); src/api/auth/actionService.ts (signOut, everywhere)
source_spec: `plan-dw-sign-out-everywhere.md`
severity: medium
reason: Global sign-out revokes refresh tokens, but access tokens stay valid until they expire (supabase/config.toml jwt_expiry = 3600). register_push_device checks only auth.uid() (20261031000000_push_devices.sql), and App.tsx re-registers on every signed-in start with permission. The same happens if a registration lands in the up-to-3 s gap between unregister_all_push_devices() and the global sign-out. Pre-existing: register_push_device never checked whether the caller's session was revoked. Settling it needs a server-side check that the JWT's session_id still exists in auth.sessions, or an owner decision to accept the window.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-push-register-session-check
resolution-undo: 0a5864b1b6284bf808388361b35ec0695f3ddb78b43e86ad46388a30fc0f93fb 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 server-session-check — owner, 2026-11-02: register_push_device refuses a caller whose JWT session_id no longer exists in auth.sessions, so a device signed out by "Sign out of all devices" cannot re-register while its access token is still valid; this also covers a registration landing between unregister_all_push_devices() and the global sign-out. Keep jwt_expiry as is. Scope is push registration only: a still-valid access token reading app data until it expires is accepted.

### DW-407: DW-352's native removal is unverified on a shell: no simulator check yet shows sign-out emptying Notification Center of delivered pushes and date reminders.
origin: spec-deferred e63b7bcda168
location: src/services/pushNotifications.ts (stopDevicePushes)
source_spec: `plan-dw-sign-out-clears-notifications.md`
severity: low
reason: The intent names a simulator check of the shell as a follow-up outside the loop. Unit tests mock the plugin, so they cannot show that `Capacitor.isPluginAvailable('LocalNotifications')` is true in the installed shell or that the plugin's iOS method (`UNUserNotificationCenter.removeAllDeliveredNotifications()`, LocalNotificationsPlugin.swift:879-888) removes delivered APNs pushes there. Settle it with `scripts/sim-driver/sim`: push a love note and let a date reminder fire, sign out, then `sim center` shows no group for the app.
status: done 2026-11-02
archived: 2026-11-26
resolution: observed on the iPhone Duo simulator 2026-11-02 with the shell built from main at 646facdf, signed in as Casey: a pushed love note showed as a banner, `sim center` then read {"groups":[{"count":1,"text":"Jessie, New love note"}]}; after `sim signout`, `sim center` read {"groups":[]} and `sim badge` none. A date reminder delivered at 09:00 in the DW-376 run was also gone after sign-out, but only the after-read covers it (the before-read was blocked by another app's notifications, DW-414).

### DW-408: An account switch without a sign-out (in place, or a fresh sign-in whose owner marker names another account) leaves the outgoing account's delivered notifications in Notification Center.
origin: spec-deferred ff783ef05e40
location: src/stores/slices/authSlice.ts:331-336, 456-459
source_spec: `plan-dw-sign-out-clears-notifications.md`
severity: low
reason: `discardAccountState` calls `stopPushesForSignOut()` only when `identity.userId === null` (src/stores/slices/authSlice.ts:336), and the fresh-sign-in leftover path calls `deleteAccountData(leftover)` alone (authSlice.ts:457-459). `deleteAccountData` cancels pending date reminders but does not remove delivered ones, so delivered pushes and reminders stay for the incoming account on those paths. This predates DW-352, and the owner's decision covers sign-out only. Reachability is unverified: a device normally goes through signed out, which now runs the removal. The fix would be a removal call on those paths (not the APNs unregister, which would race `startPushRegistration`), plus a decision that a switch should empty Notification Center too.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-account-switch-clears-delivered
resolution-undo: 92e0c22e3cba748ed6298bc6f8c758ca82890213e08ffd6f0f26614b21af443f 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 switch-clears-too — owner, 2026-11-02: any account switch empties the app's delivered notifications from Notification Center, as sign-out does (DW-352): add the delivered-notification removal on the in-place switch and the fresh-sign-in leftover paths, without the APNs unregister, which would race startPushRegistration.

### DW-409: PartnerMoodView.kit.test.tsx "enables refresh when online" failed once under the full unit suite with the refresh button still `aria-busy` and disabled, and passed on 3 isolated reruns and 2 later
origin: spec-deferred 5bd4d01176e8
location: src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx:166
source_spec: `plan-dw-sign-out-clears-notifications.md`
severity: low
reason: First `npm run test:unit` of this run: 1 failed of 3759, `expect(element).toBeEnabled()` at src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx:166, with the button rendered `aria-busy="true" disabled`. `findByTestId` resolves on presence, not enablement, so an in-flight refresh still busy under load fails it. Unrelated to this change, which touches no PartnerMoodView code. Settle by asserting through `waitFor(() => expect(...).toBeEnabled())` after confirming what keeps it busy.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-partner-mood-refresh-test-flake
resolution-undo: 4e6874687b678d5b27c3d7d79dc252b4e1195449554a010f7c0cbdc6540fa67a 2026-11-02 7374617475733a206f70656e

### DW-410: The pinned esm.sh supabase-js 2.118.0 bundle still floats one transitive dependency: storage-js 2.118.0 imports iceberg-js through the range ^0.8.1.
origin: spec-deferred 3f3158bf60a9
location: supabase/functions/send-push/index.ts:19; supabase/functions/upload-love-note-image/index.ts:22
source_spec: `plan-dw-pin-edge-supabase-js.md`
severity: medium
reason: package-lock.json declares @supabase/storage-js 2.118.0 dependency "iceberg-js": "^0.8.1" (every other sub-package dependency is exact: tslib 2.8.1, @supabase/phoenix 0.4.5). esm.sh's built https://esm.sh/@supabase/storage-js@2.118.0/es2022/storage-js.mjs imports "/iceberg-js@^0.8.1?target=es2022", a range esm.sh resolves per request, so a new iceberg-js 0.8.x can reach both Edge Functions on the next deploy with no reviewed change. Pre-existing and outside the owner's 2026-11-02 decision, which pins supabase-js only. A fix would add ?deps=iceberg-js@0.8.1 to both import URLs (or vendor the import), which needs an owner call.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-edge-pin-iceberg-js
resolution-undo: 3e3cad4e23563016d63b082448d5ee7a9cc230415fc6fd9d1dcd33e84bbd304e 2026-11-02 7374617475733a206f70656e
decision: 2026-11-02 pin-iceberg — owner, 2026-11-02: pin iceberg-js to 0.8.1 exactly by adding `deps=iceberg-js@0.8.1` to both Edge Function supabase-js import URLs (send-push, upload-love-note-image), finishing the DW-355 pin.

### DW-411: After a stale-session boot the Mood screen never mounts the partner card, so a later renewal cannot bring it back until the screen is re-entered; the usePartnerMood realtime-lost error is therefore
origin: spec-deferred 22a6050e1943
location: src/components/MoodTracker/MoodTracker.tsx (loadPartnerId effect)
source_spec: `plan-dw-realtime-recovery-after-renewal.md`
severity: low
reason: MoodTracker looks its partner up through lookupPartnerId on mount and again only when store.partner.id changes; on a boot whose stored session the SDK cannot use that lookup fails and nothing re-runs it on TOKEN_REFRESHED. Observed in tests/e2e/partner/realtime-recovery-after-renewal.spec.ts on the local stack: no card and no error card after TOKEN_REFRESHED; Home then Mood mounts it.
status: done 2026-11-02
archived: 2026-11-26
resolution: resolved by sweep bundle dw-mood-partner-lookup-on-renewal
resolution-undo: 1fef8da71dc9785856aad71f8c8803d5481f487b98c3027a7d1736d3769aa159 2026-11-02 7374617475733a206f70656e

### DW-412: A register_push_device call that lands between unregister_all_push_devices() and the global sign-out still has a live session, so the session check accepts it and its push_devices row outlives "Sign
origin: spec-deferred 716063194f07
location: supabase/migrations/20261102010000_register_push_device_session_check.sql (register_push_device); src/api/auth/actionService.ts (signOut, everywhere)
source_spec: `plan-dw-push-register-session-check.md`
severity: medium
reason: src/api/auth/actionService.ts signOut({ everywhere }) awaits removeAllPushRegistrations() before supabase.auth.signOut({ scope: 'global' }). In that window the other device's auth.sessions row still exists, so the new check in 20261102010000 passes and the insert commits; the later session delete does not touch push_devices, and send-push reads only push_devices. The 2026-11-02 owner decision expected the session check to cover this window, but it closes only registrations after the sign-out. Closing the window needs new state, for example an account-level fence written by unregister_all_push_devices() that refuses sessions created before it, or the registering session id stored on each push_devices row and checked or pruned by send-push. Either needs an owner decision, because the intent limited this change to replacing the function.
status: done 2026-11-02
archived: 2026-11-26
resolution: owner, 2026-11-02: fix it. "Sign out of all devices" now signs out with scope=global first and calls unregister_all_push_devices() after it, sending the access token read before the sign-out (src/api/auth/actionService.ts signOut, src/services/pushNotifications.ts removeAllPushRegistrations). A registration before the sign-out is removed by that call, and one after it is refused by DW-406's session check, so no row outlives the sign-out. No new state.

### DW-413: On an account switch without a sign-out, a love-note push sent to the outgoing account between the Notification Center clear and the incoming account's `register_push_device` still lands, so it stays
origin: spec-deferred 3168721c2825
location: src/stores/slices/authSlice.ts (clearDeliveredForSwitch callers); src/services/pushNotifications.ts (recordDevice)
source_spec: `plan-dw-account-switch-clears-delivered.md`
severity: low
reason: On the in-place switch and the fresh-sign-in leftover paths nothing deletes this device's `push_devices` row first (only `actionService.signOut` calls `removePushRegistration`, src/api/auth/actionService.ts:100). The token moves to the incoming account only when `register_push_device` upserts it (supabase/migrations/20261102010000_register_push_device_session_check.sql:64-69), after App.tsx's effect re-runs `startPushRegistration()`, APNs answers and `recordDevice` sends the RPC. That is normally seconds. If the RPC fails, `recordDevice` only logs it (src/services/pushNotifications.ts:216-218), and the token stays with the outgoing account until the next signed-in start or the 12-hour foreground renewal. The gap predates DW-408, and the intent rules out the APNs unregister on these paths. Options: a second `clearDeliveredNotifications()` once `recordDevice` succeeds after a switch, or have the switch delete the outgoing row server-side while the outgoing session still exists, which the
status: done 2026-11-02
archived: 2026-11-26
resolution: owner, 2026-11-02: fix it on PR #444. An account switch's Notification Center clear now passes untilReregistered (src/stores/slices/authSlice.ts clearDeliveredForSwitch), which saves a device flag holding an id unique to that switch (localStorage my-love-push-clear-after-record); the next successful register_push_device record, which moves this device's row to the incoming account, clears Notification Center and the badge once more and drops the flag (src/services/pushNotifications.ts recordDevice). A refused record keeps the flag: every return to the foreground then records again instead of once every 12 hours, and a restart's record still clears because the flag is on disk. A record clears only when the id it read before its request is still the saved one, so a record sent before a switch, including the previous account's still in flight during a second switch, cannot take that switch's clear. Any other clear, sign-out's included, drops the flag. Left as it is: while the app stays open after a refused record, nothing retries until the next return or start.

### DW-414: sim center's one-screen check counts every app's notifications, so another app's pile fails a read and the message blames the app read.
origin: raised 2026-11-02 by the DW-407 simulator check (owner-run session)
location: scripts/sim-driver/RunnerUITests/Notify.swift (center, cellFrames)
severity: low
reason: `cellFrames()` collects every ListCell in Notification Center's combined list, whichever app it belongs to, and the drag and swipe checks compare those. After DW-344's 20 cold taps left 20 Runner notifications, `sim center` for the shell failed with "Notification Center holds more My Love notifications than fit on one screen … (12 cells before, 12 after)" though the shell had none; once the Runner's notifications were wiped (`sim permission reset --host`), the same read gave {"groups":[]}. So any app's leftover notifications block a read, and the message names the wrong app. Options: say "more notifications than fit" without the app's name, or clear other apps first; filtering by app does not work, since an overfull list hides the app's own cells too. Separately, on the iPhone 17 a fresh read with 3 Runner notifications failed the drag check before 646facdf; not re-run after it, so whether center reads on the iPhone 17 at all is unchecked.
status: done 2026-11-02
archived: 2026-11-26
resolution: the overfull message now says what the check measures and whose cells are there: "Notification Center holds more notifications, from every app together, than fit on one screen … (13 cells before, 14 after; by app: RUNNER 14)" (Notify.swift cellsByApp), and `sim help center` says every app counts and that the runner's go with `permission reset --host`. Checked on the Duo simulator 2026-11-02: 14 Runner notifications with the shell signed out gave that message; after `permission reset --host` the same read gave {"groups":[]}. The iPhone 17 read stays unchecked.

### DW-415: sim signout fails whenever the shell shows its welcome screen.
origin: raised 2026-11-02 by the DW-407 simulator check (owner-run session)
location: scripts/sim-driver/RunnerUITests/Drive.swift (signout); scripts/sim-driver/sim (cmd_signout)
severity: low
reason: `sim signin` dismisses the welcome splash, but the shell shows it again when it opens an hour or more after it last showed (after a clock move, say), and `sim signout` then fails with "no Settings button: signed out already, or the page did not load" (Drive.swift:133), because the splash covers the dock. Tapping the splash's Continue (found with `sim dump`, tapped with `sim tap`) let `sim signout` pass. A check that restarts the simulator before signing out (any clock change does) fails at sign-out. Fix by having signout dismiss the splash the way signin does.
status: done 2026-11-02
archived: 2026-11-26
resolution: `sim signout` now gets past the splash as `sim signin` does (Drive.swift pastWelcome, shared by both). The splash shows when the app opens an hour or more after it last showed (App.tsx WELCOME_DISPLAY_INTERVAL), not after every restart: the clock moves made that happen. Checked on the Duo simulator 2026-11-02 by setting the shell's lastWelcomeView to 0 while it was closed: the splash showed, and `sim signout` printed "dismissed the welcome splash" and "signed out" (18 s).

### DW-416: Remove the push sent to a partner when a date is added or changed.
origin: owner decision 2026-11-02 during the Settings rework UX run (_bmad-output/initiative-my-love/ux-settings-page/.memlog.md, override entry)
location: supabase/migrations/20261031030000_push_date_changes.sql (notify_date_change, five triggers, date_changes, push_requests.date_change_id); supabase/functions/send-push (the 'date' kind in handler.ts and payload.ts, handler.test.ts); src/services/pushPreferencesService.ts and src/stores/slices/settingsSlice.ts (the 'dates' push preference); src/components/Settings/PushSettings.tsx (the Dates switch); supabase/tests/database/35_push_devices.sql
severity: medium
reason: The owner wants no notification when an event, the wedding date, together-since or a birthday is added or changed; the only date notifications should be epic-date-reminders' upcoming-date reminders. This reverses the date part of epic-push-notifications R1 (owner request 2026-10-29, story 3.5). The rework's Notifications page drops the Dates switch, and with tap-a-row-to-edit each field save would otherwise send its own push. Needs a new migration that drops the triggers and function (and decides whether date_changes and the push_preferences.dates column go), the send-push date kind removed, and the pgTAP pins updated in the same change. Not a sweep bundle: it belongs with the Settings rework's tickets.
status: done 2026-11-04
archived: 2026-11-26
decision: 2026-11-02 remove — owner, 2026-11-02: "I don't want a notification at all to be pushed when something is added or changed. The only notifications that come from dates should be from like when the date is upcoming."
progress: 2026-11-03 story 5.4 removed the triggers, `notify_date_change()`, `date_changes`, `push_requests.date_change_id`, send-push's `date` kind and the client's use of `dates` (migration `20261103000000_remove_date_change_push.sql`). `push_preferences.dates` and its `36_push_preferences.sql` pins remain for story 18, because installed shells still select and upsert it.
resolution: story 5.18's migration `20261104000000_drop_push_preferences_dates.sql` dropped `push_preferences.dates`, the last part of the date push; the pgTAP pins (`35_push_devices.sql` PUSH-DB-063, `36_push_preferences.sql`) assert its absence and `database.types.ts` was regenerated without it.
progress: 2026-11-05 the "added" half is reversed by owner decision ("I just want notifications for when a date is added, either an event or anniversary"): migration `20261105010000_push_added_dates.sql` adds AFTER INSERT `notify_push` triggers on `events` and `anniversaries`, `push_requests.event_id`/`anniversary_id` and `push_preferences.dates` back; send-push has `event` and `anniversary` kinds and the Notifications page a Dates switch. A change to any date still sends no push. The 2026-11-02 answer that led here (session a81de247) was a typed reply to a question about edit bursts; the option "Push only on new dates" was offered then.

### DW-417: `npm run test:ci-local` skips the send-push Edge Function tests that CI runs.
origin: bmad-project-context refresh, 2026-11-02
location: scripts/ci-local.sh:50; .github/workflows/test.yml:208-209
severity: low
reason: CI runs `deno test --no-lock` on both `supabase/functions/upload-love-note-image/` and `supabase/functions/send-push/` (the second added with 08e8b562), but `scripts/ci-local.sh` still runs only the first, so a local CI pass says nothing about send-push. AGENTS.md's Deno line states the gap until it is fixed; drop that clause in the same change. Triage 2026-11-04: still present (`scripts/ci-local.sh:50-51`); send-push's 89 tests pass run the CI way, with no env or `--allow-*` flags. Outside the loop: one sitting adds send-push to ci-local and drops the `AGENTS.md:42` clause together, since a loop review would refile the AGENTS.md half.
status: done 2026-11-04
archived: 2026-11-26
resolution: `scripts/ci-local.sh` now runs `deno test --no-lock supabase/functions/send-push/` after the upload-handler tests, as `test.yml` does (89 passed), and AGENTS.md's Deno line no longer says `test:ci-local` runs only the first.
decision: 2026-11-04 outside-the-loop — done in the owner's docs sitting together with the AGENTS.md:42 clause.

### DW-418: Enforce the eslint-disable reason rule with a lint rule.
origin: bmad-project-context refresh, 2026-11-02
location: eslint.config.js; package.json (devDependencies); AGENTS.md (Known pitfalls, eslint-disable line)
severity: low
reason: AGENTS.md requires every `eslint-disable` directive to carry its reason after ` -- ` and says no lint rule enforces it; `eslint.config.js` sets only `reportUnusedDisableDirectives`. `@eslint-community/eslint-plugin-eslint-comments`' `require-description` would fail a directive without one (all 18 current directives comply). Needs the owner's yes for the new devDependency; once the rule is live, the AGENTS.md line goes. Triage 2026-11-04: there are 15 directives, not 18 (14 `eslint-disable-next-line`, 1 block `eslint-disable`), all with a ` -- ` reason; the plugin (4.8.1) supports ESLint 10 and flat config and is not installed yet.
status: done 2026-11-04
archived: 2026-11-26
resolution: added `@eslint-community/eslint-plugin-eslint-comments` 4.8.1 as a devDependency; `eslint.config.js` sets `require-description` to error for the disable directives (all 15 in the tree pass, and a probe directive without ` -- ` fails), and AGENTS.md's eslint-disable line no longer says no lint rule enforces it.
decision: 2026-11-04 add-plugin — the owner approved `@eslint-community/eslint-plugin-eslint-comments` with `require-description` as a devDependency; done outside the loop in the owner's docs sitting, which also drops the AGENTS.md:91 clause.

### DW-419: The Settings page stack's column-dock form has no end-to-end check.
origin: story 5.1 review (epic-settings-rework), 2026-11-02
location: tests/e2e/settings/settings-stack.spec.ts; src/components/Settings/stack/SettingsStack.tsx (top-page back arrow); src/hooks/useSideColumn.ts
severity: low
reason: The column form (iPhone Duo capsule) is chosen from `env(safe-area-inset-left/right)`, which a desktop Playwright browser cannot set, so the stack's column-form behaviour (no top-page back arrow, a subpage arrow, bar and cards ending at the column's edge) is proven only by unit tests that mock `useSideColumn`. The same holds for every column-form feature. Close it with a sim-driver check on the Duo simulator, or by the ship story's hand run of the Key Flows on the owner's Duo.
status: done 2026-11-04
archived: 2026-11-26
resolution: sim-driver check on the iPhone Duo simulator, 2026-11-04, shell built from main `210442c0`: folded portrait (capsule on the right, x 404-444 of 466) and folded landscapeLeft (capsule on the left, x 22-62 of 678). In both, the Settings top page has no back arrow, Profile has one, and the bar and cards stop 16pt short of the 84pt column (right form: content ends at 366, column starts at 382; left form: Back starts at 94 and cards at 113, column ends at 84).

### DW-420: No test pins that sign-out keeps the device's photo-download choice.
origin: story 5.1 review (epic-settings-rework), 2026-11-02
location: src/stores/slices/authSlice.ts (deleteAccountData); src/services/photoDownloadPreference.ts (PHOTOS_OVER_MOBILE_DATA_KEY)
severity: low
reason: Epic-settings-rework R12 says the Photos choice survives sign-out, and AGENTS.md says sign-out must not reset it, but no unit or E2E test signs out and then reads `my-love-photos-over-mobile-data`. A future addition to `deleteAccountData()` that clears localStorage wholesale would pass every suite. Add an assertion to the sign-out clearing tests (`signOutClearsAccountState.test.ts`) that the key keeps its value.
status: done 2026-11-03
archived: 2026-11-26
resolution: story 5.16 added two sign-out tests in signOutClearsAccountState.test.ts: with `my-love-photos-over-mobile-data` at `'true'`, `clearAuth()` and a no-session boot with the owner marker both delete the outgoing account's data and leave the key at `'true'`.

### DW-421: The Settings page stack's column-dock form has no end-to-end check (ledger DW-419).
origin: spec-deferred b9cb78c93e32
location: tests/e2e/settings/settings-stack.spec.ts
source_spec: `tickets/epic-settings-rework/tickets/story-settings-opens-as-a-stack-of-pages-with-the-new-top-page-plan.md`
severity: low
reason: The column form is chosen from env(safe-area-inset-*), which desktop Playwright cannot set; settings-stack.spec.ts runs the bottom dock only and SettingsStack.test.tsx mocks useSideColumn. Pre-existing limitation shared by every column-form feature.
status: done 2026-11-03
archived: 2026-11-26
resolution: duplicate of DW-419 (the same gap, filed twice by story 5.1); tracked there.

### DW-422: No test pins that sign-out keeps the device's photo-download choice (ledger DW-420).
origin: spec-deferred ab598e369099
location: src/stores/slices/authSlice.ts (deleteAccountData)
source_spec: `tickets/epic-settings-rework/tickets/story-settings-opens-as-a-stack-of-pages-with-the-new-top-page-plan.md`
severity: low
reason: grep finds my-love-photos-over-mobile-data only in photoDownloadPreference.test.ts and this story's tests; none signs out first. Behaviour unchanged by this story.
status: done 2026-11-03
archived: 2026-11-26
resolution: duplicate of DW-420 (the same gap, filed twice by story 5.1); tracked there.

### DW-423: Nothing ties a subpage row's visibility to its page's `available`, and the AGENTS.md subpage rule does not say to gate the row.
origin: spec-deferred 445948d64bee
location: AGENTS.md (Where things are, Settings subpage rule); src/components/Settings/Settings.tsx (SUBPAGES)
source_spec: `tickets/epic-settings-rework/tickets/story-settings-opens-as-a-stack-of-pages-with-the-new-top-page-plan.md`
severity: low
reason: The Photos row checks canTellMobileData() by hand (Settings.tsx, Preferences group) while its page is gated by `available: canTellMobileData` in SUBPAGES. A later subpage with `available` whose row is not gated shows a row that pushes /settings/<page>, then the stack's redirect replaces that entry with /settings, leaving two top-page entries and one extra Back. The fix is a sentence in the AGENTS.md "Settings subpage" rule (gate the row on the same check), or deriving row visibility from the spec.
status: done 2026-11-03
archived: 2026-11-26
resolution: story 5.16 added `subpageAvailable(path)` in Settings.tsx, which reads `available` from `SUBPAGES`; the Notifications and Photos rows are gated with it, and the AGENTS.md subpage rule now says to gate such a row that way.

### DW-424: After a live update, the native edge swipe on the first page may reload the app instead of doing nothing.
origin: investigation (spike 5.2, 2026-11-02)
location: ios/App/App/NativeAuth.swift (MainViewController); src/services/nativeUpdates.ts
source_spec: `tickets/epic-settings-rework/tickets/spike-find-how-the-edge-swipe-returns-one-level-in-the-shell-plan.md`
severity: medium (unverified)
reason: Spike 5.2 chose WKWebView's back-forward gesture, which follows the web view's whole back list, not only this document's pushState entries. The live updater loads each new bundle as a new document, so the old document's entries may stay in that list, and a swipe on the first page after an update would then navigate to the old bundle's URL. The trial never applied an update. Story 15 settles it with `sim build --update-port` and `sim serve-update`: apply an update, then `sim swipe back` on the first page; if the page reloads, cancel cross-document back navigations in the shell.
status: done 2026-11-03
archived: 2026-11-26
resolution: confirmed, then fixed in story 5.15. On the Duo simulator with the gesture alone, Settings → Profile, Refresh in the update toast, then a swipe on the new Home opened the old bundle's Profile. The updater's swap is `webView.load` of the server URL (`CapacitorUpdater.applyCurrentBundleToBridge`), which keeps the old document's entries. `MainViewController` (ios/App/App/NativeAuth.swift) now records the entry that was current when each main-frame `.other` load of an app URL starts (the launch load and every bundle swap, seen through `.capacitorDecidePolicyForNavigationAction`). It turns the gesture off while the back item is that entry or a load is still running, and re-decides on `url`, `canGoBack` and `isLoading`. A reload records nothing, so back across one still works. Rather than cancelling cross-document back navigations, it does not offer the swipe there: cancelling would also block the in-app back arrow after a reload. Checked on the simulator: after an update, 16 pans on the new Home did nothing, and pages pushed in the new bundle swiped back one level each. Re-checked on 2026-11-04 after the shell's own swipe replaced WebKit's (`e1ba2117`) and after `69dfb58c`. The run used the iPhone Duo simulator folded with the column dock, a shell built from main `49006f72`, and `sim serve-update`. With the update applied on Profile, 8 swipes on the new Home did nothing, Profile → Settings → Home went back one level per swipe, and a swipe on Home did nothing. With the update applied on Home (the `69dfb58c` case), the same: 8 swipes on the new Home did nothing, Profile → Settings → Home went back one level per swipe, and a swipe on Home did nothing.

### DW-425: Three native edge-swipe cases no device has checked: the first entry, the column on the left edge, and Home's message card.
origin: review (spike 5.2, 2026-11-02)
location: ios/App/App/NativeAuth.swift (MainViewController); src/components/DailyMessage/DailyMessage.tsx (drag="x"); src/hooks/useSideColumn.ts
source_spec: `tickets/epic-settings-rework/tickets/spike-find-how-the-edge-swipe-returns-one-level-in-the-shell-plan.md`
severity: medium (unverified)
reason: The Duo trial covered Settings pushes and dock views in the bottom dock and folded with the column, side not recorded. The simulator's first-entry result rests on synthesized pans that register about one time in four. Unchecked: (1) a real swipe on the session's first entry stays on the page; (2) with the column on the left edge (one folded landscape, the left pane side by side) the swipe still goes back and the capsule still taps; (3) an edge swipe that starts over Home's message card, which turns to the next message on a right drag, goes back without also turning the card. Story 15 checks all three by hand on the Duo once the Swift line is in.
progress: 2026-11-04 Duo simulator, shell built from main `210442c0` (after story 15's `isLoading` patch, which its plan says was not re-run for cases 2 and 3): (1) on Home, the first entry after a fresh launch, `sim swipe back` exited 1 after 8 pans and Home stayed; (2) folded landscapeLeft with the capsule on the left, Settings > Profile, the swipe returned to Settings in one level (registered on the second pan) and each of the six capsule buttons opened its view; (3) the case as written no longer arises: the dock's Home now walks back to the first history entry (AGENTS.md, Home is the bottom of the history), so a swipe on Home has nothing to go back to and 8 pans starting over the message card left Home showing and the card on the same message. Still owed under a real finger on the Duo: cases 1 and 2, and whether a real edge swipe over the card on Home turns it; these are story 15's plan `operator_actions`.
status: done 2026-11-04
archived: 2026-11-26
resolution: the owner ran cases 1 and 2 on the iPhone Duo with a real finger on 2026-11-04 and both passed: a swipe on Home, the first entry after a launch, stayed put; with the capsule on the left edge, Settings > Profile went back one level to Settings and every capsule button opened its view. Case 3 as written no longer arises (the dock's Home walks back to the first history entry, so a swipe on Home has nothing to go back to); on the simulator, 8 edge pans over the message card left it on the same message, and no real-finger result for the card was reported.

### DW-426: The anniversaries mirror still sits inside the persisted `settings` object that `settingsSlice` owns, though `datesSlice` now writes it.
origin: spec-deferred (story 5.3, 2026-11-03)
location: src/stores/slices/datesSlice.ts (withAnniversaries and the anniversary actions); src/stores/slices/settingsSlice.ts (`settings`); src/stores/useAppStore.ts (`partialize`, `getItem` blanking); src/stores/slices/authSlice.ts (`discardAccountState`)
source_spec: `tickets/epic-settings-rework/tickets/story-settings-state-splits-into-dates-profile-and-notifications-s-plan.md`
severity: low
reason: Story 5.3 moved the anniversaries kind, reader, refresher and actions into `datesSlice` but left the in-memory list at `settings.relationship.anniversaries`. Giving it a field of its own would change `partialize`, the `getItem` blanking, `discardAccountState` and every test that reads the mirror, which a code-moving refactor that changes only import paths rules out. Until then one slice writes a field inside another slice's persisted object.
status: done 2026-11-04
archived: 2026-11-26
resolution: closed at the owner's decision: the list is never persisted (`partialize` saves `[]`, `getItem` blanks it, useAppStore.ts:222-232, 269-279) and no user sees a difference, while a move runs through the sign-out state code; `Settings` now holds only this list and `setSettings`/`updateSettings` have no callers outside their slice, so if the cleanup is ever wanted, remove the whole `settings` object rather than move the list.
decision: 2026-11-04 close — not worth touching the sign-out state code for an invisible change.

### DW-427: `DisplayNameSetup`'s `edit` mode, `onCancel` and `initialName` are unused, and its name rules duplicate `profileService.saveDisplayName`.
origin: spec-deferred (story 5.7, 2026-11-03)
location: src/components/DisplayNameSetup/DisplayNameSetup.tsx; src/services/profileService.ts (`saveDisplayName`); src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx
source_spec: `tickets/epic-settings-rework/tickets/story-profile-edits-name-and-birthday-on-one-field-pages-plan.md`
severity: low
reason: Story 5.7 moved the Settings name edit onto the Name page, which writes through `profileSlice.setDisplayName` and `profileService.saveDisplayName`. The signup gate in `App.tsx` is the only caller left, and it passes neither `initialName` nor `onCancel` and stays in `setup` mode, so the `edit` copy, the Cancel control, the Escape handler and the `initialName` prop are dead code. The gate also still holds its own copy of the 3-30 length rule, the account-email and `Unknown` refusals and the `users` update, now the same as `saveDisplayName`'s. The story's "Never" list kept `DisplayNameSetup` and the gate unchanged. The sweep (story 16) removes the dead props and mode, then either points the gate at `setDisplayName` or leaves it with a comment naming `saveDisplayName` as the twin.
status: done 2026-11-03
archived: 2026-11-26
resolution: story 5.16 removed `initialName`, `onCancel`, `mode`, the Escape handler and the Cancel row from `DisplayNameSetup`, with their tests; the gate keeps its own name rules, and its header now names `profileService.saveDisplayName` as their twin.

### DW-428: `PartnerMoodView` shows the Connect UI for one render before `loadPartner` raises `isLoadingPartner`, because it cannot tell "unanswered" from "unlinked".
origin: spec-deferred (story 5.8, 2026-11-03)
location: src/components/PartnerMoodView/PartnerMoodView.tsx (the `!partner && !isLoadingPartner && !partnerLoadError` branch); src/stores/slices/partnerSlice.ts (`loadPartner`, `partnerKnown`)
source_spec: `tickets/epic-settings-rework/tickets/story-partner-page-shows-who-you-are-linked-to-plan.md`
severity: low
reason: The view renders the Connect UI whenever `partner` is null, no load is running and no error is set; on first open that holds for the render before `loadPartner` sets `isLoadingPartner`. Story 5.8 added `partnerKnown` to `partnerSlice` (true only once a saved copy or a server answer is applied), which separates the two states, but its "Never" list left the Partner view's behaviour unchanged. Gating the Connect UI on `partnerKnown` (and showing the loading state until then) removes the flash; check `PartnerMoodView.*.test.tsx`, which mock the store wholesale and would need the field.
status: done 2026-11-03
archived: 2026-11-26
resolution: false premise: PartnerMoodView.tsx:123-125 calls loadPartner from a useLayoutEffect, and partnerSlice.ts:168 sets isLoadingPartner before its first await, so the first render is replaced before the browser paints and the Connect UI never shows over a linked user (771a93b7). Closed at the owner's request.

### DW-429: `partnerService.getPartner` still selects `users.updated_at`, now unused.
origin: spec-deferred (story 5.8, 2026-11-03)
location: src/api/partnerService.ts:116 (`getPartner`, `select('partner_id, updated_at')`); tests/e2e/partner/partner-connect.spec.ts:60 (the one route matching `%2Cupdated_at`); tests/unit/api/partnerServiceDisplayName.test.ts:357
source_spec: `tickets/epic-settings-rework/tickets/story-partner-page-shows-who-you-are-linked-to-plan.md`
severity: low
reason: The link date moved to the accepted `partner_requests` row (`PartnerInfo.linkedSince`), so nothing reads `updated_at` from the first `users` read any more. It stays in the select because E2E routes match the URL `select=partner_id%2Cupdated_at`, and the story's "Never" list forbade changing the `users` read columns. A later change drops the column from the select together with those routes and the fixtures that fulfil `updated_at`. Triage 2026-11-04: `needs-a-connection.spec.ts` does not depend on the column; `partner-connect.spec.ts:60` is the only route that matches `%2Cupdated_at`, and without the column the Partner lookup's URL is the same as `lookupPartnerId`'s, so that spec needs another signal to wait on. The 11 fixtures that return `updated_at` are harmless after the drop; `partnerServiceDisplayName.test.ts:357` then tests nothing and changes or goes.
status: done 2026-11-04
archived: 2026-11-26
resolution: resolved by sweep bundle dw-partner-lookup-drop-updated-at
resolution-undo: 8308f83db6e5b35a306d1b0a75cb3a3ed5018f44d31442e24e30013160d3ab0d 2026-11-04 7374617475733a206f70656e

### DW-430: An event's Icon row shows a text value and its Icon page uses check rows, where DESIGN.md asks for the glyph and the Form page's three-tile picker.
origin: story 5.11 build (epic-settings-rework), 2026-11-03
location: src/components/Settings/EventPages.tsx (EventPage Icon row, EventFieldPage `icon`)
severity: low
reason: DESIGN.md (Components, List row) says "An Icon field row shows the event's glyph in accent in place of a text value", and (One-field edit page) "The icon field is the three-option picker used on the Form page": three equal 48px tiles, glyph and name, the selected one tint-filled with an accent label and 2px accent ring. Story 5.11's plan specified the text value (`Calendar`/`Ring`/`Plane`) and check rows instead, so R18 is not met for the Icon row and page. Story 5.13 builds the Form page's picker; reuse it on the Icon page there and give `SettingsRow` a glyph value for the Icon row.
status: done 2026-11-03
archived: 2026-11-26
resolution: fixed at the owner's request: the event's Icon row shows its glyph in accent in place of the text value (`SettingsRow` `valueIcon`), as a partner's read-only Icon row does (`ReadOnlyRow` `valueIcon`, the name kept as hidden text), and the Icon page is `IconPicker`, the New event form's three tiles, moved into EventPages.tsx beside `ICON_OPTIONS`.

### DW-431: An event's Icon row shows a text value and its Icon page uses check rows, where DESIGN.md asks for the glyph and the Form page's three-tile picker (ledger DW-430).
origin: spec-deferred 6be699f2d039
location: src/components/Settings/EventPages.tsx
source_spec: `tickets/epic-settings-rework/tickets/story-every-event-has-its-own-page-plan.md`
severity: low
reason: DESIGN.md Components: "An Icon field row shows the event's glyph in accent in place of a text value" and "The icon field is the three-option picker used on the Form page". This plan's matrix specified text values and check rows; the implementer flagged the mismatch. Story 5.13 builds the picker.
status: done 2026-11-03
archived: 2026-11-26
resolution: duplicate of DW-430 (the same finding, filed twice by story 5.11); fixed with it.

### DW-432: No E2E axe coverage of the new Settings pages since `events-accessibility` was deleted.
origin: story 5.13 build (epic-settings-rework), 2026-11-03
location: tests/e2e/settings/ (deleted `events-accessibility.spec.ts`); tests/unit/a11y/whiteOnColorContrast.test.ts (header)
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
reason: `@axe-core/playwright` ran in exactly one spec, which scanned the events modal and form that the Countdowns section drew. That section is gone, so the spec was deleted, and nothing scans the Settings stack pages (the top page, the Dates list, the date and event pages, the Form pages and the Kind chooser). The plan forbids new axe scans in this story (the owner and partner use no screen reader or keyboard), so the gap is recorded rather than filled; whether a scan is wanted at all is a decision for the owner. The `@axe-core/playwright` dependency (and its `axe-core`) was removed with the spec, since nothing else used it; it comes back if a scan is wanted.
progress: 2026-11-04 the epic-settings-rework retrospective's diff review found the same gap again (its V6). No new entry was filed.
status: done 2026-11-04
archived: 2026-11-26
resolution: merged into DW-451: a contrast-only axe scan of the same Settings pages rides with the Touch Floor and token spec.
decision: 2026-11-04 merge-into-DW-451 — axe limited to the `color-contrast` rule.

### DW-433: `reminderDateEntries` has no production caller now that `CountdownMarks` is gone.
origin: story 5.13 build (epic-settings-rework), 2026-11-03
location: src/services/dateReminders.ts (`reminderDateEntries`), src/services/__tests__/dateReminders.test.ts (`describe('reminderDateEntries')`)
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
reason: `CountdownMarks` was the only production caller of `reminderDateEntries`, which listed the dates a person could mark for the per-date reminder list. Each date's own page now holds its Remind me switch (`RemindMe`), so the function and its unit tests are dead code. A later change deletes it with its tests, after a check that `planReminders` and its doc comments no longer lean on it.
status: done 2026-11-03
archived: 2026-11-26
resolution: story 5.16 deleted `reminderDateEntries` and `ReminderDateItem.name` with their tests; the planner's all-marks check is kept as a `planDateReminders` case.

### DW-434: Returning to the Dates list reloads its first window, so rows reached through `Load more`, or a date just added beyond that window, drop out of the list.
origin: story 5.13 build (epic-settings-rework), 2026-11-03
location: src/components/Settings/DatesPage.tsx (the mount effect calling `loadEvents()`); src/components/Settings/stack/SettingsStack.tsx (one page in the DOM, keyed by path, so a pop remounts the page)
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
reason: The Dates list loads events on every mount, and a back from an event page or a Form page remounts it, so the store's paged window is replaced by the server's first page. Since story 5.9 this drops every row reached through `Load more`. Since story 5.13 it also drops a past date added beyond the first window: it shows on the list after Add and vanishes when the reload answers. `events-history-pagination.spec.ts` waits for that reload and pages to the row. A fix keeps the loaded window across a return (for example, load only on a push or a fresh mount, not on a pop), as `EventPage` already skips its load when it holds its event.
status: done 2026-11-03
archived: 2026-11-26
resolution: fixed at the owner's request: coming back to the Dates list (`arrivedBack`, a pop, from `SettingsPageContext`) no longer reloads its first window while the store holds a server page (`eventsPagination`), so rows reached through `Load more` and a date just added stay listed; a fresh mount, a push and any later connectivity change still load. A refresh skipped while Settings showed (a reconnect on an event page) marks the list stale (`eventsStale`, cleared by the next first page from the server), and a return then loads; a mark set while the list itself shows (the iPhone shell's return to the foreground) loads at once, and a return after the list's own failed load (`eventsError`) loads too. `events-history-pagination.spec.ts` now checks that the return starts no load. A refresh while the list shows still drops `Load more` rows (DW-440).

### DW-435: A date page or New event opened from Home neither slides in nor starts at the top, because the tap mounts the Settings stack fresh.
origin: story 5.14 build (epic-settings-rework), 2026-11-03
location: src/components/Settings/stack/SettingsStack.tsx (`trail`'s initial `direction: null`; the commit effect returns early while `shownPath` is null)
source_spec: `tickets/epic-settings-rework/tickets/story-home-s-date-cards-and-add-button-open-the-date-pages-plan.md`
severity: low
reason: EXPERIENCE.md Flow 1 step 2 says the event page "slides in from the right" when Casey taps the Home card. Settings is not mounted while Home shows, so a Home card or Add mounts `SettingsStack` on the date page. Its first render has no direction, so it gets no slide class, and its commit effect skips the scroll-to-top and title focus that a push within the stack gets. The page appears at once, at Home's scroll position until the shorter page clamps it. Opening Settings from the gear has always behaved the same way. A fix starts `trail` as `push`, and runs the push branch on the first commit, when `settingsPushedPath` equals the mounted path, as story 5.14 already does for the reload check.
status: done 2026-11-03
archived: 2026-11-26
resolution: fixed at the owner's request: a push that mounts the Settings stack on a subpage (`settingsPushedPath` equals the mounted path) starts as a push, so a date page or New event opened from Home slides in, scrolls to the top and focuses its title. The top page opened from the gear or the dock still appears without a slide, as a view switch does.

### DW-436: A date page or New event opened from Home neither slides in nor starts at the top, because the tap mounts the Settings stack fresh (DW-435).
origin: spec-deferred 70fea21d81f5
location: src/components/Settings/stack/SettingsStack.tsx
source_spec: `tickets/epic-settings-rework/tickets/story-home-s-date-cards-and-add-button-open-the-date-pages-plan.md`
severity: low
reason: SettingsStack's trail starts with direction null and its commit effect returns early while shownPath is null, so a first mount gets no slide class, scroll reset or title focus; EXPERIENCE.md Flow 1 step 2 says the event page slides in.
status: done 2026-11-03
archived: 2026-11-26
resolution: duplicate of DW-435 (the same finding, filed twice by story 5.14); fixed with it.

### DW-437: DW-425 still names story 15 as the one that checks its three cases by hand on the Duo, and it does not hold this story's simulator results; the ledger reserves that entry's text for the orchestrator.
origin: spec-deferred f577620c7c17
location: _bmad-output/initiative-my-love/deferred-work.md DW-425
source_spec: `tickets/epic-settings-rework/tickets/story-the-edge-swipe-returns-one-level-in-the-shell-plan.md`
severity: low
reason: Story 15 ran the three cases on the Duo simulator: the first entry (exit 1), the column on the left edge (one level, after 17 failed synthesized pans), and Home's message card (one level). It cannot run them under a real finger, and the shell with the Swift line is not on the Duo yet. The hand checks are this plan's operator_actions. The deferred-work.md header leaves another entry's reason to the orchestrator.
status: done 2026-11-04
archived: 2026-11-26
resolution: DW-425's progress line now holds the 2026-11-04 simulator results for all three cases and names story 15's plan `operator_actions` as the hand checks still owed.

### DW-438: The AGENTS.md Settings subpage rule names `subpageAvailable(path)` for any parent page's row, but the helper is local to `Settings.tsx`, and it overclaims that the row and the page "cannot disagree".
origin: spec-deferred (story 5.16 review, 2026-11-03)
location: AGENTS.md (Where things are, Settings subpage rule); src/components/Settings/Settings.tsx (`subpageAvailable`)
source_spec: `tickets/epic-settings-rework/tickets/story-refactor-sweep-plan.md`
severity: low
reason: Story 5.16 added `subpageAvailable(path)`, a non-exported function in `Settings.tsx`, and an AGENTS.md clause telling a subpage's row on its parent page to use it. Parent pages other than the top page live in their own files (`DatesPage.tsx`, `NotificationsPage.tsx` and others), so a row there cannot follow the rule without exporting the helper. Today only top-page rows have pages with `available`, so nothing is wrong yet. The clause also says the row and page "cannot disagree", but a path missing from `SUBPAGES` counts as available and the path string is separate from the row's `target`; the code comment was corrected in story 5.16, the AGENTS.md wording was not, because the review routes agent-context edits to the orchestrator. Fix: say "a top-page row" (or export the helper) and drop "cannot disagree". Absorbs DW-439 (the same story 5.16 deferral, re-filed by the engine). Triage 2026-11-04: still present (`AGENTS.md:28` says "cannot disagree"; `subpageAvailable` is unexported at `Settings.tsx:312`; only the top page's `notifications` and `photos` have `available`). Replacement clause: "a top-page row whose page has `available` is gated with `subpageAvailable(path)`, which reads that page's own `available` from `SUBPAGES` (the helper is local to `Settings.tsx`, so a row on another parent page needs it exported first, and it counts a path missing from `SUBPAGES` as available and never checks the path against the row's `target`)".
status: done 2026-11-04
archived: 2026-11-26
resolution: AGENTS.md's Settings subpage rule now carries the recorded replacement clause: it gates a top-page row with `subpageAvailable(path)`, says the helper is local to `Settings.tsx` and must be exported for a row on another parent page, and drops "cannot disagree" for what the helper does not check.
decision: 2026-11-04 outside-the-loop — the owner's docs sitting rewords AGENTS.md:28 with the replacement clause.

### DW-439: The AGENTS.md Settings subpage rule names `subpageAvailable(path)` for any parent page's row, but the helper is local to `Settings.tsx`, and it overclaims that the row and the page "cannot disagree"
origin: spec-deferred d7c5c24911d5
location: AGENTS.md (Where things are, Settings subpage rule)
source_spec: `tickets/epic-settings-rework/tickets/story-refactor-sweep-plan.md`
severity: low
reason: `subpageAvailable` is a non-exported function in src/components/Settings/Settings.tsx; parent pages other than the top page live in their own files, so a row there cannot call it. A path missing from SUBPAGES counts as available. Today only top-page rows have pages with `available`. The fix edits AGENTS.md, which review routes to the orchestrator.
status: done 2026-11-04
archived: 2026-11-26
resolution: merged into DW-438 (the same finding, filed twice by story 5.16).

### DW-440: A refresh while the Dates list shows, or a return after a refresh was skipped, replaces it with the server's first window, so rows reached through `Load more` drop out until it is tapped again.
origin: settings follow-up fixes on PR #449 (epic-settings-rework), 2026-11-03
location: src/components/Settings/DatesPage.tsx (the connectivity load and the `eventsStale` load); src/stores/slices/eventsSlice.ts (`loadEvents` replaces the list with the first page)
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
reason: The list asks the server again on a reconnect, and on the iPhone shell when the app comes back to the foreground (the events refresher marks it `eventsStale`). `loadEvents` answers with the first window only and replaces the list, so the older past dates `Load more` added are hidden until it is tapped again. Nothing is lost on the server. The owner chose an up-to-date list over keeping those rows (2026-11-03). It shows only with more than one window of past dates. A fix re-reads as many windows as were loaded, keeping the cursors' depth. Triage 2026-11-04: the same drop follows a return to the list after a refresh skipped while Settings showed (`DatesPage.tsx:124-128`, the `eventsStale` load). Re-reading as many rows as were loaded keeps the owner's 2026-11-03 choice of an up-to-date list and keeps the rows. It shows only past 50 past or 50 upcoming events (`eventsService.ts:267`). Build with DW-445: both change `eventsSlice`'s paging, `eventsService` and `events-history-pagination.spec.ts`.
status: done 2026-11-04
archived: 2026-11-26
resolution: resolved by sweep bundle dw-events-paging-keeps-loaded-rows
resolution-undo: e37c31e4934a00a75715488978216525ae72a53a2c0007265b77f8a977cd922a 2026-11-04 7374617475733a206f70656e

### DW-441: The dock's walk back to Home has no way out if the browser never reports the back, which can leave every dock tap doing nothing.
origin: epic-settings-rework retrospective (diff review, findings V1 and V2), 2026-11-04
location: src/stores/slices/navigationSlice.ts (`setView`, the `walkingDown` walk); tests/unit/stores/navigationSlice.settingsStack.test.ts
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: medium
reason: A dock pick above the first history entry sets `walkingDown`, adds a one-shot `popstate` listener and calls `history.go(-depth)`. Only that `popstate` clears `walkingDown`. If it never arrives, every later `setView` just overwrites `pendingView`, so the dock stops working until a reload. That happens when the stored `depth` is larger than the real history, or when the walk crosses a reload such as the live updater's swap. The code path is confirmed; neither trigger has been reproduced. No test covers a second dock tap while a walk is under way: every `setView` test taps once and waits for it to land, so removing either `walkingDown` check fails nothing. Fix: clear the walk on a fallback (a timer, or a `depth` checked against `history.length`) and land the pending view; then test a second tap mid-walk and a walk whose `popstate` never comes. Triage 2026-11-04: `walkingDown` and `pendingView` are module variables (`navigationSlice.ts:72-73`), so any reload, the live updater's swap included, clears them, and that trigger is moot; `history.go()` past the start fires no `popstate`, and neither does a back/forward-cache restore; no normal sequence was found where the stored `depth` exceeds the real history, and any back gesture also frees a stuck walk. Widened: a dock tap just after a reload probably loses the picked view and lands on Home (reasoned from the spec, not run), which the shell meets after iOS kills the page in the background. Fix all three together: reset the walk on `pageshow` with `persisted`, clamp `depth` against `history.length`, and add a timer as the safety net. Test it in a unit test (isolate the module with `vi.resetModules()`, so a stuck walk does not leak into later tests: set a large `depth` with `replaceState`, then tap twice) and in Playwright (the same, plus a reload followed by a dock tap).
status: done 2026-11-04
archived: 2026-11-26
resolution: resolved by sweep bundle dw-dock-walk-recovery
resolution-undo: 0f35935022d8844b5fb144652561e964626cfcfa86b6a96dda3ba9a24ffcc438 2026-11-04 7374617475733a206f70656e
decision: 2026-11-04 widen, keep medium — severity stays medium until the sweep's new test settles it; the lost pick after a reload is fixed in the same change.

### DW-442: The backlog live-update prompt story still has `hitl: true` and hands its check to a person on the owner's iPhone, though the simulator can run it.
origin: epic-settings-rework retrospective (P1), 2026-11-04
location: _bmad-output/backlog/story-native-shell-live-update-prompt.md (frontmatter `hitl`; Description; the 2026-10-30 risk Decision)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: medium
reason: AGENTS.md (Maintained by hand, hand checks) orders checks Playwright, then the simulator, then a real phone, and forbids `hitl` for a check a machine can run. This story says "A person checks the flow on the owner's iPhone after a deploy" and asks for two deploys in a row on that phone. `sim build --update-port` and `sim serve-update` already apply a downloaded update on the simulator, and the DW-424 re-check of 2026-11-04 used them. Fix: set `hitl: false`, move the check (the toast, Yes applying the update, the next update still arriving by the background swap) to the simulator, and keep a phone step only for something the simulator cannot show, saying why. Triage 2026-11-04: still `hitl: true` (line 9) with the phone check at lines 17 and 100; nothing in it needs a phone (`sim build --update-port`, `sim serve-update`, `sim background` and `sim launch`). `52b71747` already shipped the update toast ("Downloading update…", then a Refresh button), so the story's requirements 1-4 describe a different design, and the refine may close it as superseded.
status: done 2026-11-04
archived: 2026-11-26
resolution: the backlog story now has `hitl: false`; its Description and the 2026-10-30 risk Decision move the check (the toast, Yes applying the update, the next update still arriving by the background swap) to the Duo simulator through `sim build --update-port`, `sim serve-update`, `sim background` and `sim launch`, with no phone step, since nothing in it needs one. Whether `52b71747`'s shipped toast supersedes the story is left to its refine.
decision: 2026-11-04 po-refine — outside the loop: the PO refines the backlog story (a ticket edit).

### DW-443: The simulator driver tells the reader to run `sudo /bin/date`, which moves the Mac's clock.
origin: epic-settings-rework retrospective (diff review, finding V3), 2026-11-04
location: scripts/sim-driver/README.md:5 (the `sudo /bin/date` and `sim reboot` steps); scripts/sim-driver/sim:97-101 (`sim help`, the `reboot` entry), :832-839 (`cmd_reboot`), :1189 (its dispatch); scripts/sim-driver/RunnerUITests/Notify.swift:464-466 (comment assuming a clock jump)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: high
reason: An iOS simulator has no clock of its own: it reads the Mac's clock. So the README's step, `sudo /bin/date` followed by `sim reboot` so the simulator sees the change, moves the Mac's clock. AGENTS.md forbids changing the date or time on any of the owner's devices, the Mac included, and forbids writing a step that asks for it (corrected on main in `5013b869`, "a simulator has no clock of its own to move"). Moving the iPhone's clock already broke its Watch pairing. Fix: remove the `sudo /bin/date` and `sim reboot` steps from scripts/sim-driver/README.md, and the matching text in `sim help`. Test time-based behaviour three ways instead: fake time in unit tests for the reminder planning; `sim pending` for what the shell has scheduled and when; a notification scheduled a minute or two ahead with `sim watch`, for delivery. History, not templates: these date-reminders files still move a clock, and each now carries a note saying so: `tickets/epic-date-reminders/epic-date-reminders.md` (Done when 1, the 2026-10-30 story 8 decision); its `tickets/tickets.toml` (stories 8 and 5); `story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md` (`sudo date` on the Mac); `story-date-reminders-ship-to-the-owner-s-iphone-plan.md` (the iPhone's clock, Set Automatically); `plan-dw-375-376-sim-reboot-and-watch.md` (the reboot after a Mac clock jump). Triage 2026-11-04: `cmd_reboot` itself (it prints "the Mac clock reads"), its dispatch and the `Notify.swift` comment carry the same assumption; nothing else calls `sim reboot`, which existed only for the clock jump, so the command goes too. The app's reminders fire only at 9:00, so delivery is proven with a host-app notification scheduled a minute ahead (`sim schedule`, then `sim watch --host`), as AGENTS.md says since `32b748e9`. All five history notes are present (`6014a0a8`). The close supersedes DW-375 and DW-385, which added the reboot step. Build with DW-449 (same script).
status: done 2026-11-04
archived: 2026-11-26
resolution: removed `sim reboot` (its `sim help` entry, `cmd_reboot` and its dispatch), the README's `sudo /bin/date` and `sim reboot` advice and the clock-jump comment in `Notify.swift`; the README now says a simulator reads the Mac's clock and points time checks at `sim pending` and at `sim schedule` with `sim watch --host`. Supersedes the reboot step DW-375 and DW-385 added.
decision: 2026-11-04 remove-sim-reboot — remove the command, not only its clock advice.

### DW-444: A failed Linked since read fails the whole partner lookup.
origin: epic-settings-rework retrospective (diff review, finding V4), 2026-11-04
location: src/api/partnerService.ts (`getPartner`, the `partner_requests` read)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: `getPartner` returns `{ status: 'error' }` when the accepted-request read for Linked since fails, though the partner's own row loaded. Every reader of `getPartner` then treats the partner as unknown, for one optional date. The strict form may be deliberate: AGENTS.md lets only a successful read overwrite a snapshot. Decide: continue with `linkedSince: null`, or record why the whole lookup must fail.
status: done 2026-11-04
archived: 2026-11-26
resolution: closed as deliberate: story 5.8's plan (failure table, line 130) specifies `{ status: 'error' }` when the request read fails; the only caller (`partnerSlice.ts:213-223`) then keeps the shown partner and the saved copy, so the error shows only on a device's first load; continuing with `linkedSince: null` would overwrite a saved Linked since, against AGENTS.md's rule that only a successful read overwrites a snapshot.
decision: 2026-11-04 close — the strict lookup is by design.

### DW-445: Reloading the page of an event beyond the first loaded window sends the reader to the Dates list as if the event were deleted.
origin: epic-settings-rework retrospective (diff review, finding V5), 2026-11-04
location: src/components/Settings/EventPages.tsx (the load effect and `useFallBackToDates`)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: On a reload the event page holds no event, so it calls `loadEvents`, which returns the first window only. An older past event reached through `Load more` is not in it, so `answered && event === undefined` falls back to the Dates list. The code path was read but not reproduced. Fix: read the one event by id before falling back. Triage 2026-11-04: lines confirmed (`EventPages.tsx:194-206`, the fallback at 206); `eventsService` has no read by id, so the fix adds one. Anniversaries are read unpaged (`anniversariesService.ts:62-77`) and the other date pages fall back on couple or partner data, so only event pages are affected. Build with DW-440.
status: done 2026-11-04
archived: 2026-11-26
resolution: resolved by sweep bundle dw-events-paging-keeps-loaded-rows
resolution-undo: e37c31e4934a00a75715488978216525ae72a53a2c0007265b77f8a977cd922a 2026-11-04 7374617475733a206f70656e

### DW-446: No check has scheduled a reminder through a date page's Remind me switch.
origin: epic-settings-rework retrospective (S3), 2026-11-04
location: src/components/Settings/RemindMe.tsx; scripts/sim-driver (`sim pending`)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: Stories 5.10 to 5.12's verify lines ask for Remind me to schedule the month and week reminders on the simulator, and each plan lists that as not run. Flow 2 on the simulator checked the footnote and that the setting survived a relaunch, not what was scheduled. Fix: on the simulator, turn on Remind me on a date page and confirm with `sim pending` that the month and week reminders are scheduled. Triage 2026-11-04: each link is unit-tested (the date pages' switch calls `setCountdownMark`; `countdownMarks.test.ts:222` writes the saved copy; `dateRemindersAtLaunch.test.ts:829` schedules In a month and In a week through the LocalNotifications mock), and story 4.2 passed the chain on the simulator through the old switch, so only the new `RemindMe` in the real shell is unchecked. `sim dates kinds` sets dates 3-8 days out, so the check needs a date more than a month ahead.
status: done 2026-11-04
archived: 2026-11-26
resolution: checked on the iPhone Duo simulator on 2026-11-04 (shell built from this branch): turning on Remind me on the Cooking class event page (Tue 22 Dec, 48 days out) added two requests to `sim pending`, "In a month: Cooking class" at 2026-11-22 09:00 and "In a week: Cooking class" at 2026-12-15 09:00, beside the six "Tomorrow" ones already there.
decision: 2026-11-04 sim-check-in-DW-448-session — outside the loop: run `sim pending` after turning on Remind me on a date page in the DW-448 simulator session, then close.

### DW-447: The Settings rework solved the same problems several ways across its pages and test files.
origin: epic-settings-rework retrospective (duplication map and test kits), 2026-11-04
location: src/components/Settings/ (ConfirmDialog.tsx, Settings.tsx `SignOutEverywhereConfirmation` and Error box, NewDatePages.tsx `KindChooser`, EventPages.tsx, AnniversaryPages.tsx, DatePages.tsx, ProfilePage.tsx, settingsFields.ts); src/components/DisplayNameSetup/DisplayNameSetup.tsx; src/stores/slices/datesSlice.ts, profileSlice.ts, notificationsSlice.ts; src/components/Settings/__tests__/
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: Dialogs: three confirmation-dialog implementations (`ConfirmDialog`, `SignOutEverywhereConfirmation`, and `KindChooser`, which copies the focus trap and backdrop). Error box: six inline copies, one a hand-typed copy of `FAILURE_BOX` in Settings.tsx. Copied constants: `FIELD_CLASS` identical in 5 files, and `NOT_SET` defined twice. Delete flow: the same shape in EventPages and AnniversaryPages. Display-name rule: in `settingsFields.ts` and `DisplayNameSetup.tsx`. `isOnline()`: a private copy in three new slices, while `api/errorHandlers.ts` exports one. One birthday, two formats: the Profile row shows the long date and the Your birthday page shows "4 Apr". This one is user-visible. Test kits: `setOnline` is reimplemented in `NotificationsPage.test.tsx` and `Settings.profile.test.tsx`, though `tests/unit/stores/accountDataFixtures.ts` exports it. That breaks AGENTS.md's shared-helper rule. `renderAt` is identical in 4 test files, and `setConnection` and `makeEvent` are each copied twice. Fix: one cleanup story: one dialog, one Error box, shared field constants and rules, one birthday format, and the test helpers imported from shared kits.
status: done 2026-11-04
archived: 2026-11-26
resolution: split at triage into DW-453 (dialogs and the delete flow), DW-454 (Error box, field constants, name rule, `isOnline`), DW-455 (test kits) and DW-456 (date formats), each small enough for one story's budget.
decision: 2026-11-04 split — four entries; the date-format part follows the mock (DW-456) and the name rule is shared (DW-454).

### DW-448: Only the Settings stack has ever been checked in the Duo's column form; every other view is unchecked.
origin: epic-settings-rework retrospective (P5, S4), 2026-11-04
location: every view in src/components (Home, Love Notes, Mood, Photos and the photo viewer, Partner, Settings); scripts/sim-driver
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: medium
reason: In story 5.17's checks the owner found Love Notes not opening at the bottom and the photo viewer's buttons under the column icons. Both were from before this epic (`db5bfb2b`, `0ffa2caf`), and neither view had a column-form test. DW-419's simulator check covered the Settings stack alone, and its own text says the same holds for every column-form feature. Desktop Playwright cannot set `env(safe-area-inset-*)`. Fix: one simulator sweep of every view in both column forms (capsule left and right), with a screenshot of each, fixing what it finds. After that, each epic sweeps the views it changes. Triage 2026-11-04: outside the loop: about 22 screens in both capsule positions (about 44 screenshots to judge), an unmeasured estimate of 2-3 hours plus fixes; only the dock, the Settings stack, `UpdateToast` and `useSideColumn` have column-form tests. DW-446's `sim pending` check runs in the same session, and DW-457 (the love-note picture viewer's Close) is one likely escape already filed.
status: done 2026-11-04
archived: 2026-11-26
resolution: swept on the iPhone Duo simulator on 2026-11-04, 46 screenshots: capsule on the right (folded portrait) and on the left (folded landscapeLeft) across Home, Mood (Log, Timeline, Calendar, mood detail), Love Notes and its picture viewer, Photos (grid, viewer, delete confirm, upload), Partner and Interaction History, and Settings (top page, Dates, an event page, a field page, Add a date, Log out of all devices). Fixed what it showed, each its own commit: the note picture viewer covered only its message row (`99519f9f`, rendered into `document.body`); the photo upload modal put Close under the status capsule, and centred dialogs spread across the column (`c70bce9a`, every safe-area inset padded); a view opened at the scroll the last one left (`ce22c999`, reproduced in Chromium); and DW-457's Close (`372d39f7`). Rechecked after a rebuild with the capsule on the right; the left-capsule pass ran on that build.
decision: 2026-11-04 outside-the-loop — one simulator session after the sweep, with DW-446.

### DW-449: The simulator driver checks none of its prerequisites up front.
origin: epic-settings-rework retrospective (P6), 2026-11-04
location: scripts/sim-driver/sim (header needs at lines 24-25; `resolve_device`, `require_booted`, `require_window`, `require_stack`)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: During the epic, non-interactive shells got Homebrew's Supabase CLI 3.0.0, which rejects the repo's config, and stories 5.1 and 5.4 worked around it with a shim. The fix then made mise refuse the driver's staged copy until `trusted_config_paths` covered it. `sim` lists its needs but checks them only inside each command, so a wrong environment fails partway through a build. Fix: a `sim doctor` preflight, run before `sim build`. It checks the Supabase CLI on PATH against the `.mise.toml` pin, that mise trusts the staged path, Xcode and Device Hub, and the local stack's health. Triage 2026-11-04: the real cost was a misleading message: with the wrong Supabase CLI the driver says "run supabase start" (`sim:585`). Buildable and testable with stub scripts, no simulator. Build with DW-443.
status: done 2026-11-04
archived: 2026-11-26
resolution: `sim build`, `sim provision` and `sim dates` now run `require_supabase_cli`, which compares `supabase --version` in the repo with `.mise.toml`'s pin and stops naming both versions (or no working CLI) instead of "run supabase start"; `zsh scripts/sim-driver/test-supabase-pin.zsh` covers pinned, 3.0.0, older and broken CLIs with a stub. No full `sim doctor`, per the decision.
decision: 2026-11-04 narrow-version-check — check the Supabase CLI on PATH against the `.mise.toml` pin before `sim build` and name the mismatch; no full `sim doctor`.

### DW-450: The simulator driver cannot hold a back swipe halfway, so it cannot see the picture that slides in.
origin: epic-settings-rework retrospective (P3), 2026-11-04
location: scripts/sim-driver/sim (the `swipe` command takes only `back`); RunnerUITests/Drive.swift (the pan holds for 0 s); scripts/sim-driver/README.md
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: `sim swipe back` compares the page text after the pan, so it checks where a swipe lands, not what it shows. Two of story 5.15's later bugs were in the picture: WebKit's dark or white page three levels deep (`e1ba2117`), and the Add a date chooser still in the picture (`a9906618`). An agent caught the second only with an ad hoc halfway-hold probe that never entered the driver. Fix: a swipe step that stops halfway and takes a screenshot (for example `sim swipe back --hold PATH`), documented in the README. Triage 2026-11-04: confirmed (`sim:1196-1198` and `Drive.swift:59` accept only `back`; the pan holds 0 s at `Drive.swift:75`). The loop has driven the simulator before (run 20261102-215408-6a69, story 5.15); checking that the screenshot shows the page mid-slide needs the Mac unlocked, Device Hub open and `supabase start`.
status: done 2026-11-04
archived: 2026-11-26
resolution: added `sim swipe back --hold PATH`: the runner's new `swipe back hold` step pans from the left edge to the web view's middle and holds 3 s, printing "holding" (now flushed) before the press, and the shell saves the active display to PATH 1.2 s into the hold, repeating up to 8 tries until that picture differs from one taken just before the pan; `sim help` and the README describe it. Checked on the Duo simulator on 2026-11-04 from a Settings event page with the capsule on the left: try 1 held, and the picture shows the Dates list sliding in beside the event page.

### DW-451: The Settings Touch Floor and design-token measurement of 2026-11-04 was done once by hand and kept as no test.
origin: epic-settings-rework retrospective (P2), 2026-11-04
location: tests/e2e/settings/ (no spec measures hit areas, field font size or colours)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: R16 (44pt targets, 16px fields) and R18 (DESIGN.md tokens) were "delivered by each story" according to tickets.toml, but no story measured them. The measurement recorded in the epic's Notes on 2026-11-04 walked 25 pages in Playwright, light and dark, and passed, but nothing keeps it. Fix: an E2E spec that walks those pages and asserts every target's hit area is at least 44pt, every field is 16px, and every colour is a DESIGN.md token. Absorbs DW-432 (no E2E axe scan of the Settings pages since `events-accessibility.spec.ts` was deleted): add an axe scan limited to the `color-contrast` rule over the same pages, bringing back `@axe-core/playwright`, because `whiteOnColorContrast.test.ts` covers only white text on colour and the token check proves which colours appear, not which pairs sit together. Triage 2026-11-04: the measurement's scripts are kept outside the repo at `~/.local/share/my-love/r16-probe/` (`measure.mjs`, `analyse.py`, and `seed-extra.mjs`, which seeds the partner event and the past event that `measure.mjs` opens, after `sim provision`). DESIGN.md's front matter lists every colour, type style, radius and the 44px size, so the spec can read them at run time (`js-yaml` is only an `overrides` pin: declare it or parse the front matter directly). Traps: a sr-only radio's hit area is its label, not the 1x1 input; the dialog scrim's colour comes back as `oklab(0 0 0 / 0.5)` and must be read as the 50% black scrim; sr-only text reads as black and must be skipped; Photos shows only when `navigator.connection.type` is stubbed (for example `'wifi'`); Notifications exists only in the shell, so measure it on the simulator.
status: done 2026-11-04
archived: 2026-11-26
resolution: new `tests/e2e/settings/settings-touch-floor.spec.ts` walks 25 Settings states (the top page, Log out of all devices, Profile with Name and Birthday, Partner, Photos with `navigator.connection.type` stubbed to `wifi`, Dates, the Kind chooser, New event, New anniversary, an own event with its Date, Note and Icon pages and Delete confirm, a partner's event, a past event, an anniversary, Together since and its Date page, Wedding, Your birthday and the partner's birthday), each in light and dark, and asserts every target outside the dock hits 44px both ways (a sr-only radio counts its label), every field is at least 16px, and every colour is a DESIGN.md token read from its front matter at run time (or the 50% black scrim, which reads as `oklab(0 0 0 / 0.5)`); `@axe-core/playwright` is back as a devDependency for a `color-contrast`-only scan of the same states (DW-432). It passes on the local stack in 37 s, and fails as it should on an injected 20px button, a 12px field and an off-palette, low-contrast colour. Notifications (shell only) is left out.
decision: 2026-11-04 build — keep the measurement as a spec, with DW-432's contrast-only axe scan.

### DW-452: A unit test still asserts a bare `console.error` call.
origin: epic-settings-rework retrospective (Date Reminders follow-through, item 6), 2026-11-04
location: tests/unit/stores/moodSlice.historyBackfill.test.ts:221; src/services/__tests__/pushNotifications.test.ts:175, :185, :268
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: AGENTS.md forbids a bare `expect(console.error).toHaveBeenCalled()`, since the bare form passed twice on an unrelated error in epic-date-reminders. `497e2515` fixed 13 such asserts and `2b5f27e7` fixed the one in PushSettings.test.tsx, but this one, `expect(errorSpy).toHaveBeenCalled()`, was missed. Fix: assert the message the code under test logs. Triage 2026-11-04: three more bare asserts on a `console.error` spy sit in `pushNotifications.test.ts` (`errorLog` at :175, :185 and :268); fix all four.
status: done 2026-11-04
archived: 2026-11-26
resolution: all four asserts now name what the code under test logs: `[MoodSlice] Error loading mood history from the server:` with the read's error in moodSlice.historyBackfill.test.ts, and `[Push] Could not record the device:` with `nope` (twice) and `[Push] Registration did not start:` with the plugin's error in pushNotifications.test.ts; a scan of every `console.error` spy in `src` and `tests` finds no other bare assert.

### DW-453: The Settings rework has three confirmation dialogs and two copies of the date delete flow.
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
location: src/components/Settings/ConfirmDialog.tsx; src/components/Settings/Settings.tsx (`SignOutEverywhereConfirmation`, :100-160); src/components/Settings/NewDatePages.tsx (`KindChooser`); src/components/Settings/EventPages.tsx (:218-250); src/components/Settings/AnniversaryPages.tsx (:127-158)
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: `ConfirmDialog`, `SignOutEverywhereConfirmation` and `KindChooser` each draw a dialog, and `KindChooser` copies the focus trap and backdrop; the event and anniversary pages repeat the same delete flow. Fix: one dialog component the three use, and one delete flow both pages call. Split from DW-447 at triage so each part fits one story's budget.
status: done 2026-11-04
archived: 2026-11-26
resolution: `KitDialog` (ConfirmDialog.tsx) is the one dialog frame: the kit scrim and panel, the focus trap starting on Cancel, Escape and a scrim tap cancelling, and the stable cancel. `ConfirmDialog` and the Kind chooser draw on it, and Log out of all devices is now a `ConfirmDialog` (its buttons' test ids became `settings-sign-out-everywhere-confirmation-cancel`/`-confirm`; nothing read the old ones). The event and anniversary pages' delete runs through one hook, `useDateDelete`, with the same refusals, messages and test ids. Settings unit tests (442) pass unchanged.

### DW-454: The Settings pages copy the Error box, the field constants, the display-name rule and the online check.
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
location: src/components/Settings/ (six inline Error box copies; the hand-typed `FAILURE_BOX` copy in Settings.tsx:432-440; `FIELD_CLASS` in 5 files, `NOTE_FIELD_CLASS` in 3, `NOT_SET` in 2); src/components/Settings/settingsFields.ts:125 and src/components/DisplayNameSetup/DisplayNameSetup.tsx:56 (name rule); src/stores/slices/datesSlice.ts, profileSlice.ts, notificationsSlice.ts, partnerSlice.ts:96 (private `isOnline`); src/api/errorHandlers.ts:46
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: Six inline Error box copies, one hand-typed and drawn slightly differently; `FIELD_CLASS` identical in 5 files, `NOTE_FIELD_CLASS` in 3 and `NOT_SET` twice; the display-name rule in two places; four private `isOnline` copies in slices while `api/errorHandlers.ts` exports one. Fix: one Error box component, shared field constants, one name rule used by both the Name page and the signup gate (this replaces DW-427's documented-twin choice), and the slices calling the exported `isOnline()`. Split from DW-447 at triage.
status: done 2026-11-04
archived: 2026-11-26
resolution: one `ErrorBox` (src/components/Settings/ErrorBox.tsx) replaces the six Settings copies, the hand-typed top-page one included; `FIELD_CLASS`, `NOTE_FIELD_CLASS` and `NOT_SET` are exported once from settingsFields.ts; the display-name rule is `displayNameRefusal` and `isDisplayNameLength` in profileService.ts, used by `saveDisplayName`, the Name page and the signup gate (`DisplayNameSetup`), replacing DW-427's documented twin; and the dates, profile, notifications and partner slices call `isOnline()` from api/errorHandlers.ts, which now answers online with no `navigator`, as their copies did. The two non-Settings boxes (LoginScreen, DisplayNameSetup) keep their own markup: they carry `aria-live` and icon test ids.
decision: 2026-11-04 share-name-rule — one name rule in one place, replacing DW-427's documented twin.

### DW-455: The Settings test files copy shared helpers instead of importing them.
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
location: src/components/Settings/__tests__/ (`renderAt` in 4 files, `setConnection` in 5, `makeEvent` in 2); src/components/Settings/__tests__/NotificationsPage.test.tsx:83 and Settings.profile.test.tsx:106 (`setOnline`); tests/unit/stores/accountDataFixtures.ts:33
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: `setOnline` is reimplemented in `NotificationsPage.test.tsx` and `Settings.profile.test.tsx` though `tests/unit/stores/accountDataFixtures.ts` exports it, which breaks AGENTS.md's shared-helper rule (the retro's fix-now item, never done); `renderAt` is identical in 4 test files, `setConnection` in 5 and `makeEvent` in 2. Fix: a shared Settings test kit (a `__tests__/*Kit.ts(x)` file) for `renderAt`, `setConnection` and `makeEvent`, and `setOnline` imported from `accountDataFixtures.ts`. Split from DW-447 at triage.
status: done 2026-11-04
archived: 2026-11-26
resolution: a new kit, `src/components/Settings/__tests__/settingsPageKit.tsx`, holds `renderAt` (from the 4 page test files), `makeEvent` and `daysFromToday` (the two `makeEvent` copies now keep only their file's defaults); `setConnection` moved beside `setOnline` into a new import-free `tests/unit/stores/navigatorFixtures.ts` (re-exported `setOnline` from accountDataFixtures.ts), and all five `setConnection` copies (2 in Settings, PhotoGridItem.recovery, photoDownloadPreference and photoImageCache) and the two Settings `setOnline` copies import it. The 14 `setOnline` copies outside Settings are filed as DW-459.

### DW-456: The birthday and Linked since dates do not use the mock's format.
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
location: src/components/Settings/ProfilePage.tsx:125 (birthday row); src/components/Settings/DatePages.tsx:279 (Your birthday page); src/components/Settings/PartnerPage.tsx:85 (Linked since); _bmad-output/initiative-my-love/ux-settings-page/mockups/key-settings-v2.html:416; _bmad-output/initiative-my-love/ux-settings-page/EXPERIENCE.md:230-231
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
reason: The Profile row shows the birthday as the long local date, the Your birthday page shows "4 Apr", and Linked since shows "February 3, 2022". The mock that EXPERIENCE.md:75 links specifies `4 Apr 1995` on the Profile row (key-settings-v2.html:416), `4 Apr` on the birthday pages (EXPERIENCE.md:230-231) and `3 Feb 2022` for Linked since. Fix: follow the mock. Split from DW-447 at triage, whose "one birthday format" would have contradicted the mock.
status: done 2026-11-04
archived: 2026-11-26
resolution: followed the mock: a new `formatDayMonthYear` ("3 Feb 2022") in settingsFields.ts backs `formatDateOnly` (the Profile birthday row, now `4 Apr 1995`), `formatInstantDate` (Linked since, now `3 Feb 2022`) and `formatListDate`'s other-year form; the birthday pages already read `4 Apr` through `yearlyValue`. Unit tests pin both forms, and partner-page.spec.ts reads `[34] Feb 2022`.
decision: 2026-11-04 follow-the-mock — Profile row `4 Apr 1995`, birthday pages `4 Apr`, Linked since `3 Feb 2022`.

### DW-457: The love-note picture viewer's Close button probably sits under the side column on the Duo.
origin: triage of epic-settings-rework deferred work (DW-448 code read), 2026-11-04
location: src/components/love-notes/FullScreenImageViewer.tsx:100
severity: medium
reason: The Close button is placed at `right-4` with no `--dock-right` clearance, the layout `b243a7ce` fixed in the photo viewer (`PhotoGallery/PhotoViewer.tsx`), so in the column form with the capsule on the right it probably sits under the capsule. Found by reading the code, not seen on a screen. Fix: clear the column as `b243a7ce` does for the photo viewer.
status: done 2026-11-04
archived: 2026-11-26
resolution: Close now sits at `right-[calc(1rem+env(safe-area-inset-right))]`, as `b243a7ce` placed the photo viewer's controls. Checked in the DW-448 simulator sweep with the capsule on the right: Close sits left of the side column, clear of the status capsule. The sweep also found the viewer covering only its message row, fixed in the same branch by rendering it into `document.body`.
decision: 2026-11-04 file-and-sweep.

### DW-458: The partner-mood.spec.ts comment on loadPartner's reads is stale beyond the column this change fixed.
origin: spec-deferred 4c682ad027bb
location: tests/e2e/partner/partner-mood.spec.ts:46
source_spec: `plan-dw-partner-lookup-drop-updated-at.md`
severity: low
reason: tests/e2e/partner/partner-mood.spec.ts:46-48 says loadPartner makes 2 sequential GET /rest/v1/users calls and names the second select=id,email,display_name; getPartner also reads partner_requests (src/api/partnerService.ts:151-160) and the second users read selects id, email, display_name, birthday (src/api/partnerService.ts:137). Predates this change.
status: done 2026-11-04
archived: 2026-11-26
resolution: the comment now lists getPartner's three reads: the `partner_id` read, the partner's row with `id,email,display_name,birthday`, and the accepted `partner_requests` read for Linked since, which the spec leaves to the local stack.

### DW-459: Fourteen unit test files outside Settings still define their own `setOnline`.
origin: DW-455 fix (chore/resolve-open-dw), 2026-11-04
location: tests/unit/stores/ (interactionsSlice.localCopy, eventsSlice.localCopy, photosSlice.localCopy, birthdaysWedding, coupleSettings, partnerSlice.localCopy, pushPreferences); tests/unit/hooks/usePhotoImage.test.ts; tests/unit/api/interactionService.test.ts; tests/unit/services/ (pushPreferencesService, photoImageCache, accountDataApis, profileService, coupleSettingsService); tests/unit/stores/navigatorFixtures.ts
severity: low
reason: DW-455 moved the `navigator` stubs into `tests/unit/stores/navigatorFixtures.ts` (`setOnline`, `setConnection`) and switched the Settings tests and every `setConnection` copy to it, but these 14 files each keep a local `setOnline`, against AGENTS.md's shared-helper rule. They are not all the same stub: some set `navigator.onLine` with `Object.defineProperty`, some with `vi.spyOn(navigator, 'onLine', 'get')`, so a switch must check each file's teardown. `notesSliceQueueFixture.ts` and `fakeEventsBackend.ts` export their own `setOnline` for their suites. Fix: import `setOnline` from `navigatorFixtures.ts` wherever the stub is the `defineProperty` form, and give the spy form one shared helper too if more than one file needs it.
status: done 2026-11-04
archived: 2026-11-26
resolution: all 14 files import `setOnline` from `navigatorFixtures.ts`, and `fakeEventsBackend.ts` re-exports it the way `accountDataFixtures.ts` does. The four spy-form files (`pushPreferencesService`, `accountDataApis`, `profileService`, `coupleSettingsService`) moved to the shared `defineProperty` stub, so no spy helper was needed: each resets to online in `beforeEach`, and no other code in them spies on `onLine`. `notesSliceQueueFixture.ts` keeps its own `setOnline`, which drives the stateful getter `stubOnline` installs. Plan: `plan-dw-459-shared-set-online.md`.

### DW-460: The Edge Functions, the site build and the admin scripts sign in with the legacy keys Supabase is retiring.
origin: bmad-architecture review of the Daily Question spine (currency lens), 2026-11-05
location: supabase/functions/send-push/index.ts:34; supabase/functions/upload-love-note-image/index.ts:30; .github/workflows/deploy.yml and bundle-size.yml (`secrets.VITE_SUPABASE_ANON_KEY`); fnox.toml `SUPABASE_SERVICE_KEY` (scripts/provision-claude-bot.mjs, scripts/provision-push-fixtures.mjs)
source_spec: `architecture-daily-question/architecture-daily-question.md` (Deferred)
severity: medium
reason: Supabase's API-keys guide (https://supabase.com/docs/guides/api/api-keys, read 2026-11-05) deprecates the `anon` and `service_role` keys "by the end of 2026"; legacy keys "stay valid until you disable them" under Settings > API Keys. Four things still used them: `send-push` read `SUPABASE_SERVICE_ROLE_KEY`; `upload-love-note-image` read `SUPABASE_ANON_KEY`; the live site bundle shipped the legacy anon JWT, because the deploy's `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` came from the GitHub secret `VITE_SUPABASE_ANON_KEY`, which held it; and fnox's `SUPABASE_SERVICE_KEY` held the legacy service-role JWT. Disabling the legacy keys would have stopped every push, every love-note picture upload, the whole site and the provisioning scripts. The hosted project already has a `default` publishable and a `default` secret key (Management API listing).
status: done 2026-11-05
archived: 2026-11-26
resolution: both Edge Functions read their key through `supabase/functions/_shared/apiKeys.ts`: the `default` entry of `SUPABASE_SECRET_KEYS` / `SUPABASE_PUBLISHABLE_KEYS` (hosted injects them), falling back to the legacy variable with a logged warning, because the local CLI 2.122.0 injects only the legacy ones (measured on its edge runtime container); `test.yml` runs the new `_shared` Deno tests. A new GitHub secret `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` holds the `sb_publishable_` key and `deploy.yml` and `bundle-size.yml` read it; against hosted the publishable key answers exactly as the legacy anon key did (auth settings 200; the same 42501 on a revoked table). fnox's `SUPABASE_SERVICE_KEY` now holds the `default` `sb_secret_` key, which the auth admin API accepts in both the `apikey` and the `Authorization: Bearer` header the scripts send. After the deploy, 2026-11-05/06: both functions' fresh boots on hosted logged no fallback warning, and the edge logs showed `send-push` under the `sb_secret_` key; the old `VITE_SUPABASE_ANON_KEY` GitHub secret was deleted (`gh secret delete`); the owner's iPhone shell switched to the `sb_publishable_` key once the live update applied (edge logs, grouped by `request.sb.apikey.apikey.prefix`); then the legacy keys were disabled through the Management API (`PUT /v1/projects/{ref}/api-keys/legacy?enabled=false`, 00:51 UTC on 2026-11-06; `enabled=true` reverts it). Checked after: the publishable key answers auth health and a table read with 200, the secret key an admin read with 200, the legacy anon key 401 "Legacy API keys are disabled", the site 200. The partner's shell was still on the pre-deploy build; its first open after the switch can sign it out once before the update applies, which the owner accepted.

### DW-461: E2E workers will share one coach pool, which clearPairDays cannot clear and NO ACTION keeps from being deleted while any day uses a row.
origin: spec-deferred 0cf81e0eb41d
location: tests/support/factories/daily-question.ts; supabase/migrations/20261105010000_daily_question_days_and_picks.sql:102
source_spec: `tickets/epic-daily-question/tickets/story-the-server-assigns-today-s-question-and-releases-a-pick-s-ch-plan.md`
severity: medium
reason: Coach rows have a null pair (daily_questions_coach_or_written), so a question one worker inserts is drawn by every worker's pair. clearPairDays deletes only the worker pair's couple_days rows. couple_days.question_id is NO ACTION, so deleting a test coach row raises 23503 while another worker's day still asks it. The row audit cannot see coach rows, which have no user column. Story 12's ticket says "Tests insert their own questions", so its specs meet this under parallel workers and burn-in: flaky question text or a failing teardown. The intent hands test-pool seeding to story 12, so this story ships no seeding helper.
resolution: `tests/support/factories/daily-question.ts` now exports `ensureTestCoachQuestions(supabaseAdmin)`, which upserts three fixed-uuid coach rows with `ignoreDuplicates` and never deletes them, so no teardown meets the NO ACTION 23503 and every worker's pair draws from the same idempotent pool; a spec asserts that its pages agree with the question read through the admin client (`readPairQuestionTexts`), never a specific text. Used by `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts` (story 6.12), which passed twice in a row on a local stack.
status: done 2026-11-05
archived: 2026-11-26

### DW-462: AGENTS.md says useAppStore.ts composes 14 slices; with dailyQuestionSlice it composes 15.
origin: spec-deferred a1bf1d8a5ceb
location: AGENTS.md:26
source_spec: `tickets/epic-daily-question/tickets/story-both-partners-pick-today-s-question-and-see-the-reveal-plan.md`
severity: low
reason: `grep -c "create[A-Za-z]*Slice(set, get, api)" src/stores/useAppStore.ts` gives 15 after this change; AGENTS.md line 26 still reads "composes 14 slices". The fix edits an agent-context file, so it is deferred rather than patched.
resolution: AGENTS.md now reads "composes 15 slices"; `grep -c "create[A-Za-z]*Slice(set, get, api)" src/stores/useAppStore.ts` gives 15. Fixed in the epic 6 refactor sweep (story 6.10).
status: done 2026-11-06
archived: 2026-11-26

### DW-463: origin/main and this epic each hold a migration at version 20261105010000, so once both reach main the hosted deploy skips one of them.
origin: spec-deferred f2b78a48ca13
location: supabase/migrations/20261105010000_daily_question_days_and_picks.sql
source_spec: `tickets/epic-daily-question/tickets/story-each-partner-s-day-runs-on-their-own-clock-plan.md`
severity: high
reason: `git ls-tree --name-only origin/main supabase/migrations/` lists `20261105010000_push_added_dates.sql` (and `20261105020000_remind_me_on_by_default.sql`); this epic's story 6.1 added `20261105010000_daily_question_days_and_picks.sql`. The migration history keys on the version alone, so whichever lands second is recorded as applied without running. Renaming an applied migration is outside this story; the epic PR must renumber the daily one past every main version before merging.
status: done 2026-11-06
archived: 2026-11-26
resolution: renumbered to `20261105030000_daily_question_days_and_picks.sql`, after main's `20261105020000` and before this epic's `20261105210000_daily_question_own_clocks.sql`, which builds on it; the two pgTAP header comments that named the version follow, and the shared local stack's `schema_migrations` row was renamed to match. Done on `loop/integration` between stories 6.2 and the next, with the run stopped.

### DW-464: The partner-connect poke test failed once while the realtime-recovery spec ran beside it.
origin: spec-deferred d403f1340407
location: tests/e2e/partner/partner-connect.spec.ts ("a poke reaches each linked partner live")
source_spec: `tickets/epic-daily-question/tickets/story-the-partner-s-pick-shows-without-a-reload-plan.md`
severity: medium (unverified)
reason: During story 6.6 the implementing agent's first combined run of `tests/e2e/daily/`, `partner-connect.spec.ts`, `realtime-recovery-after-renewal.spec.ts` and `login.spec.ts` (chromium, local stack) failed this test once: no `notification-badge` appeared. It passed in two reruns, and in the parent session's two full runs of the same set. The poke path (`interactionService`'s `postgres_changes` subscription) is not touched by that story, and the test was not run on the baseline, so whether it is a load-dependent flake or something else is unverified. To settle it, run `partner-connect.spec.ts` with `--repeat-each=10` next to the recovery spec on the baseline and on this branch. If it does fail, check whether the poke is inserted before the `postgres_changes` confirmation (the AGENTS.md pitfall), the way the recovery spec guards with POKES_ARMED_LOG.
resolution: Not reproduced. In story 6.10, `npx playwright test tests/e2e/partner/partner-connect.spec.ts tests/e2e/partner/realtime-recovery-after-renewal.spec.ts --project=chromium --repeat-each=10` on the local stack passed 60 of 60, so "a poke reaches each linked partner live" passed 10 times beside the recovery spec. With no failure on the branch, the baseline comparison was not run. If it fails again, start from the `postgres_changes` confirmation check named above. DW-465 is the same finding.
status: done 2026-11-06
archived: 2026-11-26

### DW-465: The partner-connect poke test failed once while the realtime-recovery spec ran beside it (ledger DW-464).
origin: spec-deferred 1e1c7fb40342
location: tests/e2e/partner/partner-connect.spec.ts
source_spec: `tickets/epic-daily-question/tickets/story-the-partner-s-pick-shows-without-a-reload-plan.md`
severity: medium
reason: The implementing agent's first combined Playwright run failed "a poke reaches each linked partner live" once (no notification-badge); two reruns and the parent's two full runs passed. The poke path (interactionService postgres_changes) is untouched by this change and the baseline was not run, so it is unverified. Settle it with partner-connect.spec.ts --repeat-each=10 beside the recovery spec on the baseline and on this branch. (declared severity: medium (unverified))
resolution: Same finding as DW-464, closed with it: not reproduced in 10 repeats beside the recovery spec (story 6.10).
status: done 2026-11-06
archived: 2026-11-26

### DW-466: 24 existing test-file violations of TEA's write-time hook rules.
origin: installing TEA's write-time enforcement hook (`.claude/hooks/tea-enforce.cjs`, TEA 4.0.0), 2026-11-06
location: H1 hard waits (`await new Promise((resolve) => setTimeout(resolve, N))`): src/components/MoodTracker/__tests__/MoodTracker.partnerLink.test.tsx:73,161,176; src/services/__tests__/dateReminders.test.ts:1080; src/services/__tests__/pushNotifications.test.ts:284,710; tests/api/push-love-note-trigger.spec.ts:247,446,505,837,908 (3 s each); tests/unit/services/nativeUpdates.test.ts:338; tests/unit/stores/countdownMarks.test.ts:76; tests/unit/stores/dateRemindersAtLaunch.test.ts:668,759,926; tests/unit/stores/pushPreferencesCopy.test.ts:74. H5 over 1,000 lines: src/services/__tests__/dateReminders.test.ts (1205), src/services/__tests__/pushNotifications.test.ts (1239), tests/api/push-love-note-trigger.spec.ts (1060), tests/unit/stores/dateRemindersAtLaunch.test.ts (1324), tests/unit/stores/eventsSlice.test.ts (1254), tests/unit/stores/signOutClearsAccountState.test.ts (1070), tests/e2e-archive/scripture-reflection-original.spec.ts (1155, frozen: never edit)
severity: low
reason: The hook's `--pre` blocks only violations a write adds, so these files can still be edited. But `--post` reports the whole file after every edit, and `--stop` sweeps each test file the turn touched and exits 2, so an agent that edits one of them is told to fix the old violations and gets one extra turn before it can stop. That includes a loop session working on something else. Each hard wait should become a wait on the thing it waits for, such as a fake timer, `vi.waitFor` or a polled assertion. Each oversize file should be split by subject. Counts come from running the hook's own `scanFile` over every file its `testGlobs` match.
resolution: 22 findings fixed in #475 (82b77686, merged as 0db0d7b8): every listed H1 hard wait now waits on the condition its test needs, and `dateReminders`, `pushNotifications`, `dateRemindersAtLaunch`, `eventsSlice` and `push-love-note-trigger` are split under 1,000 lines. The `tests/e2e-archive/` spec was deleted in cae2be60. `tests/unit/stores/signOutClearsAccountState.test.ts`'s H5 is excluded in `.tea/enforce-config.json` (8f243e16) until epic 10 splits it; that epic's Done when requires the split and the exclusion's removal. The hook's scan of every tracked test file now reports 0 findings. `settleMs`, a wait the H1 pattern cannot see, is DW-480.
status: done 2026-11-06
archived: 2026-11-26

### DW-480: The date-copy refresh tests still hard-wait 20 ms through `settleMs`, which the H1 regex cannot see.
origin: DW-466 fix (fix/dw-466-tea-hook-findings), 2026-11-06
location: tests/unit/stores/dateRemindersAtLaunchFixture.ts (`settleMs`); tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts (14 calls); tests/unit/stores/dateRemindersAtLaunch.test.ts (1 call)
severity: low
reason: `settleMs = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms))` waits a fixed time, either before a negative assertion ("runs no refresher", "does nothing for a sign-in") or in an `afterEach` to let a run end. `.claude/hooks/tea-enforce.cjs`'s H1 pattern matches only a literal delay, so it does not flag the variable `ms`, and DW-466 replaced only the waits the hook flags. Fix as DW-466 did the others: the triggers decide before their first await, so a negative step can `mockClear()` `readLocalCopySpy` or a refresher spy and assert at once; the token-renewal cases defer by `setTimeout(0)`, so they need a scoped fake timer, as `MoodTracker.partnerLink.test.tsx` uses; a drain is `await replanDateReminders()`.
resolution: `settleMs` is gone (fix/dw-480-settle-waits). The five foreground-return negatives assert at once, since the throttle, offline, signed-out and token checks and every refresher call happen inside the return. The six token-renewal cases run their step under `runDeferredRenewal`, which fakes `setTimeout`/`clearTimeout` beside the file's faked `Date` and runs the deferred renewal before asserting. The drain the entry proposed, `await replanDateReminders()`, misses a re-plan a finishing refresh asks for after the call, and plans for the store's new account when it has switched, so the three waits that need a drain (the `afterEach`, the identity switch, the owner the store has left) and the launch test's stalled-refresher check await `dateReminderWorkSettled()`, a new export of `src/services/dateRemindersAtLaunch.ts` that resolves once no trigger-started refresh and no re-plan is running or queued. Breaking the throttle, the offline check, the renewal's event filter, stop's timer cancel or the launch's wait for its refresh fails the changed tests. The fix turned up a gap, closed in #477 (93ca0267): both "owner the store has left" tests (`dateRemindersAtLaunch.triggers.test.ts` and `dateRemindersAtLaunch.test.ts`) passed with `isCurrent` forced true, because `setAuthUser(B)` runs `deleteAccountData(A)`, which deletes the outgoing account's copies, so the left owner's plan stopped at a missing copy. Each now also runs for the same account signed in again (`authSessionVersion` bumped), which keeps the copies, and both new cases fail with `isCurrent` forced true. #477's commit and this entry's first wording called that gap DW-481; the number is story 6.7's entry, which loop run 20261105-224246-5db5 filed on `loop/integration` at the same time, so the gap is recorded here instead.
status: done 2026-11-06
archived: 2026-11-26

### DW-481: AGENTS.md does not describe the daily question's offline model: the data-model paragraph and the "new per-account offline data is a localCopy kind" rule both omit the pick-queue.
origin: spec-deferred 9079f1c0545c
location: AGENTS.md:66,100
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
reason: AGENTS.md "Maintained by hand" opens with a data-model paragraph ("Check which data model a feature uses…") that spells out how every feature behaves offline but says nothing of Daily. Daily's saved days are the `daily-days` local copy. Picks made offline go into the per-account `pick-queue` store (`services/pickQueue.ts`), and `dailyQuestionSlice.drainQueuedPicks` sends them under `PICK_QUEUE_LOCK` on start, on `online` and on a backoff after a failed pass. A queued pick never enters the copy, so only a server snapshot produces a reveal. The Known-pitfalls rule "New per-account offline data is a new kind in services/localCopy.ts, not a new IndexedDB store" now has a second queue-store exception (beside `note-queue`) that it does not state. This change only added `pickQueue` and `pick-queue` to two lists. The fix edits an agent-context file, so the review deferred it.
resolution: AGENTS.md's data-model paragraph now describes Daily: the `daily-days` copy written only through `mergeDailyDay`, the `pick-queue` store drained by `dailyQuestionSlice.drainQueuedPicks` under `PICK_QUEUE_LOCK` on start, on `online` and on a backoff, a queued pick never entering the copy, the online-only written question, and the device-only `daily-write-declined` kind. The localCopy rule now names `note-queue` and `pick-queue` as its two queue-store exceptions. Fixed in story 6.10.
status: done 2026-11-06
archived: 2026-11-26

### DW-482: A pick the server refuses shows a technical message, such as "[DailyQuestionApi.submitDailyPick] Database error: …".
origin: story 6.10 refactor sweep, from the residual risks of stories 6.2 and 6.7, 2026-11-06
location: src/api/dailyQuestionApi.ts (`submitDailyPick`, `toAccountDataError`); src/api/errorHandlers.ts (`handleSupabaseError`); src/components/DailyQuestion/DailyQuestion.tsx:172
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
reason: `submitDailyPick` maps only `DQ001` to a sentence of its own. Every other refusal (`DQ002`, a `picked_at` outside the five-minute window, which a phone clock more than five minutes off the server's meets; `P0002`; `22023`) goes through `toAccountDataError`, whose message is `handleSupabaseError`'s `[<context>] Database error: <server message>`. A queued pick stores that message as its `failure`, and Daily shows it after "Your pick could not be sent."; an online send shows the same text. A fix maps each refusal code to a plain sentence, as `WRITE_REFUSAL_MESSAGES` does for written questions. It changes what users read, so the wording is the owner's.
resolution: `submitDailyPick` maps `DQ002`, `P0002` and `22023` through `PICK_REFUSAL_MESSAGES` to `AccountDataError('refused', sentence)`, keeping the PostgREST error as `cause` so `isPickRefusal` still recognises all four codes; `DQ001` keeps `day-changed`. The owner's sentences: `DQ002` "Your phone's clock looks wrong, so this pick couldn't be sent. Check Settings → General → Date & Time, then pick again.", `P0002` "This question isn't available any more. Open Daily again to see today's question.", `22023` "This pick couldn't be sent. Please pick again." Each sentence stands on its own as the explanation, so Daily's failure box shows a queued pick's stored `failure` on its own and "Your pick could not be sent." only when there is none. A row a device refused before this fix still holds the old technical text, which now shows without the lead-in. Breaking the mapping or the box fails the new unit tests, and `daily-question-offline-pick.spec.ts` asserts the `DQ002` sentence exactly, on screen and as the queued row's `failure`.
status: done 2026-11-06
archived: 2026-11-26

### DW-487: A failed IndexedDB read during a Daily copy merge rewrites the copy with only the new day.
origin: story 6.10 refactor sweep, from story 6.5's review (rejected as low, kept as a residual risk), 2026-11-06
location: src/services/dailyDaysCopy.ts (`mergeDailyDay`); src/services/dailyWriteDeclined.ts (`addDeclinedWriteDay`); src/services/dailyDaysCopy.ts:214-231 (`mergeDailyDays`); src/services/localCopy.ts:97-106 (`readLocalCopy`)
source_spec: `tickets/epic-daily-question/tickets/story-daily-shows-its-saved-day-offline-and-invites-an-unlinked-ac-plan.md`
severity: low
reason: `readLocalCopy` returns `null` both for no copy and for a failed read, so `mergeDailyDay` treats a failed read as empty and writes a map holding only the new entry. The other saved days are lost and the kept state can be lower than the lost one. It needs the read to fail and the following write to succeed on the same database; the screen keeps the higher state through `mergeAnswer`, and the next successful read restores the server's state. The fix needs a throwing read variant in `localCopy.ts`, new public surface, which the review declined. The same weakness is in `addDeclinedWriteDay` (`src/services/dailyWriteDeclined.ts:41-53`, story 6.8): `readDeclinedWriteDays` answers `[]` on a failed read (`:27-31`) and the add then writes a list holding only the new day, so earlier "No thanks" days are lost and the write prompt comes back for them (epic 6 retrospective, A2, 2026-11-06). Story 7.9 added a third, `mergeDailyDays`, and removed the 31-day cap: one failed read while a history page is merged now rewrites the whole copy with that page, so every other saved day is gone until its page is read online again. DW-509 is the same root in `claimCelebration`; one `readLocalCopy` variant that tells "absent" from "failed", used by all four merges, closes both (epic 7 retrospective, G2, 2026-11-07).
resolution: `localCopy.ts` gains `readLocalCopyStatus`, which answers `found`, `absent` or `failed` (`readLocalCopy` delegates to it and keeps its behaviour). `mergeDailyDay` and `mergeDailyDays` write nothing on `failed` (`mergeDailyDay` returns the answer as it is); `addDeclinedWriteDay` throws and writes nothing, so the slice's catch leaves the declined list as it was. Unit: `localCopy.test.ts` (`readLocalCopyStatus`), `dailyDaysCopy.test.ts` (both merges) and `dailyWriteDeclined.test.ts`, each failing the IndexedDB read once.
status: done 2026-11-25
archived: 2026-11-26

### DW-489: Through the mise shims, a local Playwright run aimed at any stack but the default one reaches the default (shared) stack anyway, so a local run of the live spec on an isolated stack signs the bots up
origin: spec-deferred 6aa6294b27c9
location: playwright.config.ts:40
source_spec: `tickets/epic-daily-question/tickets/story-after-every-deploy-a-test-checks-daily-on-the-real-website-plan.md`
severity: medium
reason: Reproduced on 2026-11-07 in story 6.11's follow-up review. `npx` is a mise shim that puts the pinned `supabase` first on PATH, so `supabase status -o env` in playwright.config.ts succeeds against the default project and force-sets VITE_SUPABASE_URL to it, overriding the caller's value (a stub `supabase` placed first on PATH did not help). Separately, `npx vite --mode test` through the shim receives fnox's hosted VITE_* values, which vite.config.ts's local-supabase-in-test-mode plugin deletes, so the app falls back to .env.test, which is the default stack, while the spec's own API clients use the caller's stack. Running node and npx from the node install directory (not the shims) kept both on the isolated stack. The plan's earlier note blamed a different `supabase` that fails; the observed cause is the pinned one succeeding. The live spec's localhost guard cannot tell one local stack from another.
status: done 2026-11-06
archived: 2026-11-26
resolution: won't fix -- decided 2026-11-06 by the owner: every local test run, the loop's included, uses the one shared local stack. A second stack was started only in the rare case of database work running alongside a loop run, so the bug it needs is rare too.

### DW-490: An open Daily keeps showing the invitation to link after the partner accepts, until Daily is left and reopened.
origin: epic 6 retrospective (Diff-scope review, R1), 2026-11-06
location: src/hooks/useDailyPickListener.ts:43-49 (`subscribePartnerEvents` handlers); src/hooks/usePartnerLinkListener.ts:80-100
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: `useDailyPickListener` registers only `daily_pick` and `onStatus` on the partner-event registry; `partner_linked` reaches only `usePartnerLinkListener`, which reloads the partner and pending requests but not the day. So an account whose request is accepted while Daily is open keeps seeing "Link with your partner" until it leaves Daily and comes back, or until the new partner's first pick reaches it through `showIfOnScreen`'s empty-screen rule (`dailyQuestionSlice.ts:202`), a path no test covers from an `unlinked` screen. A fix re-reads the day on `partner_linked`; the retrospective leaves open whether that waits for epic 7's Partner page rebuild.
resolution: `useDailyPickListener` now registers `partner_linked` on its subscriber and re-reads today's day (`loadDailyDay`) under the same `active` guard; the subscriber is held while the account is unlinked, as the topic is the account's own `mood-updates:<uid>`, and `mergeAnswer` replaces `unlinked` with the server's `ok`. Unit: `useDailyPickListener.test.ts` (a `partner_linked` calls `loadDailyDay`, and not after unmount). E2E: `tests/e2e/daily/daily-question-partner-linked.spec.ts`, two throwaway accounts: A sits on /daily showing the invitation, B accepts from its Partner tab, and A's Daily shows today's question with no reload. Both fail with the handler removed. `seedRequest` and `acceptFromPartnerTab` moved from `partner-connect.spec.ts` into `tests/support/helpers/partner-requests.ts` for both specs.
status: done 2026-11-06
archived: 2026-11-26

### DW-492: Daily's saved copy can show an old pairing's day for today after a relink or `reset_bot_daily_days`.
origin: epic 6 retrospective (Diff-scope review, R3), 2026-11-06
location: src/services/dailyDaysCopy.ts:71 (`readSavedDailyDay`), :103 (`mergeDailyDay`); src/stores/slices/dailyQuestionSlice.ts:163 (`mergeAnswer`)
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: `readSavedDailyDay` picks today's entry by date and rank across all `day_id`s, and `mergeDailyDay` never drops another `day_id` with the same `day`. After a reset or a relink this device never saw as `unlinked`, an old `both` entry is shown first. Online the server's answer replaces it, because `mergeAnswer` merges only within one `day_id`, so it flashes; offline it stays.
resolution: `mergeSnapshots` in `dailyDaysCopy.ts` drops every other `day_id` for a date the server has just answered, whichever partner it was read with, so an old pairing's entry is deleted on every date the new pair also answers and stays saved, hidden, only on the other dates. Each saved entry records the partner it was read with (`partner_id`, the newest tag wins; an entry saved before the tag reads as `null`). `readSavedDailyHistory` gives only the current partner's entries. `readSavedDailyDay` gives the current partner's and, since 26514052, an untagged one too, so a day saved before the tag still shows offline until the server's next answer for its date re-tags it; an entry tagged with another partner stays hidden. The cap and `prune` went with it. Unit: `dailyDaysCopy.test.ts` (date drop, tag, filter, legacy entry, no cap), `dailyQuestionSlice.partner.test.ts` and `dailyHistorySlice.test.ts`. E2E: the relink test in `tests/e2e/partner/partner-past-questions-offline.spec.ts`, throwaway accounts only: after an admin relink A shows none of the old pairing's questions offline, and the copy still holds its three done days, dates the new pair has not answered. It fails with the partner filter removed. Corrected 2026-11-25 (epic 7 retrospective, D8): the earlier text said a legacy entry is hidden and did not say the date drop deletes an old pairing's entry.
status: done 2026-11-07
archived: 2026-11-26

### DW-494: "{partner} gets it tomorrow" on the write sheet is false when partners are on different clocks and one is already past midnight.
origin: epic 6 retrospective (Diff-scope review, R5), 2026-11-06
location: src/components/DailyQuestion/WriteQuestionSheet.tsx:123; the written-question target-date rule (story 6.3, `submit_written_question`)
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: A written question goes to the first date after the source day with no `couple_days` row (6.3 Auto Run Result). A partner whose clock is already past midnight has created that row with a pool question, so the written one lands two days later while the sheet says tomorrow. Same-zone writers are refused once their own date ends (DQ006), so only partners in different time zones meet it. The choice between naming the target date on the sheet and always targeting the source day + 1 is the owner's (retrospective, Open questions).
resolution: The owner chose to name the real day the partner gets the question. Migration `20261107000000_daily_question_write_target_day.sql` replaces `daily_day_snapshot` (same signature, settings and grants, so `database.types.ts` is unchanged) and adds `write.target_day`, the date the day's written question is asked, or would be if written now: the `couple_days` row that asks it once asked; otherwise a walk over the pair's free dates after the day that takes, on each date, the question `assign_couple_day` would ask (the earliest waiting written question by `target_day`, then source day, then id), starting from the stored `target_day` or, with none, the target `record_written_question` would store. So a partner ahead who already opened tomorrow, and a second question waiting on the same target, both move the named day on. `record_written_question` and its stored `target_day` are unchanged; the snapshot copies both functions' rules, so the three must change together. `DailyDaySnapshotSchema` reads `target_day` as optional, so a snapshot saved in `daily-days` before the server sent it parses and reads as tomorrow. `WriteQuestionSheet` keeps today's wording while the date is the shown day + 1 (or missing) and otherwise names its weekday, parsed with `parseEventDate`: "Saturday", "Write Saturday's question?", "{partner} gets it on Saturday. You'll answer it too.", "Send for Saturday". pgTAP WRITE-064 to WRITE-072 (`42_daily_question_written_questions.sql`) pin the day + 1 and the next free date with nothing else waiting, the asked day, and two questions on one target (the second source day's sheet names the date after the target, before and after its write and once asked); DAILY-039 pins `write`'s keys. The refusal sentences (`DQ004` to `DQ006`) and the offline sentence still say "tomorrow's question". DW-498 records that the named day is read once, when the snapshot is.
status: done 2026-11-06
archived: 2026-11-26

### DW-499: The live Daily check once stalled on the writer's reload: the page sent no day read and missed the partner's pick broadcast.
origin: deploy run 42340556736 (merge of PR #486), Live Daily Check, attempt 1, 2026-11-06; attempt 2 passed unchanged
location: tests/live/daily-question-live.spec.ts:478 (the writer's `openDaily(pageA, () => pageA.reload())` after B's pick); src/components/DailyQuestion/DailyQuestion.tsx; src/stores/slices/dailyDaySlice.ts
source_spec: `tickets/epic-daily-question/tickets/story-after-every-deploy-a-test-checks-daily-on-the-real-website-plan.md`
severity: low
reason: After both bots picked (both `submit_daily_pick` calls 200), Claude Bot's page, the day's writer with the write sheet open, was reloaded and never sent `get_daily_day` in the 180 s test timeout; its failure screenshot still shows the waiting state under the sheet. The hosted edge logs also show no `daily_pick` broadcast to Claude Bot's channel after Claude Partner's pick, where the passing run at 04:23 UTC the same day sent one. Every server answer was 200, and Claude Partner's page showed the reveal. The page videos were cut short, so where the writer's page stopped is unknown. Reproduce with the live spec run repeatedly against the hosted site before changing code. 2026-11-26 triage: the run was 2026-11-07T04:56Z. The 180 s timeout means a matched request never answered, as the observer had no bound on the response (`observe-network-call.js:8-9`); 535fc097 replaced that observer with one that accepts only the loaded page's own read (`tests/live/daily-question-live.spec.ts:241-269`). In the 15 deploy runs since, 14 passed on attempt 1 and 1 failed with "No response" (45686746193), which 535fc097 fixed.
status: done 2026-11-26
archived: 2026-11-26
resolution: not reproduced in 15 later deploy runs; the observer that could hang on the left page's read was replaced by 535fc097, and the missing broadcast is what DW-488's no-reload step will check. Reopen with a seen-again line if the Live Daily Check stalls again.
decision: 2026-11-26 close — the owner closed it as not reproduced.

### DW-504: After a relink to a new partner within one session, the previous couple's streak can show under the new partner's name until the new read lands, or for good if it fails.
origin: spec-deferred 6244cfdb5f44
location: src/components/PartnerView/PartnerView.tsx
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: The slice answer is not keyed by partner; PartnerView shows any `ok` answer once a partner is present. Needs an unlink (no client action exists) and a new link in the same session. Rare; the fix adds a partner key to the stored answer.
resolution: `dailyQuestionSlice` clears the streak, its error and loading flag (and the history) when the shown partner changes from one non-null id to another in a session (`clearPairData`, from `api.subscribe`; a first link and a reload of the same partner clear nothing, and an identity change forgets the last id), and bumps `streakSeq` so a read in flight for the old pair writes nothing, to the field or the copy. The `daily-streak` copy now records the partner it was read with (`partner_id`, as `daily-days` does): `saveStreakAnswer(userId, answer, partnerId)` tags it and `readSavedStreak(userId, partnerId)` shows it only for the current partner, an untagged copy reading as partner `null`, so a failed read for the new partner no longer falls back to the old pair's streak. Unit: `coupleStreakSlice.test.ts` (relink, in-flight and failed reads, tag, untagged copy, first link, identity change), `dailyStreakCopy.test.ts`. E2E: `partner-past-questions-offline.spec.ts`, a throwaway A relinked from B to C shows C's name and no A-B streak card or question after a reload with the reads aborted.
status: done 2026-11-07
archived: 2026-11-26

### DW-506: The week strip's "Today" sits on the server's date for the viewer's stored zone, which can be a day off from the device while travelling until a Daily fetch records the new zone.
origin: spec-deferred 0339fde9918d
location: src/components/shared/StreakWeek.tsx:73,97; supabase/migrations/20261107010000_couple_streak.sql:108-114
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: get_couple_streak dates the viewer by user_time_zones (story 7.1's recorded residual risk); StreakCard labels the last week entry Today, as the server answers it. Pre-existing server behaviour, and the epic bars the client from working out a day's state. 2026-11-26 triage: the label is in `StreakWeek.tsx:97`, shared by the Partner page and Daily. The daily-days refresher (`dailyDaySlice.ts:225`) records the zone on every start and reconnect, but in parallel with the streak read (`localCopy.ts:198-202`).
status: done 2026-11-26
archived: 2026-11-26
resolution: accepted by design: the newest-reported zone wins (AD-3, AD-7), and travel corrects itself on the next Daily read.
decision: 2026-11-26 accept-by-design — the owner closed it together with DW-540: the viewer's stored zone is the newest one reported.

### DW-507: The offline-pick E2E cannot tell the drain's own streak re-read from the refresher's or the Realtime re-join's.
origin: spec-deferred 484f89571f2f
location: tests/e2e/daily/daily-streak.spec.ts (the "after a pick queued offline" test)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-daily-shows-the-streak-the-week-and-a-missed-day-plan.md`
severity: low
reason: On reconnect App.tsx:562-566 runs drainQueuedPicks() and refreshLocalCopies() together, and the daily-streak refresher (dailyQuestionSlice.ts registerLocalCopy) sends get_couple_streak without waiting for the pick; useDailyPickListener's SUBSCRIBED on re-join reads it again. So `rereadStreak` in the test may be the refresher's read, and the final orange-at-2 assertion would still pass if the `void get().loadCoupleStreak()` in drainOnce were removed. The drain's call is proven only by the unit test "a pick queued offline and drained later re-reads the streak only after the drain" (tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts). Isolating it in E2E needs the refresher and the Realtime re-join suppressed, more than a direct correction; the surface outcome (the chip updates after reconnect without a reload) is shown. 2026-11-26 triage: the reconnect readers are now `App.tsx:575` (`drainQueuedPicks`) and `:578` (`refreshLocalCopies`) in `handleOnline` (:560-579), the daily-streak refresher at `dailyStreakSlice.ts:99`, the drain's re-read at `dailyDaySlice.ts:363` and the re-join read at `useDailyPickListener.ts:79-83`.
status: done 2026-11-26
archived: 2026-11-26
resolution: accepted: the drain's streak re-read and its order are pinned by tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:382-393, which fails if the call is removed; isolating it in E2E would hard-code reader counts that DW-495 and DW-518 change.
decision: 2026-11-26 close — accepted as covered by the unit test.

### DW-508: The waiting sentence reads "when Your partner answers too." with a capital Y mid-sentence when the partner's name is missing.
origin: spec-deferred 254a73a92d5c
location: src/components/DailyQuestion/DailyQuestion.tsx:393
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-daily-shows-the-streak-the-week-and-a-missed-day-plan.md`
severity: low
reason: DailyQuestion.tsx:316 falls back to 'Your partner' when `state.partner?.displayName` is empty (users.display_name is nullable, and the partner copy can be unfilled or its read failed), and line 393 puts that value mid-sentence. The fallback predates this change and already reads "Waiting on Your partner" in DayCard. Rare (a linked partner normally has a name and the copy fills on sign-in) and the fix needs a separate lowercase value for mid-sentence use, so it is filed rather than patched.
resolution: `DailyQuestion` keeps `partnerName` ('Your partner' fallback) for the sentence starts and adds `partnerNameInline` ('your partner' fallback) for the mid-sentence uses: "Waiting on your partner", "The streak lights up when your partner answers too.", and the values passed to `StreakUp` ("You and your partner both answered.", "See your partner's pick") and `Milestone` ("You and your partner have answered together on N days."). Unit: `DailyQuestion.test.tsx` and `DailyQuestion.celebration.test.tsx` with a blank partner name.
status: done 2026-11-07
archived: 2026-11-26

### DW-509: A failed IndexedDB read of daily-celebrated is taken as "nothing stored", so the claim re-seeds over a good stored value.
origin: spec-deferred 2354bd4b96ec
location: src/services/dailyCelebrated.ts (claimCelebration)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-streak-s-1-plays-once-for-each-new-day-plan.md`
severity: low
reason: readCelebrated returns null both when nothing is stored and when readLocalCopy (src/services/localCopy.ts:97-105) catches a read error. claimCelebration treats null as absent and writes { held: streak.held, milestones: streak.milestones }, so one transient read failure silently drops that held total's +1 and replaces milestones with the server's count, which story 6 would then read as milestone screens already shown. Rare but real (an IndexedDB read failing while the write after it succeeds); the fix needs a read that tells "absent" from "failed", a new branch in the localCopy API rather than a direct correction. Story 6, which starts reading milestones, is the natural place to add it. Story 6 did not add it. Same root as DW-487: one `readLocalCopy` variant closes both (epic 7 retrospective, G2, 2026-11-07).
resolution: `claimCelebration` and `claimMilestone` read through `readLocalCopyStatus` (DW-487's read): on `failed` they write nothing, answering `NO_CELEBRATION` and `false`; absent and malformed values behave as before. Unit: `dailyCelebrated.test.ts`, failing the IndexedDB read once in each claim.
status: done 2026-11-25
archived: 2026-11-26

### DW-510: After an in-session unlink and relink to a different partner, the Partner page shows the previous pair's past questions under the new partner's name until the new history read lands, or indefinitely
origin: spec-deferred 744eb5a8fd58
location: src/components/PartnerView/PartnerView.tsx
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-lists-past-questions-marked-same-or-differe-plan.md`
severity: low
reason: dailyQuestionSlice.dailyHistory is cleared only by signedOutState(); partner_linked does not touch it (usePartnerStreakListener.ts), and PartnerView renders it as soon as `partner` is set. Rare: the app has no unlink action (src/components/Settings/PartnerPage.tsx l.13-14), so the unlink is server-side and the relink must happen in the same session. Fix: reset or key the history on the partner id when it changes; story 9 (saved days record the partner they were read with) is the natural home.
resolution: The same reset as DW-504: a new partner id clears `dailyHistory`, its error, loading flags and end flag, and bumps `historySeq` and a pair generation, so first-page and load-more reads in flight for the old pair write nothing to the field or the `daily-days` copy, and a list filled from the copy is dropped. Unit: `dailyHistorySlice.test.ts` (relink, in-flight and failed reads). E2E: the same relink spec as DW-504.
status: done 2026-11-07
archived: 2026-11-26

### DW-511: After an in-session relink to a different partner whose first history page is full, the history merge keeps the previous pair's older rows below it and shows them under the new partner's name.
origin: spec-deferred 0672eff09fcf
location: src/stores/slices/dailyQuestionSlice.ts
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-see-all-opens-every-past-question-with-the-running-count-plan.md`
severity: low
reason: loadDailyHistory's full-page branch keeps loaded rows older than the new page's oldest day (dailyQuestionSlice.ts), and nothing resets dailyHistory on a partner change, only signedOutState(). Needs an in-session relink (the app has no unlink action) to a pair that already has 30+ done days; a new pair's first page is short and replaces everything. Fix: reset or key the history on the partner id; extends story 7's deferred relink finding, whose natural home is story 9.
resolution: The relink now clears `dailyHistory` before the new partner's first page lands, so the full-page merge has no previous pair's rows to keep (and `historyFromCopy` is reset). Unit: `dailyHistorySlice.test.ts` (a new partner's full first page replaces a list filled for the old pair).
status: done 2026-11-07
archived: 2026-11-26

### DW-512: `daily-question-partner-linked.spec.ts` once failed in a full E2E run because a `get_daily_day` read was still in flight 15 s after A's channel joined.
origin: spec-deferred refactor-sweep-7-10
location: tests/e2e/daily/daily-question-partner-linked.spec.ts:95-101 (the `recurseUntil` that expects `inFlight` 0 before B accepts)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-refactor-sweep-plan.md`
severity: low
reason: In story 7.10's full chromium run (302 passed, this 1 failed) the check read `inFlight` 1 at its 15 s `POLL` timeout; the same spec then passed three runs in a row alone, and in the implementing agent's earlier full run. The account is a throwaway that stays unlinked until B accepts, and 7.10 changes nothing on that path (no partner change, no `get_daily_day` call). One `get_daily_day` read took more than 15 s under the suite's parallel load; DW-495 (each Daily read takes the pair's advisory lock and writes `user_time_zones`) is a likely cause, UNVERIFIED. The reruns replaced `test-results/`, so the failed run's trace is gone. A second full chromium run after the review patches passed all 303, this spec included. Reproduce by repeating the full chromium run, then read the slow request's server timing before changing the wait. 2026-11-26 triage: the named cause is ruled out: A is unlinked, so `get_daily_day` returns before `assign_couple_day` and takes no lock (`20261105210000_daily_question_own_clocks.sql:277-279`).
status: done 2026-11-26
archived: 2026-11-26
resolution: not reproduced: 0 failures in 27 attempts of the spec across the 17 main-push and scheduled Tests runs since 2026-11-07 that ran it, three weekly burn-ins included. Reopen with a seen-again line carrying the slow request's timing from the CI trace.
decision: 2026-11-26 close — not reproduced.

### DW-520: A sign-out between the last session check and the IndexedDB put can recreate the outgoing account's saved copy. UNVERIFIED as reachable.
origin: epic 7 retrospective (P1, story 7.3's residual risk), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/stores/slices/dailyStreakSlice.ts:136-138 (`loadCoupleStreak`: `isCurrent()`, then `saveStreakAnswer`); src/services/dailyDaysCopy.ts:225-227, :253-255; src/services/dailyCelebrated.ts:79-93, :121-126; src/stores/slices/partnerSlice.ts:214-245
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-streak-shows-offline-from-its-saved-copy-plan.md`
severity: low
reason: `isCurrent()` is checked before `saveStreakAnswer` is called, not inside the write, so a sign-out landing between the check and the put could write the `daily-streak` copy right after `deleteAccountCopies` removed it. `mergeDailyDay`, `mergeDailyDays` and `partnerSlice` have the same window. The row stays keyed by the outgoing account's id. 2026-11-26 triage: the locations moved with story 8.1's split (bf6a8a2d).
status: done 2026-11-26
archived: 2026-11-26
resolution: not reachable: every caller issues the put synchronously after its isCurrent() check, and getDb() is one cached handle (localCopy.ts:81-98, :130-131), so the put's transaction is created before any sign-out delete's; IndexedDB runs readwrite transactions in creation order (noted at partnerSlice.ts:242-243).
decision: 2026-11-26 close — not reachable.

### DW-523: A milestone screen is lost for good on a device when its +1 is cut short.
origin: epic 7 closure check, 2026-11-25
location: src/services/dailyCelebrated.ts:55-79 (`claimCelebration`); src/components/DailyQuestion/DailyQuestion.tsx:370-376, :428-445
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-every-25-days-the-milestone-screen-shows-its-badge-plan.md`
severity: medium
reason: The claim stores the new `held` and `milestones` before anything shows, and the milestone screen opens only from the +1's button, so a reload or leaving Daily during the +1 skips the milestone screen and no later open shows it ("a milestone never shows without the +1"). It contradicts R5, under which reaching a milestone shows its screen once per device, so it is a bug; story 7.6's plan had recorded it as by design. Owner's decision, 2026-11-25: if the +1 is cut short, the milestone screen shows by itself the next time Daily opens. The +1 itself is still not replayed. The file comments in `dailyCelebrated.ts` and `DailyQuestion.tsx` that state the old rule change with the fix; DW-521 is another way the claim is stored with nothing shown.
resolution: `claimCelebration` now stores the new `held` alone and leaves the stored `milestones` as the highest count shown; `claimMilestone` stores the count under the same lock just before the screen shows. A +1 cut short leaves the milestone owed (the stored held with a lower milestone count), and the next open of Daily shows it by itself, with no second +1. Only a +1 claimed before the mount's first claim counts as cut short, so Daily open in another tab never shows the milestone early; the claim also waits out a streak read in flight, so an owed milestone never comes up from the saved streak and is then replaced by a newer +1. Unit: `dailyCelebrated.test.ts`, `dailyQuestionSlice.celebration.test.ts`, `DailyQuestion.celebration.test.tsx` ("the +1 cut short"). E2E: `daily-streak-milestone.spec.ts`, a reload during the +1 and leaving Daily during the +1.
status: done 2026-11-25
archived: 2026-11-26

### DW-525: send-push does not check a pick's is_second against the posted kind, so a mis-posted daily_partner_picked or daily_both_answered sends the wrong copy and, because both kinds share the (daily_pick_id,
origin: spec-deferred 3f83caf550f5
location: supabase/functions/send-push/handler.ts resolveSource, daily_partner_picked / daily_both_answered
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-sender-knows-the-five-daily-pushes-plan.md`
severity: low
reason: getDailyPick (supabase/functions/send-push/index.ts) selects id, day_id, user_id; service_role may read is_second. Reachable only if a story 6 trigger's WHEN is wrong or a call with the shared secret is forged; reminders already get a posted/stored kind guard. Real low defect, deferred because users are unlikely to meet it (review 2026-11-25: blind-hunter, edge-case-hunter).
status: done 2026-11-26
archived: 2026-11-26
resolution: `getDailyPick` now selects `is_second`, and `resolveSource` answers no recipient and no payload when it disagrees with the posted kind (`daily_partner_picked` needs false, `daily_both_answered` true): 200, every count 0, no device listed, nothing claimed, so the matching post later still records. Unit: `handler.test.ts` (both mismatches, and a mis-post followed by the correct post). The sentence in `supabase/migrations/20261125000000_daily_push_sender.sql` (lines 17-20) that says send-push does not check `is_second` (DW-525) predates this fix and is left as written.

### DW-526: A daily reminder's sender is users.partner_id while its day and streak come from the reminder's couple_days pair, so a re-pairing between enqueue and send would name the new partner on the old pair's day.
origin: spec-deferred 184bc275beae
location: supabase/functions/send-push/handler.ts:471-513 (`resolveSource`; `getPartnerId` at :479)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-sender-knows-the-five-daily-pushes-plan.md`
severity: low
reason: resolveSource takes getPartnerId(reminder.user_id) and never compares it with the day's other seat; picks use otherInPair(day, ...). The ticket says the reminder's sender is the recipient's partner; the gap is a partner change within the seconds between the story 5 enqueue and pg_net's post. Real low defect, deferred because users are unlikely to meet it (review 2026-11-25: blind-hunter, edge-case-hunter, intent-alignment). 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is restored. Only `evening_partner` (:490) names the sender, and it reads no day; the morning push (:511) and `evening_self` (:502) ignore the sender.
status: done 2026-11-26
archived: 2026-11-26
resolution: moved to backlog story 6, which removes the evening_partner reminder, the only reminder that names the sender (handler.ts:490), and the 8 AM push; only evening_self remains, and it names nobody. Story 6 lists this entry.
decision: 2026-11-26 close — moved to backlog story 6.

### DW-527: tests/api/push-daily-sender.spec.ts fixes "today" and "two days ago" from the host clock when it seeds the pair, while send-push reads the recipient's date from its own now(), so a run that crosses
origin: spec-deferred 5c56c69dc1e9
location: tests/api/push-daily-sender.spec.ts setUpPair and the pick-kinds case (twoDaysAgo)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-sender-knows-the-five-daily-pushes-plan.md`
severity: low
reason: setUpPair takes today = isoDateDaysFromNow(0, new Date()) and seedPairDays writes a user_time_zones row in the host's zone; the pick-kinds case takes twoDaysAgo the same way. user_local_date(recipient, now()) then answers the next day after midnight, so the on-day partner-picked push is dropped as late and the "3-day streak", "Day 4" and "See ...'s pick." assertions miss. Real low flake, deferred because a run must straddle local midnight within seconds (follow-up review 2026-11-25: blind-hunter, edge-case-hunter); the fix is a guard (skip within a few minutes of local midnight) or re-deriving the date from user_local_date before each post.
status: done 2026-11-26
archived: 2026-11-26
resolution: `waitClearOfDailyTurns(testInfo)` (`tests/support/helpers/events.ts`; the pure rule `msUntilClearOfDailyTurns` is unit-tested in `tests/unit/helpers/events.test.ts`) sleeps until 10 s past a host-local midnight or 20:00 that falls inside the test's own timeout window (or within 10 s behind it) and extends the timeout by the wait, so the test starts clear of both turns; no skip. Called first in both tests of `push-daily-sender.spec.ts`, before `setUpPair`.

### DW-529: For partners on clocks four or more hours apart, the 8 PM evening_partner push can tell the earlier partner to nudge about a date the later partner can no longer pick, because the later partner's date
origin: spec-deferred 916c1600ab8a
location: supabase/migrations/20261126000000_daily_reminders_schedule.sql enqueue_daily_reminders, evening branch
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-8-am-and-8-pm-pushes-are-scheduled-on-each-person-s-cloc-plan.md`
severity: low
reason: enqueue_daily_reminders checks picks on the couple day for the recipient's own local date; record_daily_pick refuses a pick whose local date is not the day, and AD-17 refuses a nudge unless the day is the recipient's current date, so "Nudge them before midnight." asks for something neither partner can do. The intent and AD-9 state the evening_partner rule literally (only the recipient has picked, no spent evening nudge), so changing it needs an owner or architect decision. Real low defect, deferred because it needs partners far apart and the fix adds a branch (review 2026-11-26: blind-hunter, intent-alignment).
status: done 2026-11-26
archived: 2026-11-26
resolution: won't fix -- decided 2026-11-26 by the owner: keep the evening_partner rule as AD-9 states it. The owner and partner share one clock, so the far-apart case does not arise for them.

### DW-531: tests/api/push-daily-picks.spec.ts fixes today, yesterday and two days ago from the host clock when it seeds the pair, so a run that crosses host-local midnight between the seed and a pick fails
origin: spec-deferred cf4802363580
location: tests/api/push-daily-picks.spec.ts seed and submitPick
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-picks-push-the-partner-and-both-answered-plan.md`
severity: low
reason: The spec computes `today` with isoDateDaysFromNow(0, now) before seedPairDays, then submits today's pick with picked_at = new Date() for dayIds[today]; after midnight record_daily_pick refuses it with DQ001 (pick date is not the day's date), and user_local_date would also move the recipient's date so the on-date partner-picked push is dropped. The same low flake story 8.3 deferred for push-daily-sender.spec.ts. Real low flake, deferred because a run must straddle local midnight within seconds; the fix is a guard (skip within a few minutes of local midnight) shared by both specs.
status: done 2026-11-26
archived: 2026-11-26
resolution: `waitClearOfDailyTurns(testInfo)` (`tests/support/helpers/events.ts`; the pure rule `msUntilClearOfDailyTurns` is unit-tested in `tests/unit/helpers/events.test.ts`) sleeps until 10 s past a host-local midnight or 20:00 that falls inside the test's own timeout window (or within 10 s behind it) and extends the timeout by the wait, so the test starts clear of both turns; no skip. Called first in `push-daily-picks.spec.ts`, before the pair is seeded.

### DW-532: A sender whose clock is past midnight while the recipient's is still on the day can nudge about that day in a fresh slot of the sender's new date, which also spends that date's slot before the new day's question.
origin: spec-deferred 900939320814
location: supabase/migrations/20261126020000_daily_nudge.sql record_daily_nudge and daily_day_snapshot nudge block
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-server-takes-a-nudge-and-pushes-it-plan.md`
severity: low
reason: record_daily_nudge and the snapshot key the limit on (from_user, sender_local_date, slot) and require only user_local_date(partner, at) = the day (AD-17 as written). With A on UTC and B in New York, at 2030-09-11 02:00 UTC A (picked 09-10, B not) gets slot after_pick for 09-10, unspent, so a third nudge about 09-10 lands and A's 09-11 after_pick slot is spent before 09-11's question. Real low defect, deferred because it needs partners in different zones and a nudge after the sender's midnight, and the fix (also requiring the sender's own date to be the day, or keying on day_id) changes AD-17's rule, which is the architect's or owner's call (review 2026-11-26: blind-hunter, edge-case-hunter, intent-alignment). 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is restored.
status: done 2026-11-26
archived: 2026-11-26
resolution: moved to backlog story 6: criterion 10 and its Note "one nudge per sender per daily question" replace the slots and key the limit on the daily question.
decision: 2026-11-26 close — moved to backlog story 6, as the progress line below says.
progress: 2026-11-26 the owner superseded this entry's decision: backlog story 6 keys the limit as one nudge per sender per daily question and removes the two slots. Do not build the per-question-day migration from the decision line; story 6 closes this entry.
decision: 2026-11-26 per-question-day — the owner chose the standard practice: key the nudge limit on the day being nudged about, (from_user, day_id, slot), instead of (from_user, sender_local_date, slot), so crossing the sender's midnight neither adds a nudge about the old day nor spends the new day's slot. A migration changes record_daily_nudge, the unique key and the snapshot's spent read; AD-17 is updated to match.

### DW-533: record_daily_nudge reads the sender's stored zone twice (user_local_date, then daily_nudge_slot), so a zone written between the two statements gives the row a date from one zone and a slot from the other.
origin: spec-deferred 54bfbe5d4e23
location: supabase/migrations/20261126020000_daily_nudge.sql:154-155
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-server-takes-a-nudge-and-pushes-it-plan.md`
severity: low
reason: Under READ COMMITTED each statement in the volatile function takes a fresh snapshot, and get_daily_day may update user_time_zones from the same account's other device in between. Real low defect, deferred because it needs a zone change within the same milliseconds as a nudge; the fix is to read the zone once and derive both values from it (review 2026-11-26: edge-case-hunter). 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is restored.
status: done 2026-11-26
archived: 2026-11-26
resolution: moved to backlog story 6: removing the nudge slots removes daily_nudge_slot, the second zone read (20261126020000_daily_nudge.sql:154-155), and one read cannot mix two zones. Story 6 lists this entry.
decision: 2026-11-26 close — moved to backlog story 6.

### DW-534: tests/api/push-daily-nudge.spec.ts takes today from the host clock before seeding, so a run that crosses host-local midnight between the seed and the nudge fails spuriously.
origin: spec-deferred e25547d0886d
location: tests/api/push-daily-nudge.spec.ts setUpPair
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-server-takes-a-nudge-and-pushes-it-plan.md`
severity: low
reason: setUpPair seeds today with isoDateDaysFromNow(0, new Date()) and host-zone user_time_zones rows; after midnight user_local_date(recipient, now()) is the next date and send_daily_nudge refuses DQ009. The same low flake stories 8.3 and 8.6 deferred for push-daily-sender.spec.ts and push-daily-picks.spec.ts; the shared fix is a guard near local midnight (review 2026-11-26: intent-alignment).
status: done 2026-11-26
archived: 2026-11-26
resolution: `waitClearOfDailyTurns(testInfo)` (`tests/support/helpers/events.ts`; the pure rule `msUntilClearOfDailyTurns` is unit-tested in `tests/unit/helpers/events.test.ts`) sleeps until 10 s past a host-local midnight or 20:00 that falls inside the test's own timeout window (or within 10 s behind it) and extends the timeout by the wait, so the test starts clear of both turns; no skip. Called first in both tests of `push-daily-nudge.spec.ts`, before `setUpPair`; the repeat-in-slot refusal is covered too.

### DW-535: tests/e2e/daily/daily-question-nudge.spec.ts fails when a run crosses 20:00 or host-local midnight between the nudge and the reload.
origin: spec-deferred bdab4a51c247
location: tests/e2e/daily/daily-question-nudge.spec.ts after the nudge send
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: The server picks the slot (after_pick before 20:00 on the sender's stored zone, evening from 20:00) and the spec expects the button disabled after a reload; a reload after 20:00 reads the new slot unspent, and one after midnight reads a new day. The same low host-clock flake stories 8.3, 8.6 and 8.7 deferred for their specs; the shared fix is a guard near 20:00 and midnight (story 8.8 implementation, 2026-11-26).
status: done 2026-11-26
archived: 2026-11-26
resolution: `waitClearOfDailyTurns(testInfo)` (`tests/support/helpers/events.ts`; the pure rule `msUntilClearOfDailyTurns` is unit-tested in `tests/unit/helpers/events.test.ts`) sleeps until 10 s past a host-local midnight or 20:00 that falls inside the test's own timeout window (or within 10 s behind it) and extends the timeout by the wait, so the test starts clear of both turns; no skip. Called in `daily-question-nudge.spec.ts` before the pair's days are cleared.

### DW-536: The client keeps nudge.spent per (day_id, slot), while the server spends a slot per (sender-local date, slot), so a sender whose date has passed the shown day sees a greyed button the server would still accept.
origin: spec-deferred d00b99c79ea2
location: src/services/dailyDaysCopy.ts:73-82 (`keepNudgeSpent`), applied at dailyDaysCopy.ts:184 and src/stores/slices/dailyDaySlice.ts:218 (`mergeAnswer`)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: keepNudgeSpent keeps a stored {after_pick, spent: true} over a later {after_pick, spent: false} for the same day_id. With the sender far ahead of the partner (UTC+9 against UTC-5) and the day still on screen after the sender's midnight, the server opens a fresh after_pick slot on the sender's new date for the same day, and the button stays greyed. Same root cause as story 8.7's deferred sender-date crossing (AD-17 keys the limit on the sender's date); the snapshot carries no date to tell the two slots apart (review 2026-11-26: blind-hunter). 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is restored.
status: done 2026-11-26
archived: 2026-11-26
resolution: moved to backlog story 6: its Note "one nudge per sender per daily question" supersedes DW-532 and this entry, and removing the slots removes the per-slot spent rule.
decision: 2026-11-26 close — moved to backlog story 6, as the progress line below says.
progress: 2026-11-26 superseded with DW-532: backlog story 6 removes the slots, so the client's per-slot spent rule goes with them; story 6 closes this entry.
decision: 2026-11-26 follows-DW-532 — fixed by DW-532's per-question-day key: the client already keeps spent per (day_id, slot), which then matches the server.

### DW-539: A nudge request that times out after the server committed it shows "Your nudge could not be sent." although the push went out.
origin: spec-deferred 31cd9232798f
location: src/components/DailyQuestion/DailyQuestion.tsx:225-235 (`WaitingCard`); src/components/DailyQuestion/NudgeSheet.tsx:64-77; src/components/DailyQuestion/nudgeFailureMessage.ts:14-18
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: requestTimeout aborts the client request; the row and its trigger post may already be committed. The card shows NUDGE_FAILED_MESSAGE, and the re-read then greys the button (spent), so the line and the state disagree. Real low defect, deferred because it needs a timeout after commit; the fix needs a rule for when the re-read overrides the line that the intent does not give (review 2026-11-26: edge-case-hunter). 2026-11-26 triage: the nudge sheet (399766c6) shows the same line and is the surface story 6 keeps.
status: done 2026-11-26
archived: 2026-11-26
resolution: moved to backlog story 6: criterion 12 builds the rule recorded below ("unknown is not failed") on the after-answer prompt.
decision: 2026-11-26 close — moved to backlog story 6, as the progress line below says.
progress: 2026-11-26 the owner put this rule into backlog story 6 (criterion 12), on the after-answer prompt, since the waiting card loses its button; story 6 closes this entry.
decision: 2026-11-26 unknown-is-not-failed — the owner left the rule to standard practice: a send that times out or fails on the network is unknown, not failed. Show no line at first and re-read the day; if the re-read has the slot spent, show it as sent (button grey, no line); if not, show NUDGE_FAILED_MESSAGE and leave the button enabled (a retry cannot double-send: one nudge per slot is a unique key). A server refusal (DQ007 to DQ010, P0002) keeps today's behaviour.

### DW-540: The 20:00 re-read uses the device's clock while the server's slot uses the stored zone, which differ when the same account reads Daily from a second device in another zone.
origin: spec-deferred 24a822fb1e50
location: src/hooks/useDailyDayRereads.ts
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: get_daily_day stores the zone of whichever device read last; Daily's mount read stores this device's zone, so they agree unless another device of the same account in another zone reads in between. Then the timer fires at the wrong hour and the evening slot shows only on a return or reload (review 2026-11-26: edge-case-hunter, intent-alignment).
status: done 2026-11-26
archived: 2026-11-26
resolution: accepted by design: one account reading Daily from two devices in two time zones at once is not supported, and the newest-reported zone wins (AD-3, AD-7); the 20:00 re-read (F1c) goes with backlog story 6, which removes the nudge slots and that timer.
decision: 2026-11-26 accept-by-design — the owner closed it: the couple do not use one account on two devices in different zones.
progress: 2026-11-26 epic 8 retrospective (F1a, F1c). F1a: inside one `get_daily_day` the day is dated with the zone the request sends, while the stored zone is replaced only by a newer `reported_at` (`supabase/migrations/20261105210000_daily_question_own_clocks.sql:116-121, 282-286`). With a second device of the same account in another zone, the day comes from this device, and DQ009 and the scheduled pushes from the other device's zone. F1c: the 20:00:05 re-read (`src/hooks/useDailyDayRereads.ts`) fires once with no retry, so device clock skew past 5 s or a failed read leaves the evening slot unseen until a return or reload. Backlog story 6 removes the nudge slots, which covers F1c and the 20:00 timer this entry names; F1a remains.

### DW-541: tests/e2e/daily/daily-question-after-pick-nudge.spec.ts fails when a run crosses 20:00 or host-local midnight between the pick and the reload.
origin: spec-deferred 038b11dcab84
location: tests/e2e/daily/daily-question-after-pick-nudge.spec.ts after the nudge send
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-app-offers-a-nudge-right-after-a-pick-plan.md`
severity: low
reason: The server picks the nudge slot (after_pick before 20:00 on the sender's stored zone, evening from 20:00) and the first test expects the waiting button disabled after a reload; a reload after 20:00 reads the new slot unspent, and one after midnight reads a new day. The same low host-clock flake stories 8.3, 8.6, 8.7 and 8.8 deferred for their specs; the shared fix is a guard near 20:00 and midnight (story 8.9 implementation, 2026-11-26).
status: done 2026-11-26
archived: 2026-11-26
resolution: `waitClearOfDailyTurns(testInfo)` (`tests/support/helpers/events.ts`; the pure rule `msUntilClearOfDailyTurns` is unit-tested in `tests/unit/helpers/events.test.ts`) sleeps until 10 s past a host-local midnight or 20:00 that falls inside the test's own timeout window (or within 10 s behind it) and extends the timeout by the wait, so the test starts clear of both turns; no skip. Called at the top of the `setup` fixture in `daily-question-after-pick-nudge.spec.ts`, before the pair's days are cleared.

### DW-543: send-push judges whether a pick's day is the recipient's current date when it sends, not when the pick was made.
origin: epic 8 retrospective, 2026-11-26
location: supabase/functions/send-push/handler.ts:436-454 (`resolveSource`), :657-658 (the send-time `now`)
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Retrospective F1b. The trigger posts within seconds, and the sender compares the day with `user_local_date(recipient, now())` at send time. A first pick made just before the recipient's midnight and sent after it is dropped as late, and a second pick is worded "That day counts." though it was on the day. Backlog story 6 removes the partner-picked push, which takes the first half; the both-answered wording remains. 2026-11-26 triage: AD-10 reads `user_local_date(user_id, at)` and names an offline pick that lands after its day as late; it does not say whether `at` is the send, the insert (`created_at`) or `picked_at`.
status: done 2026-11-26
archived: 2026-11-26
resolution: accepted: push-copy.md:16 defines a late pick by the recipient's current date when the push is sent, which is what their Daily shows; the partner-picked half goes with backlog story 6.
decision: 2026-11-26 keep-send-time — the both-answered wording keeps judging the day by the recipient's date at send time.

### DW-544: push-daily-reminders.spec.ts's guard counts a throwaway pair left behind by a killed run. PLAUSIBLE, not reproduced.
origin: epic 8 retrospective, 2026-11-26
location: tests/api/push-daily-reminders.spec.ts:106 (the guard before the rpc)
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Retrospective F5 R4. The spec's throwaway `dailyrem-*` pair is removed by its cleanup, which a killed run never reaches. The next run's guard counts that pair as an account due in the window and stops before the rpc, so a red P0 api spec reads like a reminder bug. The fix is to exclude the spec's own prefix or delete leftovers before seeding. 2026-11-26 triage: confirmed by reading the spec (:86-98, :106-107), not reproduced; excluding the prefix alone fails `expect(morning.data).toBe(2)`, as DW-530 now records.
status: done 2026-11-26
archived: 2026-11-26
resolution: merged into DW-530
decision: 2026-11-26 merge — the same guard in push-daily-reminders.spec.ts:55-68, fixed once in DW-530.

### DW-545: send-push reads the couple's streak before it checks the recipient's switch.
origin: epic 8 retrospective, 2026-11-26
location: supabase/functions/send-push/handler.ts:448, 462, 505 (`getCoupleStreak`) against :669 (`isPushEnabled`)
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Retrospective F5 R5. `resolveSource` builds each daily kind with `couple_streak` before the handler reads the switch, so a kind the recipient turned off still costs a streak read and answers 500 when that read fails, though it would have been dropped. 2026-11-26 triage: the reads are `daily_both_answered`'s (:448), `daily_nudge`'s (:462) and the morning `daily_question`'s (:505). Story 8.3 put them before the switch on purpose (`story-the-sender-knows-the-five-daily-pushes-plan.md:208`), and its review rejected this finding as no wrong push (:166); a 500 claims nothing and pg_net does not retry.
status: done 2026-11-26
archived: 2026-11-26
resolution: accepted by design: the reads before the switch check are deliberate (story 8.3's plan); a switched-off push is dropped either way, and a 500 claims nothing.
decision: 2026-11-26 close — accepted by design.

### DW-483: A refused queued pick for a day no longer on screen is shown nowhere, and refused rows are never removed from the device.
origin: story 6.10 refactor sweep, from story 6.7's residual risks, 2026-11-06
location: src/stores/slices/dailyDaySlice.ts:349-351 (`drainOnce` marks a refused row `failed`), :228-240 (`showQueuedPicks`); src/services/pickQueue.ts:104-124 (no delete path for a failed row); src/components/DailyQuestion/DailyQuestion.tsx:656 (only the shown day's row)
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
reason: `drainQueuedPicks` marks a refused row `failed` and keeps it. Daily shows a failure only for the day on screen, so a pick refused for yesterday is never seen, and nothing deletes a failed row: it stays in `pick-queue` until a later pick for the same account and day replaces it, which cannot happen once that day is past. The queue survives sign-out by design, so the rows add up over time on a device that keeps meeting refusals. 2026-11-26 triage: the code moved to `dailyDaySlice.ts` in story 8.1's split (bf6a8a2d). Since 4583f571 the failure box shows the stored sentence alone.
status: done 2026-11-26
archived: 2026-11-28
resolution: loadDailyDay, after an ok server answer whose day is the device date, calls pruneFailedPicks -> new pickQueue.removeFailedQueuedPicksExcept(userId, dayId), which deletes only that account's failed rows for other days (never pending, never another account's) and refreshes dailyQueuedPicks; tested in tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts and tests/unit/services/pickQueue.test.ts.
decision: 2026-11-26 prune-silently — after a successful server answer for today, `loadDailyDay` deletes the signed-in account's `failed` pick-queue rows for other days, never another account's rows; no new copy, since the week strip and the cold banner already show that date as missed.

### DW-485: A queued pick waits for the next `online` event or start when another tab held the queue lock and closed before its pass finished.
origin: story 6.10 refactor sweep, from story 6.7's residual risks, 2026-11-06
location: src/stores/slices/dailyDaySlice.ts:377-385 (`drainOnce`, the `other-tab` branch waits and reloads the day), :583-590 (only `transient` and `failed` schedule a retry)
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
reason: When another tab holds `PICK_QUEUE_LOCK`, this tab waits for the lock, re-reads the day and leaves the retry to that tab ("Its own retry covers a transient stop there"). If that tab stopped on a transient failure and then closed, its retry timer is gone, and this tab sets none, so the row is sent only on the next `online` event or app start. 2026-11-26 triage: the code moved to `dailyDaySlice.ts` (bf6a8a2d). Besides the next `online` event or app start, a session or `isOnline` change also re-runs the drain: `App.tsx:603-611` (deps `:631`) calls `drainQueuedPicks` on every `onAuthStateChange` notification, `TOKEN_REFRESHED` included, about hourly at the local `jwt_expiry` of 3600 (the hosted value is UNVERIFIED).
status: done 2026-11-26
archived: 2026-11-28
resolution: drainOnce's other-tab branch now re-reads pending rows after the lock wait and day reload: rows left gives 'other-tab' (drainQueuedPicks schedules the backoff retry), none gives 'done' (cancels the timer), a session change gives 'stale'; tested in the 'another tab held the lock and let go' block of dailyQuestionSlice.pickQueue.test.ts (retry sends the row, no timer when the other tab sent it, none for a failed row or a changed session).

### DW-486: A `daily_pick` broadcast that lands while the channel re-joins and re-reads the partner is dropped, so the partner's pick shows only on the next open.
origin: story 6.10 refactor sweep, from story 6.6's review (rejected as low, kept as a residual risk), 2026-11-06
location: src/api/moodSyncService.ts:533-557 (`refreshChannelIdentity`, the null write at :539), fanned out before it settles at :777-794
source_spec: `tickets/epic-daily-question/tickets/story-the-partner-s-pick-shows-without-a-reload-plan.md`
severity: low
reason: On a re-join the registry nulls the partner snapshot while it re-reads `users`, and an event that arrives in that round trip is dropped after the `SUBSCRIBED` re-read has already run. Only re-joins are affected, and `new_mood` shares the window. The review declined the fix because it needs a new registry callback; the next Daily open re-reads. 2026-11-26 triage: `daily_nudge` (story 8.8, 54d788c9) shares the window with `new_mood`. Besides the next Daily open, a return to the app (`useDailyDayRereads.ts:62-65`) and the next re-join re-read. The 6.6 review's "needs a new registry callback" was an automated triage call: holding the broadcasts that arrive while the refresh runs, and dispatching them against the snapshot it wrote, needs none.
status: done 2026-11-26
archived: 2026-11-28
resolution: moodSyncService.ts counts refreshes in flight per entry (refreshChannelIdentity, cleared in the same tick) and parks new_mood/daily_pick/daily_nudge in arrival order (cap 50), then dispatches them in the settling refresh's finally against the snapshot it wrote (delivered on linked or an inconclusive restore, dropped on unlinked or no subscribers); tested in tests/unit/api/moodSyncSubscription.identity.test.ts (6 new tests, red without the hold).

### DW-491: The write sheet opens after a failed or offline read, though it is meant to wait for the server's answer.
origin: epic 6 retrospective (Diff-scope review, R2), 2026-11-06
location: src/components/DailyQuestion/DailyQuestion.tsx:553-556 (the mount read that sets `readFor`), :497-506 (`showWriteSheet`); src/stores/slices/dailyDaySlice.ts:145, :402-466 (`loadDailyDay`)
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: `readFor` is set after any `loadDailyDay()`, and `loadDailyDay()` never throws, so the sheet's wait, meant to keep a saved day whose turn was written on another device from opening it (comment at `:262-266`), passes offline or after a failed read too. Offline, Send is refused before any request and No thanks still works, so the cost is a sheet that should not have opened. A fix sets `readFor` only when the read answered from the server. 2026-11-26 triage: the comment is now at `DailyQuestion.tsx:548-552`. `readFor` also gates the nudge offer (:543) and the +1 claim (:574). Online it costs more: after a failed read, a send for a turn written on another device returns the stored question unchanged (`20261106000000_daily_question_written_questions.sql:186-191`), so the sheet closes as sent while the typed text is dropped.
status: done 2026-11-26
archived: 2026-11-28
resolution: The write sheet opens only once the server has answered for the shown day in this mount: DailyQuestion counts `dailyDayAnswers` from the mount (an answer for the day on screen, `dailyDayAnsweredId`), while the nudge offer and the +1 claim keep waiting on any finished read, so a failed or offline read never opens it; tested in dailyQuestionSlice.test.ts (dailyDayAnswers) and WriteQuestionSheet.test.tsx (failed, offline and re-read cases, red on old code).

### DW-493: A queued pick confirmed during a same-account re-login is never announced, so the partner sees it only when their Daily next reads the day (an open, a return to the app or a later re-read).
origin: epic 6 retrospective (Diff-scope review, R4), 2026-11-06
location: src/stores/slices/dailyDaySlice.ts:356-361 (`drainOnce`, the confirmed branch), :541-547 (`submitDailyPick`'s online path, the same skip)
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: After a queued pick is confirmed and removed, `if (!isCurrent()) return 'stale'` runs before `announceDailyPick`, though the comment above says the pick is committed "whatever the session did meanwhile". A same-account re-login during the send bumps `authSessionVersion` and skips the broadcast. A fix announces before the session check, since the announcement carries only the `day_id`. 2026-11-26 triage: the code moved to `dailyDaySlice.ts` (bf6a8a2d), and the online path at :541-547 skips the same way. Announcing before every check is wrong: after an account switch it would send the old pair's `day_id` to the new account's partner, because `announceDailyPick` resolves the partner from the current session (`dailyQuestionApi.ts:266-270`). The fix announces while the same account is signed in (`get().userId === requestedBy`).
status: done 2026-11-26
archived: 2026-11-28
resolution: The drain's confirmed branch and submitDailyPick's online path announce via announceConfirmedPick while get().userId === requestedBy, before the isCurrent() stale return; tests add same-account re-login (drain and online) and keep account-switch and sign-out no-announce cases, in dailyQuestionSlice.pickQueue.test.ts and dailyQuestionSlice.test.ts.

### DW-495: Opening Daily reads the day up to four times, and each linked read takes the pair's advisory lock and every read writes `user_time_zones`.
origin: epic 6 retrospective (Diff-scope review, R6), 2026-11-06
location: src/components/DailyQuestion/DailyQuestion.tsx:553-556 (mount read); src/hooks/useDailyPickListener.ts:79-83 (`SUBSCRIBED` re-read), :74-78 (`partner_linked` re-read); src/hooks/useDailyDayRereads.ts:54-65; src/stores/slices/dailyDaySlice.ts:402-466 (`loadDailyDay`; its refresher at :225)
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: Observed on the live site on 2026-11-07: one sign-in, then `/mood` to `/daily`, made 4 `get_daily_day` calls. 6.6's Design Notes accept two reads per open and 6.12 rejected a request-token guard twice as "overlapping loads"; filed so the cost is visible. Each call takes the pair's advisory lock and writes the caller's `user_time_zones` row. 2026-11-26 triage: `loadDailyDay` has no in-flight guard and is called from 10 sites. Only a linked read takes the lock (`assign_couple_day`, `20261106000000_daily_question_written_questions.sql:264`), while every read upserts `user_time_zones` (`20261105210000_daily_question_own_clocks.sql:269-275`). The rejections were automated triage calls, not owner decisions: 6.6's review rejected coalescing (it adds slice state), and 6.12's review rejected a request-token guard for the early-cleared loading flag. The fix keeps one read in flight plus one trailing pass, never a join-only coalesce.
status: done 2026-11-26
archived: 2026-11-28
resolution: Overlapping get_daily_day reads collapse to one in flight plus one trailing pass per signed-in identity and pair (`loadDailyDay`, dailyDaySlice.ts); a new session or pair starts a fresh read, a trailing pass is dropped when the identity changed, and a read frees the slot only while it holds it. `lookupPartnerId`'s users read is now bounded by `requestTimeout` (eb1fd874), so a stalled lookup cannot hold the slot. Tests cover the three-call count, a same-account re-login and slot ownership.

### DW-496: The day-changed notice can stay above a day that needs no pick.
origin: epic 6 retrospective (Diff-scope review, R8), 2026-11-06
location: src/components/DailyQuestion/DailyQuestion.tsx:443-449 (the notice state and `clearDayChanged`), :297 (`onSendStart` in DayCard's send), :658 (`onSendStart={clearDayChanged}`)
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: The notice is cleared only by the next Send (`onSendStart={clearDayChanged}`). When the re-read day is already picked, no Send is rendered, so the notice stays until Daily is reopened. 2026-11-26 triage: no Send renders while a queued pick is pending either (:319, :336-349), so the notice stays then too.
status: done 2026-11-26
archived: 2026-11-28
resolution: DailyQuestion drops the day-changed notice for good once the shown day offers no Send (state me/both or a pending queued pick), via shared offersSend/hasPendingPick helpers also used by DayCard; DailyQuestion.test.tsx covers picked, reveal, queued-pick, stays-with-Send and does-not-return-on-a-later-day cases (red on old code).

### DW-500: A linked Partner page shows only the partner's name, with no card, loading block or error, when the slice holds an `unlinked` streak answer (or null with nothing loading) while a partner is shown.
origin: spec-deferred df427a169e35
location: src/components/PartnerView/PartnerView.tsx:153-173 (the streak ternary ends in `: null` at :173)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: PartnerView.tsx falls through to null when `coupleStreak` is not `ok`, not loading and has no error. Reachable only when the server says unlinked while a saved or stale partner is still shown (a server-side unlink with no client action, or the partner read failing after one); there is no unlink feature. Rare; the fix adds a branch. Reported by blind-hunter, edge-case-hunter, verification-gap and intent-alignment. 2026-11-26 triage: the location gained its lines; the code is unchanged since b154eb31.
status: done 2026-11-26
archived: 2026-11-28
resolution: PartnerView.tsx: null streak with nothing loading or failed shows the existing loading block; an unlinked streak under a shown partner calls loadPartner once per answer via a status-keyed effect. Tests in PartnerView.test.tsx (red on old code, green now).

### DW-501: The Connect screen's typed email, shown search answer and error line are lost whenever `loadPartner` runs while the account is unlinked.
origin: spec-deferred 22a75e44ce54
location: src/stores/slices/partnerSlice.ts:165 (`loadPartner` raises `isLoadingPartner` whenever `partner` is null); src/components/PartnerView/PartnerView.tsx:129-143; src/components/PartnerView/PartnerConnect.tsx:37-40
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: That state now lives in PartnerConnect, which unmounts while `isLoadingPartner` is true, and partnerSlice.loadPartner raises the flag on every call when `partner` is null (partnerSlice.ts:165). In PartnerMoodView the state sat in the parent and survived. It needs a partner reload during typing (a reconnect refresh, or Retry). Rare; the fix keeps PartnerConnect mounted but hidden across loads, which adds branches. 2026-11-26 triage: fix the cause in the slice instead: `loadPartner` raises `isLoadingPartner` only while nothing has answered (`partner` null and `!partnerKnown`), as its own comment says, and PartnerView's `sawLoading` latch also counts `partnerKnown` so the `/partner/history` redirect still fires. Keeping PartnerConnect mounted but hidden, or lifting its state, would keep the flash, and lifting it would need a `signedOutState` entry for a typed third-party address.
status: done 2026-11-26
archived: 2026-11-28
resolution: partnerSlice.loadPartner raises isLoadingPartner only while partner is null and !partnerKnown (or while the load error is the screen shown), and PartnerView's sawLoading latch counts partnerKnown so the /partner/history redirect still fires; tested in tests/unit/stores/partnerSlice.localCopy.test.ts and src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx (real store, red without each change), and tests/e2e/partner passes. The narrower case left is DW-552.

### DW-502: The streak error card offers no Retry, so an online transient failure with nothing shown stays until Realtime re-joins or the page is reopened.
origin: spec-deferred 22cfebd7aa4f
location: src/components/PartnerView/PartnerView.tsx:166-172 (`partner-streak-error`, text only)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: PartnerView.tsx renders `partner-streak-error` with no action; only SUBSCRIBED, partner_linked, daily_pick, a partner change or a reconnect re-read. Rare (a failed online read with no streak yet); the fix adds a control. Story 3 owns the streak's failure and offline wording. 2026-11-26 triage: the fix reuses the existing online-only "Retry" button (`SECONDARY_BUTTON`, as `PastQuestionsPage.tsx:233-245` and `DailyQuestion.tsx:700-712` do), disabled while `coupleStreakLoading`; no new copy.
status: done 2026-11-26
archived: 2026-11-28
resolution: PartnerView.tsx: partner-streak-error gets an online-only SECONDARY_BUTTON Retry (partner-streak-retry, disabled while coupleStreakLoading) calling loadCoupleStreak. Tests in PartnerView.test.tsx cover online click and no Retry offline.

### DW-505: When `subscribePartnerEvents` rejects, usePartnerStreakListener logs and holds nothing, with no retry, so the Partner page gets no live re-reads until it is reopened, the device reconnects or the session changes.
origin: spec-deferred 7a52e464bc0a
location: src/hooks/usePartnerStreakListener.ts:76-78; the same `.catch` at src/hooks/useDailyPickListener.ts:92-94, src/hooks/usePartnerLinkListener.ts:110-112 and src/hooks/useDatesChangedListener.ts:89-91
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: usePartnerStreakListener.ts `.catch` only logs, the same pattern as useDailyPickListener. A registry failure is rare; the page still reads on open, on a partner change and on reconnect. The fix adds retry logic. 2026-11-26 triage: all four routed listeners have the same `.catch`; the realistic rejection is `supabase.realtime.setAuth()` (`moodSyncService.ts:907`). One shared fix retries on a bounded backoff, copying the registry's `RETRY_CONFIG` and `armMoodReopen` (`moodSyncService.ts:135-139`, `:731-761`), and stops on unmount, a session change or going offline; `usePartnerMood` and `PartnerMoodView` are left to epic 10.
status: done 2026-11-26
archived: 2026-11-28
resolution: New src/api/listenToPartnerEvents.ts (bounded backoff via new src/api/realtimeRetry.ts RETRY_CONFIG/retryDelay, shared with armMoodReopen) replaces the subscribe/.then/.catch in all four routed hooks; stops on cancel, offline at a retry, or 5 retries; tested in tests/unit/api/listenToPartnerEvents.test.ts plus a rejects-once-then-resolves test in each of the four src/hooks/__tests__ listener files.

### DW-513: After a server-side relink to a different partner, the +1 and milestone stay silent and Daily keeps the old pair's day.
origin: epic 7 retrospective (D1 and D2), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/services/dailyCelebrated.ts:70-101 (`claimCelebration`); src/stores/slices/dailyDaySlice.ts:295-319 (the pair-change subscriber; its resets at dailyStreakSlice.ts:156-163 and dailyHistorySlice.ts:223)
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: The `daily-celebrated` copy holds one `{ held, milestones }` per account and no partner, and `clearPairData` does not touch it, so a new pair's held total, which starts at 0, plays no +1 and shows no milestone until it passes the old pair's. `clearPairData` also keeps `dailyDay`, and Daily's read effect does not re-run on a partner change, so Daily shows the old pair's question and picks under the new partner's name until a remount, a re-join or a `partner_linked` broadcast re-reads the day. The app has no unlink, so this needs a server-side change of `users.partner_id`. No test covers a relink for the celebration. A fix tags the celebration with its partner (or deletes the kind in `clearPairData`) and re-reads the day there. 2026-11-26 triage: story 8.1's split (bf6a8a2d) replaced `clearPairData` with the `dailyDaySlice` pair-change subscriber; read each `clearPairData` above as that subscriber. Tag the celebration with its partner rather than deleting the kind there: the subscriber forgets its last partner on each identity change, so a delete misses a relink made while the app was closed. An untagged value counts as the current pair's and is tagged on its next write, as 26514052 did for days; afterwards AGENTS.md's `daily-celebrated` description needs its one-line edit.
status: done 2026-11-26
archived: 2026-11-28
resolution: daily-celebrated now stores partner_id (src/services/dailyCelebrated.ts); claimCelebration and claimMilestone take the partner from mergePartnerId in dailyStreakSlice.ts: another partner's value is re-seeded with no play, untagged counts as current and is tagged on its next write, no partner writes nothing (DW-549), and the kind stays under the lock with isCurrent() before each write. The dailyDaySlice pair-change subscriber clears dailyDay and re-reads it, and a pairEpoch guard covers loadDailyDay, refreshDailyDay, the drained and submitted pick, the written question and the nudge. Tests in dailyCelebrated.test.ts, dailyQuestionSlice.celebration.test.ts, dailyQuestionSlice.partner.test.ts and DailyQuestion.celebration.test.tsx (red with the reset removed); AGENTS.md's daily-celebrated sentence updated (df34ec23).

### DW-514: See all shows only its title when there is no past question, and offers no Retry when its first read fails online.
origin: epic 7 retrospective (D5 and what is left of D4), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/components/PartnerView/PastQuestionsPage.tsx:151-247
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: With `dailyHistory` `[]`, nothing loading and no error, `/partner/history` (reached by a reload or a direct URL) shows the title and "Same pick on 0 of your 0 days" and nothing else. D4, a failed load-more that was never retried, is fixed (a47a4c19, de3f3fb3, 1e85a54f, d16660d8), but its Retry needs rows (`days.length > 0`), so a failed first read with no rows shows the error box alone until a reconnect, a partner change, a live event or reopening the page reads again.
status: done 2026-11-26
archived: 2026-11-28
resolution: PastQuestionsPage.tsx takes history as an array or null; PartnerView passes dailyHistory through. [] shows a muted 'No past questions yet' card (partner-history-empty), null shows the loading block, and the Retry gate no longer needs rows. Tests in PastQuestionsPage.test.tsx; partner E2E specs pass under the stack lock (28 tests).
decision: 2026-11-26 empty-state — See all with no past question shows "No past questions yet" (the app's "No … yet" pattern, as `PhotoGallery.tsx:216`), and a failed first read with no rows gets the existing online-only Retry.

### DW-515: The cold banner says "Yesterday was missed" when the missed day can be the day before yesterday.
origin: epic 7 retrospective (D6), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/components/DailyQuestion/DailyQuestion.tsx:168-183 (`ColdBanner`; the words at :169-170)
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: The words come from `missed === 1` alone, and `missed` counts closed dates; a date closes only after both partners' midnights (AD-3). For the partner whose midnight comes first, yesterday stays open until the other's midnight, so in those hours the one missed date is the day before. It needs partners in different time zones. The copy is the owner's: name the date from `week`, or use a count such as "1 day was missed". 2026-11-26 triage: "The last {n} days were missed" has the same skew while yesterday is still open.
status: done 2026-11-26
archived: 2026-11-28
resolution: ColdBanner words come from coldBannerWords: Yesterday was only when the newest missed date in week is yesterday, else the weekday via parseEventDate; several missed keep The last {n} days were when yesterday is among them, else {n} days were; existing banner tests given real week fixtures and new weekday and count cases added in DailyQuestion.test.tsx (red on old code); daily-streak e2e still passes.
decision: 2026-11-26 name-the-day — the banner keeps "Yesterday was missed" only when the newest missed date in `week` is yesterday, and otherwise names that date's weekday ("Tuesday was missed, so it's frozen at 2."), read with `parseEventDate`; for more than one missed date it keeps "The last {n} days were missed" when yesterday is among them, and otherwise says "{n} days were missed".

### DW-516: A failed partner lookup saves a day, a history page or the streak with no partner tag.
origin: epic 7 retrospective (D7), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/stores/dailyPartnerIds.ts:26-40 (`mergePartnerId`); src/services/dailyDaysCopy.ts:173-192 (`mergeSnapshots`, the tag at :188); src/services/dailyStreakCopy.ts:48-61 (`saveStreakAnswer`)
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: `mergePartnerId` answers `null` for unlinked, for an error answer and for a throw, and the merge always writes the new tag, over a good one too; AGENTS.md's Known pitfalls name this null-for-two-states pattern. Reachable only when neither the store nor the saved `partner` copy has a partner (a first sign-in on a device), and only until the next good merge. Since 26514052 an untagged day still shows on Daily; untagged past questions and an untagged streak are hidden offline. A fix keeps a non-null stored tag when the lookup failed, or returns a status. 2026-11-26 triage: `mergePartnerId` moved to `src/stores/dailyPartnerIds.ts` (bf6a8a2d). It is also reached when the saved partner copy's read fails (`readSavedPartner`, `partnerSlice.ts:73-80`, reads through `readLocalCopy`). The fix returns a status, as `lookupPartnerId()` does: on an unknown partner the day merge keeps each stored entry's `partner_id` and the streak copy keeps its stored tag.
status: done 2026-11-26
archived: 2026-11-28
resolution: mergePartnerId returns a status; an unknown partner (error answer or throw) keeps each stored day entry's partner_id and the streak copy's stored tag, new entries stay untagged, and the added stored-copy read re-checks isCurrent() right before its write. Covered by tests/unit/services/dailyDaysCopy.test.ts, tests/unit/services/dailyStreakCopy.test.ts (including read-failure log, surviving copy, and session ending during the read) and dailyQuestionSlice.partner.test.ts.

### DW-517: The partner tag is asserted with a known partner on two of Daily's merge callers, and Daily's component fixtures use a partner state the app never reaches.
origin: epic 7 retrospective (D9 and D10), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:290,320; dailyQuestionSlice.writeQuestion.test.ts:100,202; dailyQuestionSlice.test.ts:291,479; dailyQuestionSlice.nudge.test.ts:88,193; src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:62-66; WriteQuestionSheet.test.tsx:81-83; DailyQuestion.celebration.test.tsx:108-110,204
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: `dailyQuestionSlice.partner.test.ts` checks `loadDailyDay`'s tag with a known partner and `dailyHistorySlice.test.ts` the history pages'; `drainQueuedPicks`, `refreshDailyDay`, `submitDailyPick` and `submitWrittenQuestion` are asserted only with no partner known, where `partner_id: null` is right. A call site that passed `null` would drop the day from offline past questions and no test would fail. Separately, `setPartner` and the write-sheet tests set `partner` without `partnerKnown`, though `partnerSlice.loadPartner` sets both together, so the saved-day reads in those tests run with no known partner. 2026-11-26 triage: `sendDailyNudge` (story 8.8, 54d788c9) joins the callers asserted only with no partner known (`dailyQuestionSlice.nudge.test.ts:88,193`), and `DailyQuestion.celebration.test.tsx` sets `partner` without `partnerKnown` too. `DailyQuestion.nudge.test.tsx` and `DailyQuestion.afterPick.test.tsx` are left to backlog story 6, which rewrites them.
status: done 2026-11-26
archived: 2026-11-28
resolution: Known-partner tag assertions added for drainOnce, refreshDailyDay, submitDailyPick, submitWrittenQuestion and sendDailyNudge beside the loadDailyDay, history and streak ones; DailyQuestion.test.tsx (partnerKnown follows a set partner), WriteQuestionSheet.test.tsx and DailyQuestion.celebration.test.tsx set partnerKnown together with partner as loadPartner does and tag the saved days they write. DailyQuestion.nudge.test.tsx and DailyQuestion.afterPick.test.tsx left for backlog story 6.

### DW-518: `get_couple_streak` is read from many places at once, and each read walks the pair's whole history.
origin: epic 7 retrospective (D11), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/components/DailyQuestion/DailyQuestion.tsx:555; src/components/PartnerView/PartnerView.tsx:81-87; src/hooks/useDailyPickListener.ts:64-83; src/hooks/usePartnerStreakListener.ts:52-66; src/stores/slices/dailyDaySlice.ts:363,549; src/stores/slices/dailyStreakSlice.ts:99 (refresher), :162 (the pair-change re-read)
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: Daily's mount, `SUBSCRIBED`, `daily_pick` and `partner_linked` in both listeners, each confirmed pick or drained row, the `daily-streak` refresher (each signed-in start and each reconnect) and `PartnerView`'s partner and `isOnline` effect each send one, and the function runs a `generate_series` over every date since the pair's first day. Performance only; DW-495 is the same over-read for `get_daily_day`. 2026-11-26 triage: the call sites moved with story 8.1's split (bf6a8a2d). `resetCoupleStreakForNewPair`'s re-read (`dailyStreakSlice.ts:162`) is one more, and `streakSeq` only discards older answers (`dailyStreakSlice.ts:131`), so every call still sends a read.
status: done 2026-11-26
archived: 2026-11-28
resolution: Overlapping get_couple_streak reads collapse to one in flight plus one trailing pass per identity and pair (`loadCoupleStreak`, dailyStreakSlice.ts); `resetCoupleStreakForNewPair`'s pairEpoch bump starts a fresh read, and while a trailing pass is requested the running pass's answer shows with `coupleStreakLoading` still true. Tests cover the three-call count, a pair change, slot ownership and the held loading flag.

### DW-519: A second celebration claim in one Daily mount can replace the overlay that is playing. PLAUSIBLE, not reproduced.
origin: epic 7 retrospective (D12), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/components/DailyQuestion/DailyQuestion.tsx:573-608 (the claim effect; its gate at :573-574, `setCelebration` at :597-603)
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
reason: The claim effect claims each `ok` streak shown. If the saved copy is above the stored celebration and the server's answer is higher again, both claims play, and the second `setCelebration` resets `stage` to `'up'`, even during the milestone screen. The effect waits for the mount's own day read, which narrows the window. Reproduce before changing code. 2026-11-26 triage: since dcb93efe a mount's own saved and server answers make one claim (the `!streakLoading` gate at :573-574); what remains is a re-read answering a higher held total while the +1 or the milestone screen is up (a `daily_pick`, a drained pick, the reconnect refresher). The mechanism is confirmed by reading the code; only the real-app case is unreproduced.
status: done 2026-11-26
archived: 2026-11-28
resolution: The claim effect in DailyQuestion.tsx now updates an overlay that is already up (the newer streak, the milestone kept if either claim had one) and keeps its stage, and continueFromStreakUp no longer writes back a stale streak; built test-first in DailyQuestion.celebration.test.tsx (stored 24, answer 25 with a milestone, continue to the milestone screen, answer 26; red before the fix).
decision: 2026-11-26 never-restart — a newer claim while the +1 or the milestone screen is up updates the shown streak (the newer held total, the milestone kept if either claim had one) and keeps the overlay on its stage; built test-first with the existing component harness.

### DW-521: Offline, a short-lived Daily mount can claim the +1 and unmount before playing it. UNVERIFIED.
origin: epic 7 retrospective (P1, story 7.5's residual risk), 2026-11-07; re-checked on main 8696807a, 2026-11-25
location: src/components/DailyQuestion/DailyQuestion.tsx:562-608; src/services/dailyCelebrated.ts:70-101; src/stores/slices/navigationSlice.ts:214-285 (`setView`'s walk through Home)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-streak-s-1-plays-once-for-each-new-day-plan.md`
severity: low
reason: A dock tap from a page above Home mounts Daily, unmounts it and mounts it again within milliseconds. The claim waits for the mount's own day read, which guards that online; offline the saved day answers almost at once, so the first mount could store the held total with nothing left to play it on, and that +1 is lost on the device (its milestone, if any, shows on the next open since DW-523). 2026-11-26 triage: since dcb93efe the claim also waits out the streak read (offline, one more saved-streak read), and mount 2 then shows an owed milestone at once, without its +1. Reproduce first with an offline variant of `daily-streak-up.spec.ts`'s Partner-to-Daily dock scenario: if it stays green, keep the spec as the guard and close this entry as not reachable; if the +1 is lost, `claimCelebration` re-checks inside its lock, right before the write, that the mount can still show it, as `claimMilestone` does.
status: done 2026-11-26
archived: 2026-11-28
resolution: not reachable: the offline Partner-to-Daily dock-tap variant added to tests/e2e/daily/daily-streak-up.spec.ts plays the +1 on the mount that stays (3 of 3 runs, plus the full spec, on the shared local stack), so it stays as the guard and claimCelebration gained no canShow re-check.

### DW-522: Offline, Past questions can show fewer days than the count above them.
origin: epic 7 closure check, 2026-11-25
location: src/components/PartnerView/PartnerView.tsx:81-87; src/stores/slices/dailyHistorySlice.ts:91-163 (`loadDailyHistory`; the copy fill at :151-161), :165-221 (`loadMoreDailyHistory`); src/components/PartnerView/PastQuestionsPage.tsx:87-91 (the pager stops after the offline refusal)
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-past-questions-show-offline-plan.md`
severity: low
reason: The Partner page reads only the newest 30 done days, and older pages reach the `daily-days` copy only when See all is scrolled to them online. A couple past 30 done days that never scrolled sees, offline, 30 rows under "of your N days", and the copy fill sets `dailyHistoryEnd`, so nothing says there are more. Going offline with the page already loaded also hides older days that are saved: the copy fills the list only while it is `null`, and the pager stops after the offline refusal. The epic's 2026-11-07 decision removed the 31-day cap so the rows match the count. `partner-past-questions-offline.spec.ts` covers only a list paged to its end before the reload. 2026-11-26 triage: the history code moved to `dailyHistorySlice.ts` (bf6a8a2d).
status: done 2026-11-26
archived: 2026-11-28
resolution: dailyHistorySlice.ts: fillCopyInBackground pages older done days into the daily-days copy only after a full first page (stops at a short or no-progress page or when saved done days reach streak.done; session and pair re-checked before each write), and an offline refusal of the first page or a 'more' with rows shown appends saved older rows and sets historyFromCopy and dailyHistoryEnd; tested in tests/unit/stores/dailyHistorySlice.test.ts (15 new, 10 red on old code) and tests/e2e/partner/partner-past-questions-offline.spec.ts (2 new specs, red on old code at 30 of 65 saved).
decision: 2026-11-26 background-fill — while online, page every remaining done day into the `daily-days` copy in the background (into the copy only) until the end, or until the saved done days reach `streak.done`; and on an offline refusal with rows shown, append the saved rows older than the oldest shown and set `historyFromCopy` and `dailyHistoryEnd`, so the next online first page replaces the list and paging resumes.

### DW-524: `new-date-forms.spec.ts`'s add-an-anniversary test failed two weekly burn-ins while loading the partner's Dates list.
origin: epic 7 closure check, from the scheduled Tests runs, 2026-11-25; not this epic's work
location: tests/e2e/settings/new-date-forms.spec.ts:137-144 (the partner's anniversaries observer, set up after the UI sign-in at :131-135)
severity: low
reason: Run 42464385749 (2026-11-08, Burn-In Shard 1/3): the 60 s test timeout ran out at line 144 waiting for the partner's read after `partnerPage.goto('/settings/dates')`. Run 43697149176 (2026-11-15, the same shard): "No response received for the request", with the `goto` at line 143 still waiting for "load". Run 45008070746 (2026-11-22) passed. Both stop in the second browser context's first load; the cause is unknown. The reports were kept 7 days, so the traces are gone. Reproduce with the spec repeated before changing a wait. 2026-11-26 triage: both stop on the navigation from the signed-in Home page to `/settings/dates`: the observer is set up after the sign-in, which starts the anniversaries refresher (`datesSlice.ts:292-294`), so it plausibly latches onto Home's refresher read, which the navigation cuts off (a null response on 11-15, a response that never settles on 11-08); the same mechanism as DW-280 and 535fc097. The fix moves the live spec's `observeRpcAfterNavigation` (`tests/live/daily-question-live.spec.ts:241-269`) into a shared helper that accepts only the loaded document's request and bounds its response wait.
status: done 2026-11-26
archived: 2026-11-28
resolution: Added tests/support/helpers/read-after-navigation.ts (observeReadAfterNavigation, generic over method, accepts only requests sent after the main frame commits, named ReadAfterNavigationTimeoutError on both waits); used by new-date-forms.spec.ts, cross-device.spec.ts (anniversaries read) and the live spec; tested by tests/unit/helpers/read-after-navigation.test.ts plus a forced-race run (old wait 4/4 fail, new 5/5 pass) and 50/50 unforced.

### DW-537: After a P0002 refusal (the pair changed) the nudge's re-read of the same day_id fails too, so the stale waiting card keeps an enabled button that fails on every tap.
origin: spec-deferred 50678f62b2da
location: src/stores/slices/dailyDaySlice.ts:646 (`sendDailyNudge`'s re-read), :468-491 (`refreshDailyDay`, which only logs at :489)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: sendDailyNudge starts refreshDailyDay(dayId) on any non-offline failure; get_daily_day_by_id answers P0002 for a day outside the current pair, and refreshDailyDay only logs. Real low defect, deferred because it needs an unlink between showing the card and tapping, and the fix (loadDailyDay on P0002) adds a branch the plan does not settle (review 2026-11-26: blind-hunter). 2026-11-26 triage: it needs a server-side change of `users.partner_id`, as the app has no unlink action (`src/components/Settings/PartnerPage.tsx:13-14`) and `accept_partner_request` refuses a linked user (`20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:170-175`). Waits for story 11.1: the waiting card's button stays beside the prompt (criterion 6), both keep an enabled Nudge after a P0002, and criterion 16's new re-read meets the same dead end. Then a small bundle with DW-547 (nudge-failure-path): a P0002 from `refreshDailyDay` falls back to `loadDailyDay`, which also covers the broadcast re-reads at `useDailyPickListener.ts:66,72`; the fix covers both the prompt and the waiting card's button.
status: done 2026-11-28
archived: 2026-11-28
resolution: cannot happen (dw-resolve 2026-11-28): Close it: only a hand edit of the database can remove a link, and reopening Daily fixes the screen. Evidence: dailyDaySlice.ts:663, :877; PartnerPage.tsx:13-14; 20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:170-175; 20251203000001_create_base_schema.sql:19; grep for deleteUser, delete_account, unlink and disconnect_partner in src, supabase/functions and supabase/migrations found no unlink or account deletion.

### DW-542: The live check's turn guard reads the host clock, so a local run on a host not on UTC can cross the bots' UTC midnight and, on bot A's writing day, fail on the wrong sheet.
origin: spec-deferred 04fbea10cd5f
location: tests/live/daily-question-live.spec.ts:362 (the `waitClearOfDailyTurns` call with no zone), :408-417 (the `openedA.snapshot.write.mine` branch); tests/support/helpers/events.ts:233-258
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-after-every-deploy-the-live-check-also-sends-a-nudge-plan.md`
severity: low
reason: The spec picks its branch from A's `snapshot.write.mine` at open, but `showWriteSheet` (src/components/DailyQuestion/DailyQuestion.tsx:496-505) also needs `snapshot.day` to equal the device date. After a midnight crossing no write sheet shows and the nudge sheet does, so `daily-write-sheet` toBeVisible fails. It is real but rare (a crossing in the seconds between the open and the pick), and the spec already failed on a midnight crossing between A's pick and B's read. Routed here rather than rejected (the build's persistent fact for unlikely lows): the fix is a UTC-midnight guard, and `waitClearOfDailyTurns` reads the host clock, not UTC. 2026-11-26 triage: `showWriteSheet` is now at `DailyQuestion.tsx:497-506`. The guard builds the 00:00 and 20:00 turns on the host clock (`events.ts:233-241`), while the bots run on UTC (`daily-question-live.spec.ts:68`, `:373`; `playwright.live.config.ts:34`). The progress line holds for deploy runs, but backlog story 6's criterion 14 is checked in local mode on a host not on UTC, and story 6 keeps the write-sheet branch. The fix gives `waitClearOfDailyTurns` and `msUntilClearOfDailyTurns` an optional zone that builds the turns with `Date.UTC`, passed at :362 only.
status: done 2026-11-26
archived: 2026-11-28
resolution: msUntilClearOfDailyTurns/waitClearOfDailyTurns take optional timeZone 'UTC' (turns built with Date.UTC) in tests/support/helpers/events.ts; daily-question-live.spec.ts passes 'UTC' at the one call and its comment is updated; five new cases in tests/unit/helpers/events.test.ts (TZ=America/New_York) fail without the fix and pass with it.
progress: 2026-11-26 `ea53dabb` (PR #513 review) runs `waitClearOfDailyTurns` before the reset, and the deploy runner is on UTC, so a deploy run waits past both UTC turns and this crossing cannot happen there. It remains only for a local live run on a host not on UTC. Backlog story 6 rewrites the live check's nudge step.

### DW-546: Three daily push api specs hand-write the couple-day lookup and the linked-pair recipe that shared helpers already give.
origin: epic 8 retrospective, 2026-11-26
location: tests/api/push-daily-nudge.spec.ts:47-82; tests/api/push-daily-sender.spec.ts:63-100; tests/api/push-daily-picks.spec.ts:58-82; tests/api/push-daily-reminders.spec.ts:149-150
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Retrospective F6 (duplication map). Each spec queries `couple_days` by sorted `user_a`/`user_b` itself, although `tests/support/factories/daily-question.ts` exports `readPairDayIds` and `orderedPair`; two specs also copy the `setUpPair` recipe and redeclare `type Cleanup`. AGENTS.md, Shared test helpers (DW-313). The 8.5 and 8.6 reviews moved the other helpers into `tests/support/helpers/push-requests.ts` and left these. 2026-11-26 triage: correction: `daily-question.ts` orders the pair with the module-private `orderedPair` (:220) and reads the pair's day ids with `readPairDayIds` (:225, ids only, no dates), and `type Cleanup` is exported by `tests/support/fixtures/cleanup.ts:51`; `push-daily-reminders.spec.ts:149-150` is a fourth instance. The fix gives the factory one read of the pair's days as a date-to-id map, exports the pair ordering, and moves the linked-pair recipe into `tests/support/helpers/push-requests.ts`, with no assertion changed.
status: done 2026-11-26
archived: 2026-11-28
resolution: daily-question.ts gains readPairDayIdsByDate and exports orderedPair; setUpPair moved to helpers/push-requests.ts (typed with Cleanup from fixtures/cleanup); sender, picks and nudge specs drop their couple_days lookups, setUpPair copies and type Cleanup, and reminders' psql pick insert uses orderedPair; verified by typecheck, eslint and the four api specs (6 tests passed) under the stack lock with functions served.

### DW-549: With no known partner and no connection, Daily's +1 never plays on that device until a partner is known.
origin: review of the deferred-work agent run (bundle daily-celebration-claim-scope, DW-513), 2026-11-26
location: src/stores/slices/dailyStreakSlice.ts (`claimStreakCelebration`, `claimPartnerId` through `mergePartnerId`)
severity: low
reason: By DW-513's rule a claim writes nothing without a known partner, and `mergePartnerId` falls back to a `lookupPartnerId()` network read, so a device with no partner in the store and no saved partner copy (a first sign-in) claims nothing while offline; the +1 plays on the next online open. It errs on the safe side and follows from the rule, so it was recorded rather than changed. 2026-11-28 triage: the premise does not hold: a device with no saved partner has no stored celebration either (sign-out deletes both kinds), so the first claim would only seed without a play (dailyCelebrated.ts:113-117); no +1 is lost.
status: done 2026-11-28
archived: 2026-11-28
resolution: cannot happen (dw-resolve 2026-11-28): Close it: such a phone has never stored a "+1", so its first streak check only records the count and plays nothing, online or offline. Evidence: dailyCelebrated.ts:113-117; dailyPartnerIds.ts:12-43; dailyStreakCopy.ts:33-42; localCopy.ts:159; authSlice.ts:70.

### DW-553: lookupPartnerId's session reads and supabase-js's token wait before each request are still unbounded, so a stalled token refresh can hold the single-flight Daily read slot.
origin: review of the deferred-work agent run (follow-up eb1fd874 to DW-495), 2026-11-26
location: src/api/supabaseClient.ts:368 (`getSession`), :394 (`sessionMismatch`); the session read supabase-js does before `fetch`
severity: low
reason: eb1fd874 bounded the users read with `requestTimeout`, but the two session reads and the SDK's token read before each request are not, and an abort signal is not checked during them. Every Daily RPC has the same gap, so it predates the single-flight change; with one pass in flight per identity, a stall there also delays the re-reads queued behind it. 2026-11-28 triage: the gap is not Daily-specific: every data request awaits the token in supabase-js fetchWithAuth (dist/index.mjs:339) before fetch, and auth requests pass unbounded through createSessionGuardedFetch (authStorage.ts:177-179); AbortSignal.timeout starts at build time, so a request whose token wait outlasts 30 s aborts as soon as fetch starts.
status: done 2026-11-28
archived: 2026-11-28
resolution: accepted, not fixed (dw-resolve 2026-11-28): Close it: it needs the sign-in server to hang, it stalls the whole app rather than Daily alone, and the only real fix risks signing people out.
decision: 2026-11-28 close-accepted — owner accepted the dw-resolve triage recommendation

### DW-554: On a device with nothing saved, the first +1 is lost when the day finishes before Daily's first claim answers.
origin: investigation of a partner-streak.spec.ts:190 failure during the deferred-work agent run, 2026-11-26
location: src/services/dailyCelebrated.ts:115-118 (`claimCelebration` seeds without playing when nothing is stored); src/components/DailyQuestion/DailyQuestion.tsx:680-681 (the claim waits for `readFor` and a settled streak)
severity: low
reason: With nothing saved for the account and partner, the first claim stores the streak's total and plays nothing (the first-read rule), so when both partners pick before this device's first claim answers, that day's +1 is never shown. On main the window is the mount's own reads (about 250 ms); the single-flight change widened it until c2b90f5d settled each caller after its own pass. main never failed in 38 CI runs; a test could wait for `data-streak-claimed="0"` before the partner picks, but on its own that would hide a regression rather than fix the race.
status: done 2026-11-28
archived: 2026-11-28
resolution: accepted, not fixed (dw-resolve 2026-11-28): Close it: at most one missed animation per phone, and the rule behind it stops a new phone replaying every old "+1".
decision: 2026-11-28 close-accepted — owner accepted the dw-resolve triage recommendation

### DW-556: A device clock behind the server's keeps the nudge controls enabled after the server's closing instant, so each tap gets DQ009 and "Your nudge could not be sent." until the device clock catches up.
origin: spec-deferred 1d83c4e1a88d
location: src/stores/slices/dailyDaySlice.ts (sendDailyNudge refusal path); src/components/DailyQuestion/useNudgeSend.ts (useNudgeClosed)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
reason: daily_day_snapshot does not null closes_at after the instant (DAILY-NUDGE-053) and useNudgeClosed compares closes_at with the device clock, so after a DQ009 refusal the re-read leaves the control offerable while Date.now() < closes_at. Real, low: needs clock skew at the end of the partner's day; a fix (closing the source on DQ009, or the server sending its own now) adds a branch the plan does not settle (review 2026-11-27: blind-hunter).
status: done 2026-11-28
archived: 2026-11-28
resolution: accepted, not fixed (dw-resolve 2026-11-28): Close it: the gap lasts as long as the phone's clock is off, normally under a second, and no nudge is lost.
decision: 2026-11-28 close-accepted — owner accepted the dw-resolve triage recommendation

### DW-558: A DQ010 "already sent" ending whose re-read fails marks the source sent only in memory, so an offline reload from the saved copy offers that control again until the next tap.
origin: spec-deferred 453b05826acf
location: src/stores/slices/dailyDaySlice.ts (sendDailyNudge, DQ010 branch)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
reason: sendDailyNudge applies withNudgeSent to the shown day only; the daily-days copy is written only from a successful server answer (AGENTS.md), and the refusal carries no snapshot. The next tap online is refused DQ010 again and ends as sent. Real, low: needs DQ010, a failed re-read and an offline reload (review 2026-11-27: edge-case-hunter).
status: done 2026-11-28
archived: 2026-11-28
resolution: accepted, not fixed (dw-resolve 2026-11-28): Close it: no extra nudge can go out, the next online load fixes the button, and a fix would bend the rule that the saved copy only changes from a full server answer.
decision: 2026-11-28 close-accepted — owner accepted the dw-resolve triage recommendation

### DW-559: The nudge prompt unmounts at the closing instant even while its send or the re-read after a lost answer is in progress, cutting short criterion 16's disabled-until-re-read.
origin: spec-deferred 8aaa08e2e72d
location: src/components/DailyQuestion/DailyQuestion.tsx (showNudgeSheet)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
reason: showNudgeSheet requires !promptClosed, so the sheet goes at closes_at whatever useNudgeSend's busy state; the outcome of a send in flight at that instant is then never shown on the prompt. Real, low: needs a send in flight at the end of the partner's day; keeping the sheet while busy means lifting the busy state into DailyQuestion (review 2026-11-27: intent-alignment).
status: done 2026-11-28
archived: 2026-11-28
resolution: accepted, not fixed (dw-resolve 2026-11-28): Close it: after that moment no nudge can be sent anyway, and keeping the pop-up open would only show a Nudge button that every tap fails.
decision: 2026-11-28 close-accepted — owner accepted the dw-resolve triage recommendation

### DW-560: The story 11.2 migration fails the deploy if an old daily-reminders cron run inserts a morning row between its DELETE and the narrowed kind check, or deadlocks with that run.
origin: spec-deferred ee5355ecc051
location: supabase/migrations/20261127010000_three_daily_pushes.sql (the DELETE, ALTER TABLE and DROP TRIGGER steps)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-three-daily-pushes-and-three-switches-plan.md`
severity: low
reason: 20261127010000_three_daily_pushes.sql deletes morning and evening_partner rows, then adds daily_reminders_kind_check (kind = 'evening_self'); nothing stops the old enqueue_daily_reminders (still live until the file commits) from committing a morning row in between, which the ALTER's validation then rejects with 23514, and a cron run holding daily_picks while waiting on daily_reminders can deadlock with the file's DROP TRIGGER on daily_picks. Real, low: needs a deploy inside a hosted user's 08:00-08:30 tick, during the milliseconds the migration runs; the failure rolls the file back and stops deploy.yml before the functions and site, so a rerun succeeds. A single LOCK TABLE does not settle it, because the cron run touches daily_picks before and after daily_reminders (review 2026-11-27: quick).
status: done 2026-11-28
archived: 2026-11-28
resolution: cannot happen (dw-resolve 2026-11-28): Close it: the risky database update already ran on the real server without a problem, and it never runs there again. Evidence: gh run view 46032571814 --log: Applying migration 20261127010000_three_daily_pushes.sql (16:19:24.2865Z), Finished supabase db push (16:19:24.5710Z), conclusion success; git log: 3b2261d0 reached main through 34a6bcb8 (PR #519).

### DW-562: A nudge that ends as sent after the fact ("already sent", or found sent by the re-read after a lost answer) never tells the partner's open Daily or the sender's other device.
origin: epic 11 retrospective, 2026-11-27
location: src/stores/slices/dailyDaySlice.ts:859-871, :879-883 (both return before announceDailyNudge at :897)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Both branches return before announceDailyNudge, so no live message goes out for a nudge the server holds as sent. Story 11.1 criterion 17 (a stale control is refused as already sent) limits the harm. Retrospective finding R2. 2026-11-28 triage: the premise does not hold. The daily_nudge broadcast only makes the partner's Daily re-read the day (useDailyPickListener.ts:69-72), and daily_day_snapshot's nudges block holds only the viewer's own sends (20261127000000_daily_nudge_per_question.sql:470-483), so the partner sees nothing new; announceDailyNudge sends to the partner's topic alone (dailyQuestionApi.ts:283-287), so the sender's other device never receives it from any send.
status: done 2026-11-28
archived: 2026-11-28
resolution: cannot happen (dw-resolve 2026-11-28): Close it: the message only makes the partner's phone re-check a day that shows nothing about nudges they received, and the push is sent by the server regardless. Evidence: dailyDaySlice.ts:859-883, :899; useDailyPickListener.ts:69-72; 20261127000000_daily_nudge_per_question.sql:470-483 and the function comment at :494-497 (nudges is the viewer's own); dailyQuestionApi.ts:283-287 (topic mood-updates:<partner id>); no later migration redefines daily_day_snapshot.

### DW-563: The re-read after a lost nudge answer runs at once, so a connection that fails while the server is still committing can show "Your nudge could not be sent." while the push goes out. PLAUSIBLE, not reproduced.
origin: epic 11 retrospective, 2026-11-27
location: src/stores/slices/dailyDaySlice.ts:879-883
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: The re-read can reach the server before the send's transaction commits and see the nudge unsent. Only a connection failure during the commit causes it; no client timeout was found in dailyQuestionApi.ts or supabaseClient.ts. Proving it needs a test with a server that commits after the client's request has failed (retrospective Open questions). Retrospective finding R3. 2026-11-28 triage: the premise that no client timeout exists is wrong: `send_daily_nudge` is aborted after 30 s (`dailyQuestionApi.ts:328`, `.abortSignal(requestTimeout())` since 54d788c9; `REQUEST_TIMEOUT_MS` at `accountDataError.ts:95`), so a server still committing after the abort can also be read as unsent.
status: done 2026-11-28
archived: 2026-11-28
resolution: accepted, not fixed (dw-resolve 2026-11-28): Close it: a second tap shows the nudge as sent and your partner still gets only one push.
decision: 2026-11-28 close-accepted — owner accepted the dw-resolve triage recommendation

### DW-484: An online pick whose request fails in transit shows a send error instead of being queued, even when the server committed it.
origin: story 6.10 refactor sweep, from the residual risks of stories 6.7 and 6.12, 2026-11-06
location: src/stores/slices/dailyDaySlice.ts:728-736 (`submitDailyPick`, the online branch, rethrows every online failure); src/components/DailyQuestion/DailyQuestion.tsx:343-361 (`DayCard` send)
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
reason: Send my pick queues only when `isOnline()` is false before the request. When the connection drops during the request, or the server commits the pick but answers after the 30 s `requestTimeout`, the action throws and Daily shows a send error; the pick is not queued. In the committed case the screen keeps offering the pick until the next read (a reload, the next open, or a partner's `daily_pick`), and a second Send returns the stored pick. Queuing on a transport failure would close both, since the RPC is idempotent. 2026-11-26 triage: the code moved to `dailyDaySlice.ts` (bf6a8a2d). Besides the reads named above, the app returning to the front and the 20:00:05 re-read (`useDailyDayRereads`, 54d788c9) also re-read, and the error shown is the technical transport text ("[DailyQuestionApi.submitDailyPick] Network error: …", `accountDataError.ts:106-123`). Waits for story 11.1 (criterion 3, the nudge prompt for an answer sent from the queue): landing first would lose the after-pick nudge offer for a timed-out pick, because a drained pick raises none today. Then a bundle (pick-unknown-send-queued) queues a pick whose request fails with `AccountDataError` code `transport`, with its original `pickedAt` and zone, and starts the drain; `invalid-response` stays an error. 2026-11-28 triage: story 11.1 has landed, so the wait is over: a pick confirmed by the drain raises the nudge prompt (`dailyQueuedPickSent`, dailyDaySlice.ts:521; DailyQuestion.tsx:623-628), and the 20:00:05 re-read named above was removed (6bb34b7c).
status: done 2026-11-28
archived: 2026-12-04
resolution: an online pick whose request fails with a `transport` AccountDataError is queued with its own `picked_at` and zone and the drain starts (`invalid-response` still throws); proved by `dailyQuestionSlice.submit.test.ts` > "a request that fails in transit" (queues the pick with the instant and zone it was made in, shows it waiting and sends it from the queue; still throws an answer that did not parse; keeps the pick for its account but starts no drain when another account signed in meanwhile). Six older tests that used a transport failure as their failing case now use invalid-response or refused and keep their other assertions.

### DW-488: The live check reads both pages after a reload, so a production break in the partner-has-picked update without a reload (R2) still ships unseen.
origin: spec-deferred b8c1506b047a
location: tests/live/daily-question-live.spec.ts:452-457 (B's reload before its pick), :473-478 (A's reload after B's pick)
source_spec: `tickets/epic-daily-question/tickets/story-after-every-deploy-a-test-checks-daily-on-the-real-website-plan.md`
severity: medium
reason: Before this change nothing checked Daily on the live site; this change adds the hidden-pick and reveal checks but each page reads its state after `pageB.reload()` / `pageA.reload()` (tests/live/daily-question-live.spec.ts), so a hosted Realtime or broadcast-authorization break is not caught. tests/e2e/daily/daily-question-live-pick.spec.ts checks the no-reload update locally only. A no-reload step needs the channel-joined wait that spec uses (the `SUBSCRIBED` log), which is more than a trivial addition. 2026-11-26 triage: the `SUBSCRIBED` log the local spec waits on is `logger.debug`, which prints only in DEV (`src/utils/logger.ts:6-8`), so it never prints on the live site; the live check needs a join signal a production build gives, such as the Realtime join reply on `mood-updates:<uid>` with the listener attached before navigation. `tests/**` does not trigger `deploy.yml` (`deploy.yml:14-15`), so the proof on production is the next deploy that is not test-only. Waits for story 11.1, whose criterion 20 rewrites the live check's nudge step (:384-414) to nudge from the prompt and then from the waiting card's button; then it is its own bundle. 2026-11-28 triage: story 11.1 has landed (6bb34b7c), so the wait on it is over; the reloads moved to :452-457 and :473-478.
status: done 2026-11-28
archived: 2026-12-04
decision: 2026-11-28 fix-now — add a no-reload step to the live check: page A waits for its Realtime join, B picks, A shows the reveal without a reload; reload checks kept
resolution: tests/live/daily-question-live.spec.ts now has a no-reload step: before A's last reload it watches A's Realtime socket for the server's ok to the join of `mood-updates:<A's id>` (a production build gives this; the `SUBSCRIBED` log is DEV-only), waits for the join's `get_daily_day` read to settle, and after B's pick asserts A shows the reveal (mine, partner, "Different picks") from one `get_daily_day_by_id` answered 200 with no `get_daily_day` read started; the reload checks that followed are kept unchanged. Proven on the next non-test-only deploy (`tests/**` does not trigger deploy.yml).

### DW-497: The hosted database has never been compared with the migrations as a whole, so objects no migration created can still be there.
origin: owner request during loop run 20261105-224246-5db5 (story 6.11's live check), 2026-11-07
location: the hosted Supabase project; supabase/migrations/
source_spec: none
severity: low
reason: AGENTS.md records that the hosted database carries objects no migration created (tables and a function removed at e5f1ab6d, two photos policies at 8f9d35d4), and each was found only when a migration touched that table. Nothing compares the whole hosted schema with what the migrations build, so a leftover policy, grant or function elsewhere is found only by chance. A one-off, read-only comparison (`supabase db diff --linked`, or the hosted catalog read table by table) would list every difference; each leftover is then dropped by a migration with `drop … if exists` after the owner approves it. The post-deploy live check (story 6.11) covers Daily's gate only, not drift elsewhere. 2026-11-26 triage: `supabase db diff --linked` is not a read-only comparison: the pinned CLI 2.122.0's help says it may need `database_write`, and it builds a shadow database in local Docker (what it writes is UNVERIFIED). Read the hosted catalog with `supabase db query --linked` instead, under an access token scoped to `database_read` only, table by table, and run the same queries on the local stack.
status: done 2026-11-28
archived: 2026-12-04
decision: 2026-11-26 one-sitting — one sitting outside the loop, never while a loop run uses the shared local stack: read the hosted catalog read-only (tables, policies, grants and functions in `public` and `storage`), compare it with the local stack, the owner approves one list, and one migration drops each hosted-only object with `drop … if exists` (or adds what the live app needs); local tests pass, `deploy.yml` applies it, and this entry closes.
resolution: read-only comparison of the hosted catalog with a local stack (supabase db query --read-only, 2026-11-28: tables, columns, constraints, indexes, policies, grants, functions, triggers, buckets, publications, schemas, cron jobs) found five differences; 20261128000000_drop_hosted_leftovers.sql drops each, guarded: the empty user-data bucket (refuses if it holds a file), love_notes in the supabase_realtime publication, the indexes moods_created_at_idx and idx_photos_storage_path (a copy of photos_storage_path_key), and the hand-made backup schema of 2026-07-26; proved by supabase/tests/database/51_hosted_leftovers.sql (HL-DB-001 failed before the migration) and a rolled-back local rehearsal of every drop and of the non-empty-bucket refusal. Left alone: the hypopg and index_advisor extensions and the Realtime service's own publication flags, which Supabase manages.
decision: 2026-11-28 drop-all — owner approved dropping the four leftovers and, after the session that made it was searched for and its purpose found served, the backup schema

### DW-498: The write sheet keeps the day it named when the date the question is asked moves while the sheet is open.
origin: review of the DW-494 fix (fix/daily-pick-refusals-and-write-day), 2026-11-06
location: supabase/migrations/20261127000000_daily_nudge_per_question.sql:389-468 (the current `daily_day_snapshot`, its `write.target_day` walk copied unchanged); src/components/DailyQuestion/WriteQuestionSheet.tsx:79; src/components/DailyQuestion/DailyQuestion.tsx:858
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
reason: `write.target_day` is computed when the snapshot is read. When the partner whose clock is ahead opens the next date, or another written question takes that date, while the writer's sheet is open, the date the question is asked moves on but the sheet keeps the day it named until the snapshot is read again; the question is then asked a day later than the sheet said. The snapshot the send returns carries the new date, but the sheet closes on that send. 2026-11-26 triage: the reminder schedule moves the date too: on each 08:00 and 20:00 tick `enqueue_daily_reminders` calls `assign_couple_day` for the partner's local date (`20261126000000_daily_reminders_schedule.sql:104`, no branch by slot). Story 11.2 removes the 08:00 one; the 20:00 one stays, though it needs partners about 20 hours apart. This is the epic 8 retrospective's dropped Adversarial 6.
status: done 2026-11-28
archived: 2026-12-04
decision: 2026-11-26 line-after-send — after Send, when the answer's `write.target_day` differs from the date the sheet named, Daily shows one line naming the real day ("{partner} gets it on Sunday."); no migration and no extra request. Built after story 11.1, beside the nudge prompt that follows the sheet (criterion 2).
resolution: after a write sheet's send in this mount, when the shown day's `write.target_day` is not the date the sheet named as Send was tapped, Daily shows one line (inside the nudge prompt while it is open, otherwise at the top of the page; see the review follow-up), "{partner} gets it on Saturday." (`data-testid="daily-write-day"`, `role="status"`), whether or not the nudge prompt follows; no migration, no extra request. The sheet reports the named date through a new `onSent` prop; the weekday helpers moved to `src/components/DailyQuestion/writeDay.ts`. Proven by `DailyQuestion.afterPick.test.tsx` > "the date the question is asked moved while the sheet was open (DW-498)" (8 cases: Friday to Saturday, Saturday to Sunday, the unmoved cases with no line, the line with no prompt when the partner had answered, the line gone on the next day, no line for a move without a send in this mount); 4 of them failed before the fix. It is rendered through a small `WriteDayLine` component because computing it in the `DailyQuestion` body made the React Compiler lint (`react-hooks/preserve-manual-memoization`) reject two existing `useCallback`s.

### DW-528: The live daily-reminders cron job (every 5 minutes on real time) can act on api-spec accounts during a host-zone 08:00-08:30 or 20:00-20:30 window, so a tick that lands mid-spec makes push-daily-sender.spec.ts's hand-inserted reminder hit the (user_id, local_date, slot) key or adds daily records to push-partner-activity-trigger.spec.ts's by-token count of six.
origin: spec-deferred 2a1496a6b7b2
location: tests/api/push-daily-sender.spec.ts:99-107 (`addReminder`; the colliding call is :119, Bob today); tests/api/push-partner-activity-trigger.spec.ts:375-381 (the by-token count of six); supabase/migrations/20261126000000_daily_reminders_schedule.sql:206-210 (the daily-reminders job); supabase/tests/database/35_push_devices.sql:292, 307, 320, 349, 392, 407, 420, 441, 586, 602, 614, 627, 639 (unscoped queue reads)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-8-am-and-8-pm-pushes-are-scheduled-on-each-person-s-cloc-plan.md`
severity: low
reason: push-daily-sender.spec.ts setUpPair links a throwaway pair both ways, registers devices and seedPairDays writes a host-zone user_time_zones row, so enqueue_daily_reminders(now()) treats it as due; addReminder then asserts a null insert error (tests/api/push-daily-sender.spec.ts addReminder). push-partner-activity-trigger.spec.ts reads push_requests by token and expects toHaveLength(6) while the pool pair (linked, a stored zone from get_daily_day) holds devices. 35_push_devices.sql's unscoped net.http_request_queue counts are exposed the same way to a committed cron insert. Needs a tick inside a window during the few seconds a spec holds that state (about 0.1-0.2% of runs). Real low flake, deferred because developers are unlikely to meet it (review 2026-11-26: blind-hunter, edge-case-hunter, verification-gap). Fix: pause the job around the api leg or clear a cron-made row for (user, today, slot) before the spec inserts. 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is completed from the plan. The partner-activity and pgTAP sites are local-stack only: in CI no api spec writes a pool account's zone, and the Database Tests stack has no eligible account; CI also retries twice (`playwright.config.ts:102`). Pausing the job conflicts with DAILY-REM-011, which pins it active (`48_daily_reminders.sql:151-161`), and with the shared stack, where a killed run would leave it paused; scoping 35's reads by id prefix would weaken PUSH-DB-065 to 067. Waits for stories 11.1 and 11.2, which remove the nudge slots (11.1) and the morning and `evening_partner` kinds that `addReminder` inserts (11.2); 11.1 keeps the 08:00-08:30 window for held nudges (11.1 criterion 12). Then a bundle (api-specs-clear-of-reminder-ticks) waits clear of each */5 tick inside the host's 08:00-08:30 and 20:00-20:30 windows and excludes `daily_reminders` rows from 35's unscoped reads, keeping every "nothing queued" check as strong as before. 2026-11-28 triage: since story 11.2 (3b2261d0) the 08:00-08:30 tick inserts no reminder and only releases held nudges, so the morning half and the `morning`/`evening_partner` inserts are gone. What remains is the 20:00-20:30 tick inserting Bob's `evening_self` for today before the spec's own insert at :119 (the :191 call is two days ago and :222 is Alice, who has picked); `waitClearOfDailyTurns` waits only 10 s past the 20:00 turn (tests/support/helpers/events.ts:215), not the half hour after it. 35's unscoped reads see a committed cron insert for any eligible account, at any host time.
status: done 2026-11-28
archived: 2026-12-04
resolution: new `waitClearOfReminderTicks` (tests/support/helpers/events.ts) waits past the daily-reminders job's host-clock ticks at 20:00 to 20:25 that a test's timeout could reach. It runs first in push-daily-sender.spec.ts's reminder test and in push-partner-activity-trigger.spec.ts's added-dates test, at the test start and away from the mood lines. 35_push_devices.sql now locks daily_nudges and daily_reminders (share row exclusive) after `begin`, so a tick that lands mid-file waits until the rollback; every unscoped queue read is unchanged. Proved by events.test.ts `msUntilClearOfReminderTicks` and `waitClearOfReminderTicks` (6 tests, red before the change) and PUSH-DB-122 (red without the lock line). A side check: with the lock held, a second session's write to daily_nudges hit its 1 s lock_timeout, so the job's first write blocks.

### DW-530: push-daily-reminders.spec.ts's guard stops the spec when any other linked account with a push device stores a zone due at its Kathmandu instants, such as a pair a killed run left behind.
origin: spec-deferred 64204ccf98b3
location: tests/support/helpers/daily-clock.ts:48-61 (`otherAccountsDueAt`); tests/api/push-daily-reminders.spec.ts:79-91 (the `dailyrem-` pair), :93-100 (the instants and the guard call); tests/api/push-daily-nudge-held.spec.ts:60-61, :131 (the `dailyheld-` pair and the same guard)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-8-am-and-8-pm-pushes-are-scheduled-on-each-person-s-cloc-plan.md`
severity: low
reason: Pool accounts store the host zone (tests/support/factories/daily-question.ts seedPairDays; get_daily_day on sign-in). otherAccountsDueAt counts them as due and the spec stops before the rpc, loudly. No owner, partner or CI host is in a half-hour zone today. Real low defect, deferred because developers are unlikely to meet it and the fix (choosing the instants from the stored zones) adds logic (review 2026-11-26: intent-alignment). 2026-11-26 triage: the title was cut by the harvest's 200-character clamp (it ended at "Kathmandu 08:25 and") and is rewritten to the confirmed mechanism. The guard counts any account other than the pair that is linked both ways, holds a push device (:62) and stores a zone due at the instant: a throwaway pair or pool device left by a killed run, or a local-stack account with a device in the host's half-hour zone. Pool accounts hold no device while this spec runs, since only the two trigger specs register them and their cleanup deletes them. Absorbs DW-544 (a `dailyrem-` pair left behind by a killed run is counted by the same guard; excluding the prefix alone fails `expect(morning.data).toBe(2)`, because the rpc would also insert the leftover's rows, so the fix is the zone-chosen instant or an age-gated delete of the spec's own stale `dailyrem-` accounts before seeding). Waits for story 11.2, which rewrites this spec's assertions and its morning instant; then one bundle (reminders-spec-instant-from-zones) picks the pair's zone and instant from the zones the other eligible accounts store, keeping the guard as the final check with a message naming the accounts it counted. 2026-11-28 triage: 9f5eca46 moved `otherAccountsDueAt` into tests/support/helpers/daily-clock.ts; story 11.2 (3b2261d0) dropped the morning guard call, since an 08:25 tick now inserts nothing; story 11.1 (6bb34b7c) added the same guard at 08:25 Kathmandu to push-daily-nudge-held.spec.ts:131, whose `dailyheld-` Kathmandu pair a killed run also leaves behind, and each spec's leftover is due at the other's instant.
status: done 2026-11-28
archived: 2026-12-04
resolution: new `deleteStaleKathmanduPairs` (tests/support/helpers/daily-clock.ts) deletes `dailyrem-`/`dailyheld-` throwaway accounts older than 10 minutes (`STALE_PAIR_AGE_MINUTES`, measured on the server's `auth.users.created_at`). It runs before push-daily-reminders.spec.ts and push-daily-nudge-held.spec.ts (in `setUpHeldPair`) make their pair. `otherAccountsDueAt` now returns the emails of the accounts it finds, and both guards assert `toEqual([])`, so a failure names them. New test tests/api/push-daily-stale-pairs.spec.ts creates a backdated, linked Kathmandu pair with devices, shows the guard counts it at 20:25, then shows it is deleted while a fresh pair is kept. With the delete disabled, that test fails at the `deleted` assertion after the guard has counted the leftover.

### DW-538: Daily does not re-read at the sender's local midnight, so a page left open and visible across midnight keeps the old day.
origin: spec-deferred 300c948db47a
location: src/hooks/useDailyDayRereads.ts:17-38
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: useDailyDayRereads arms only 20:00:05 and visibilitychange; Daily had no midnight re-read before this change either (pre-existing). A pick made then is refused day-changed and re-reads, but the nudge button shows the old day's state until a return or reload (review 2026-11-26: blind-hunter). 2026-11-26 triage: what remains once story 11.1 removes the slots and hides an unsent prompt Nudge and waiting-card button at the question's closing instant (criterion 14): the header, question, chip and week stay on the old day, and an open write sheet stays until its send is refused with DQ006. It waits for story 11.1 only because story 11.1 deletes the 20:00 timer in the same hook. Story 11.1 covers the button, so this fix is only the rest of the stale screen (header, question, chip and week, and the open write sheet): a one-entry bundle (daily-midnight-reread) re-reads the day and the streak just after the device's local midnight, re-armed daily and cleared on unmount or a session change, with one more read a few seconds later if the day is still not the device date; once story 11.1 lands the title drops "and its nudge slot".
status: done 2026-11-28
archived: 2026-12-04
resolution: `useDailyDayRereads` now re-reads the day and the streak at each local 00:00:05, re-armed nightly, cleared on unmount and on a session change; 5 s after that read answers, when the shown day is still not the device's date, it reads both once more, and no more that night; a read that answers after unmount arms nothing. Proven by `src/hooks/__tests__/useDailyDayRereads.test.ts` (12 tests, 8 failed on the old hook). The old "no evening timer" test now checks 19:59 to 00:00:04.999 with no read and exactly one timer, instead of 48 hours with no timer at all, since the midnight timer is the fix (said in the commit). Side effect as triaged: a write sheet left open at midnight closes when the new day loads.
progress: 2026-11-26 epic 8 retrospective (F1e): the partner's midnight is not re-read either, so a page left open across it keeps an enabled Nudge button that DQ009 refuses on every tap. Story 11.1 covers that case: the day's answer gives the instant the question stops taking nudges, the end of that day on the partner's clock, and an unsent button is hidden then with no re-read (criterion 14). The stale day across the sender's own midnight remains.

### DW-547: A failed nudge (refused or transport) is logged twice.
origin: epic 8 retrospective, 2026-11-26
location: src/api/dailyQuestionApi.ts:339 (`logSupabaseError` on a refusal); src/services/accountDataError.ts:108 (`toAccountDataError` logs a transport failure); src/stores/slices/dailyDaySlice.ts:875, :880 (`sendDailyNudge` logs both again)
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Retrospective F6 (duplication map). `sendDailyNudge` logs a refusal before throwing `AccountDataError('refused')`, and `nudgeFailureMessage` logs the same failure again on its way to the line it shows. 2026-11-26 triage: a transport failure is logged twice too, by `toAccountDataError` (`accountDataError.ts:108`) and then by `nudgeFailureMessage`. Only `NudgeSheet.test.tsx:115,133,235` assert the second log, and the API's own log is never asserted. Waits for story 11.1, which rewrites the transport handling of both sends, the prompt's and the waiting card's button's (criterion 16); a timed-out send that turns out recorded must not log a failure. Then a small bundle with DW-537 (nudge-failure-path) logs each failed nudge once, where the error is mapped. 2026-11-28 triage: since story 11.1 (6bb34b7c) `sendDailyNudge` answers `failed` or `unchecked` instead of throwing, so `nudgeFailureMessage.ts:17` logs only an unexpected throw; the second log of a refusal or a transport failure is now the slice's (`dailyDaySlice.ts:875`, `:880`), and an `invalid-response` is logged only there.
status: done 2026-11-28
archived: 2026-12-04
resolution: each failed nudge is logged once, in `dailyQuestionApi.sendDailyNudge` (an unreadable answer gains its log there); the slice's two console.error lines are removed. Proved by `dailyQuestionApi.test.ts` "logs %s once" (refusal, coded error, network failure, unreadable answer: one `[Supabase] DailyQuestionApi.sendDailyNudge:` call each) and `dailyQuestionSlice.nudge.test.ts` refusal and lost-answer cases asserting the store logs nothing.

### DW-550: cross-device.spec.ts's custom-messages read after goto('/admin') can latch onto Home's refresher read, as DW-524's anniversaries read did.
origin: review of the deferred-work agent run (bundle observe-after-navigation-helper, DW-524), 2026-11-26
location: tests/e2e/account-data/cross-device.spec.ts:189-196 (`observeOn` on `CUSTOM_MESSAGES_READ` before `fresh.goto('/admin')`, after `signInFresh`)
severity: low
reason: `signInFresh` awaits only the favorites read, while sign-in also starts the message-data refresher, whose custom_messages read the navigation to /admin can cut off. `CUSTOM_MESSAGES_READ` ('**/rest/v1/custom_messages?*') pins a query-start '?', which `observeReadAfterNavigation`'s path-only glob refuses, so using the shared helper there needs that glob, or a path form of it, relaxed first. Not reproduced. 2026-11-28 triage: narrowed. The observer uses page.waitForRequest (playwright-utils observe-network-call.js:8), which sees only requests sent after it starts, and the refresher sends the custom_messages read together with the favorites read signInFresh waits for (messagesSlice.ts:346-349), so only a second refresher run in the gap (seeding and sign-in in one render, App.tsx:478-498) can be caught.
status: done 2026-11-28
archived: 2026-12-04
resolution: observeReadAfterNavigation's pathOfRead now accepts a glob ending in `?*` (and then requires a query string), and cross-device.spec.ts's custom-message test observes the /admin read with it; proven by "accepts a read glob ending in ?*, requiring a query string as the glob does" in tests/unit/helpers/read-after-navigation.test.ts (fails without the helper change). The race itself was not reproduced, as the entry says.

### DW-551: Two offline E2E specs declare their own orderedPair, in a different shape from the one the daily-question factory now exports.
origin: review of the deferred-work agent run (bundle daily-push-specs-shared-pair-setup, DW-546), 2026-11-26
location: tests/e2e/offline/birthdays-wedding-offline.spec.ts:37; tests/e2e/offline/couple-settings-offline.spec.ts:29
severity: low
reason: Each returns an object for the couple_settings pair columns, while tests/support/factories/daily-question.ts exports a tuple, so one shared helper needs a choice of shape (AGENTS.md, Shared test helpers). Outside DW-546's four push specs.
status: done 2026-11-28
archived: 2026-12-04
resolution: birthdays-wedding-offline.spec.ts and couple-settings-offline.spec.ts drop their own orderedPair and build user_a/user_b from the tuple tests/support/factories/daily-question.ts exports; the shared helper is unchanged. Refactor only, so no red test: every test in both specs passes.

### DW-552: A failed partner reload over a confirmed unlinked answer can still swap the Connect screen for the load error when the saved partner copy cannot be read.
origin: review of the deferred-work agent run (bundle partner-connect-survives-reload, DW-501), 2026-11-26
location: src/stores/slices/partnerSlice.ts:209, :225 (`partnerLoadError: !copy && get().partner === null`, which ignores `partnerKnown`)
severity: low
reason: After DW-501 a reload keeps PartnerConnect up while `partnerKnown`, but these two failure paths set `partnerLoadError` from the copy read and `partner` alone, so a failed copy read plus a failed server read over an in-memory unlinked answer shows PartnerLoadError and drops the typed email. A confirmed answer always writes a copy, so it needs the copy read itself to fail. 2026-11-28 triage: the premise is narrower than stated. The copy is also missing when the earlier writeLocalCopy of a confirmed answer failed (caught and only logged in loadPartner), not only when the copy read fails; both reach partnerSlice.ts:209 and :225 the same way.
status: done 2026-11-28
archived: 2026-12-04
resolution: both failure paths in `loadPartner` (offline, failed server read) now raise `partnerLoadError` only when no copy was read, no partner is shown and `partnerKnown` is false (`nothingKnown()` in src/stores/slices/partnerSlice.ts); proved by tests/unit/stores/partnerSlice.localCopy.test.ts "a failed reload over a confirmed unlinked answer with no saved copy" (failed server read, offline) and src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx "keeps the typed email when the reload fails and the saved copy is gone (DW-552)", all three red before the fix and green after. The DW-501 retry test reached its load error through this bug (asserted partnerKnown true with partnerLoadError true); it now reaches the load error through a failed first read and keeps its retry assertions, explained in the commit.

### DW-555: `waitClearOfDailyTurns` still waits out 20:00, a turn that went with the nudge slots, and does not wait out 08:00, the turn a held nudge now has.
origin: build of story 11.1 (two nudges per question, held until the partner's 8 AM), 2026-11-27
location: tests/support/helpers/events.ts:221-285 (`msUntilClearOfDailyTurns`, hours `[0, 20]`; the six Daily specs that call `waitClearOfDailyTurns`); tests/unit/helpers/events.test.ts
severity: low
reason: The 20:00 turn existed because the nudge slot changed there (DW-534); story 11.1 removed the slots and the 20:00:05 re-read, so a run that starts near 20:00 now sleeps for nothing. A nudge the real clock sends is held before 08:00 on the partner's clock, which no spec waits out, so `push-daily-nudge.spec.ts` reads the row's `held` and asserts the branch the host clock is in instead of choosing one. Dropping 20:00 changes `events.test.ts`'s expectations and every spec's wait, so it is a change of its own.
status: done 2026-11-28
archived: 2026-12-04
resolution: `msUntilClearOfDailyTurns` turns are now 00:00 and 08:00 (the hold boundary for a held nudge) instead of 00:00 and 20:00. A window walks every turn in order, so a second turn that the moved window reaches is waited out too. Comments are corrected in events.ts, push-daily-picks.spec.ts, push-daily-nudge.spec.ts and push-daily-sender.spec.ts. events.test.ts: the 20:00 cases now check 08:00, a new case checks that 20:00 no longer waits, and new cases cover the cascade and the 08:00 UTC turn. Every older check is kept, moved to the 08:00 turn.

### DW-557: A definite PostgREST error on a nudge send (an expired-token 401, a PGRST code) is treated as a lost answer, so a failed re-read shows "couldn't check" instead of "could not be sent".
origin: spec-deferred 95aaaf1f39a2
location: src/api/dailyQuestionApi.ts (isNudgeOutcomeUnknown, sendDailyNudge catch)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
reason: isNudgeOutcomeUnknown counts every 'transport' AccountDataError as unknown, and toAccountDataError maps non-refusal PostgREST errors to 'transport'. Only the failure wording differs, and Nudge is re-enabled either way. Real, low, rare; the fix adds a classification branch (review 2026-11-27: edge-case-hunter).
status: done 2026-11-28
archived: 2026-12-04
resolution: a PostgREST error with a non-empty code (PGRST301, PGRST202, XX000, 57014...) maps to `refused` ("Your nudge could not be sent."); only the empty code of a network failure or timeout stays unknown; an unreadable 2xx answer counts as on record (`isNudgeAlreadySent`) and ends as sent like DQ010. Proved by `dailyQuestionApi.test.ts` "maps any other error the server answered with a code (%s) to a refusal", "leaves a network failure as the client reports it (the empty code) a transport error", "throws an invalid-response error, a sent nudge", and `dailyQuestionSlice.nudge.test.ts` "a nudge on record from the %s" cases for an unreadable answer.
progress: 2026-11-27 epic 11 retrospective (R5): an unreadable reply from send_daily_nudge (invalid-response, dailyQuestionApi.ts:308-313) is the same misclassification family: the re-read settles it when it succeeds, but when the re-read also fails the sender sees "couldn't check" for a nudge the server recorded.

### DW-561: After a nudge ends as "already sent" or its answer is lost, the re-read can run under a different account, and the unit test that guarded this was narrowed without a stated reason.
origin: epic 11 retrospective, 2026-11-27
location: src/stores/slices/dailyDaySlice.ts:870 (DQ010 branch), :881 (lost-answer branch); tests/unit/stores/dailyQuestionSlice.nudge.test.ts:352-363
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: In sendDailyNudge both branches call readDayById(dayId) without first re-checking that the same session is still signed in; readDayById records whoever is signed in when it starts, so after an account switch it reads the old account's day as the new one. The server refuses that day for a different account, so nothing is written: the cost is a failed request, a logged error and possibly the wrong message. 857be1bf switched the "session changed, so no re-read" test from a network failure to a DQ009 refusal, the one branch that does check, and the commit does not say why it narrows (AGENTS.md, Known pitfalls). Retrospective finding R1.
status: done 2026-11-28
archived: 2026-12-04
resolution: the already-sent and lost-answer branches of `sendDailyNudge` check the session before their re-read (answering `sent` and `unchecked`); the lost-answer session-change test narrowed by 857be1bf is restored next to the DQ009 one, with DQ010 and invalid-response cases: `dailyQuestionSlice.nudge.test.ts` "starts no re-read after %s when the session changed meanwhile".

### DW-564: The migration-replay helper's check for a migration's own transaction can be fooled by dollar-quote tags with digits or a stray $$ in a comment.
origin: epic 11 retrospective, 2026-11-27
location: tests/support/helpers/migration-replay.ts:122
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: The pattern /(\$[A-Za-z_]*\$)[\s\S]*?\1/ misses tags such as $fn1$, so a valid migration is wrongly rejected; a stray $$ in a comment can blank a real commit;, which the replay would then commit into the shared stack. Test tooling only. Retrospective finding R4.
status: done 2026-11-28
archived: 2026-12-04
resolution: assertNoOwnTransactionControl (tests/support/helpers/migration-replay.ts) now uses a scanner, blankQuotedAndComments. It blanks `--` and nested `/* */` comments, string literals (including E-string escapes), quoted identifiers and dollar-quoted bodies whose tags may hold digits. It throws on quoted text that never closes. The check is exported and covered by the new tests/unit/helpers/migration-replay.test.ts (12 tests). 5 of them failed on the old regex: the $fn1$ tag, $$ in a line comment, $$ in a block comment or string, a commit after a comment on the same line, and a commit inside a comment or string. All 82 committed migrations get the same verdict and the same offending lines as before (69 refused, 13 accepted, diffed old against new). The 3 migrations the integration specs replay are accepted. The function's comment said 25 migrations manage their own transaction; that count was stale and now reads "Most".

### DW-565: Epic 11's tests duplicate the daily seed helpers and build the Sunday-to-Saturday week four times.
origin: epic 11 retrospective, 2026-11-27
location: tests/support/helpers/daily-clock.ts:36-91 (storeZone, seedPairDay) against tests/support/factories/daily-question.ts:91-160 (seedPairDays); tests/api/push-daily-reminders.spec.ts:84-90, :150-156; tests/unit/stores/dailyQuestionFixture.ts:114-121, :127-138; src/components/shared/__tests__/StreakRow.test.tsx:14-30; tests/e2e/partner/partner-streak.spec.ts:126-141
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: seedPairDay and storeZone repeat seedPairDays' assign_couple_day, daily_picks and user_time_zones SQL with a fixed zone instead of the host's, and push-daily-reminders.spec.ts still writes the same inserts inline; the calendar week is built separately in four test files. AGENTS.md's shared-helpers rule (DW-313) asks for one import. Retrospective finding G3.
status: done 2026-11-28
archived: 2026-12-04
resolution: `seedPairDays` and `seedPairDay` share one SQL core in tests/support/factories/daily-question.ts (`pairDaySql` takes the zone, the time of each pick and an optional choice; `storeZoneSql`). `storeZone` uses it, and `seedPairDay` gains `choice`. push-daily-reminders.spec.ts now uses `storeZone` and `seedPairDay` instead of its two inline inserts. New tests/support/factories/calendar-week.ts (`sevenDatesFrom`, `sevenDatesEnding`, `calendarWeekFrom`) replaces the four week builders, in dailyQuestionFixture.ts (`calendarWeek` and inside `coupleStreak`), StreakRow.test.tsx (`weekEnding`, `DAYS`) and partner-streak.spec.ts. No test's checks changed. The new tests/unit/helpers/calendar-week.test.ts (5 tests) pins the builder.

### DW-566: Returning to Daily after midnight re-reads the day but not the streak

origin: dw-resolve 2026-11-28, raised while fixing DW-538
location: src/hooks/useDailyDayRereads.ts:89 (the visibilitychange handler calls only loadDailyDay)
severity: low
reason: A page hidden past midnight comes back on the new day with the header streak chip, week strip and cold banner still from the old date until a remount; nothing else re-reads the streak on visibilitychange (grep finds only this hook in src/ outside services). The midnight timer added for DW-538 re-reads both; the visibility handler does not. UNVERIFIED in a browser.
status: done 2026-11-28
archived: 2026-12-04
resolution: the visibilitychange handler in useDailyDayRereads.ts re-reads the streak with the day, as the midnight timer does; proved by useDailyDayRereads.test.ts 'a page shown again after midnight re-reads the streak for the new day (DW-566)' (red on main).
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-567: partnerSlice's spinner keeps a partnerLoadError clause the store can no longer reach

origin: dw-resolve 2026-11-28, raised while fixing DW-552
location: src/stores/slices/partnerSlice.ts:169; src/components/Settings/__tests__/Settings.partner.test.tsx:166, Settings.dates.test.tsx:454-455, Settings.datePages.test.tsx:315, :827
severity: low
reason: After DW-552 the store never holds partnerKnown true with partnerLoadError true, so the spinner condition's `|| get().partnerLoadError` clause is dead and the component tests that mock that pair model a state the store cannot reach. Harmless as it stands.
status: done 2026-11-28
archived: 2026-12-04
resolution: the unreachable `|| get().partnerLoadError` spinner clause is removed, and with it the same dead checks in Settings PartnerPage.tsx, DatePages.tsx and DatesPage.tsx; the component tests now mock the reachable pair with their assertions kept; partnerSlice.localCopy.test.ts 'never holds a load error over a known answer, on any load path' guards the rule (fails when nothingKnown drops !partnerKnown).
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-568: push-daily-sender.spec.ts still writes a pick with its own inline SQL

origin: dw-resolve 2026-11-28, raised while fixing DW-565
location: tests/api/push-daily-sender.spec.ts:274
severity: low
reason: The second test writes Bob's second pick as an inline daily_picks insert (zone read from user_time_zones), a fifth copy of the pick SQL that pairDaySql (tests/support/factories/daily-question.ts) now builds. It was outside DW-565's listed sites.
status: done 2026-11-28
archived: 2026-12-04
resolution: push-daily-sender.spec.ts writes Bob's second pick through pairDaySql in the stored host zone instead of an inline daily_picks insert; both tests in the spec pass.
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-569: dailyQuestionFixture's streakWeek still builds its seven dates by hand

origin: dw-resolve 2026-11-28, raised while fixing DW-565
location: tests/unit/stores/dailyQuestionFixture.ts:102
severity: low
reason: streakWeek builds `2030-03-0${index + 1}` by hand instead of sevenDatesFrom('2030-03-01') from tests/support/factories/calendar-week.ts. It was outside DW-565's four listed builders.
status: done 2026-11-28
archived: 2026-12-04
resolution: dailyQuestionFixture.ts streakWeek takes its dates from sevenDatesFrom('2030-03-01'); the 30 unit files that import the fixture stay green.
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-570: The live Daily check cannot tell a real announce failure from its own reload noise

origin: dw-resolve 2026-11-28, raised while fixing DW-488
location: tests/live/daily-question-live.spec.ts:423-427, :454, :468-474
severity: low
reason: Each reload in the live check aborts requests still in flight, so the dev server logs "[DailyQuestion] Could not announce the nudge/pick: TypeError: Failed to fetch" and "Failed to load today's question" on every run, on main too; the spec does not watch the console, so a real announce failure on the live site would look the same in its log.
status: done 2026-11-28
archived: 2026-12-04
resolution: daily-question-live.spec.ts watches both pages for the announce and load-failure lines and fails on any not logged during its own navigation, and waits for each nudge's announce before the reload that follows it; proved in local mode by probes that made the nudge announce (prompt and button) throw: each run failed at the new check, and the normal run passes.
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-572: A note's question box is budgeted at its two-line height, so a one-line box leaves a little empty space below the note in Love Notes.
origin: spec-deferred d54102ffc3ed
location: src/components/love-notes/MessageList.tsx:243
source_spec: `tickets/epic-reply-in-love-notes/tickets/story-a-text-reply-sent-from-the-reveal-shows-with-its-question-in-plan.md`
severity: low
reason: `calculateRowHeight` in MessageList.tsx adds `REPLY_BOX_HEIGHT` (128px, the `line-clamp-2` maximum) for every note with `replyDay`, because react-window needs a height before the row renders. A short question renders one line, about 20px shorter, so its row has that much extra space. Chosen in the first review pass of story 9.1 over overflow at narrow widths; a measured row height would remove it.
status: done 2026-11-30
archived: 2026-12-04
progress: 2026-11-28 epic 9 retrospective (R7 d): no test asserts the 128px a box adds to a row (MessageList.tsx:243, :278), so a measured row height, or a change to the budget, has nothing to hold it.
resolution: fix(notes): size each love note by its measured height. MessageList measures every note's row (a ResizeObserver on a box inside the row, keyed by the note) and uses that height, so a reply's box adds only its real height; the 128px budget now seeds only a row never drawn. tests/e2e/notes/love-notes-row-heights.spec.ts checks a reply's row against its neighbour and the composer.

### DW-573: Past questions opened from a reply's box while offline can jump to that day's row later, when the connection returns, even after the reader scrolled.
origin: spec-deferred e8dfddf8e4db
location: src/components/PartnerView/PastQuestionsPage.tsx
source_spec: `tickets/epic-reply-in-love-notes/tickets/story-tapping-a-reply-s-question-opens-that-day-s-reveal-plan.md`
severity: low
reason: The target effect in PastQuestionsPage waits, rather than giving up, while an offline refusal is set and the list has not ended (review patch for Requirement 4). When the copy has no older row, nothing sets dailyHistoryEnd, so the target stays pending; when the device comes back online on the page, PartnerView re-reads, the error clears, the effect pages on and scrolls to the row however far the reader has scrolled since. UNVERIFIED in a browser; found by reading the effect. Clearing the target on the reader's own scroll, or giving up when the offline wait ends without the row, would remove it.
status: done 2026-11-28
archived: 2026-12-04
resolution: resolved by story 9.3
resolution-undo: 200d35de95e19dcc9f84e0b12a1434576ff27ecf3d713319383fd50675d04d04 2026-11-28 7374617475733a206f70656e

### DW-575: The reply bar survives a change of partner, so the next note names the old couple's day and is refused on every Retry
origin: epic 9 retrospective, 2026-11-28
location: src/stores/slices/dailyDaySlice.ts:451-458 (pair-change branch); src/stores/slices/authSlice.ts:199, :309; src/stores/slices/notesSlice.ts:1771, :1826, :1957; line numbers at main `236fb147`
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: noteReplyDraft is cleared only by sign-out, a send and X. The pair-change watcher resets history, today's day and the streak, but not the draft nor partnerHistoryTarget. The next note carries the old couple's day, the insert policy refuses it (couple_day_in_pair), and Retry resends the same day each time; a refused picture reply even puts the bar back. Needs a relink while a reply bar is open, so rare. Clearing the draft and the scroll target in the pair-change branch fixes it. Retrospective finding R2. 2026-12-04 triage: the code is as described at main `236fb147`, but the state is not reachable in the app: there is no unlink action (src/components/Settings/PartnerPage.tsx:13-14) and accept_partner_request refuses while either person has a partner (supabase/migrations/20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:170-176), so "rare" understates it: it needs a hand edit of the database.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the app has no unlink, and the server refuses a new link while either person has a partner. Reopen if an unlink is ever built.

### DW-577: The thread can jump while the reader scrolls back through older notes, when an older page's question boxes fill in. PLAUSIBLE, UNVERIFIED in a browser.
origin: epic 9 retrospective, 2026-11-28
location: src/stores/slices/notesSlice.ts:1554-1564 (fetchOlderNotes reads the page's boxes before the page lands); src/components/love-notes/MessageList.tsx (rewritten on react-virtuoso by 76b67a4c); line numbers at main `236fb147`
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: fetchOlderNotes puts an older page in, then fills its boxes afterwards (resolveReplyDays). Each box grows a row above the reader by 128px, and MessageList makes up for a filled-in box only when the reader is at the end. Found by reading; not seen in a browser. A browser run scrolling a seeded older page of replies would settle it (the retrospective's open question). Retrospective finding R4.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: story 14.1 fixed this on 30 November. Older notes now appear with their question boxes already in place, and a browser test checks that the reader's note does not move.

### DW-579: A device clock set ahead marks love notes sent in the gap as read when an offline visit to Love Notes is sent later.
origin: spec-deferred fa0e1d466ea6
location: src/stores/slices/notificationsSlice.ts (markBellKindRead, sendPendingReads); supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, v_cutoff)
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: An offline visit is kept with the device clock (`bell-pending-reads`) and sent as `p_seen_at` once online, so a note sent after the visit stays unread (epic 12, owner decision on offline opening). `mark_notifications_read` clamps `p_seen_at` to the server's now(), which stops a clock set into the future from reading notes that do not exist yet, but a clock running N minutes ahead still reads every note the partner sent in the N minutes after the visit's real moment. Those lines go to Old, read, without the person having opened them. Needs a wrong device clock and a note inside the gap. A fix would stamp the visit with an estimate of the server clock (the offset seen on the last server answer). The Love Notes marker and the badge keep the server clock and are unaffected.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: it needs a wrong phone clock and a note sent within that error of an offline visit, no note is lost, and the fix would add a guessed server clock to every phone.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-580: AGENTS.md still calls the header bell native-only and lists neither the bell-lines nor the bell-pending-reads local-copy kind.
origin: spec-deferred 0723c4c8089e
location: AGENTS.md (Maintained by hand: the data-model paragraph and the native iOS shell paragraph)
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: medium
reason: Story 12.1 put the bell on every surface, but the "Maintained by hand" paragraph on the iOS shell still says "the header's native-only `Navigation/NotificationsBell.tsx`", and the data-model paragraph lists every local-copy kind without `bell-lines` (server answers of `get_notification_lines`) or `bell-pending-reads` (an offline visit's moment, kept until `mark_notifications_read` succeeds), and still says `daily-write-declined` and `daily-celebrated` are "the two kinds the server never fills" (`bell-pending-reads` is a third). An agent writing data-layer or bell code reads these as fact. The fix edits agent-context files, so it is deferred (follow-up review, blind hunter).
status: done 2026-11-29
archived: 2026-12-04
resolution: AGENTS.md names the bell on every surface and lists `bell-lines` and `bell-pending-reads`, with `bell-pending-reads` as the third kind the server never fills: `c91992ed` on `loop/integration`, `711b121f` on PR #542.
decision: 2026-11-29 closed at epic 12's closure (retrospective action 5, owner approved)

### DW-581: public.notifications has no index on love_note_id or partner_id, so a love-note or account delete scans the table for its cascade.
origin: spec-deferred ae9bddf7f4c0
location: supabase/migrations/20261129000000_notification_history.sql:49-62
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: Both foreign keys cascade (`love_note_id` to love_notes, `partner_id` to auth.users), and the only indexes lead with `user_id` (`notifications_one_per_note (user_id, kind, love_note_id)`, `notifications_user_read_idx (user_id, read_at)`). Each love-note delete and each account delete therefore scans `notifications`. With two accounts the cost is nil today; Supabase's unindexed-foreign-key advisor will list both. Fix: a forward migration adding `(love_note_id)` and `(partner_id)` indexes.
status: done 2026-11-29
archived: 2026-12-04
resolution: resolved by story 12.2
resolution-undo: ff3f1d924521fe08d5407cd2145cc5d940526527471f86bf266a02ab04a10fcc 2026-11-29 7374617475733a206f70656e

### DW-582: Bell items from an earlier partner are never read, trimmed or deleted, so every re-pairing leaves rows nothing shows or removes.
origin: spec-deferred 5923aab35146
location: supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, the trim delete)
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: `mark_notifications_read` marks and trims only `partner_id = get_my_partner_id()`, and `get_notification_lines` shows only the current partner's items (NOTIF-030 pins both). Items an earlier partner caused stay until that note or that account is deleted (the cascades). Growth is bounded by the notes an old partner sent and needs a re-pairing, so it is rare. A fix would trim or delete another pairing's items, which changes the planned decision that a same-partner re-link shows that partner's earlier lines again. 2026-12-04 triage: no app path unlinks a pair. users.partner_id is written only by accept_partner_request (20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:178-182), which refuses while either person has a partner (:170-176), and a deleted partner's items cascade away, so a re-pairing that leaves these rows needs a hand edit of the database.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the app has no way to unlink a pair, the leftover rows are never shown, and deleting them would break the rule that re-linking the same partner brings their lines back.

### DW-583: A device clock set behind leaves love notes the person saw during an offline visit unread once the visit is sent.
origin: spec-deferred 19e06664c203
location: src/stores/slices/notificationsSlice.ts (markBellKindRead visitedAt); supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, v_cutoff); at PR #542 `7cc933fe`: src/stores/slices/notificationsSlice.ts:681 (`visitedAt` from the wall clock), :554-556 (a kept visit sent as `p_seen_at`); supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:13-16, :44-49
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: The mirror of DW-579. An offline visit, or an online one whose call failed, is kept with the device clock (`visitedAt` in `markBellKindRead`) and sent as `p_seen_at`; the server marks items with `created_at <= p_seen_at`. With the device N minutes behind, every note created in the N minutes before the visit's real moment stays unread on every device, though the person had Love Notes open. The online path sends no `p_seen_at` and is unaffected. Shares DW-579's fix: stamp the visit with an estimate of the server clock (follow-up review, edge-case hunter).
status: done 2026-12-04
archived: 2026-12-04
resolution: Merge it into DW-579: it is the same fault seen from the other side, the phone's own clock stamping an offline visit, and one answer settles both.
decision: 2026-12-04 close-accepted — Closed as accepted together with DW-579 (answer 10): the same fault seen from the other side, and DW-579 closes in this run, so there is no open entry to merge into.

### DW-584: Until the partner lookup answers, the bell shows every saved line, so an earlier partner's lines can show at an offline start.
origin: spec-deferred 37c33025d80a
location: src/stores/slices/notificationsSlice.ts (bellLinesForPartner); src/components/Navigation/NotificationsBell.tsx
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: `bellLinesForPartner` returns the account's saved lines unfiltered while `partnerKnown` is false. The `bell-lines` copy is keyed by account and replaced by each server answer (which holds only the current partner's lines, or none when unlinked), so it holds an earlier partner's lines only when the unlink or re-link happened on another device and this device has not read since. Starting this device offline then shows those lines until the partner is known. Story R11 reads strictly as "only lines for the current partner". Rare: needs a pairing change on another device and an offline start here. 2026-12-04 triage: since `e0bf4bd3` (2026-11-30) start-up awaits the saved partner (src/stores/slices/settingsSlice.ts:160; showSavedPartner sets `partnerKnown`, src/stores/slices/partnerSlice.ts:157-170), so after a reload the unfiltered branch (src/stores/slices/notificationsSlice.ts:337) runs only on a device with no saved partner copy. In the case the title names the saved partner copy is the earlier partner's too, so the filter passes those lines whichever branch runs.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: without a connection this device cannot know the pairing changed, so it shows the earlier partner everywhere; the first answer from the server replaces the lines.

### DW-585: A day on which no device opens the app gets no date-reminder line.
origin: spec-deferred b37d91575a86
location: src/services/bellDateReminders.ts (dueDateReminders); supabase/migrations/20261129010000_notification_kinds.sql (add_date_reminder_notifications)
source_spec: `tickets/epic-notification-bell/tickets/story-every-other-notification-shows-in-the-bell-plan.md`
severity: low
reason: Date reminders are planned on the devices, so the history gets a row only when some device is open at or after 9:00 and sends it (`sendDueDateReminders`: the launch refresh, a return to visible, `online`, and the 9:00 timer). The window is the device's local day (midnight up to now), so a reminder whose day passes with no device open is never written, and the next day's start does not look back. This is the design's choice (design notes: "a day on which no device opens the app gets no line"), recorded as a residual risk. A fix would send the last N days' due reminders and let the server's two-day window and unique index drop the repeats.
status: done 2026-11-29
archived: 2026-12-04
resolution: resolved on PR #542 (`f7edaf0e`): the server writes each date reminder's line at 9:00 in the person's time zone through the `date-reminder-lines` job (migration `20261129030000_server_date_reminder_lines.sql`), whether or not a device opens the app; the device writer `bellDateReminders.ts` and `add_date_reminder_notifications` are removed.
decision: 2026-11-29 closed at epic 12's closure (retrospective action 5, owner approved)

### DW-586: Devices in different time zones write one date reminder twice, because the dedupe key includes the due instant.
origin: spec-deferred bb951a7370e6
location: supabase/migrations/20261129010000_notification_kinds.sql (notifications_one_date_reminder, add_date_reminder_notifications)
source_spec: `tickets/epic-notification-bell/tickets/story-every-other-notification-shows-in-the-bell-plan.md`
severity: low
reason: `add_date_reminder_notifications` stores one row per (user, text, due time) through a partial unique index. Two devices of the same person whose local 9:00 is a different instant (a phone and a laptop in different zones, or one with a wrong zone) send the same text with different due times, so the history shows the reminder twice. Same-zone devices (the normal case) send identical instants and collapse to one row. A fix would key on the text and the local calendar day the device planned for, sent with the reminder.
status: done 2026-11-29
archived: 2026-12-04
resolution: resolved on PR #542 (`f7edaf0e`, `39595f80`): devices no longer write reminders; the server does, and `date_reminder_lines_written` (migration `20261129060000_date_reminder_lines_once.sql`) records one per person and day, so a time-zone change never writes a reminder twice.
decision: 2026-11-29 closed at epic 12's closure (retrospective action 5, owner approved)

### DW-589: A partner-request line stays after the request is declined or cancelled, and a repeated request adds another line.
origin: epic 12 retrospective, 2026-11-29
location: supabase/migrations/20261129010000_notification_kinds.sql:149-178 (add_partner_request_notification, partner_requests_notification_after_insert)
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: The trigger adds one item per pending `partner_requests` insert, keyed by the request's id, and only an insert fires it. Declining or cancelling the request leaves the line unread in New until a visit to Partner reads it, and a request sent again is a new row, so it adds a second line. Needs a declined, cancelled or repeated request, so rare. A fix would read or delete the line when its request leaves pending, and skip a new line while one from the same sender is unread. Retrospective finding E8. 2026-12-04 triage: the app has no cancel for a sent request (UPDATE on partner_requests is revoked from clients and the table has no DELETE policy), and the recipient's Decline is only on the Partner page (PartnerConnect, rendered by PartnerView.tsx:175), whose visit already marks partner_request lines read (useBellVisitReads.ts:32), so a request the recipient declines is read, not left unread in New. A line is left unread only when accept_partner_request declines both people's other pending requests (20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:188-193), which needs a third account. One item per new pending request is pinned as intended by NOTIF-KIND-013 (55_notification_kinds.sql:189-194).
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: declining happens on the Partner page, which already marks the line read; the app has no cancel; the one leftover case needs a third account.

### DW-592: The bell's notification kinds and where each one leads are written in four places, so a new kind must be added to each by hand.
origin: epic 12 retrospective, 2026-11-29
location: src/services/notificationHistoryService.ts:31 (NOTIFICATION_KINDS), :47 (isDateKind); src/components/Navigation/NotificationsBell.tsx:87 (LINE_TARGET); src/hooks/useBellVisitReads.ts:30-41 (VISIT_KINDS, PARTNER_HISTORY_KINDS); the database's kind check, re-created in each notification migration; line numbers at PR #542 `7cc933fe`
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: Refactor candidate. The list of kinds exists in the client and in the database check; the kind-to-place rule lives in `LINE_TARGET`, `VISIT_KINDS`/`PARTNER_HISTORY_KINDS`, `useLoveNotesReadMarker` and `isDateKind`, which mirrors the server's date-kind test. Read-marking is also written twice on each side (`markBellKindRead`/`markBellLineRead`; `mark_notifications_read`/`mark_notification_item_read`). One kind table driving the tap target, the visit reads and the date test would make the next kind one entry rather than new branches in `NotificationsBell.tsx` (462 lines after story 12.4). Retrospective findings G2 and G3. 2026-12-04 triage: three of the client places cannot be missed. With a probe kind added to NOTIFICATION_KINDS in a scratch copy, `tsc -p tsconfig.app.json` fails at src/components/Navigation/NotificationsBell.tsx:87 (LINE_TARGET, TS2741), :103 (LINE_ICON, TS2741) and :169 (lineText, TS2366). Only VISIT_KINDS and PARTNER_HISTORY_KINDS, isDateKind, useLoveNotesReadMarker and the database check are kept by hand. NotificationsBell.tsx is 530 lines at main `236fb147`.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: no new kind is planned, an automatic check already refuses a kind missing from three of the places, and rewriting working bell code changes nothing you can see.

### DW-593: The server's "added or last changed" check for a date reminder uses the whole row's updated_at, so an unrelated edit counts as a change to the date.
origin: PR #542 known limits, 2026-11-29
location: supabase/migrations/20261129060000_date_reminder_lines_once.sql:156 (couple_settings.updated_at), :159 and :168 (users.updated_at); supabase/migrations/20261129030000_server_date_reminder_lines.sql:263-275
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`; PR #542, Final Claude review triage
severity: low
reason: The job skips a reminder whose 9:00 came before its date was added or last changed, and takes "changed" from the row's `updated_at`. The wedding date and the relationship start share one `couple_settings` row, so changing the wedding date counts as changing the relationship start; any profile edit on `users` counts as a birthday change. Since the job runs every 5 minutes, this drops a line only when the job runs more than 5 minutes late and the edit lands in that gap (PR #542). A fix would keep a changed-at per date, or compare the date's own value. 2026-12-04 triage: the gap is the time between a reminder's 9:00 and the first job run at or after it, normally under a second because the job runs on */5 and 9:00 falls on a 5-minute mark; any delay of that run widens it, not only one of more than 5 minutes. A reminder skipped by that run is skipped by every later run, because updated_at stays later than its due time.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the miss needs an edit in the same second as 9:00 or a rare server delay, and the fix is a database change to track each date's own last change.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-594: A kept bell visit still sends its device-clock moment, so a device clock running behind can leave a line the person saw unread.
origin: PR #542 known limits, 2026-11-29
location: src/stores/slices/notificationsSlice.ts:681 (`visitedAt` from the wall clock), :554-556 (a kept visit sent as `p_seen_at`); supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:13-16, :44-49; line numbers at PR #542 `7cc933fe`
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`; PR #542, Final Claude review triage
severity: low
reason: Since `20261129070000` an online mark sends the visit's age, measured on a steady clock, and the server marks up to its own now() minus that age. A visit kept offline, or an online mark that failed and was kept, still sends its wall-clock `p_seen_at`, because an age cannot be measured across a reload. With the device behind the server, lines created just before the visit's real moment stay unread on every device. This narrows DW-583 to the kept path; DW-583 and DW-579 still describe the online path as it was before PR #542. A fix would stamp the visit with an estimate of the server clock (the offset seen on the last server answer).
status: done 2026-11-29
archived: 2026-12-04
resolution: duplicate of DW-583, which covers the same kept visit (offline, or an online mark that failed) sent with its device-clock `p_seen_at`; its locations moved to DW-583's location line. DW-583's "the online path is unaffected" still holds now that an online mark sends the visit's age.
decision: 2026-11-29 (owner) closed as a duplicate of DW-583

### DW-595: A bell visit kept before any partner is known is sent with no partner, so a re-link made elsewhere before it is sent can mark the new partner's lines.
origin: PR #542 known limits, 2026-11-29
location: src/stores/slices/notificationsSlice.ts:278-281 (keptVisitFate: no partner tag sends without one), :688-694 (the tag is left unset when neither the store nor the saved copy knows the partner); supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:63 (the partner check runs only when `p_partner_id` is given); line numbers at PR #542 `7cc933fe`
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`; PR #542, Final Claude review triage
severity: low
reason: A visit is tagged with the partner it was made with, from the store or, on a cold start, the saved partner copy. When neither knows the partner, the visit is kept untagged and sent with no `p_partner_id`, so the server skips its pairing check. If the person re-linked on another device before it is sent, it marks the new partner's lines of that kind up to the visit's moment. Rare: needs an offline cold start with no saved partner, a visit, and a re-link elsewhere. Keeping the visit was chosen over dropping it (PR #542).
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: keeping such a visit rather than dropping it was chosen when the bell was built and a test holds it; it needs a pairing with a different person.

### DW-596: A NotificationsBell unit test reads the real clock and has failed since midnight on 2026-11-30.
origin: found while verifying PR #544, 2026-11-30
location: src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:189-204 ("a tap on a daily_both_answered line reads its kind and opens daily"); src/components/Navigation/__tests__/NotificationsBellKit.tsx:43 (bellLine's fixed `latestAt`)
source_spec: none
severity: medium
reason: The test builds its line with `kindLine`, whose `latestAt` is fixed at 2026-11-29 and whose `detail` is null, and it does not fake the clock. A both-answered line with no date is worded from the day it arrived, so from 2026-11-30 on it is an earlier day's line, which opens Past questions instead of Daily, and the test fails on every run, on main as well (`npm run test:unit`: 1 failed, 5916 passed). The describe below it fakes the clock with `vi.setSystemTime`; doing the same here, or giving the line today's `detail`, would fix it.
status: done 2026-11-30
archived: 2026-12-04
resolution: the test pins the clock to the line's arrival day with `vi.setSystemTime`, as the describe below it does.

### DW-598: AGENTS.md's pointer to the push-presentation test sits inside the managed bmad:context block, so the next context refresh deletes it.
origin: spec-deferred 00813605592a
location: AGENTS.md:41
source_spec: `tickets/epic-backlog-fixes/tickets/story-pushes-play-a-sound-and-show-a-banner-in-the-app-plan.md`
severity: low
reason: Story 13.2 added the line under "Running and verifying" (AGENTS.md line 40), which lies between <!-- bmad:context --> (line 1) and <!-- /bmad:context --> (line 92); the block's header says edits inside it are replaced on refresh, and hand-kept rules belong under "Maintained by hand" (line 94). Moving it edits an agent-context file, which build-auto triage routes to defer. 2026-12-04 triage: the line is now AGENTS.md:41, the block closes at line 95 and "Maintained by hand" starts at line 97. "Deletes it" overstates the risk: bmad-project-context's Refresh steps (SKILL.md) remove a line only when its evidence is gone and show every removal for approval, and scripts/push-presentation/test.zsh exists. Lines 6, 15, 35, 42, 43 and 77 of the block were also written by hand after the 2026-11-29 audit (d26e1587).
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the tool keeps a line while the test it points to exists and shows every removal for approval. Six other hand-written lines sit in the same part.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-601: realtime-recovery-after-renewal.spec.ts DW-378-E2E-001 fails locally: a love-notes read starts on the receiver after the note is sent.
origin: spec-deferred 8906596a126e
location: tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:383
source_spec: `tickets/epic-backlog-fixes/tickets/story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f-plan.md`
severity: medium
reason: On 2026-11-30 the test failed 4 of 4 runs at tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:383 ("no love-notes read may deliver the note instead": expected 0 extra reads, received 1). It also failed 3 of 3 with story 13.3's only behaviour change (the App mount of useDailyPickListener) commented out, and the rest of 13.3's diff changes icons and a colour rule only, so 13.3 does not cause it. Cause UNVERIFIED: which code starts the extra love-notes read is not yet traced. To settle it, run the test at main on a clean local stack and log the stack of the love-notes request that starts after the send. (declared severity: medium (unverified))
status: done 2026-11-30
archived: 2026-12-04
resolution: the cause is a gap in `useRealtimeMessages`: a sign-in renewal landing while the love-notes channel retries never re-read the thread, which story 13.3's earlier startup reads exposed. Fixed on PR #549 by `bf70e55d`. Bisect, 5 runs each: `2cf9b5ed` (before 13.3) 5 pass, `ccce1e42` (with 13.3) 0 pass, `bf70e55d` 5 pass (epic 13 retrospective, P3).

### DW-602: A love-note send that fails while Love Notes is closed loses its "Failed to send" text: the kept note shows again on return with no reason given.
origin: spec-deferred b4f20b629c43
location: src/components/love-notes/MessageInput.tsx:59
source_spec: `tickets/epic-backlog-fixes/tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note-plan.md`
severity: low
reason: `imageError` stays component state in MessageInput.tsx while the draft and in-flight flag moved to notesSlice. A generic failure that settles after the composer unmounted calls setImageError on the unmounted instance, so the remounted composer shows the kept text and picture with Send enabled and no message. Refusals still show in the page banner. Rare: it needs a picture send to fail during the seconds the person is on Daily or Past questions. Before story 13.4 the whole draft was dropped, so this is strictly better than before; the fix (move the error into the store, reset it on sign-out) adds a field and is more than a direct correction. 2026-12-04 triage: the example is wrong. No picture send shows the composer's own "Failed to send. Try again.": a picture failure is a refusal with its reason in the page banner, or a failed note in the thread. Only the rate limit (thrown before the first await, notesSlice.ts:1748) and a failed save to the note queue (text only, :1774-1785) show it, at main `236fb147` and at the origin e3823118 alike.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: a picture send never uses that line. Of the two failures that do, one is refused the moment you tap Send and the other needs the phone's own storage to fail during a slow connection.

### DW-605: The dock's Daily flame trusts a saved streak answer without checking its day, so after midnight with a failed re-read, or on an offline start, it stays orange on a day nobody has answered.
origin: epic 13 retrospective (C1), 2026-11-30
location: src/stores/dockDailyFlame.ts:15-22 (reads `today_state` with no date); line numbers at PR #549 `6d685d93`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: `dockDailyFlame` colours the flame from `coupleStreak.streak.today_state` alone, and a failed read keeps the last answer, so yesterday's orange or blue carries into a new day until a re-read succeeds. Daily's chip already had this staleness; story 13.3 shows it on every view. Not exercised by any test.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it as already fixed: the flame now goes plain at midnight and on an offline start, and tests check both at the button itself.

### DW-608: Reported, not checked: the shell counts Love Notes as on screen while a splash or a full-screen photo covers it, and the flag may survive a live-update bundle swap.
origin: epic 13 retrospective (C7), 2026-11-30
location: src/App.tsx:621-624 (`setLoveNotesOnScreen(currentView === 'notes')`); ios/App/App/PushPresentation.swift:32-58; line numbers at main `236fb147`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Reported by the PR #549 review and not re-checked. The flag follows `currentView` only, so a love note arriving while a splash or full-screen photo covers Love Notes would play its sound with no banner; and the native flag is not reset when the web bundle is swapped, so a stale `true` could hide a love note's banner on another screen. Both UNVERIFIED. 2026-12-04 triage: the bundle-swap half does not hold. The effect at src/App.tsx:621-624 runs once on every App mount as well as on each view change, so a stale native `true` is overwritten as soon as the swapped-in bundle's App mounts. The cover half holds by reading and was not seen on a device: the flag follows `currentView` alone, while the welcome splash replaces the whole tree (src/App.tsx:933) and the photo viewer is an overlay inside Love Notes (src/components/love-notes/LoveNoteMessage.tsx:550).
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the sound still plays and the note is in the conversation one tap away. The other reported worry, a stuck setting after an app update, cannot last.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-609: Reported, not checked: a half-written love note survives an unlink and a re-link, so it could be sent to a new partner.
origin: epic 13 retrospective (C7), 2026-11-30
location: src/stores/slices/notesSlice.ts:172-174 (`noteComposerText`, `noteComposerImage`); src/stores/slices/authSlice.ts:202-203 (reset only on sign-out); line numbers at main `236fb147`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Reported by the PR #549 review and not re-checked. Story 13.4 keeps the draft in the store and empties it on sign-out only; nothing found empties it on an unlink. Whether a person can unlink, re-link and still see the old draft is UNVERIFIED. 2026-12-04 triage: checked. Nothing empties the draft on a partner change, as reported, but a person cannot unlink or re-link in the app: there is no unlink action (src/components/Settings/PartnerPage.tsx:13-14) and accept_partner_request refuses while either person has a partner (supabase/migrations/20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:170-176). The draft is also in memory only (not in `partialize`, src/stores/useAppStore.ts:275-309).
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: checked, and it cannot happen. The half-written note also lasts only until the app reloads, and only its writer can send it.

### DW-611: Scrolling up for an older Love Notes page no longer retries failed question-box reads elsewhere in the thread.
origin: spec-deferred 1b0fcaa9425d
location: src/stores/slices/notesSlice.ts:1481-1631 (fetchOlderNotes, which no longer retries); the retries left are :1454 (fetchNotes) and :1660-1663 (addNote); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md`
severity: low
reason: 14.1 removed `void resolveReplyDays(userId, requestedInSession)` from `fetchOlderNotes` (src/stores/slices/notesSlice.ts, after `saveNotesCopy`). That call re-read every note in the whole thread whose box was still unresolved, so a reply note on the newest page whose box read failed at open used to fill in when the reader scrolled up; now it stays plain until the next `fetchNotes` (or `addNote`). Restoring the call would make a retried box grow above a stopped reader right after the page lands, which is the DW-577 movement this story removes, so it was not restored. Rare: needs a failed box read at open and no reload since. A fix would retry only notes outside the page, or retry on the next full load only. No test covers either behaviour.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the box comes back the next time Love Notes loads, and trying again mid-scroll can make the thread jump, which you chose to remove on 30 November.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-612: Virtuoso's skipAnimationFrameInResizeObserver makes the Love Notes thread raise many "ResizeObserver loop completed with undelivered notifications" errors.
origin: spec-deferred 789cf17a1c9f
location: src/components/love-notes/MessageList.tsx:553; line number at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md`
severity: low
reason: The 61-test Playwright run of 14.1's Verification list logged 240 `[vite] (client) [Unhandled error] Error: ResizeObserver loop completed with undelivered notifications.` lines from the dev server. `MessageList.tsx` sets `skipAnimationFrameInResizeObserver` (needed for the picture-at-bottom test), which delivers resize callbacks synchronously, the documented cause of this browser error. No test failed and the app has no window error handler, so no user-visible effect was seen. UNVERIFIED: whether the react-window thread at b4d97d57 raised the same errors (not run on the baseline), and whether any error monitor or the Vite overlay in dev surfaces them. Settle it by running love-notes-row-heights.spec.ts on the baseline and counting the line. (declared severity: low (unverified))
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the list library documents the notice as harmless with the setting we use, the app never shows or acts on it, and the setting keeps picture notes in view.

### DW-613: Back from a reply's question box pressed before the lazy Daily or Partner chunk has loaded can leave Love Notes at the newest note.
origin: spec-deferred 75a536e8e490
location: src/App.tsx (Suspense around the lazy views), src/components/love-notes/LoveNotes.tsx
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe-plan.md`
severity: low
reason: Seen in the dev server's first run of love-notes-back-to-reply.spec.ts: with the Daily chunk not yet loaded, a box tap followed at once by Back did not remount Love Notes (its state, `restoreFrom` among it, was kept under the suspended boundary in App.tsx and its effects ran again), so the place kept by the tap was dropped by LoveNotes' effect and the list showed the newest note, not the tapped reply. The spec now waits for the opened page to show before pressing Back, so no test covers it. Needs a cold lazy chunk and a Back within its load time; production chunks are cached after the first visit. UNVERIFIED on a production build or a device. 2026-12-04 triage: the premise no longer holds. 06334cb7 (story 15.3, 2026-12-01) imports DailyQuestion and PartnerView statically (src/App.tsx:30-38), so nothing a reply's box opens (NoteReplyBox.tsx:95-103) can suspend the boundary at App.tsx:1130; the only lazy view left under it is MoodTracker.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: already fixed on 1 December, when Daily and Partner began shipping with the app instead of downloading on first open (commit 06334cb7).

### DW-614: The Back refresh fills question boxes whose first read failed above the restored reply, so the reply drifts down.
origin: epic 14 retrospective (R2), 2026-11-30
location: src/stores/slices/notesSlice.ts:1454 (`fetchNotes` calls `resolveReplyDays` after its page lands; `keepOlder` at :1428), :757-783 (`resolveReplyDays`); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced. The refresh after Back fills boxes whose first read failed, and each grows above the reader. This is the DW-577 movement on another path; story 14.1 accepted it only for a later load. Rare: needs a failed box read first. 2026-12-04 triage: MessageList gives Virtuoso no overscan, so only rows in view are mounted and measured; a box filling in a row above the view moves nothing until the reader scrolls to it. The reply moves only when the note that gains its box is on screen above it. Read from the code, UNVERIFIED in a browser.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: rare, the reply stays on screen, and a late box must grow its note whenever it arrives. Stopping that would need the hand-written scroll code epic 14 removed.

### DW-616: An older Love Notes page's question-box reads have no time limit, so one hung read keeps the spinner up and blocks further history.
origin: epic 14 retrospective (R4), 2026-11-30
location: src/stores/slices/notesSlice.ts:791-809 (`readPageReplyDays`), :728-749 (`readReplyDay`); src/api/dailyQuestionApi.ts:253-255; line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced. Introduced by story 14.1, which makes a page wait for its box reads before it lands. A read that never answers holds the page and the spinner indefinitely. 2026-12-04 triage: the premise is wrong. Each box read is abandoned after 30 s: `fetchDailyDayById` carries `.abortSignal(requestTimeout())` (src/api/dailyQuestionApi.ts:253-255, `REQUEST_TIMEOUT_MS` 30_000 in src/services/accountDataError.ts:101-105, there since e7cd5acb, 2026-11-06), and `readReplyDay` turns the rejection into `undefined` (notesSlice.ts:735-742), so the page lands with that note plain. The spinner is held for at most 30 s, not indefinitely.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the app already gives up on each of those requests after 30 seconds, and the older notes then appear without that one box.

### DW-619: Picture notes above the restored reply remount on Back at their loading-box size and then grow, which can push the reply down.
origin: epic 14 retrospective (R7), 2026-11-30
location: src/components/love-notes/MessageList.tsx:503-505; line numbers at `loop/integration` `5a473674`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced; no Back test seeds a picture. The retrospective expects the fix in epic 15 story 1, once backlog bug 10, to cover it.
status: done 2026-12-01
archived: 2026-12-04
resolution: resolved by story 15.2
resolution-undo: d544a6b2eabff02e4b73335e867f625ee6bf8a1c179c2e82184ea368e8a26b75 2026-12-01 7374617475733a206f70656e

### DW-621: The Love Notes list solves "ask for older notes later" twice, and `askForOlderNotes` is called from three places.
origin: epic 14 retrospective (G1), 2026-11-30
location: src/components/love-notes/MessageList.tsx:311 and :444-454 (14.1's `hasShownEnd` re-ask), :316-318 and :420-442 (14.2's `askWhenLoaded`/`sawLoad`/`rangeSeen`, an effect with no dependency list), :399-419 (`askForOlderNotes`); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Simplification: merge the two when the list is next touched.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the two pieces wait for different moments, so merging them would only rename them, and it would risk the code that keeps your place in the thread.

### DW-622: Love Notes specs repeat the older-page read filter, `notesInStore` and the 40 px bubble check instead of sharing them.
origin: epic 14 retrospective (G2), 2026-11-30
location: tests/support/helpers/love-notes-thread.ts:4-5,201,235; tests/e2e/notes/love-notes-back-to-reply.spec.ts:272,309,314,335,355; tests/e2e/notes/love-notes-place-keeping.spec.ts:216; line numbers at `loop/integration` `5a473674`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: AGENTS.md: Supabase read globs are `*_READ` constants in `tests/support/helpers/reads.ts`, and a helper defined in a spec moves to `tests/support/helpers/`. The filter `created_at=lt.` is typed five times with no constant; `notesInStore` is defined three times, twice in one spec; the "bubble 40 px above the field" check is written four times; the helper's header names two importers, not three.
status: done 2026-12-01
archived: 2026-12-04
resolution: resolved by story 15.1
resolution-undo: e1b87295ac236a934be2566e29189369873a1b82c39aa4c0133524d091ca61cc 2026-12-01 7374617475733a206f70656e

### DW-627: An older page dropped because a reply's box was tapped is neither shown nor saved to the device, and is not asked for again if the device is offline at Back.
origin: spec-deferred b1a32f1c46e8
location: src/stores/slices/notesSlice.ts (fetchOlderNotes, the notesPlaceGen drop)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load-plan.md`
severity: low
reason: Found in epic 15 story 1's review. `fetchOlderNotes` returns before `saveNotesCopy` when `notesPlaceGen` moved, so the page read before the tap is thrown away and read again after Back. `askForOlderNotes` (MessageList.tsx) asks only online and within 10 rows of the top, so a device that goes offline between the tap and Back shows those older notes only once it is back online and the reader scrolls to the top. Before the fix the page was on screen and in the `love-notes` copy. Rare: it needs the connection to drop during the seconds on Daily or Past questions, and nothing is lost on the server. Keeping the page aside and landing it after Virtuoso has placed the restored list would fix it, which is more than a direct correction.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: very rare, nothing is lost, and those notes had never been shown. DW-620's fix also makes them load by themselves when the connection returns.

### DW-630: The website's first load after a deploy (or a first visit) downloads a main chunk 97 kB gzip larger before the first screen.
origin: spec-deferred 9fa9e510026e
location: src/App.tsx:30-38
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-daily-photos-partner-and-settings-show-a-full-screen-spinner-plan.md`
severity: low
reason: Story 15.3 moved Daily, Photos, Partner, Settings and the shared useFocusTrap chunk into the main chunk: 217.48 kB (69.84 kB gzip) to 583.75 kB (166.83 kB gzip). Reloads served from the service worker's precache or the iOS shell's local bundle show no change: production build, CPU slowed 6x, 10 runs each twice, first screen median about 400 ms both, dock about 620-640 ms both. Only an uncached load on a slow link pays the download (the old worker does not hold the new build's hashed main chunk). Real but met only on slow connections right after a deploy; the alternative (preloading lazy chunks) contradicts the approach bug 9 set. Would settle: a throttled-network timing of the first load after a deploy, and an owner decision on the size budget.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the larger download is what lets Daily, Photos, Partner and Settings open at once and with no connection, and the measurements found no slower start on later opens.

### DW-634: Two e2e tests failed once in a full run and passed in four later runs: love-notes-saved-pictures Back from Past questions, and photos-offline with storage refused.
origin: spec-deferred 977cf960fc0f
location: tests/e2e/notes/love-notes-saved-pictures.spec.ts:261; tests/e2e/offline/photos-offline.spec.ts:137
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit-plan.md`
severity: low
reason: Seen in story 15.4's verification, 2026-12-01: the first full run of the Verification Playwright set (38 tests, 2 workers) failed "[P0] Back from Past questions, after tapping an earlier day's reply" in tests/e2e/notes/love-notes-saved-pictures.spec.ts on `toBeInViewport`, and "[P1] with storage refused, the oldest image is left out and shows a placeholder offline" in tests/e2e/offline/photos-offline.spec.ts. Both passed in the next four runs (24, 38 and 60 tests, repeat-each up to 3). The later runs overwrote the failure artifacts, so the errors beyond the first line are lost. Cause UNVERIFIED: load on the shared local stack, or a timing gap in either spec. Would settle: a burn-in of both specs with `--repeat-each=20` keeping the traces of any failure. (declared severity: low (unverified)) 2026-12-04 triage: the Love Notes failure is the one c4b27806 (2026-12-01 03:05, PR #561's branch) fixed in toNewest; that commit is not in story 15.4's baseline 5a95df04, so 15.4's verification ran the unfixed test. The photos-offline test calls reloadWithoutServerThenGoOffline, whose go-offline-before-the-code-arrived race 304fd42f fixed later the same morning; UNVERIFIED that this was the failure seen, since its artifacts were lost. PR #561's Burn-In passed on all three shards at head 304fd42f with both specs among its changed files.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: both tests were corrected the same morning, and the repeated runs before that work was merged passed.

### DW-635: A partner who chose the display name "Partner" loses "· shared with Partner" on Photos, because the store cannot tell that name from the placeholder.
origin: spec-deferred c1d13d610e41
location: src/components/PhotoGallery/PhotoGallery.tsx (partnerName); src/api/partnerService.ts (UNNAMED_PARTNER_NAME)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-y-and-p-and-no-partner-name-until-a-network-read-plan.md`
severity: low
reason: Found in story 15.5. `partnerService.getPartner` stores the literal `UNNAMED_PARTNER_NAME` ('Partner') as `displayName` for a partner with no chosen name, and Photos now reads the name from the store and counts that value as no name, so a partner who really chose "Partner" shows no "· shared with" (the badge is "P" either way). `displayNameRefusal` does not refuse the name "Partner". Harmless cosmetic loss; the fix would be a separate "named" flag on `PartnerInfo`, which this story's Never list rules out.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: it needs a partner named exactly "Partner", and only three words on one page go missing. A fix would change the saved partner details that many screens read.

### DW-636: When more than 30 saved past questions show and the reader scrolls past the 30th before a full first page answers, the list shrinks to the server's 30 under them.
origin: spec-deferred d1f09869244b
location: src/stores/slices/dailyHistorySlice.ts (showSavedHistoryStep, loadDailyHistory)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days-plan.md`
severity: low
reason: Found in story 15.6 (the exposure its plan names). The saved done days now show from the first frame, all of them (the copy has no cap and the background fill saves every older done day). A full first page replaces a list filled from the copy rather than merging with it, the rule a failed first read already used, so a reader who scrolled past the 30th saved row before the page answers sees the list cut to the server's 30 rows, paging on from there. Not measured: it needs more than 30 answered days and a slow first read. Would settle: merge by day_id and keep the saved rows older than the page's oldest once the copy is known to be complete.
status: done 2026-12-04
archived: 2026-12-04
resolution: merged into DW-638

### DW-637: partner-past-questions-offline's relink test fails often on a 409 from get_daily_day, with or without story 15.6's change.
origin: spec-deferred 13faf782eecc
location: tests/e2e/partner/partner-past-questions-offline.spec.ts:402
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days-plan.md`
severity: low
reason: Seen in story 15.6's verification, 2026-12-01: run alone with --repeat-each=12 --workers=4, "a reload whose reads fail shows C's name..." failed 7 of 12 times with the change and 4 of 12 on the baseline slice and settings code, each time on the network-error monitor's "POST 409 .../rpc/get_daily_day". The test relinks throwaway A from B to C and reloads, so two Daily reads for the new pair may race on the server. Cause UNVERIFIED: the 409 body was not read. Would settle: read the 409 body in a trace and compare the two get_daily_day calls the reload makes. (declared severity: low (unverified)) 2026-12-04 triage: the premise that two Daily reads race on the server does not hold: assign_couple_day takes the pair's advisory lock and inserts on conflict do nothing (20261105030000_daily_question_days_and_picks.sql:28-29, :293-298). ddb9786f on PR #561's branch names the cause: the test's cleanup deleted the throwaway accounts under a day read still in flight, which broke a foreign key (the 409). ddb9786f, 5cdbf4cb, b5124388 and 07688147 fixed the test; none is in story 15.6's baseline 8bb7997b, so 15.6 ran the unfixed test with and without its change.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the test was corrected the same morning to wait for the app to finish reading, and the repeated runs before the merge passed.

### DW-642: logout.spec.ts "the server ending the session elsewhere, then sign in" fails now and then with "Network errors detected".
origin: spec-deferred ed872ec53b3a
location: tests/e2e/auth/logout.spec.ts:278
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-the-first-screen-after-sign-in-already-shows-the-right-dock-plan.md`
severity: low
reason: Seen by the story 16.3 build in 1 of 4 runs with src/App.tsx and LoginScreen.tsx reverted to the baseline (e077fdac), so it predates this change; it passes when run alone. Cause UNVERIFIED: which request the network-error monitor caught was not recorded. 2026-12-04 triage: the request the monitor caught is recorded in 1f64164f (2026-12-02, PR #566, on main): get_daily_day sent with no user token after the session ended, answered 401 and discarded by the app. That commit gives the test its own watcher, watchFailedRequests (tests/support/helpers/failed-requests.ts).
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the test was corrected on 2 December and that correction is on main.

### DW-643: A page kept in memory past midnight keeps yesterday's orange streak until its re-read answers, and for good when that read fails (the rest of DW-605 after story 16.4).
origin: spec-deferred 5a15d593df94
location: src/stores/slices/dailyStreakSlice.ts:147
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md`
severity: medium
reason: Story 16.4 re-dates the streak only where the saved copy is read (streakOnDay in readSavedStreak), and showSavedStreakStep lays that copy over an empty store only (`get().coupleStreak === null`, src/stores/slices/dailyStreakSlice.ts). A page that was backgrounded overnight and brought back with no reload, or left on screen across midnight, still holds yesterday's answer in the store: useDailyDayRereads calls loadCoupleStreak on `visibilitychange` and at 00:00:05, the guard skips the saved copy, and the dock fire, Daily's chip and the Partner card stay orange until the server answers, or for good offline. The ticket puts "an app left open across midnight whose re-read fails" out and says "this story covers opening the app", so the build did not change it. How often the iPhone app resumes rather than starts fresh is UNVERIFIED, so the grade is the higher one. A fix would pass the store's own streak through streakOnDay when a read starts; that changes what an app left open shows, which the ticket excludes, so it needs the product owner's decision. Same root as DW-605, whose offline-start half this story fixed; file as one with it. Found by the story 16.4 review.
status: done 2026-12-03
archived: 2026-12-04
resolution: `loadCoupleStreak` passes a streak already in memory through `streakOnDay` before the read starts, and the store shows the server's own answer through it when that lands dated before the device's date (src/stores/slices/dailyStreakSlice.ts), so an app kept open or behind past midnight leaves yesterday's orange at once and stays right when the read fails; the stored copy is unchanged. `fix(daily): a streak dated before the device's date is shown on the device's date` and its review fix; tests/unit/stores/coupleStreakPastMidnight.test.ts and the past-midnight test in tests/e2e/daily/streak-new-day.spec.ts.

### DW-644: A saved orange streak read in a later calendar week shows the saved week's flames under this week's weekday letters, with no today slot, until the server answers.
origin: spec-deferred bcd7b3d68d8a
location: src/services/dailyStreakCopy.ts:74
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md`
severity: low
reason: streakOnDay (src/services/dailyStreakCopy.ts) hands a saved `calendar_week` that does not hold the device's date on exactly as saved, and StreakRow draws it: on a Sunday after a Saturday save, or any later week, Daily's strip and the Partner card show last week's seven flames under S M T W T F S with none marked today, so last week's done dates read as this week's. Story 16.4's screenshots new-week-daily.png and new-week-partner.png (tests/e2e/daily/streak-new-day.spec.ts, "a streak saved in an earlier week") show a Saturday flame filled orange on a Wednesday. The dock fire, the chip and the card are right (plain and grey). Before story 16.4 the same stale week showed with its last date drawn as today's done flame, so this is not new; that story took the today mark off. Rare: the row is only on Daily and the Partner page, and online the server's answer has usually arrived before either is opened, so it shows on a slow answer or offline in a new week; that is why it is filed rather than rejected. Showing the new week instead means building a calendar week on the device, which goes past the owner's exception "for the day change only" (2026-12-02), so it needs the owner's decision. Found by the story 16.4 review.
status: done 2026-12-03
archived: 2026-12-04
resolution: `streakOnDay` builds the device's Sunday-to-Saturday week when the saved `calendar_week` does not hold the device's date (open up to the device's date, upcoming after), so the row shows this week with today marked and no flame under the wrong letter (src/services/dailyStreakCopy.ts). Same commits as DW-643; tests/unit/services/dailyStreakCopy.test.ts and 'a streak saved in an earlier week shows this week with today marked' in tests/e2e/daily/streak-new-day.spec.ts.

### DW-649: AGENTS.md's new sandbox-push line forbids printing a device push token or passing it as an argument, but sim push-token prints it and --token passes it.
origin: spec-deferred dafd78a225db
location: AGENTS.md:43
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: The line story 16.5 added under Running and verifying ends "Never print, write or pass as an argument the three APNS_* values or a device's push token." The driver the same line documents does both with the token: `sim push-token` prints it for a check to capture, and `sim sandbox-push --token TOKEN`, `sim banner --sandbox --token TOKEN` and `apns-send.mjs TOKEN FILE` take it as an argument. The team id is also already public as DEVELOPMENT_TEAM in ios/App/App.xcodeproj/project.pbxproj. The rule that holds: the key and the key id are never printed, written or passed as an argument; a push token never goes into a plan, a report, a commit or a saved output. Deferred because a review may not edit AGENTS.md; the sentence should be reworded to that. 2026-12-04 triage: b752b7aa (2026-12-02) reworded the sentence, now at AGENTS.md:43: a push token is printed and passed only between the driver's own commands and never put in a plan, a report, a commit or a saved output. The line still keeps all three APNS_* values out of output and arguments, team id included, which matches scripts/sim-driver/sim:884-887.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the line was reworded on 2026-12-02 (b752b7aa) and now matches what the tool does.

### DW-651: PushedStreakStore.take reads streak.json and then deletes it, so a push the notification extension saves between the two steps is deleted unread.
origin: spec-deferred 0c7040dd2bbf
location: ios/App/Shared/PushedStreakStore.swift:60
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: take (ios/App/Shared/PushedStreakStore.swift) reads the file with Data(contentsOf:) and then calls removeStreak(); the extension is another process and can write a newer streak.json in between, which the delete then removes while the older one is returned. The window is microseconds and a server read follows every take, so online the server's answer corrects it at once; offline the older pushed streak would show. Not reproduced; filed as rare but real. A fix: move the file aside first, then read and delete the moved file, with a case in scripts/pushed-streak/main.swift; it is a native change, so it needs a shell rebuild and the simulator check again.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the window is microseconds, the server corrects the streak at once, and a fix would need a new install on both phones for something nobody would see.

### DW-652: A pushed streak from a former partner (a late push after re-pairing) replaces the current pair's saved streak, which then shows nothing offline until the server answers.
origin: spec-deferred 95611a4234d6
location: src/services/pushedStreak.ts:104
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: mergePushedStreak checks the push's user_id but not its partner_id (src/services/pushedStreak.ts): it saves the streak tagged with the push's partner. readSavedStreak shows a copy only for the current partner, so a streak pushed for an earlier pairing and delivered late is never shown, but it has replaced the current pair's copy, and an offline start then has no saved streak until the server answers and rewrites it. It needs an account that changed partner and a push held from before the change, which this couple app is unlikely to see; filed as rare but real. A fix would pass the current partner into mergePushedStreak and drop a push for another one.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: it needs a change of partner, which the app has no way to make, and the server's next answer would put the streak right anyway.

### DW-655: The +1 wait reads the streak's seven-date week, so a half-answered day seven or more dates old, left on screen beside a streak whose today is not done, is not held back.
origin: follow-up build to the epic 16 retrospective (S2), 2026-12-03
location: src/components/DailyQuestion/streakClaimWait.ts:56-59 (`streakSaysDayDone`)
severity: low
reason: `streakSaysDayDone` looks the day on screen up in `streak.week`, the seven dates ending on the streak's date. A day seven or more dates before the streak's date is not in it, so a grey or blue streak cannot make the +1 wait beside it or hide the Waiting card (an orange streak still waits beside any day that is not its own date answered by both). Reaching it needs the same day on screen for a week with every day read failing, while streak reads succeed.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the server tells the phone about the last seven days only, and reaching this takes a week of failed loads beside working streak loads.

### DW-656: After a both-answered push, Daily opened offline plays the +1 and shows the orange badge while the card still says "Your half is in", and the +1 does not replay when the reveal loads.
origin: epic 16 retrospective (S2), 2026-12-03
location: src/components/DailyQuestion/DailyQuestion.tsx:753-776 (the +1 claim waits for any finished day read, `readFor`) and 864-871 (the "Your half is in" sentence); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: medium
reason: Read in the code, not run. The push carries the streak but not the day's question (story 16.5). When the app is opened offline after the push, or the day's read fails, the saved day is still `me` while the saved streak says today is done: the +1 is claimed and played, the badge is orange, and the card says the streak lights up when the partner answers. The claim is recorded, so the +1 does not play again when the reveal loads. A follow-up build on the local branch `fix/streak-day-edges-and-plus-one-wait` changes this (`db30fb67`, `7f97a638`, `2d494215`: the +1 waits for the day's own answer and Daily hides what the streak contradicts); it is not merged and has no pull request as of 2026-12-03. Close this entry when that change reaches main; until then the fault is on `loop/integration` and on pull request #566.
status: done 2026-12-03
archived: 2026-12-04
resolution: the +1's claim waits while the streak marks the date of the day on screen as done and that day is not answered by both (`claimWaitsForDay`, src/components/DailyQuestion/streakClaimWait.ts), so nothing plays or is stored until the day's own answer arrives, and Daily hides the "Your half is in" sentence, the Waiting card and the nudge sheet meanwhile (`streakSaysDayDone`). Reproduced in the browser before the fix, in both the pushed-offline and the failed-day-read forms: tests/e2e/daily/daily-streak-up-waits.spec.ts. `fix(daily): the streak's +1 waits for the day's own answer` and the two fixes after it.

### DW-657: A saved streak that is grey or blue and dated before the device's date is shown unchanged, so the week row marks yesterday's slot as today until the server answers, and for good offline.
origin: epic 16 retrospective (S3), 2026-12-03
location: src/services/dailyStreakCopy.ts:65 (`streakOnDay` returns any streak that is not orange as saved); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Verified in the code; as built, not a slip: story 16.4's ticket moved "today" to the device's date only for a saved orange streak, and `tests/unit/services/dailyStreakCopy.test.ts` pins it. It is the same-week twin of DW-644 and goes past the "day change only" exception the owner approved for story 16.4, so widening it was the retrospective's open question 2. A follow-up build on the local branch `fix/streak-day-edges-and-plus-one-wait` changes this (`13ce0427`, `d9d26629`, with AGENTS.md's Daily streak line reworded in `e80ae004` and `eaef92b0`); it is not merged and has no pull request as of 2026-12-03. Close this entry when that change reaches main.
status: done 2026-12-03
archived: 2026-12-04
resolution: `streakOnDay` moves any streak dated before the device's date, grey and blue included, to the device's date (src/services/dailyStreakCopy.ts); the owner asked for the wider rule on 2026-12-02 and AGENTS.md's Daily streak line states it. `fix(daily): a streak dated before the device's date is shown on the device's date`; tests/unit/services/dailyStreakCopy.test.ts and 'a grey streak saved yesterday opens with the device's date as today on every frame' in tests/e2e/daily/streak-new-day.spec.ts.

### DW-658: A both-answered push that lands in the same instant as a log-out can leave the outgoing account's streak file in the shared folder of the signed-out iPhone app until the next sign-in.
origin: epic 16 retrospective (S4), 2026-12-03
location: ios/App/Shared/PushedStreakStore.swift:45-54 (`save`) against 79-82 (`clear`); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Verified in the code, not reproduced. `save` reads the registered account, then writes `streak.json`; the notification extension is another process, so a log-out's `clear` can run between the two steps, and the file is then written after the folder was emptied. Nothing shows it: with no account registered the next `take` deletes any waiting streak and hands nothing over, and a streak for another account is deleted unread (lines 60-76). The cost is one account's streak file left on a signed-out phone until the next sign-in. A fix is a native change (write, then re-check the account and delete on a mismatch, with a case in `scripts/pushed-streak/main.swift`), so it needs a shell rebuild, the simulator check again and a reinstall. Sits beside DW-651, the same store's read-then-delete gap.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the app deletes that file unread at the next sign-in and never shows it, and a fix would need a new install on both phones.

### DW-664: A seeded Settings date can still leave a bell reminder on the pool pair when a test holds it across 9:00 on a reminder day.
origin: spec-deferred e38a1dc43a6d
location: tests/support/helpers/pair-dates.ts
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-settings-date-tests-check-dates-they-seeded-themselves-plan.md`
severity: low
reason: seedPairDates (tests/support/helpers/pair-dates.ts) stamps each seeded date's updated_at with the seed instant, so the local stack's date-reminder-lines job (every 5 minutes) passes over it: plan_date_reminder_lines keeps a line only when its 9:00 moment is at or after the date's changed_at (supabase/migrations/20261129030000_server_date_reminder_lines.sql:202). One window is left: a test that seeds before 9:00:00 in the account's stored zone and still holds the date when the job's 9:00 tick runs, on one of the days the fixed dates have a line (own birthday 4 Apr: 4-5 Mar, 28-29 Mar, 3-5 Apr; partner birthday 23 Nov: 23-24 Oct, 16-17 Nov, 22-24 Nov; the start date 15 Jun and wedding date 18 Sep the same way when the pair's couple_settings row already existed). The job then inserts notifications rows of kind date_reminder and date_reminder_lines_written rows for both partners; teardown restores only the seeded columns and the row audit does not count notifications (tests/support/helpers/row-audit.ts), so they stay on the pair. The two tests hold their dates for about 3 seconds, so this is about one run in a million; not reproduced. A full fix would wait clear of 9:00 in the pair's stored zone before seeding, or delete the pair's date_reminder rows at teardown. Filed rather than fixed because either adds a guard for a state not shown to occur. 2026-12-04 triage: three specs call seedPairDates now, not two: tests/e2e/home/together-card-years.spec.ts:70 (story 17.10) seeds a start five years and three days before the page clock, whose next reminder day is about eleven months away, so it adds no exposure.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: never seen, far less than one run in ten thousand, and it would only leave a stray line on a test account.

### DW-679: The already-deleted anniversary browser test fails on a working app if the app re-reads anniversaries on its own between the partner's delete and the Delete tap.
origin: spec-deferred e355fe2c48e2
location: tests/e2e/settings/anniversary-pages.spec.ts:227
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-date-page-tests-cover-no-length-limit-a-real-date-and-a-date-plan.md`
severity: low
reason: tests/e2e/settings/anniversary-pages.spec.ts, "[P1] a delete of an anniversary the partner already deleted is done, and it leaves the list". Before the admin client deletes the row the test asks the store for one more read and waits for it, which covers every read the app had started by then (the queue in src/services/accountDataQueue.ts sends them in call order). It cannot cover a read the app starts afterwards: src/hooks/useDatesChangedListener.ts re-reads on a Realtime re-join (a SUBSCRIBED after the channel's first join, line 65) and on a return to the front (line 52). Such a read answered after the delete replaces the whole list (`mirrorAnniversaries`, datesSlice.ts), the open page leaves for the Dates list (AnniversaryPages.tsx:116-118), and the tap on `settings-anniversary-delete` finds no button. UNVERIFIED as a failure: read from the code, never seen in a run (the spec passed on each of its runs in story 17.18). The window is the two admin calls and one tap, well under a second, and needs the local Realtime socket to drop and re-join inside it. `events-write-failures.spec.ts:252`, the event test this one is modelled on, has the same window for events and has no drain at all. No direct fix is known: holding the app's reads with a route would also hold the read the test relies on. Named in the story's plan (Implementation Notes, Review patch 1) and filed under the plan's exposures rule.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: never seen, no fix is known, and the test already waits for every read the app had started.

### DW-684: In the iPhone app a switch of accounts with no log out unregisters the device from Apple, so SHELL-25's "without unregistering" cannot be shown there and stays open.
origin: spec-deferred 35f651763089
location: src/stores/slices/authSlice.ts:422
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md`
severity: low
reason: Seen on 2026-12-04 at `083c4982` on the iPhone 18 Pro Max simulator (iOS 27.2), the shell built from the working tree against the local stack. With Casey signed in, every sign-in of Casey's was ended on the local server (a password sign-in there, then `POST /auth/v1/logout?scope=global`). Pressing Photos, "Seeded photo 1", Delete photo and Delete then showed the login form (`sim dump`: an Email field, a Password field, "Sign in"), and Casey still had the same number of photos on the server, so the delete was never sent. `sim signin other` then signed Harper in from that login form. After it `push_devices` (read as `user_id` only) held Casey's row still and a second, new row for Harper; the table's token is unique and `register_push_device` moves a row whose token another account registers (`supabase/migrations/20261031000000_push_devices.sql`), so the device had a new token, which is what an unregister from Apple followed by a new registration gives. Cause, from the code: `photoService.deletePhoto` asks `supabase.auth.getUser()` first (`src/services/photoService.ts:424`); the SDK removes the stored session when the server says it is gone (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:2726-2729`); that is a transition to signed out, so `discardAccountState` runs with no user and calls `stopPushesForSignOut` (`src/stores/slices/authSlice.ts:422`), the same clearing a log out runs, unregister included. The in-place branch (`clearDeliveredForSwitch`, `authSlice.ts:423`) needs a sign-in while another account's session is still live, and the app shows the login screen only when there is no session (`src/App.tsx:852-855`), so no screen of the shell reaches it. The other caller (`authSlice.ts:547`, a fresh sign-in whose owner marker names another account) is not reached here either: the sign-out above already cleared the marker. The trace's SHELL-25 says "switching accounts without logging out clears delivered notifications and the badge", with the stated behaviour "without unregistering". What a person sees holds and is now proven on the simulator (`switch: notification center`, `switch: badge` in `scripts/sim-driver/check-sign-out.zsh`): Notification Center and the badge are empty after the switch. "Without unregistering" does not hold on this path and stays proven only by the unit test with mocked plugins (`tests/unit/stores/signOutStopsDevicePushes.test.ts:141`). Under E17-REQ-32 story 17.23 leaves that stated behaviour open. Not fixed here: INV-1 keeps this story to `scripts/sim-driver/**`. The choice is the owner's or a developer's: reword the trace line to what the shell does (a switch is a sign-out followed by a sign-in), or keep it as a rule for the web app only, where a second tab can sign in over a live session.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: nothing is wrong in the app. The checklist line gets reworded at its planned re-run to say what the iPhone app does.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-693: A love note with a picture asks the server for the partner before it checks the picture, so a picture of the wrong type is refused only after a server round trip, and when that lookup fails the person sees its reason instead of the picture's.
origin: epic 17 retrospective (R7), 2026-12-04
location: src/stores/slices/notesSlice.ts:1832-1848
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code, not run. Line numbers at main `2da62a63`. The picture send calls `lookupPartnerId()` at line 1832 and `imageCompressionService.validateImageFile` only at line 1848. The order predates story 17.7, which swapped `getPartnerId` for `lookupPartnerId` in place. A file the type check would refuse at once first waits on the lookup, and if that lookup fails the person sees the lookup's reason instead of the file's. Fix: check the file before the lookup. 2026-12-04 triage: the order in sendNote is as described, but the premise that a person meets it is wrong: MessageInput.handleImageSelect runs the same validateImageFile when the picture is chosen (src/components/love-notes/MessageInput.tsx:96-101) and never attaches a file that fails, and that is the only place a file enters the composer (:108), so the check in sendNote cannot fail for a file the app passes.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the typing box checks a picture when it is chosen and never attaches a wrong one, so the order of the later check changes nothing.

### DW-694: A love-note send that fails after the signed-in account changed returns as if it succeeded, so the composer clears for an account that is no longer signed in.
origin: epic 17 retrospective (R8), 2026-12-04
location: src/stores/slices/notesSlice.ts:2033-2039
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code, not run. Line numbers at main `2da62a63`. In the send's failure path `if (!ownsRequest()) return;` (line 2033) comes before `if (!inThread) throw new NoteRefusedError(...)` (line 2039), so when the account changed during the send the action returns normally, and the composer then clears as for a sent note (the retrospective's reading; not run here). Rare: it needs a sign-out or account switch during the send. Fix: decide what a send that outlived its account returns, and test that the composer keeps its text. 2026-12-04 triage: the premise is wrong. `sendNote` does return normally at :2033, but MessageInput.tsx:167 clears the composer only through `endNoteComposerSend`, which returns false and writes nothing when `userId` or `authSessionVersion` changed since `beginNoteComposerSend` (notesSlice.ts:1257-1267); covered by MessageInput.keptDraft.test.tsx:195.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it: the writing box checks that the same sign-in is still current before it changes anything, so the next account's note is left alone. Two tests already prove it.

### DW-695: A sign-in screen unit test mocks a rejected sign-in, an answer the real signIn never gives, against AGENTS.md's "mock only answers the server can return".
origin: epic 17 retrospective (R9), 2026-12-04
location: src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx:130-145
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code. Line numbers at main `2da62a63`. The test "shows the unexpected-error message and frees Sign in when sign-in throws" sets `actions.signIn.mockRejectedValue(new TypeError('Failed to fetch'))`; its own comment says the real `signIn` returns every failure as `error`. Story 17.13's review rejected the finding as testing the screen's own guard; the retrospective re-raises it because AGENTS.md says to mock only answers the server can return, and a guard no real answer reaches is tested against an impossible state. To settle: either show a path where the real `signIn` rejects, or drop or rewrite the test.
status: done 2026-12-04
archived: 2026-12-04
resolution: Close it and keep the test: it guards the page's "unexpected error" safety net, says so itself, and matches an earlier settled test on the same page.

