# Deferred Work

Who may edit what. A run closing its own bundle writes two things here and
nothing else: `status:`/`resolution:` on the entries it actually resolved, and
new entries appended for what it deferred. Everything else -- another entry's
status, reason or severity, and any repair to an entry's `location:` -- belongs
to the orchestrator, because a run has neither the context to judge another
bundle's entry nor a way to tell the next reader it did so. Several entries
below say "this run is directed not to edit the ledger" while sitting in a diff
that closed two entries and appended six; both are true of different edits, and
this paragraph is the distinction they were missing (DW-116).

### DW-1: Calendar vs Timeline date grouping mismatch (UTC vs local)

status: done 2026-03-20
origin: migrated from legacy ledger ("From: Mood Tracker State Issues (2026-03-20)"), 2026-08-17
archived: 2026-09-25

### DW-2: Stale visit events on Home dashboard

status: done 2026-03-20
origin: migrated from legacy ledger ("From: Mood Tracker State Issues (2026-03-20)"), 2026-08-17
archived: 2026-09-25

### DW-3: Dynamic events system

status: done 2026-08-19
origin: migrated from legacy ledger ("From: A+B Patch (2026-03-20)"), 2026-08-17
archived: 2026-09-25

### DW-4: CI never applies migrations to production

status: done 2026-08-17
origin: migrated from legacy ledger ("From: Mood Duplicate Entries (2026-07-26)"), 2026-07-26
source_spec: _bmad-output/implementation-artifacts/spec-mood-duplicate-log-entries.md
archived: 2026-09-25

### DW-5: Pending moods are not scoped to the signed-in user

status: done 2026-08-17
origin: migrated from legacy ledger ("From: Mood Stale Sync Discards Edit (2026-07-26)"), 2026-07-26
source_spec: _bmad-output/implementation-artifacts/spec-mood-stale-sync-discards-edit.md
archived: 2026-09-25

### DW-6: updateMood's split-transaction read/write can clobber a freshly synced supabaseId

status: done 2026-08-19
origin: migrated from legacy ledger ("From: Mood Stale Sync Discards Edit (2026-07-26)"), 2026-07-26
source_spec: _bmad-output/implementation-artifacts/spec-mood-stale-sync-discards-edit.md
archived: 2026-09-25

### DW-7: handleNetworkError promises "Your changes will be synced when you're back online", which is false for events — there is no offline queue, IndexedDB mirror or retry.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-events-offline-message-honesty
resolution-undo: 5c46b35490321cbf6fdd6bc5255a477608d829bd27ecbf075ab278ce08b5c8f2 2026-08-19 7374617475733a206f70656e
origin: spec-deferred 67d2bdb34631
source_spec: `2-events-service-and-store-slice.md`
severity: medium
archived: 2026-09-25

### DW-8: A CHECK-constraint violation (23514) is unmapped, so an over-length label or description reaches the user as raw Postgres constraint text.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-check-constraint-error-mapping
resolution-undo: cb693b6131bc19853836c66541daaed38f371857c1a417872aed38cbb28440ec 2026-08-19 7374617475733a206f70656e
origin: spec-deferred d44dacbe0efd
source_spec: `2-events-service-and-store-slice.md`
severity: medium
archived: 2026-09-25

### DW-9: eventsService.getEvents applies no limit or pagination.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-events-read-cap-and-pagination
resolution-undo: 529326357e46ff317c67b4b965b0aadeeac222881428309d7abbd8fad3749743 2026-08-19 7374617475733a206f70656e
origin: spec-deferred 25448caba914
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-10: Two events on the same date have no deterministic order.

status: done 2026-08-19
origin: spec-deferred 3c6d3601f0c8
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-11: Overlapping loadEvents calls are last-writer-wins; the guard compares userId only.

status: done 2026-08-19
origin: spec-deferred 27d87ebc0b13
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-12: A double-submitted addEvent creates two rows.

status: done 2026-08-19
origin: spec-deferred 3ef25a69c45f
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-13: EventWriteError is unexported and EventWriteResult carries no machine-readable code, so callers must string-match English prose to tell "not yours" from a transport failure.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-events-write-error-codes
resolution-undo: a56e133f78fb9ed825473b5a7526f95d98b1b0ae337b60eaae078e8a484b671c 2026-08-20 7374617475733a206f70656e
origin: spec-deferred 87c45d388242
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-14: A persisted blob that already contained an events key would be rehydrated; only moods is stripped on read.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-persisted-events-key-strip
resolution-undo: ddb7df62ab97dd5914d84da1658d2bfa011c9cce356a202cdd1b9be1033c6c85 2026-08-19 7374617475733a206f70656e
origin: spec-deferred 09851f20d430
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-15: A row with an unparseable event_date is silently dropped from the list with only a console.error; nothing surfaces to eventsError or any user-visible state.

status: done 2026-08-19
origin: spec-deferred 27703d86d257
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-16: A CHECK-constraint violation (23514) — including a blank or over-length label/description — is unmapped, so it reaches the user as raw Postgres text.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-check-constraint-error-mapping
resolution-undo: cb693b6131bc19853836c66541daaed38f371857c1a417872aed38cbb28440ec 2026-08-19 7374617475733a206f70656e
origin: spec-deferred f5a93068dc47
source_spec: `2-events-service-and-store-slice.md`
severity: medium
archived: 2026-09-25

### DW-17: Overlapping loadEvents calls are last-writer-wins; the identity guard compares userId only.

status: done 2026-08-19
origin: spec-deferred d1a10b88a17a
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-18: handleNetworkError's offline message promises a sync that cannot happen for events.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-events-offline-message-honesty
resolution-undo: 5c46b35490321cbf6fdd6bc5255a477608d829bd27ecbf075ab278ce08b5c8f2 2026-08-19 7374617475733a206f70656e
origin: spec-deferred a118de54f9a8
source_spec: `2-events-service-and-store-slice.md`
severity: medium
archived: 2026-09-25

### DW-19: EventWriteError is unexported and EventWriteResult carries no machine-readable code, so callers must string-match English prose to distinguish outcomes.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-events-write-error-codes
resolution-undo: a56e133f78fb9ed825473b5a7526f95d98b1b0ae337b60eaae078e8a484b671c 2026-08-20 7374617475733a206f70656e
origin: spec-deferred 5652fe1c2471
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-20: Persistence omission from partialize only prevents new writes; a pre-existing persisted blob with an events key would still rehydrate.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-persisted-events-key-strip
resolution-undo: ddb7df62ab97dd5914d84da1658d2bfa011c9cce356a202cdd1b9be1033c6c85 2026-08-19 7374617475733a206f70656e
origin: spec-deferred 0f9e6e1214d8
source_spec: `2-events-service-and-store-slice.md`
severity: low
archived: 2026-09-25

### DW-21: Overlapping loadEvents() calls from rapid Home revisits have no in-flight/sequence guard, so an out-of-order response could show stale data for a moment.

status: done 2026-08-19
origin: spec-deferred 5c30b7108a47
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
archived: 2026-09-25

### DW-22: No cap or pagination on the events rendered on Home; the right-hand grid column grows unbounded against the fixed 2-card birthdays column.

status: done 2026-08-19
resolution: resolved by sweep bundle dw-events-read-cap-and-pagination
resolution-undo: 529326357e46ff317c67b4b965b0aadeeac222881428309d7abbd8fad3749743 2026-08-19 7374617475733a206f70656e
origin: spec-deferred b8c2e0998b06
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
archived: 2026-09-25

### DW-23: EventCountdown's data-testid is derived from label text with no uniqueness guarantee, so a future user-created event labeled "Wedding" would collide with the fixed Wedding card's testid.

status: done 2026-08-19
origin: spec-deferred 17f1ada12518
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
archived: 2026-09-25

### DW-24: No test renders App.tsx at all, so its composition is exercised only by Playwright and a green `npm run test:unit` says nothing about it.

status: done 2026-08-19
origin: spec-deferred 657f5db9659f
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
archived: 2026-09-25

### DW-25: Follow-up review still recommended for 3 after the damping cap was spent

status: done 2026-08-19
origin: review-budget-followup
source_spec: `3-home-dashboard-reads-events-from-the-store.md`
severity: low
archived: 2026-09-25

### DW-26: A save that fails while the first load is still in flight makes the list paint a false "we couldn't load your events" notice after that load succeeds.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-events-error-attribution
resolution-undo: 967f607d893782fd21a702cf860f2384988b9ba6aceeda5267c395049534142b 2026-08-20 7374617475733a206f70656e
origin: spec-deferred 110da53662a7
source_spec: `5-manage-events-in-settings.md`
severity: low
archived: 2026-09-25

### DW-27: Once the Settings events load fails, nothing re-fires it: the notice and the empty list persist until the user reloads the page.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-events-settings-load-retry
resolution-undo: 433cb6cdb4b7a3a109c2c9469796fa50d337228f20bc12a5857dcfafb8a9ccf3 2026-08-20 7374617475733a206f70656e
origin: spec-deferred 289bbe236935
source_spec: `5-manage-events-in-settings.md`
severity: low
archived: 2026-09-25

### DW-28: The three primary buttons this section adds are white text on `bg-pink-500`, which measures 3.58:1 against the 4.5:1 WCAG AA requirement.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-pink-primary-button-contrast
resolution-undo: 1f1ce66048fcb7a2fbfadd78a511a0aa0175348f683c99cc90ca35cd1aef7178 2026-08-20 7374617475733a206f70656e
origin: spec-deferred d52fd5748eef
source_spec: `5-manage-events-in-settings.md`
severity: medium
archived: 2026-09-25

### DW-29: A write that lands while the first load is still in flight is discarded by that load, so a saved edit or a new event silently reverts on screen.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-events-error-attribution
resolution-undo: 967f607d893782fd21a702cf860f2384988b9ba6aceeda5267c395049534142b 2026-08-20 7374617475733a206f70656e
origin: spec-deferred a015b45b45be
source_spec: `5-manage-events-in-settings.md`
severity: medium
archived: 2026-09-25

### DW-30: Roughly 4,000 lines of measured tests shipped in this change set are matched by no test runner and execute nowhere.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-activate-parked-event-tests
resolution-undo: 17ce3b66d18c0b51d563a4a8722d775298fe4d3f3192f08273b06052a5fbaf4f 2026-08-20 7374617475733a206f70656e
origin: spec-deferred cb64960af166
source_spec: `5-manage-events-in-settings.md`
severity: low
archived: 2026-09-25

### DW-31: markAsViewed resolves successfully when its UPDATE matches zero rows, so a row the caller may not update is reported as marked.

status: done 2026-08-19
origin: spec-deferred 1a8de2676ad0
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
archived: 2026-09-25

### DW-32: getInteractionHistory, getUnviewedInteractions and markAsViewed have no isOnline() guard, so an offline caller gets a mid-flight message.

status: done 2026-08-19
origin: spec-deferred 1effec975be0
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
archived: 2026-09-25

### DW-33: The write-error class and networkFailure builder now exist in two copies, one per Supabase-only feature.

status: done 2026-08-19
origin: spec-deferred fb1db7ca9280
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
archived: 2026-09-25

### DW-34: The new interactionService test file covers the failure surface only; the success paths of the three read/update methods stay untested.

status: done 2026-08-19
origin: spec-deferred 498cf9493c5a
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
archived: 2026-09-25

### DW-35: subscribeInteractions has no error handling — a failed subscribe only logs its status and the returned unsubscribe still looks healthy.

status: done 2026-08-20
resolution: resolved by sweep bundle dw-interaction-subscribe-error-surfacing
resolution-undo: 2b166d2a835fd67e36fae399847dd6a6dbf4ddc63c28d08a577652ead0c14b78 2026-08-20 7374617475733a206f70656e
origin: spec-deferred 0f06e1c320a7
source_spec: `spec-dw-7-18-events-offline-message-honesty.md`
severity: low
archived: 2026-09-25

### DW-36: The SQLSTATE lookup walks Object.prototype, so a code of toString, constructor, valueOf or hasOwnProperty returns an inherited function and renders it to the user as the error message.

status: done 2026-08-19
origin: spec-deferred d3c350f0c7d6
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: low
archived: 2026-09-25

### DW-37: Sibling SQLSTATEs that also carry raw Postgres text are still unmapped, so the same leak class this story closed for 23514 remains open for them.

status: done 2026-08-19
origin: spec-deferred 4115baed8bbf
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: medium
archived: 2026-09-25

### DW-38: Four CHECK-carrying write paths never reach handleSupabaseError, so the SQLSTATE map cannot protect them however many codes it maps.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-check-error-path-consistency
resolution-undo: e6195a259cb9d15982632c3e6d4cddb9316f11afe7e8f29ae8f4aac5e9a2e827 2026-09-11 7374617475733a206f70656e
origin: spec-deferred 613aa9858056
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: medium
archived: 2026-09-25

### DW-39: A PostgrestError with a missing or empty message takes the fallback and surfaces the bare string "Database error: " with nothing after the colon.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-empty-database-error-fallback
resolution-undo: e3a692278d474f40ee244679eb6d6ad33513dc3e08354984bb02e9c81c6da4b3 2026-09-11 7374617475733a206f70656e
origin: spec-deferred e9534049eabc
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: low
archived: 2026-09-25

### DW-40: SoloReadingFlow.test.tsx is flaky under the full suite, failing about one run in five while passing in isolation.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-solo-report-test-synchronization
resolution-undo: 1fab1f23a7e64ee869a98f06387b24c37f5d019856a0b920ead1e0a39c18af1f 2026-09-11 7374617475733a206f70656e
origin: spec-deferred ef241b3821d3
source_spec: `spec-dw-8-16-check-constraint-error-mapping.md`
severity: low
archived: 2026-09-25

### DW-41: Settings has no way to reach events the read cap truncates, so past roughly 50 past events the oldest ones become uneditable from the UI.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-decision-dw-41
resolution-undo: 11a3495e84f703f2c798e725ed4ccea80dcb1f63e9048f8904475ed7271cc247 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 9ee0fff5525a
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: medium
archived: 2026-09-25

### DW-42: A row whose date cannot be parsed still consumes a slot inside the capped window before it is dropped client-side, so garbage can push a real event off the page.

status: done 2026-09-12
origin: spec-deferred 6ae6d93ad3e8
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
archived: 2026-09-25

### DW-43: Three separate literals encode the single product decision "how many countdown cards a column shows".

status: done 2026-09-12
origin: spec-deferred 9fcc81a217ea
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
archived: 2026-09-25

### DW-44: An event saved with a date beyond the past read window appears in Settings immediately and then silently disappears on the next load.

status: done 2026-09-12
origin: spec-deferred 6e4344fda920
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: medium
archived: 2026-09-25

### DW-45: The two-window read is two requests, so a row whose date is edited across today between them can come back in neither page, or come back as the pre-edit copy.

status: done 2026-08-19
origin: spec-deferred b8ca2f59b73d
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
archived: 2026-09-25

### DW-46: Neither window requests a row count, so nothing can tell that truncation happened — which the deferred "load more" control would need.

status: done 2026-09-12
origin: spec-deferred 3eedd014be6b
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
archived: 2026-09-25

### DW-47: The new API spec re-issues the production query chain by hand, so the two copies can drift if a change is made to both.

status: done 2026-08-19
origin: spec-deferred 71695d066668
source_spec: `spec-dw-9-22-events-read-cap-and-pagination.md`
severity: low
archived: 2026-09-25

### DW-48: The read-side strip covers the `events` key only; a persisted blob carrying `eventsIsLoading` or `eventsError` would still rehydrate those two.

status: done 2026-09-11
origin: spec-deferred ed3babe6b83b
source_spec: `spec-dw-14-20-persisted-events-key-strip.md`
severity: low
archived: 2026-09-25

### DW-49: An invalid-response write can already have landed, but Settings still offers the same write control and a create retry can duplicate the event.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-decision-dw-49
resolution-undo: 5978483b28512c6b5e1f3ce7a7cecad6eb9f4cce3c4aa2f746285eb1c55c8e39 2026-09-12 7374617475733a206f70656e
origin: spec-deferred db701c73ed1f
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: medium
archived: 2026-09-25

### DW-50: The EventsSlice interface comment says `eventsError` is raised only by loads even though writes also park messages there.

status: done 2026-09-11
origin: spec-deferred ce0f9f82f812
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: low
archived: 2026-09-25

### DW-51: A load outcome can be misreported when an event write settles in the narrow window before Settings snapshots the shared error field.

status: done 2026-09-11
origin: spec-deferred a61e4d489ca9
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: medium
archived: 2026-09-25

### DW-52: Invalid-response writes keep the write control even though the mutation may already have landed.

status: done 2026-09-11
origin: spec-deferred 7567c0b98908
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: medium
archived: 2026-09-25

### DW-53: Transport wrapping drops the original non-PostgREST network error as an Error cause.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-event-transport-error-cause
resolution-undo: 3dd40b40769bee717376c7b1b12a8e1da3afdbc2619c849abc2abf476b1e51bf 2026-09-11 7374617475733a206f70656e
origin: spec-deferred 2d2ac9a00a50
source_spec: `spec-dw-13-19-events-write-error-codes-2.md`
severity: low
archived: 2026-09-25

### DW-54: User-id-only event load ownership can admit a pre-sign-out response after signing back into the same account.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-event-load-session-ownership
resolution-undo: 3b9cbe14c278fe58eeb36f2bec269a9c112a29bf26ee5e0dbaacf33079abba46 2026-09-11 7374617475733a206f70656e
origin: spec-deferred f281396e181b
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: medium
archived: 2026-09-25

### DW-55: A prior-session event load can still own state after signing back into the same account.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-event-load-session-ownership
resolution-undo: 3b9cbe14c278fe58eeb36f2bec269a9c112a29bf26ee5e0dbaacf33079abba46 2026-09-11 7374617475733a206f70656e
origin: spec-deferred d08cc52656ce
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: medium
archived: 2026-09-25

### DW-56: A prior-session event load can still own the reset list after signing back into the same account.

status: done 2026-09-11
resolution: resolved by sweep bundle dw-event-load-session-ownership
resolution-undo: 3b9cbe14c278fe58eeb36f2bec269a9c112a29bf26ee5e0dbaacf33079abba46 2026-09-11 7374617475733a206f70656e
origin: spec-deferred a52c0c10748d
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: medium
archived: 2026-09-25

### DW-57: A manual stale-row refresh can settle after Events Settings unmounts and call its local state setters.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-refresh-unmount-guard
resolution-undo: 43f8322f8e9453ab7fae582d3293bad815aac27fdbba3dcfbf3ddf12734f027c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 0c21a7d01775
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: low
archived: 2026-09-25

### DW-58: Follow-up review still recommended for dw-events-error-attribution after the damping cap was spent

status: done 2026-09-12
origin: review-budget-followup
source_spec: `spec-dw-26-29-events-error-attribution.md`
severity: low
archived: 2026-09-25

### DW-59: The translucent own-photo badge can still miss WCAG AA over a bright photo.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-own-photo-badge-contrast
resolution-undo: ec432d0278a3fa08017a373672da1b3036f4a4639752cce7124810859e34903d 2026-09-12 7374617475733a206f70656e
origin: spec-deferred c395d4263ff0
source_spec: `spec-dw-28-pink-primary-button-contrast.md`
severity: medium
archived: 2026-09-25

### DW-60: The UI/SQL validation mirror test compares against the original create migration, not the effective constraint after all migrations have run.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e
origin: spec-deferred eb5b0fb56687
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-61: Repeated date-helper calls can derive different calendar anchors if a seeding batch crosses local midnight.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-event-test-date-anchors
resolution-undo: 97b97851d902cda684f6d7a952dfa833a050c31e1b11ef4ff6bbc3cda802a21c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 07bf0f3e8d6a
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-62: Historical story acceptance criteria AC4 and AC6 still pin obsolete test totals and the pre-activation file boundary.

status: done 2026-09-11
origin: spec-deferred 0bff1e60324b
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-63: The validation drift guard reads the original events migration instead of the effective schema after every migration.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 8995c6651fba
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-64: Repeated event-date helper calls can use different calendar anchors across local midnight.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-event-test-date-anchors
resolution-undo: 97b97851d902cda684f6d7a952dfa833a050c31e1b11ef4ff6bbc3cda802a21c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred f5a669342ad5
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-65: Story 5 acceptance criteria AC4 and AC6 describe the pre-activation test totals and file boundary.

status: done 2026-09-11
origin: spec-deferred 7792fe01375e
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-66: The validation drift guard reads one historical migration instead of the effective constraint installed by the complete migration chain.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 4abe4f39af4c
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-67: The icon extractor can silently omit database values containing non-letter characters.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 0fdd766222cc
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-68: The validation mirror checks constant declarations but not the validation branches that consume them.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-validation-guard-fidelity
resolution-undo: d8a7554e2a46ce41c0e9381203ae0d7309996f2e00c30fac38a2c24316f0fe6b 2026-09-12 7374617475733a206f70656e
origin: spec-deferred aa42fa28a662
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-69: Repeated date-helper calls can anchor one setup batch to different local days at midnight.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-event-test-date-anchors
resolution-undo: 97b97851d902cda684f6d7a952dfa833a050c31e1b11ef4ff6bbc3cda802a21c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 48f645dfe7e2
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-70: The anonymous-write isolation check can fail on a stale row from an interrupted prior run.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-wire-contract-fidelity
resolution-undo: c4828021067babf12116479690590415b10721d96a8ca12d9d16f45a0fc9e054 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 1f8f5181ea11
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-71: Outsider account cleanup ignores a returned deletion error when sign-in setup fails.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-outsider-setup-cleanup-errors
resolution-undo: 0ff32d336aaa8e746d9aea6f42cd2b250588938c82ff6e059de3598a09c53c07 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 588dd42563e8
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: medium
archived: 2026-09-25

### DW-72: The test-local event row schema accepts undeclared response columns despite its exact-schema claim.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-wire-contract-fidelity
resolution-undo: c4828021067babf12116479690590415b10721d96a8ca12d9d16f45a0fc9e054 2026-09-12 7374617475733a206f70656e
origin: spec-deferred ebb7963b5d9c
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-73: The persistence suite header overstates reload coverage for the cleared-description case.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-source-test-contract-comments
resolution-undo: a76a4c8413ab1f9522820a2ace3807a71cfccc9190e72bb3e41b1435e26c2a3c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 5000b9059f98
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-74: Story 5 acceptance criteria AC4 and AC6 remain pinned to the pre-activation test inventory and file boundary.

status: done 2026-09-11
origin: spec-deferred 41994f83a590
source_spec: `spec-dw-30-activate-parked-event-tests.md`
severity: low
archived: 2026-09-25

### DW-75: Incoming interaction callbacks can still write records from a previous account after the active user changes or teardown begins.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-interaction-record-ownership
resolution-undo: 36085192bfdd9a00d2e10275fcf8718ec07ee7b516b36fc6c20e3e9e0882adaa 2026-09-12 7374617475733a206f70656e
origin: spec-deferred cdf80216e859
source_spec: `spec-dw-35-interaction-subscribe-error-surfacing.md`
severity: high
archived: 2026-09-25

### DW-76: The subscribeInteractions JSDoc example does not match the method's required arguments.

status: done 2026-09-11
origin: spec-deferred 81acc5a7d387
source_spec: `spec-dw-35-interaction-subscribe-error-surfacing.md`
severity: low
archived: 2026-09-25

### DW-77: The existing error-handler test header incorrectly says four callers never import the handler.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-source-test-contract-comments
resolution-undo: a76a4c8413ab1f9522820a2ace3807a71cfccc9190e72bb3e41b1435e26c2a3c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred daacdcd2980b
source_spec: `spec-dw-39-empty-database-error-fallback.md`
severity: low
archived: 2026-09-25

### DW-78: Errors that omit message or code entirely can bypass database classification in service callers.

status: done 2026-09-12
origin: spec-deferred e6d9258059df
source_spec: `spec-dw-39-empty-database-error-fallback.md`
severity: low
archived: 2026-09-25

### DW-79: Auth token persistence may race between overlapping auth events and the duplicate action-service writes.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-decision-dw-79
resolution-undo: 977f0a57bd3de369e757ae7c4e0d16f435a03d43904b8da6a9062c4a084f34f8 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 5d23934f706e
source_spec: `spec-dw-54-55-56-event-load-session-ownership.md`
archived: 2026-09-25

### DW-80: A replacement same-user session without an observed sign-out is not distinguished from a same-session update.

status: done 2026-09-11
origin: spec-deferred 883a7daa57da
source_spec: `spec-dw-54-55-56-event-load-session-ownership.md`
severity: medium
archived: 2026-09-25

### DW-81: A delayed initial getSession result can overwrite a newer auth-listener identity.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-auth-bootstrap-notification-order
resolution-undo: 30550be193d560a0999139ba0de7bc8c278b2e00d6da154dbe892975020e2218 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 70b954c2c502
source_spec: `spec-dw-54-55-56-event-load-session-ownership.md`
severity: medium
archived: 2026-09-25

### DW-82: The interactions slice header incorrectly describes its cross-slice dependencies as self-contained.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-source-test-contract-comments
resolution-undo: a76a4c8413ab1f9522820a2ace3807a71cfccc9190e72bb3e41b1435e26c2a3c 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 37d6cf07740f
source_spec: `spec-dw-75-interaction-record-ownership.md`
severity: low
archived: 2026-09-25

### DW-83: EventsSettings counts UTF-16 code units while PostgreSQL char_length counts Unicode characters.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-events-unicode-character-limits
resolution-undo: 0be197926a87be6e2c1fbbaed78db765bec7e69a592d2449494dfec36cb22e27 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 40fa82030481
source_spec: `spec-dw-60-63-66-67-68-events-validation-guard-fidelity.md`
severity: medium
archived: 2026-09-25

### DW-84: The helper's existing time-of-day arithmetic can skip a calendar day in a late-evening DST gap.

status: done 2026-09-12
resolution: resolved by sweep bundle dw-event-helper-calendar-day-offsets
resolution-undo: f1f54829eeec8a92362ccf7d56827785f3782bece2e52d1232ce15cc31764d98 2026-09-12 7374617475733a206f70656e
origin: spec-deferred 7ad2fd885b7b
source_spec: `spec-dw-61-64-69-event-test-date-anchors.md`
severity: low
archived: 2026-09-25

### DW-85: The forward DELETE migration is only ever verified on a fresh replay, where the row it deletes never exists.

status: done 2026-09-15
origin: spec-deferred ee22b3cb6330
source_spec: `1-contain-the-exposed-bot-credential.md`
severity: low
archived: 2026-09-25

### DW-86: AGENTS.md carries no durable prose about the bot credential being provisioned out of band or the rotation command.

status: done 2026-09-13
origin: spec-deferred 77116e136280
source_spec: `1-contain-the-exposed-bot-credential.md`
severity: low
archived: 2026-09-25

### DW-87: The retry's re-subscribe cannot rejoin an errored channel at all, because the SDK gates the whole of subscribe() on the channel already being closed.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-realtime-channel-rejoin-lifecycle
resolution-undo: 0cc4137f6b281b58f559fe5e6b090ec351e5bf79bc001829e38a38cee52e68d1 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 7f2be02c1cc5
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: medium
archived: 2026-09-25

### DW-88: getPartnerId() returning null for a transient error is indistinguishable from "unlinked", and would drop every note and mood for the life of the channel.

status: done 2026-09-14
origin: spec-deferred 2f395306ff06
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
archived: 2026-09-25

### DW-89: The Array.isArray guard was adopted at the three broadcast-facing mood sites and not at the four siblings that share the identical idiom.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-mood-array-shape-guards
resolution-undo: db52fa9894ee31ba5b66017c3aac8ac433ce45263c21a54d94782f0a1386fd0a 2026-09-14 7374617475733a206f70656e
origin: spec-deferred c4d4e08547c9
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: low
archived: 2026-09-25

### DW-90: No E2E drives the app's own Realtime clients in a browser against the new policies; live evidence stops at the raw SDK.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-realtime-browser-e2e
resolution-undo: 5c15a4b3473ab95dce8d5efbbfbf9ea1f4df3395307ef5d5fdbbbf666e03049e 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 4e2d371094d1
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: low
archived: 2026-09-25

### DW-91: An effect re-run that lands while the previous run's un-awaited removeChannel is still deregistering is handed the dying channel.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-realtime-channel-rejoin-lifecycle
resolution-undo: 0cc4137f6b281b58f559fe5e6b090ec351e5bf79bc001829e38a38cee52e68d1 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 76257cdda80f
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
severity: low
archived: 2026-09-25

### DW-92: getSignedInUserId() returning null for a transient getSession error is read as "the account changed", which mutes the mood channel until a fresh subscriber re-arms it.

status: done 2026-09-14
origin: spec-deferred e08d417d905d
source_spec: `2-authorize-and-validate-couple-broadcasts.md`
archived: 2026-09-25

### DW-93: The PKCE callback is never exercised against the deployed site: no real Google consent round-trip, and the hosted redirect-URL allow list was not read.

status: done 2026-09-15
origin: spec-deferred 5ada678c7e15
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: medium
archived: 2026-09-25

### DW-94: A PKCE sign-in cannot complete where localStorage is unavailable, which the previous implicit flow tolerated.

status: done 2026-09-14
origin: spec-deferred 33150c174af6
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
archived: 2026-09-25

### DW-95: A code callback that finds no verifier is ignored in silence, with nothing shown to the person who just came back from the provider.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-auth-callback-messages
resolution-undo: 45d33d5c56801a82a03ab02c9101da88d2a9561d993b000e83b939dfb8c7330f 2026-09-14 7374617475733a206f70656e
origin: spec-deferred f540b6e377f9
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
archived: 2026-09-25

### DW-96: The provider-denial callback is as silent as the missing-verifier one, and only the second was recorded.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-auth-callback-messages
resolution-undo: 45d33d5c56801a82a03ab02c9101da88d2a9561d993b000e83b939dfb8c7330f 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 34a72182aa5f
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
archived: 2026-09-25

### DW-97: Every redirect_to assertion runs where BASE_URL is "/", so the production "/My-Love/" base path is pinned nowhere.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-production-base-redirect-assertion — closed on the unit half only, and by a substituted mechanism. This entry's `location:` named two files; `tests/e2e/auth/google-oauth.spec.ts:68` still reads `expect(authorizeParams.get('redirect_to')).toBe(appBaseUrl + '/')` and was deliberately excluded, the story's Never recording that "the deployed-origin round-trip stays operator work under DW-93". The reason text asked this be settled by asserting `redirect_to` against a production-mode build or by reading it during the outstanding deployed-site sign-in; what shipped is neither, but a stubbed `BASE_URL` under happy-dom bound to `vite.config.ts` through `loadConfigFromFile`. That is unit-level evidence, not deployed-site evidence, and DW-93 still carries the hosted half. Recorded here rather than left in the bundle's triage log (DW-126).
resolution-undo: 9a82e817c408383cfb4ee4e071886a4e6b282feec426a7f3d34cf8aab443dba0 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 90661930e678
source_spec: `3-require-browser-initiated-auth-callbacks.md`
severity: low
archived: 2026-09-25

### DW-98: Whether an installed PWA returns from Google consent into the same storage partition that wrote the verifier was not established.

status: done 2026-09-15
origin: spec-deferred 194da630c317
source_spec: `3-require-browser-initiated-auth-callbacks.md`
archived: 2026-09-25

### DW-99: storageService.getMessage / updateMessage / deleteMessage / toggleFavorite still reach any row in the messages store by id with no ownership check.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-message-store-ownership-scoping
resolution-undo: ea1805a2ada35a4f2bffdb6ddfe19f128423b1fb03cc6e8e6f4e08bc94b3c14d 2026-09-14 7374617475733a206f70656e
origin: spec-deferred f5bbde9a7366
source_spec: `7-partition-custom-messages-by-account.md`
severity: medium
archived: 2026-09-25

### DW-100: messagesSlice.toggleFavorite set()s after an await with no identity capture or recheck.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-store-identity-guard-gaps
resolution-undo: 5ed869dbc9cc632ed55dafb4788b27e92f4377b334530e348b14959aaeb28d6d 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 50b8808c997c
source_spec: `7-partition-custom-messages-by-account.md`
severity: medium
archived: 2026-09-25

### DW-101: settingsSlice.initializeApp reads get().userId live at two points separated by an await, with no identity capture or recheck around its set({ messages }).

status: done 2026-09-14
resolution: resolved by sweep bundle dw-store-identity-guard-gaps
resolution-undo: 5ed869dbc9cc632ed55dafb4788b27e92f4377b334530e348b14959aaeb28d6d 2026-09-14 7374617475733a206f70656e
origin: spec-deferred c9cd7a4ea314
source_spec: `7-partition-custom-messages-by-account.md`
severity: low
archived: 2026-09-25

### DW-102: The intent's I/O matrix states outcomes at three surfaces (service, store, UI) but the tests occupy two; the "AdminPanel shows none" half of row 1 is unasserted.

status: done 2026-09-15
origin: spec-deferred cd5ea7d12745
source_spec: `7-partition-custom-messages-by-account.md`
severity: low
archived: 2026-09-25

### DW-103: DeleteConfirmDialog calls deleteCustomMessage without await or catch, so a rejected delete closes the dialog as if it succeeded and surfaces as an unhandled rejection.

status: done 2026-09-15
origin: spec-deferred 3c0512dcb4a2
source_spec: `7-partition-custom-messages-by-account.md`
severity: low
archived: 2026-09-25

### DW-104: An unnamed partner is rendered as their full email address in the chat, while the own-name path falls back to the email prefix.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-display-name-edit-and-fallback
resolution-undo: 2a5be6a21fc8557ab95cbf923102fd327464ac93f3ac85eee86f2e3bd7896463 2026-09-14 7374617475733a206f70656e
origin: spec-deferred a5c51df004b8
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
archived: 2026-09-25

### DW-105: If a public.users row were ever absent while its auth user exists, the setup modal could never be satisfied, and the users INSERT policy now has no client caller.

status: done 2026-09-14
origin: spec-deferred 05606ebe644a
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: medium (unverified)
archived: 2026-09-25

### DW-106: Hosted evidence for the migration has not been recorded.

status: done 2026-09-15
origin: spec-deferred 930d06819af2
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
archived: 2026-09-25

### DW-107: The acceptance criterion "the name shows in chat after reload" is not covered end to end.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-display-name-edit-and-fallback
resolution-undo: 2a5be6a21fc8557ab95cbf923102fd327464ac93f3ac85eee86f2e3bd7896463 2026-09-14 7374617475733a206f70656e
origin: spec-deferred 02bb20c02356
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
archived: 2026-09-25

### DW-108: The ledger entry migrated from this story's second deferred item lost its severity when it was written to deferred-work.md.

status: done 2026-09-15
origin: spec-deferred 67f592004a06
source_spec: `8-separate-profile-names-from-auth-identity.md`
severity: low
archived: 2026-09-25

### DW-109: A phx_leave answered 'error' leaves the channel stuck in `leaving`, yet removeChannel still resolves, so the leave-wait clears and the reopen is handed a channel whose subscribe() is gated shut.

status: done 2026-09-15
origin: spec-deferred ab6f498a5c7a
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: medium
archived: 2026-09-25

### DW-110: CLOSED remains an unhandled terminal status, so a close the hook did not ask for leaves the topic permanently silent with no retry scheduled.

status: done 2026-09-15
origin: spec-deferred 2b5328606176
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: medium
archived: 2026-09-25

### DW-111: This is a third uncoordinated per-topic leave registry, against the repo's stated direction to route Realtime work through a shared one.

status: done 2026-09-14
origin: spec-deferred 5770bf9b09b4
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
archived: 2026-09-25

### DW-112: realtimeSocket.ts's header rationale quotes SDK behaviour that no longer matches the installed realtime-js, and this change newly depends on it.

status: done 2026-09-15
origin: spec-deferred c8dd2018bb24
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
archived: 2026-09-25

### DW-113: Giving up after five retries is entrenched with no exit and no signal to the UI, and closingNoteChannels is unobservable from tests.

status: done 2026-09-15
origin: spec-deferred a9a9ffc293cb
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
archived: 2026-09-25

### DW-114: Both DW ledger entries' `location:` fields point at the wrong code, so a future reader reconciling the bundle against the ledger lands in the wrong block.

status: done 2026-09-15
origin: spec-deferred 35b1312c2b70
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
archived: 2026-09-25

### DW-115: The `location:` fields this bundle wrote into the DW ledger are unreliable: one points into a gitignored run directory that cannot be opened later, and the rest land on comment lines or carry no line

status: done 2026-09-15
origin: spec-deferred 169b5ae59949
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
archived: 2026-09-25

### DW-116: The ledger's own reason text states that the run must not edit the ledger, while the same change rewrites two entry statuses and appends six new entries to it.

status: done 2026-09-15
origin: spec-deferred e17ee324ad13
source_spec: `spec-dw-87-91-realtime-channel-rejoin-lifecycle.md`
severity: low
archived: 2026-09-25

### DW-117: An eighth site, src/services/moodSyncPayload.ts:58, reads MoodEntry.moods with the same bare truthy-plus-length idiom and was left unguarded.

status: done 2026-09-15
origin: spec-deferred 717f9a6f63ec
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
archived: 2026-09-25

### DW-118: The guard tests the container, not the elements: a genuine MoodType[] holding an unknown mood string still throws at every one of the seven sites.

status: done 2026-09-15
origin: spec-deferred cc319fe80d55
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: medium
archived: 2026-09-25

### DW-119: The offline-first IndexedDB read path normalizes nothing, so the three components that read it each carry their own per-consumer guard instead.

status: done 2026-09-15
origin: spec-deferred 7af76122fac6
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
archived: 2026-09-25

### DW-120: DW-117 dismisses itself with an argument DW-119 contradicts: moodSyncPayload is fed from the unvalidated IndexedDB path, not from addMoodEntry, so its real exposure is higher than filed.

status: done 2026-09-15
origin: spec-deferred 23b5564b69a8
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: medium
archived: 2026-09-25

### DW-121: Nothing pins the Array.isArray idiom, so the consistency this bundle bought decays on the next PR that copies the surviving truthy form.

status: done 2026-09-15
origin: spec-deferred 40c86f3fe220
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
archived: 2026-09-25

### DW-122: Seven hand-rolled copies of one expression and four separate MOOD_CONFIG definitions mean DW-118's element validation would need four key sets rather than one.

status: done 2026-09-15
origin: spec-deferred 0ac06de3be9c
source_spec: `spec-dw-89-mood-array-shape-guards.md`
severity: low
archived: 2026-09-25

### DW-123: The sibling private-broadcast path, mood-updates:<partnerId>, still has no browser-level Realtime coverage; DW-90 is closed for love notes only.

status: done 2026-09-15
origin: spec-deferred de21e27d0575
source_spec: `spec-dw-90-realtime-browser-e2e.md`
severity: low
archived: 2026-09-25

### DW-124: `resetPasswordForEmail` composes the same `origin + BASE_URL` prefix as the Google flow, but its composed link is asserted at no base, production or dev.

status: done 2026-09-15
origin: spec-deferred 6d932a2a3909
source_spec: `spec-dw-97-production-base-redirect-assertion.md`
severity: low
archived: 2026-09-25

### DW-125: `navigationSlice.setView`'s production branch and `App.getRoutePath`'s base-stripping branch read the same `import.meta.env.BASE_URL` this story pinned for the authorize URL, and neither branch is

status: done 2026-09-15
origin: spec-deferred 198ce5879b5a
source_spec: `spec-dw-97-production-base-redirect-assertion.md`
severity: medium
archived: 2026-09-25

### DW-126: DW-97's ledger entry names two files and is closed whole, but only the unit half was addressed and the resolution line records neither the carve-out nor the substituted settle mechanism.

status: done 2026-09-15
origin: spec-deferred 59ad7c8a9014
source_spec: `spec-dw-97-production-base-redirect-assertion.md`
severity: low
archived: 2026-09-25

### DW-127: storageService.updateMessage merges `updates` unfiltered, so a caller who may see a row can reassign its owner or convert a shared daily row into a private one.

status: done 2026-09-15
origin: spec-deferred 33d30b016bed
source_spec: `spec-dw-99-message-store-ownership-scoping.md`
severity: medium
archived: 2026-09-25

### DW-128: Shared daily rows stay arbitrarily updatable and deletable by every caller, signed out included, because the by-id guard enforces visibility rather than ownership.

status: done 2026-09-15
origin: spec-deferred 831a770c8b3c
source_spec: `spec-dw-99-message-store-ownership-scoping.md`
severity: medium
archived: 2026-09-25

### DW-129: One row-level isFavorite flag is shared by every account on a device, so each partner sees and can clear the other's favorited daily messages.

status: done 2026-09-15
origin: spec-deferred c98a4ba7aa0c
source_spec: `spec-dw-99-message-store-ownership-scoping.md`
severity: medium
archived: 2026-09-25

### DW-130: A display name can be set once at signup and never changed, because the only form that writes it is unreachable afterwards.

status: done 2026-09-14
resolution: resolved by sweep bundle dw-display-name-edit-and-fallback
resolution-undo: 2a5be6a21fc8557ab95cbf923102fd327464ac93f3ac85eee86f2e3bd7896463 2026-09-14 7374617475733a206f70656e
origin: operator report during post-merge verification of sweep 7, 2026-09-14
severity: medium
archived: 2026-09-25

### DW-131: A `?code=` whose exchange fails in the browser that started the flow -- the ordinary expired-or-reused code -- still ends on the login screen with nothing to read.

status: done 2026-09-15
origin: spec-deferred 1af676a73b92
source_spec: `spec-dw-95-96-auth-callback-messages.md`
severity: medium
archived: 2026-09-25

### DW-132: A password sign-in that resolves with neither an error nor a session leaves the login screen with no feedback at all, and now also clears the callback notice.

status: done 2026-09-15
origin: spec-deferred 50f5b0ba3a4a
source_spec: `spec-dw-95-96-auth-callback-messages.md`
archived: 2026-09-25

### DW-133: A third reader of `users.display_name` still renders a seeded partner's own email address as their name, on the partner-mood surface.

status: done 2026-09-15
origin: spec-deferred 6ea62add7c44
source_spec: `spec-dw-104-107-130-display-name-edit-and-fallback.md`
severity: medium
archived: 2026-09-25

### DW-134: Two sibling destructive buttons still fail WCAG AA contrast with white text on `bg-red-500`.

status: done 2026-09-15
origin: spec-deferred b30b9041cf61
source_spec: `spec-dw-104-107-130-display-name-edit-and-fallback.md`
severity: low
archived: 2026-09-25

### DW-135: initializeApp's mid-flight cases all change userId as well as authSessionVersion, so dropping the version half of stillCurrent() in settingsSlice stays green.

status: done 2026-09-15
origin: spec-deferred c2486f7a296d
source_spec: `spec-dw-100-101-store-identity-guard-gaps-2.md`
severity: medium
archived: 2026-09-25

### DW-136: No case changes identity a second time while the stale-path loadMessages() handoff is in flight, so deleting the inner pair recheck in the .then() stays green.

status: done 2026-09-15
origin: spec-deferred 2102472b0dc6
source_spec: `spec-dw-100-101-store-identity-guard-gaps-2.md`
severity: low
archived: 2026-09-25

### DW-137: Nothing makes the initializeApp stale-path handoff chain reject, so deleting its .catch() stays green. The test double's loadMessages also does not swallow errors the way production does.

status: done 2026-09-15
origin: spec-deferred 8dae3341d08c
source_spec: `spec-dw-100-101-store-identity-guard-gaps-2.md`
severity: low
archived: 2026-09-25

### DW-138: moodSyncService reports an unsolicited CLOSED but has no rejoin for it, so a mood topic closed by the server stays silent for the life of the page.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-dw-mood-channel-closed-rejoin
resolution-undo: 51b235da13de19eaafbd6598d967c09b0a0ea129dff00b8d127e53b16b7dc772 2026-09-15 7374617475733a206f70656e
origin: raised while closing DW-110, 2026-09-15
severity: medium
archived: 2026-09-25

### DW-139: A non-destructive badge pairs white text with bg-purple-500, at 4.12:1.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-dw-badge-contrast-shades
resolution-undo: 8f95a4b0e2a9d093a35cedfb5015a1e19979fec05a43e48b1f65f7842ad21ff3 2026-09-15 7374617475733a206f70656e
origin: raised while closing DW-134, 2026-09-15
severity: low
archived: 2026-09-25

### DW-140: The partner-mood action button pairs white text with bg-green-500, at 2.22:1.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-decision-dw-140
resolution-undo: 41a640e02e5ef2a3bfed871e706e818fa110f554685606288daf3cae7e548eb0 2026-09-15 7374617475733a206f70656e
origin: raised while closing DW-134, 2026-09-15
severity: medium
archived: 2026-09-25

### DW-141: The love-notes send button pairs white text with bg-coral-500, at 1.99:1 — the worst contrast in the app, and not fixable by a shade bump.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-decision-dw-141
resolution-undo: 3a81584d964cd09861eb5d3d1b59ee312b892f68054f4b2bec7ae3c377aeb673 2026-09-15 7374617475733a206f70656e
origin: raised while closing DW-134, 2026-09-15
severity: medium
archived: 2026-09-25

### DW-142: The photo owner badge pairs white text with bg-blue-500/90 over a photograph, at 3.76:1 even before the photo shows through.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-dw-badge-contrast-shades
resolution-undo: 8f95a4b0e2a9d093a35cedfb5015a1e19979fec05a43e48b1f65f7842ad21ff3 2026-09-15 7374617475733a206f70656e
origin: raised while closing DW-134, 2026-09-15
severity: low
archived: 2026-09-25

### DW-143: The app's primary call-to-action is a gradient whose every point fails AA, in ten components, while its own hover state passes.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-decision-dw-143
resolution-undo: dd676099fa1be563a5689ab4e6a46363e0c539df80e00b09b29992dc1215c901 2026-09-15 7374617475733a206f70656e
origin: raised while closing DW-134, 2026-09-15
severity: medium
archived: 2026-09-25

### DW-144: Own-message bubbles still drop below 4.5:1 while isSending applies opacity-70.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-decision-dw-144
resolution-undo: 61e3014acdf427ed3ea44edf2c0c87f856e373f0388f8ba816b0e287173aca1a 2026-09-15 7374617475733a206f70656e
origin: spec-deferred 7390a9ee0dac
source_spec: `spec-dw-141-love-notes-send-button-contrast.md`
severity: low
archived: 2026-09-25

### DW-145: Admin panel title icon still pairs white text with the old pink-500 / rose-500 gradient.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-dw-admin-title-icon-gradient-600
resolution-undo: f3c026f60b04855fe1eac063972140e27f6466a97ff4626e6347a8ad9e184001 2026-09-15 7374617475733a206f70656e
origin: spec-deferred adccd24143eb
source_spec: `spec-dw-143-promote-resting-gradient-to-600.md`
severity: medium
archived: 2026-09-25

### DW-146: Sending... caption remains text-gray-400 on Love Notes #FFF5F5 at 2.433:1.

status: done 2026-09-15
resolution: resolved by sweep bundle dw-sending-caption-contrast
resolution-undo: c0cd6e970276c3ee6a22291708bddd699135932cedb36f245cc7fc9c74ca96e2 2026-09-15 7374617475733a206f70656e
origin: spec-deferred b7c31fb127b5
source_spec: `spec-dw-144-love-notes-sending-opacity.md`
severity: low
archived: 2026-09-25

### DW-147: Leftover scripture test docs and helpers still name deleted modules (tests/README.md tree, example-rpc, factories seed/cleanup, scripture-cache, reflection).

status: done 2026-09-16
origin: spec-deferred 42650e8d0a15
source_spec: `2-remove-scripture-from-the-application.md`
severity: medium
archived: 2026-09-25

### DW-148: AGENTS.md still says five modules open my-love-db after scriptureReadingService was removed.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-agents-md-stale-context
resolution-undo: 6a857189626a77e23877d3615f2c6bd8d1dd610b72319b687a5f0ed94145b639 2026-09-16 7374617475733a206f70656e
origin: spec-deferred 73f04c4b6c19
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
archived: 2026-09-25

### DW-149: AGENTS.md still points the untypechecked render chain at App.tsx (~724); the surviving currentView arms are around :786-797.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-agents-md-stale-context
resolution-undo: 6a857189626a77e23877d3615f2c6bd8d1dd610b72319b687a5f0ed94145b639 2026-09-16 7374617475733a206f70656e
origin: spec-deferred e7ea07c7c0dc
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
archived: 2026-09-25

### DW-150: playwright.config.ts still explains shard policy with scripture specs sorting into one contiguous block.

status: done 2026-09-16
origin: spec-deferred a843636f65c9
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
archived: 2026-09-25

### DW-151: README.md still says 21 migrations; supabase/migrations/ has 38 files.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-readme-migration-count
resolution-undo: c0657b4e23f010076c16d66c6e167b8c45b31c565f8f4166f07460ea6a137870 2026-09-16 7374617475733a206f70656e
origin: spec-deferred 4d45bee2999d
source_spec: `2-remove-scripture-from-the-application.md`
severity: low
archived: 2026-09-25

### DW-152: tests/support/helpers/scripture-cache.ts and reflection.ts remain on disk with zero live importers; scripture-cache still calls indexedDB.deleteDatabase('my-love-db').

status: done 2026-09-16
origin: spec-deferred 16a62f0fd06d
source_spec: `3-drop-the-scripture-database-objects.md`
severity: low
archived: 2026-09-25

### DW-153: tests/api/check-constraint-error-mapping.spec.ts still inventories scripture_reflections among uncovered CHECKs after the envelopes comment was updated to 13 rows.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-leftover-scripture-comments
resolution-undo: 32ee3f03777cb76a29ae46602a76a0ac800096833f47018609f42d291dcb58d0 2026-09-16 7374617475733a206f70656e
origin: spec-deferred 3ecf2c676f0f
source_spec: `3-drop-the-scripture-database-objects.md`
severity: low
archived: 2026-09-25

### DW-154: rls-security.ts and persisted-blob.ts comments still name scripture after the DB objects are gone.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-leftover-scripture-comments
resolution-undo: 32ee3f03777cb76a29ae46602a76a0ac800096833f47018609f42d291dcb58d0 2026-09-16 7374617475733a206f70656e
origin: spec-deferred 9724daa27986
source_spec: `3-drop-the-scripture-database-objects.md`
severity: low
archived: 2026-09-25

### DW-155: Successful openMyLoveDB connections never register idb blocking/versionchange, so the next version bump can hang on these long-lived holders the same way v9 hangs on the service worker.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-idb-live-handle-blocking
resolution-undo: 57b1be35c19d4c129fc00a01979c707214a8d5cfaceb76453d4f5955934dafd9 2026-09-16 7374617475733a206f70656e
origin: spec-deferred feef7bb9b913
source_spec: `4-remove-the-scripture-indexeddb-object-stores.md`
severity: low
archived: 2026-09-25

### DW-156: STORE_NAMES core-names test still omits MESSAGE_FAVORITES, the fifth survivor.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-store-names-favorites-test
resolution-undo: c92cd01649f5d33922d41bddc7ea9142b7324384e347795f1767cfa5799df86c 2026-09-16 7374617475733a206f70656e
origin: spec-deferred 92e581f40d1d
source_spec: `4-remove-the-scripture-indexeddb-object-stores.md`
severity: low
archived: 2026-09-25

### DW-157: window.confirm from the IndexedDB blocked listener is not a user gesture; some browsers may suppress the dialog and take the dismiss path.

status: done 2026-09-16
resolution: resolved by sweep bundle dw-decision-dw-157
resolution-undo: 0456ae08d7694b93ce5b825997a769499223a36191d708b74de857b116d948c5 2026-09-16 7374617475733a206f70656e
origin: spec-deferred 85fc8e2635c1
source_spec: `4-remove-the-scripture-indexeddb-object-stores.md`
archived: 2026-09-25

### DW-158: tests/unit/services/dbSchema.test.ts still says five modules open this database after scriptureReadingService was removed.

status: done 2026-09-16
origin: spec-deferred daeb1a075ba2
source_spec: `spec-dw-148-149-agents-md-stale-context.md`
severity: low
archived: 2026-09-25

### DW-159: tests/e2e/navigation/tray.spec.ts cites the five-place registration bullet at AGENTS.md:25; that line is the Where things are heading and the bullet is :28.

status: done 2026-09-16
origin: spec-deferred 5edb4251adcc
source_spec: `spec-dw-148-149-agents-md-stale-context.md`
severity: low
archived: 2026-09-25

### DW-160: tests/README.md:5 still says Vite 7 while package.json depends on Vite 8.

status: done 2026-09-16
origin: spec-deferred adc3b5235ada
source_spec: `spec-dw-151-readme-migration-count.md`
severity: low
archived: 2026-09-25

### DW-161: README.md:118 key-tables list still omits events.

status: done 2026-09-16
origin: spec-deferred 81e09e60d583
source_spec: `spec-dw-151-readme-migration-count.md`
severity: low
archived: 2026-09-25

### DW-162: README.md project-structure supabase tree still omits functions/, config.toml, and seed.sql.

status: done 2026-09-16
origin: spec-deferred 7e69a56ce63f
source_spec: `spec-dw-151-readme-migration-count.md`
severity: low
archived: 2026-09-25

### DW-163: The rewritten REJECTIONS comment still says the six uncovered CHECKs none of which route through the mapper, but photos, love_notes, and partner_requests write paths call handleSupabaseError on 23514.

status: done 2026-09-16
origin: spec-deferred 026d18064ec4
source_spec: `spec-dw-153-154-leftover-scripture-comments.md`
severity: low
archived: 2026-09-25

### DW-164: Other live tests/api comments still cite deleted scripture specs.

status: done 2026-09-16
origin: spec-deferred f4fcf4981e16
source_spec: `spec-dw-153-154-leftover-scripture-comments.md`
severity: low
archived: 2026-09-25

### DW-165: STORE_NAMES core-names it is five independent toBe asserts, not an exact key set, so extra keys still pass.

status: done 2026-09-16
origin: spec-deferred 7d861b21c35f
source_spec: `spec-dw-156-store-names-message-favorites.md`
severity: low
archived: 2026-09-25

### DW-166: Dock badge counts are never announced, because each dock button's aria-label overrides its content.

status: done 2026-09-22
origin: spec-deferred spec-bottom-dock-navigation, 2026-09-22
source_spec: `spec-bottom-dock-navigation.md`
severity: low
archived: 2026-09-25

### DW-167: AGENTS.md lacks the --dock-clearance rule for fixed-bottom elements and the dock's five-slot limit.

status: done 2026-09-22
origin: spec-deferred spec-bottom-dock-navigation, 2026-09-22
source_spec: `spec-bottom-dock-navigation.md`
severity: low
archived: 2026-09-25

### DW-168: The PWA manifest keeps pink theme_color and background_color, so in dark mode the installed app launches on a pink splash and a pink status bar.

status: done 2026-09-22
origin: spec-deferred ecc80ac034fc
source_spec: `1-style-kit-foundation-and-chrome.md`
severity: low
archived: 2026-09-25

### DW-169: Birthday countdowns count whole 24-hour periods while event countdowns count calendar days, so the same date can read one day apart on Home now that the hh:mm:ss remainder is gone.

status: done 2026-09-22
origin: spec-deferred 711080ac4f4d
source_spec: `2-home-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-170: Frustrated and Angry share the lucide Angry icon, so icon-only surfaces (calendar day cell, timeline icon strip, Partner MoodCard) cannot tell them apart now that per-mood colour is gone.

status: done 2026-09-22
origin: spec-deferred 13d541c1c60e
source_spec: `3-mood-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-171: mood-kit.spec.ts Happy-tile test may flake if today's saved entry re-seeds the form after the test reads aria-pressed or clicks.

status: done 2026-09-22
origin: spec-deferred 27ca4e8fc806
source_spec: `3-mood-on-the-kit.md`
archived: 2026-09-25

### DW-172: The Love Notes error banner has no role or aria-live, so an error that appears without user action is shown but never announced; the realtime notice comment in LoveNotes.tsx claims it matches the

status: done 2026-09-22
origin: spec-deferred eb2d2987cbcf
source_spec: `4-love-notes-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-173: The white-on-colour contrast guard only matches palette shades (bg-<colour>-<shade>), so text-white on a kit token such as bg-partner or bg-fill is never checked in either theme.

status: done 2026-09-22
origin: spec-deferred 2ef2e6965019
source_spec: `4-love-notes-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-174: The unviewed-count badge (the only path that marks an interaction viewed) is a pointer-only span inside the History button, so keyboard and screen-reader users cannot play or clear unviewed

status: done 2026-09-22
origin: spec-deferred 3d9a6c589ed1
source_spec: `5-partner-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-175: whiteOnColorContrast guard cannot measure white text on kit tokens (bg-fill, bg-partner) in either theme.

status: done 2026-09-22
origin: spec-deferred 0c2ed2d61a91
source_spec: `6-photos-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-176: Deleting a photo in PhotoViewer leaves the gallery grid and its count stale.

status: done 2026-09-22
origin: spec-deferred 8903a5279f13
source_spec: `6-photos-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-177: PhotoViewer's inline delete confirm lacks role="dialog", aria-modal and aria-labelledby.

status: done 2026-09-22
origin: spec-deferred da067f212c82
source_spec: `6-photos-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-178: whiteOnColorContrast.test.ts fails with ENOENT in loop worktrees.

status: done 2026-09-22
origin: spec-deferred 2bc119a78139
source_spec: `6-photos-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-179: A failed "load more" in the photo grid is silent, and the scroll trigger keeps retrying.

status: done 2026-09-22
origin: spec-deferred e426c56252ea
source_spec: `6-photos-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-180: The upload modal has no dialog semantics, focus trap or Escape handling.

status: done 2026-09-22
origin: spec-deferred 02d7773d7b3f
source_spec: `6-photos-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-181: The photo viewer's "Photo N of M" counts only the loaded page, so it reads "of 20" for a larger album.

status: done 2026-09-22
origin: spec-deferred 418cb2f2dae1
source_spec: `6-photos-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-182: Error text in the photo upload, edit and delete dialogs is not announced to screen readers.

status: done 2026-09-22
origin: spec-deferred 14867947b6db
source_spec: `6-photos-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-183: A grid tile's caption overlay shows on hover only, never on keyboard focus.

status: done 2026-09-22
origin: spec-deferred 79999ad30b44
source_spec: `6-photos-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-184: Anniversary add/edit and delete dialogs have no role="dialog", aria-modal, aria-labelledby, focus trap, Escape handling or focus return.

status: done 2026-09-22
origin: spec-deferred 0c5b21a8cdf5
source_spec: `7-settings-on-the-kit.md`
severity: medium
archived: 2026-09-25

### DW-185: About row shows a hard-coded "Version 1.0.0" while package.json says 0.0.0.

status: done 2026-09-22
origin: spec-deferred 15e4df806f7d
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-186: Kit class strings live in src/components/Settings/kitClasses.ts while PhotoEditModal/PhotoDeleteConfirmation and SECTION_LABEL (MoodTracker, PartnerMoodView, Settings) keep their own copies.

status: done 2026-09-22
origin: spec-deferred 9f0e4dc7db78
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-187: Anniversary form field and save errors are not linked or announced (no aria-invalid, aria-describedby, role="alert").

status: done 2026-09-22
origin: spec-deferred b1cf425c9ef7
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-188: Every anniversary row's Edit and Delete buttons share the accessible names "Edit anniversary" / "Delete anniversary".

status: done 2026-09-22
origin: spec-deferred c812313e2e2f
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-189: Kit input and unselected-option boundaries (ring-line on bg-field over bg-card) are about 1.1:1, below WCAG 1.4.11's 3:1.

status: done 2026-09-22
origin: spec-deferred ed020dce1b27
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-190: Dialog backdrops pad with p-4 and ignore safe-area insets under viewport-fit=cover.

status: done 2026-09-22
origin: spec-deferred a0c5d3a0813e
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-191: Anniversary delete dialog keeps Cancel enabled while a delete is in flight (Events disables it).

status: done 2026-09-22
origin: spec-deferred 6f4debacd574
source_spec: `7-settings-on-the-kit.md`
severity: low
archived: 2026-09-25

### DW-192: DisplayNameSetup input shows no danger ring while aria-invalid is true.

status: done 2026-09-22
origin: spec-deferred d91f8052dfbf
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
archived: 2026-09-25

### DW-193: ErrorBoundary fallback crashes if a non-Error value is thrown.

status: done 2026-09-22
origin: spec-deferred b08454a7162b
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: medium
archived: 2026-09-25

### DW-194: Kit dialogs (DisplayNameSetup included) cannot scroll when the panel is taller than a short viewport.

status: done 2026-09-22
origin: spec-deferred 23630a5c419a
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
archived: 2026-09-25

### DW-195: ErrorBoundary error message box has no height limit and centres monospace text.

status: done 2026-09-22
origin: spec-deferred 5ea90f06a664
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
archived: 2026-09-25

### DW-196: "Loading your data..." screen has no test on its kit heart.

status: done 2026-09-22
origin: spec-deferred 557c699cba97
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
archived: 2026-09-25

### DW-197: "Contact admin" stays enabled while the Google redirect is pending.

status: done 2026-09-22
origin: spec-deferred c33cdad02a59
source_spec: `8-sign-in-and-remaining-surfaces.md`
severity: low
archived: 2026-09-25

### DW-198: The pre-kit theme system is dead code that still writes the old pink/gold palette inline on <html>.

status: done 2026-09-23
origin: reviewer note during PR #334 (group E), verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-199: Playing the last unviewed interaction from the Partner badge drops keyboard focus to <body>.

status: done 2026-09-23
origin: reviewer note during PR #334 (group D), verified 2026-09-23
severity: medium
archived: 2026-09-25

### DW-200: The Partner unviewed badge is a 20x20px tap target 2px from History.

status: done 2026-09-23
origin: reviewer note during PR #334 (group D), verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-201: In an album of 41 or more photos, "load more" loads photos 21-40 and the gallery then snaps back to the first 20.

status: done 2026-09-23
origin: reviewer note during PR #334 (group H), verified 2026-09-23
severity: high
archived: 2026-09-25

### DW-202: A photo rejected by validation (over 25 MB, or an unsupported format) shows no error in the upload dialog.

status: done 2026-09-23
origin: reviewer note during PR #334 (group H2), verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-203: After the first upload into an empty album, keyboard focus falls to <body> when the upload dialog closes.

status: done 2026-09-23
origin: reviewer note during PR #334 (group H2), verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-204: The photo carousel, its edit and delete dialogs, and the usePhotos hook are unreachable dead code.

status: done 2026-09-23
origin: investigation of DW-201 to DW-203, verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-205: The upload dialog's 3-second auto-close timer is never cleared, so it can close or reset a newly reopened upload.

status: done 2026-09-23
origin: reviewer note while reviewing DW-201 to DW-203, verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-206: Tapping outside the photo upload dialog does nothing, unlike every other kit dialog.

status: done 2026-09-23
origin: reviewer note while reviewing DW-205, verified 2026-09-23
severity: low
archived: 2026-09-25

### DW-207: `partnerSlice.loadPendingRequests` and `searchUsers` re-check only `userId` after their await, not `{ userId, authSessionVersion }` as AGENTS.md requires.

status: done 2026-09-24
origin: code review during bmad-build of story 1 (PR #340), 2026-09-23
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/1-shared-per-account-local-copy-foundation.md
severity: low
archived: 2026-09-25

### DW-209: AGENTS.md should say that any new account-owned IndexedDB store or local-copy kind must be deleted in `authSlice.deleteAccountData`.

status: done 2026-09-24
origin: code review during bmad-build of story 2 (PR #341), 2026-09-23
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/2-anniversaries-favorites-custom-messages-on-foundation.md
severity: low
archived: 2026-09-25

### DW-210: The AGENTS.md data-model pitfall sits inside the generated `bmad:context` block, so a context refresh may revert its offline-copy wording.

status: done 2026-09-24
origin: code review during bmad-build of story 7 (PR #347), 2026-09-23
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/7-poke-and-kiss-history-offline.md
severity: low
archived: 2026-09-25

### DW-211: AGENTS.md's IndexedDB pitfall miscounted the modules that open `my-love-db`.

status: done 2026-09-24
origin: code review during bmad-build of story 8 (PR #348), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/8-love-notes-readable-offline.md
severity: low
archived: 2026-09-25

### DW-212: The per-account image cache never evicts love-note images: a removed note's image stays on the device and every note image viewed stays cached until sign-out.

status: done 2026-09-24
origin: Claude review of PR #348 at c5e8bfaa (run 35961530433), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/8-love-notes-readable-offline.md
severity: medium
archived: 2026-09-25

### DW-213: A failed love note cannot be dismissed, and a server-rejected queued note comes back on every reload until a Retry succeeds.

status: done 2026-09-24
origin: code review during bmad-build of story 9 (PR #349), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/9-love-note-text-saved-offline-and-sent-later.md
severity: medium
archived: 2026-09-25

### DW-214: With two tabs open, a queued note that the other tab's send got rejected showed "Waiting to send" with no Retry in this tab.

status: done 2026-09-24
origin: follow-up to the two-tab fix on PR #349 (e2e17896), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/9-love-note-text-saved-offline-and-sent-later.md
severity: low
archived: 2026-09-25

### DW-215: When storage is full, the background photo fill re-downloads the same refused photo on every later pass.

status: done 2026-09-24
origin: Claude review of PR #350 at 0c1b68f0 (run 36019833211), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/10-all-photos-viewable-offline.md
severity: low
archived: 2026-09-25

### DW-216: The AnniversarySettings a11y test "after a successful delete removes the opener, focus lands on Add Anniversary" is flaky.

status: done 2026-09-24
origin: CI on PR #351 (failed once, the rerun passed), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-217: Some offline sentences are still written by hand instead of built with `offlineMessage()`, so their wording can drift.

status: done 2026-09-24
origin: code review during bmad-build of story 11 (PR #356), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
archived: 2026-09-25

### DW-218: A custom-message import that fails partway saves some rows on the server but does not show them until the next refresh.

status: done 2026-09-24
origin: code review during bmad-build of story 11 (PR #356), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
archived: 2026-09-25

### DW-219: Offline, the note rate-limit check runs before the connection check, so an offline Retry at the limit shows no message and an offline picture send shows "Failed to send. Try again.".

status: done 2026-09-24
origin: independent review after the story 11 build (PR #356), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: medium
archived: 2026-09-25

### DW-220: An offline `fetchNotes` clears an existing love-notes error banner before its offline guard, and with notes on screen nothing replaces it.

status: done 2026-09-24
origin: independent review after the story 11 build (PR #356), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
archived: 2026-09-25

### DW-221: Older love notes may be requested when the reader is near the bottom of the thread, not the top, which could page through the whole history.

status: done 2026-09-24
origin: independent review after the story 11 build (PR #356), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: medium
archived: 2026-09-25

### DW-222: Partner lookups (`GET /rest/v1/users?select=partner_id`) still go out while offline on the Photos and Love Notes screens.

status: done 2026-09-24
origin: independent review after the story 11 build (PR #356), 2026-09-24
source_spec: _bmad-output/specs/spec-unified-data-storage/stories/11-needs-a-connection-handling-everywhere-else.md
severity: low
archived: 2026-09-25

### DW-223: scripts/clear-caches.js is a paste-into-the-console snippet that nothing runs or documents

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-224: scripts/post-deploy-check.cjs lost its only caller when hosting moved to Cloudflare Workers

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-225: scripts/validate-messages.cjs is never run and no longer works against the message file

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-226: src/components/PartnerMoodView/index.ts is a barrel nobody imports

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-227: tests/support/helpers/index.ts is imported only by the frozen e2e archive

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-228: eventsource and dotenv are installed but nothing imports them

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-229: @types/dompurify and @types/react-window are deprecated stubs for libraries that ship their own types

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-230: the service worker imports five workbox packages that package.json does not list

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: medium
archived: 2026-09-25

### DW-231: two unit tests import @supabase/realtime-js, which package.json does not list

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-232: supabaseSchemas.ts carries user, interaction and message schemas and types that nothing uses

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-233: the RelationshipTimers barrel re-exports BirthdayCountdown, which no one imports through it

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-234: defaultMessages.ts exports a messagesByCategory map that nothing reads

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-235: the hooks barrel re-exports the NetworkStatus type, which no one imports through it

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-236: shouldTriggerCelebration and the helper only it uses are dead since the midnight fix

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-237: PhotoUploadInputSchema has had no consumer since the validation barrel was removed

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-238: the test envelope AUTHENTICATED_EVENTS_ICON_CHECK has never been imported

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-239: tests/support/fixtures/index.ts re-exports expect, which nobody takes from there

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-240: eight modules export the same thing both as a named export and as the default

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-241: knip.json ignores four folders that Knip already skips through .gitignore

status: done 2026-09-24
origin: Knip findings audit (knip.json from #352), 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-242: AGENTS.md data-model paragraph says nothing about custom messages and favorites

status: done 2026-09-24
origin: story 12 review (spec-unified-data-storage), 2026-09-24
source_spec: `_bmad-output/specs/spec-unified-data-storage/stories/12-move-custom-messages-and-favorites-onto-the-foundation.md`
severity: low
archived: 2026-09-25

### DW-243: The app animates with framer-motion, which has been renamed to the motion package.

status: done 2026-09-24
origin: outdated-syntax audit, 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-244: Tailwind is still configured partly through the v3-style tailwind.config.js, most of which is unused.

status: done 2026-09-24
origin: outdated-syntax audit, 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-245: The sign-in listener passes an async callback to onAuthStateChange, a pattern Supabase has deprecated.

status: done 2026-09-24
origin: outdated-syntax audit, 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-246: A failed older-notes fetch while online can retry in a loop while the reader stays at the top of the thread.

status: done 2026-09-24
origin: DW-221 fix during the deferred-work clear-out, 2026-09-24
source_spec: none
severity: low
archived: 2026-09-25

### DW-247: planImport's own "Unsupported export version" check is unreachable because the import schema accepts only version 1.0.

status: done 2026-09-26
origin: spec-deferred fb06d3399a77
source_spec: `1-make-every-test-able-to-fail.md`
severity: low
archived: 2026-11-26

### DW-248: authServices tests restore their console.error spy only at the end of each test, so a failing test leaves console.error silenced for later tests.

status: done 2026-09-26
origin: spec-deferred c286f2f5216b
source_spec: `1-make-every-test-able-to-fail.md`
severity: low
archived: 2026-11-26

### DW-249: The stale playwright-utils deviation comment in events-persistence.spec.ts survives in the submitNewEvent docblock.

status: done 2026-09-26
origin: spec-deferred 4ba33866b90d
source_spec: `1-make-every-test-able-to-fail.md`
severity: low
archived: 2026-11-26

### DW-250: interactionsSubscription.test.ts drains a fixed 2-3 microtasks before asserting, which may pass vacuously if the async chain is longer.

status: done 2026-09-26
origin: spec-deferred 64dd49e27fb0
source_spec: `1-make-every-test-able-to-fail.md`
archived: 2026-11-26

### DW-251: getDateLabel counts elapsed ms / 86400000 from local midnight, so just after spring-forward it labels yesterday "Today".

status: done 2026-09-26
origin: spec-deferred b2f5f39a2d35
source_spec: `1-make-every-test-able-to-fail.md`
severity: medium
archived: 2026-11-26

### DW-252: Fixed `await Promise.resolve()` hop counts remain in realtimeLeaveContract and moodSyncSubscription (fireReopen / replacement-SUBSCRIBED).

status: done 2026-09-26
origin: spec-deferred 74ecfb5c4a83
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
archived: 2026-11-26

### DW-253: dateUtils getDaysSince and formatMessageTimestamp share the elapsed-ms / 24 h DST flaw fixed in moodGrouping (G6).

status: done 2026-09-26
origin: spec-deferred d4bd7164a9b7
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: medium
archived: 2026-11-26

### DW-254: e2e waitForLoadState('networkidle') gates on pages with an open Realtime socket.

status: done 2026-09-26
origin: spec-deferred 1fe048f751f0
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
archived: 2026-11-26

### DW-255: dbSchema.test.ts fails about 1 run in 4 under --sequence.shuffle, also before this story.

status: done 2026-09-26
origin: spec-deferred 301cde1beb10
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: medium
archived: 2026-11-26

### DW-256: useRealtimeMessages keeps one real setImmediate as its unhandled-rejection checkpoint.

status: done 2026-09-26
origin: spec-deferred 59c6de880162
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
archived: 2026-11-26

### DW-257: interceptNetworkCall routes in partner-kit / partner-mood are still registered asynchronously and may race page.goto.

status: done 2026-09-26
origin: spec-deferred a98e5c01b508
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
archived: 2026-11-26

### DW-258: Review: dateUtils formatMessageTimestamp / getDaysSince DST mislabel (same as the earlier dateUtils item).

status: done 2026-09-26
origin: spec-deferred e2f980c69ff1
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: medium
archived: 2026-11-26

### DW-259: Review: the remaining real setImmediate in useRealtimeMessages contradicts the literal AC 'no setImmediate waits remain'.

status: done 2026-09-26
origin: spec-deferred 35aa4b255079
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
severity: low
archived: 2026-11-26

### DW-260: Same-class timing sites with no catalog row may still be scored by a re-review (hop-count drains, fixed act loops, live-clock start dates, lastWelcomeView stamps).

status: done 2026-10-29
origin: spec-deferred 4c7cadc73a15
source_spec: `2-remove-clock-timing-and-async-nondeterminism.md`
archived: 2026-11-26

### DW-261: Returning to Settings mid-test by dock click is not gated on Settings' own mount read.

status: done 2026-09-26
origin: spec-deferred 766cc171c57d
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
severity: low
archived: 2026-11-26

### DW-262: Non-retrying reads remain in touched specs outside the M1 rows.

status: done 2026-09-26
origin: spec-deferred 5fb54d78dc27
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
severity: low
archived: 2026-11-26

### DW-263: Navigating e2e specs with no M1 row were not audited, so a fresh re-review may still score M1 somewhere.

status: done 2026-10-29
origin: spec-deferred 3454ff3c90a8
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
archived: 2026-11-26

### DW-264: account-data.spec.ts A/B/A favorites fails about 1 run in 6 on a 406 partner-record read during sign-out/sign-in switching.

status: done 2026-09-26
origin: spec-deferred a50ae7184099
source_spec: `3-wait-for-data-before-interacting-in-e2e-specs.md`
severity: medium
archived: 2026-11-26

### DW-265: Catch-then-cleanup teardown is skipped when Playwright times the test out.

status: done 2026-09-26
origin: spec-deferred 7cc3807d2e26
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-266: Seeding helpers leak what they already created when a later step of the seed fails.

status: done 2026-09-26
origin: spec-deferred 5b4d24474152
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-267: birthdays-wedding resets the pair to null instead of restoring its prior values, and leaves the couple_settings row in place.

status: done 2026-09-26
origin: spec-deferred f41bef60c847
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-268: love-notes-offline-send teardown deletes while the page is back online, so a queued note can still flush after the delete.

status: done 2026-09-26
origin: spec-deferred c7445457a073
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-269: The shuffled-order guarantee is checked only by hand; no CI or npm script runs vitest shuffled.

status: done 2026-09-26
origin: spec-deferred bc655d22f0e1
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: medium
archived: 2026-11-26

### DW-270: The G6 e2e teardowns still sit in `finally` blocks, which a Playwright timeout skips.

status: done 2026-09-26
origin: spec-deferred 20515cd268c8
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-271: The account-data mood teardown checks the delete's error but not how many rows it deleted.

status: done 2026-09-26
origin: spec-deferred cb54a952fffc
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-272: Isolation advisories that carry no rule id are fixed by no story.

status: done 2026-09-26
origin: spec-deferred 3d5f22cdb7d6
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-273: Two specs outside this diff still throw a bare `AggregateError`, which hides the assertion it wraps in Playwright reports.

status: done 2026-09-26
origin: spec-deferred fe232ea2e183
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: low
archived: 2026-11-26

### DW-274: A LoveNoteMessage image-cache session test failed once under full-suite load.

status: done 2026-09-26
origin: spec-deferred 05ac70a1571d
source_spec: `4-isolate-tests-and-make-cleanup-failure-proof.md`
severity: medium
archived: 2026-11-26

### DW-275: LoginScreen's empty-fields check cannot be reached from the UI, so its kit test covers it only through a raw form submit.

status: done 2026-09-26
origin: spec-deferred 2ff2ecdd08c8
source_spec: `5-drive-component-tests-through-user-event.md`
severity: low
archived: 2026-11-26

### DW-276: The 2026-10-29 src re-review scored two of the commented raw submits this story kept as M5 rows.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e
origin: spec-deferred 2b1d4cbb8c95
source_spec: `5-drive-component-tests-through-user-event.md`
archived: 2026-11-26

### DW-277: AGENTS.md does not record that user-event hangs under Vitest fake setTimeout without both advanceTimers and a jest-global shim.

status: done 2026-09-26
origin: spec-deferred 4656b1984f27
source_spec: `5-drive-component-tests-through-user-event.md`
severity: low
archived: 2026-11-26

### DW-278: The two offline reconnect-read waits now resolve on the first matching GET, so a failed read in that window would throw where waitForResponse skipped it.

status: done 2026-09-26
origin: spec-deferred 45ba081d0688
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
archived: 2026-11-26

### DW-279: No fresh TEA re-review has confirmed the M9 fixes: recurseUntil call sites never name recurse, the deviation comments sit on the line above, and one reason repeats about 30 times.

status: done 2026-10-29
origin: spec-deferred d55a2645e7e9
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
archived: 2026-11-26

### DW-280: The favorites waits in account-data-offline-copy now resolve on the first matching GET, so a failed or cancelled read in the arm window would throw where waitForResponse skipped it.

status: done 2026-09-26
origin: spec-deferred bc6e87ea2a2b
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
archived: 2026-11-26

### DW-281: Hand-rolled page.on request/response listeners and a page.waitForEvent('requestfailed') have no deviation comment, and the acceptance grep does not look for them.

status: done 2026-09-26
origin: spec-deferred c7c485ff65ff
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
archived: 2026-11-26

### DW-282: account-data.spec still asserts response.ok() on the body-matched mood save wait instead of the exact status.

status: done 2026-09-26
origin: spec-deferred c53bfe914423
source_spec: `6-adopt-playwright-utils-in-playwright-specs.md`
severity: low
archived: 2026-11-26

### DW-283: A fresh TEA re-review may flag M2/L6 instances that no catalog row names, such as the couple-settings server answer built about seven times in tests/unit/stores/coupleSettings.test.ts.

status: done 2026-09-26
origin: spec-deferred 99dfd8ac8662
source_spec: `7-build-test-data-through-factories-and-name-magic-values.md`
archived: 2026-11-26

### DW-284: Lines that no catalog row names still carry the story's defect kinds in files this story edited, so a fresh TEA re-review may flag them.

status: done 2026-09-26
origin: spec-deferred af8d5ee23b56
source_spec: `8-fix-names-selectors-markers-and-test-structure.md`
archived: 2026-11-26

### DW-285: PhotoViewer.focus resets deletePhotoMock inline at the end of each pending-delete test, so a failed assertion leaves a pending mockReturnValue for later tests.

status: done 2026-09-26
origin: spec-deferred e4f57b3211b4
source_spec: `8-fix-names-selectors-markers-and-test-structure.md`
severity: low
archived: 2026-11-26

### DW-286: src/stores/slices/authSlice.ts:98 still names loaderIdentityGuards.test.ts, which this story split into loaderIdentityGuards.*.test.ts; the comment is app code, which this story may not touch.

status: done 2026-09-26
origin: spec-deferred 088b893a1578
source_spec: `9-split-oversize-test-files.md`
severity: low
archived: 2026-11-26

### DW-287: EventsSettings.errorIsolation, .focus, .lifetime and .pagination still keep their own copies of helpers that eventsSettingsKit.tsx now exports (makeEvent, renderSection, fillForm and others).

status: done 2026-09-26
origin: spec-deferred 2c4526a62b93
source_spec: `9-split-oversize-test-files.md`
severity: low
archived: 2026-11-26

### DW-288: Coverage counts non-test helper modules under src/**/__tests__/ as app source, and this story adds two (eventsSettingsKit.tsx, realtimeMessagesKit.ts).

status: done 2026-09-26
origin: spec-deferred df7482a0823c
source_spec: `9-split-oversize-test-files.md`
severity: low
archived: 2026-11-26

### DW-289: InteractionHistory labels a poke "Yesterday" by elapsed hours, not calendar days.

status: done 2026-09-26
origin: orchestrator triage 2026-09-26
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-290: LoginScreen's "Password must be at least 6 characters" branch is probably unreachable for typed input.

status: done 2026-09-26
origin: orchestrator triage 2026-09-26
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-291: playwright-utils' interceptNetworkCall fixture drops the timeout option.

status: done 2026-09-26
origin: orchestrator triage 2026-09-26
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-292: sendPartnerRequest's "This user already has a partner" check can never fire, because RLS hides the target's row.

status: done 2026-09-26
origin: orchestrator review 2026-09-26
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-293: partnerService.hasPartner has no callers.

status: done 2026-09-26
origin: orchestrator review 2026-09-26
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-294: Partner search cannot find anyone, because the users SELECT policy hides every row but the caller's own and their partner's.

status: done 2026-09-26
origin: orchestrator review 2026-09-26
source_spec: n/a
severity: high
archived: 2026-11-26

### DW-295: A partner request to someone already partnered is accepted at insert and stays pending forever.

status: done 2026-09-26
origin: orchestrator review 2026-09-26
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-296: A received partner request shows only the name the sender chose, and one tap on Accept links the accounts for good, so a stranger can pose as the partner.

status: done 2026-10-28
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
source_spec: n/a
severity: medium
archived: 2026-11-26

### DW-297: Partner search matches an email address nobody proved they own, so an account registered with the partner's address before they sign up is offered as the partner.

status: done 2026-10-28
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
source_spec: n/a
severity: medium
archived: 2026-11-26

### DW-298: The "request accepted" broadcast can be missed, and the sender then sees the link only after a reload.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-partner-link-listener-rearm
resolution-undo: 557e899a12936f0cb7f42633f9a2e20bad2908fd238445bf694e1a34e5e9c84b 2026-10-29 7374617475733a206f70656e
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
source_spec: n/a
severity: medium
archived: 2026-11-26

### DW-299: get_my_pending_partner_requests returns the name and email of the other side even when that account already has a partner.

status: done 2026-10-28
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-300: Partner search tells any signed-in caller whether an email has an account and whether its owner has a partner, with no rate limit.

status: done 2026-10-28
origin: security review of PR #379 2026-09-26, recorded 2026-10-28
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-301: Two OfflineError tests in offlineErrorHandler.test.ts assert the same default fields, so "creates an error with default message" proves nothing that "is an instance of Error" does not.

status: done 2026-10-28
origin: spec-deferred b4fe790b514f
source_spec: `tickets/epic-test-review-remediation/tickets/story-fix-the-2026-10-03-tests-unit-findings-plan.md`
severity: low
archived: 2026-11-26

### DW-302: AdminPanel's failed-delete test checks that an alert appears, not what it says.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-303: upload-love-note-image-limits checks x-ratelimit-remaining only against the limit, which holds by construction.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: medium
archived: 2026-11-26

### DW-304: LoveNoteMessage's retry test cannot see the forceRefresh argument.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4); plan 1.13 Residual risks (A6)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-305: PokeKissInterface's useState setter spy has no positive control while the component is mounted.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-306: The loaderIdentityGuards.events leak checks use JSON.stringify(state), which cannot see inside an Error, Map or Set.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R3, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-307: events.spec.ts hard-codes the plural "days" in the expected countdown.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-308: notesSlice.idempotency takes a note's tempId before the queue drain settles.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-309: usePhotoImage.test.ts shares one hoisted PHOTO object across tests.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-310: photoImageCache.test.ts settles a fill by joining a second run, which relies on the module's private coalescing.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-store-service-test-determinism
resolution-undo: 586fbb89547b50ef9f599adfac8aedcbd188d1801c992d99e3d69d0854f5440b 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4); plan 1.13 Residual risks (A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-311: settleNameLookups never settles when the own-name lookup rejects.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-component-test-assertion-hardening
resolution-undo: 3da91037a69193af16a9360685d3c0a3dde510dd5ca9044c03deebc356ece734 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R4, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-312: Two auth specs pin "the login screen is gone" in two different ways.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (R5, A4)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-313: Shared test fixtures and constants were invented file by file during the epic; one refactor story should consolidate them.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-shared-test-fixture-consolidation
resolution-undo: 22822117b68bd746577b22173040aca409577ba4671f1daaa8fc98c208919c3b 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (D-dup1 to D-dup7, P-div1, A5)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-314: No audit checks that a full e2e run leaves behind no rows it created.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-e2e-leftover-row-audit
resolution-undo: e8079d4aacc37483c3f121fc445fe62d877dd171df3ac0b5b397ab71b1b36ac0 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (S4, A8)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: medium
archived: 2026-11-26

### DW-315: A history read that started before a poke was marked as seen can undo the mark when it answers, so the badge comes back.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-interaction-viewed-read-race
resolution-undo: 72a6b01666ede192297badccb8fbc90e19ec25f8443762e8246c2745fddcfa79 2026-10-29 7374617475733a206f70656e
origin: investigation of the partner-connect poke flake 2026-10-29
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-316: About ten corrections.md items were never re-checked against the code, so Done when 2 is unproven for them.

status: done 2026-10-29
origin: epic-test-review-remediation retrospective 2026-10-29 (S2)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-317: Decision record D1 (e2e page clocks anchor at the live day, never a fixed date) is only half written down where agents read it.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-e2e-assertion-precision
resolution-undo: bae70ce172193d022d55f6da23bc5231d7981439422286568aefcb7168984175 2026-10-29 7374617475733a206f70656e
origin: epic-test-review-remediation retrospective 2026-10-29 (S6, D1)
source_spec: `tickets/epic-test-review-remediation/epic-test-review-remediation-retrospective.md`
severity: low
archived: 2026-11-26

### DW-318: Sign-out leaves the outgoing account's synced mood rows on the device.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-synced-moods-signout-delete
resolution-undo: bec72ab16700c1eded375e3e02307c506b8c273be1c6fcc7faa6ebc0a5a14733 2026-10-29 7374617475733a206f70656e
origin: AGENTS.md context refresh 2026-10-29
source_spec: n/a
severity: low
archived: 2026-11-26

### DW-319: A mood row the service worker's background sync marks synced after sign-out stays on the device until that account's next sign-out there.

status: done 2026-10-29
origin: spec-deferred 77375ef75a5a
source_spec: `plan-dw-synced-moods-signout-delete.md`
severity: low
archived: 2026-11-26

### DW-320: The same JSON.stringify(state) leak check, blind to Error/Map/Set, is used outside the events file.

status: done 2026-10-29
origin: spec-deferred b8c7828c1182
source_spec: `plan-dw-store-service-test-determinism.md`
severity: low
archived: 2026-11-26

### DW-321: Complete list of the leak checks outside the events file that still use plain JSON.stringify on store state (it supersedes the incomplete item above).

status: done 2026-10-29
resolution: resolved by sweep bundle dw-leak-check-serialized-store
resolution-undo: 80c135a45c09b0270df5e1f44af4223ebd5ce9cde626d4c69b7c9b5915e434ba 2026-10-29 7374617475733a206f70656e
origin: spec-deferred a4946ac45884
source_spec: `plan-dw-store-service-test-determinism.md`
severity: low
archived: 2026-11-26

### DW-322: upload-love-note-image's 10-per-minute-per-user rate limit is kept in isolate memory, so it is not enforced once one user's requests spread across isolates.

status: done 2026-10-29
resolution: resolved by sweep bundle dw-love-note-upload-shared-rate-limit
resolution-undo: 45d6f6c51380300a04d0a207ec090ed080e768bd967ac55b5520acba78842457 2026-10-29 7374617475733a206f70656e
origin: spec-deferred cdcdf5b24fcb
source_spec: `plan-dw-e2e-assertion-precision.md`
severity: medium
archived: 2026-11-26

### DW-323: Google sign-in cannot work inside the native iOS shell.

status: done 2026-10-29
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
severity: medium
archived: 2026-11-26

### DW-324: Password-reset emails sent from the native shell link to capacitor://localhost.

status: done 2026-10-29
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
severity: medium
archived: 2026-11-26

### DW-325: Haptics do nothing on iPhone, in the PWA and in the native shell alike.

status: done 2026-10-29
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
severity: low
archived: 2026-11-26

### DW-326: The native shell still shows Capacitor's default splash screen.

status: done 2026-11-02
origin: raised 2026-10-29 while adding the Capacitor shell (feature/capacitor-shell)
severity: low
archived: 2026-11-26

### DW-327: The dock's unseen-count badges are never fed, so the dock never shows one.

status: done 2026-11-02
origin: raised 2026-10-29 while slicing epic-iphone-duo-native-tab-bar
severity: low
archived: 2026-11-26

### DW-328: The column rule's "both side insets non-zero means no column" case is unmeasured on a non-Duo iPhone.

status: done 2026-10-30
origin: raised 2026-10-30 by the quick review of epic-iphone-duo-native-tab-bar story 7 (the side-column detection spike)
severity: medium (unverified)
archived: 2026-11-26

### DW-329: The sim driver's work dir is shared, so two runs on simulator clones would clobber each other.

status: done 2026-10-31
origin: raised 2026-10-30 by the quick review of epic-iphone-duo-native-tab-bar story 9 (the simulator driver)
severity: medium
archived: 2026-11-26

### DW-330: The sim driver's default work dir is shared by every run, so two stories driving two simulator clones at once (which AGENTS.md now allows) would clobber each other's stage, runner, drive log and

status: done 2026-10-31
origin: spec-deferred 9ebb86d180dd
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-the-simulator-driver-is-a-repo-tool-plan.md`
severity: medium
archived: 2026-11-26

### DW-331: A browser that reports one small side inset (likely Android Chrome in landscape with a one-sided display cutout, under viewport-fit=cover) would get the column form, with 44 px buttons spilling out of

status: done 2026-11-02
origin: spec-deferred a700fe97b803
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-the-dock-becomes-a-capsule-in-the-side-column-without-coveri-plan.md`
severity: medium
archived: 2026-11-26

### DW-332: The sim driver's signin appends to whatever the login fields already hold, so a retry after a failed first attempt types onto the leftover email and is refused.

status: done 2026-10-31
origin: spec-deferred 45d95a4edb9e
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-settings-is-the-sixth-button-in-the-column-dock-plan.md`
severity: medium
archived: 2026-11-26

### DW-333: Story 8's column-form clause on AGENTS.md's "A new view is registered in five hand-maintained places" line sits inside the bmad:context managed block, so a context refresh may drop it.

status: done 2026-10-31
origin: spec-deferred 4aaacfef0310
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-settings-is-the-sixth-button-in-the-column-dock-plan.md`
severity: low
archived: 2026-11-26

### DW-334: The sim driver cannot switch Device Hub's window, so `ax` reaches a non-Duo simulator only after someone selects it there.

status: done 2026-11-02
origin: raised 2026-10-31 by epic-iphone-duo-native-tab-bar story 4 (the refactor sweep), from story 9's and story 2's residual risks
severity: low
archived: 2026-11-26

### DW-335: AGENTS.md's "never write an email address into `_bmad-output/`" rule cannot be followed as written: fictional fixture addresses and the required commit trailer already break it.

status: done 2026-11-02
origin: raised 2026-10-30 by the quick review of epic-iphone-duo-native-tab-bar story 9 (rejected there, because the fix edits that build's own plan); recorded 2026-10-31 by story 4 (the refactor sweep)
severity: low
archived: 2026-11-26

### DW-336: The sim driver's old shared folders at the cache root are orphaned since the work dir became per checkout.

status: done 2026-11-02
origin: raised 2026-10-31 by the quick review of epic-iphone-duo-native-tab-bar story 4 (the refactor sweep), which moved the default work dir (DW-329)
severity: low
archived: 2026-11-26

### DW-337: AGENTS.md's sim-driver line says concurrent Duo stories may each run in their own worktree on their own simulator clone, but the driver's `ax` commands may reach only the device Device Hub's window

status: done 2026-11-02
origin: spec-deferred f5609f6c2d08
source_spec: `tickets/epic-iphone-duo-native-tab-bar/tickets/story-refactor-sweep-plan.md`
severity: medium
archived: 2026-11-26

### DW-338: The sim driver's `center` reads Notification Center past one screen unreliably: its scroll-and-merge code is unproven and can merge, split or cut short groups

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sim-center-one-screen
resolution-undo: 2ecb451ec71336ba2dd3eb5040fb949b8b3ed6d86f65b7e6cff0c86cc597792d 2026-11-02 7374617475733a206f70656e
origin: spec-deferred story-3.12 review
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-and-taps-notifications-plan.md`
severity: medium
archived: 2026-11-26

### DW-339: sim center's multi-screen read (scroll and merge) is unproven and can cut groups short, merge two threads with identical text, collapse duplicates, or count an unreachable stack as one notification.

status: done 2026-10-31
origin: spec-deferred cbe0cc5a3421
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-and-taps-notifications-plan.md`
severity: medium
archived: 2026-11-26

### DW-340: send-push claims a (note, device) row before the APNs call, so a sender killed mid-send drops that push and nothing retries

status: done 2026-11-02
origin: spec-deferred story-3.1 review
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium
archived: 2026-11-26

### DW-341: send-push treats a picture-only note as one with an image and blank text, but the real stand-in text is unverified

status: done 2026-11-01
origin: spec-deferred story-3.1 review
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-342: A send-push claim is inserted before the APNs call, so an isolate killed between claim and send drops that push for good, and nothing re-calls the sender for a released claim.

status: done 2026-10-31
origin: spec-deferred a15d99cc6689
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium
archived: 2026-11-26

### DW-343: Picture-only detection assumes the stand-in text is blank; the composer sends an empty string and love_notes_content_check needs at least one character, so the real stand-in is unverified.

status: done 2026-10-31
origin: spec-deferred 431bc8339dd8
source_spec: `tickets/epic-push-notifications/tickets/story-a-love-note-pushes-to-the-partner-s-iphone-plan.md`
severity: medium
archived: 2026-11-26

### DW-344: sim banner --tap cold on the unfolded Duo can miss once: the banner is gone before the tap reaches it

status: done 2026-11-02
origin: spec-deferred story-3.14 review
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium
archived: 2026-11-26

### DW-345: sim center drops "+N from <app>" summary cells; past 8 groups a summary may stand for groups that are not listed, undercounting silently

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sim-center-one-screen
resolution-undo: 2ecb451ec71336ba2dd3eb5040fb949b8b3ed6d86f65b7e6cff0c86cc597792d 2026-11-02 7374617475733a206f70656e
origin: spec-deferred story-3.14 review
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-346: sim banner --tap cold on the unfolded Duo can miss once because the banner is gone before the tap reaches it.

status: done 2026-10-31
origin: spec-deferred 4e4a0337de4b
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium
archived: 2026-11-26

### DW-347: center drops "+N from <app>" summary cells; past 8 groups a summary may stand for groups never listed, undercounting silently.

status: done 2026-10-31
origin: spec-deferred 2e36cea7cace
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium
archived: 2026-11-26

### DW-348: center's coordinate-tap fallback logs nothing, and test-center-exit.zsh never stubs a phone with only Rotate Left, so neither path can be shown to work.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sim-center-one-screen
resolution-undo: 2ecb451ec71336ba2dd3eb5040fb949b8b3ed6d86f65b7e6cff0c86cc597792d 2026-11-02 7374617475733a206f70656e
origin: spec-deferred c0f2e3e5b8e2
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-349: AGENTS.md's sim-driver clause says center puts the pose and orientation back, without sim help's exception for a folded landscape.

status: done 2026-11-01
origin: spec-deferred 5cff3711aeb0
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: low
archived: 2026-11-26

### DW-350: center leaves the Home Screen in front after a folded-portrait or unfolded start; only a folded-landscape start brings its front app back.

status: done 2026-11-01
origin: spec-deferred 14bd1d434eba
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: low
archived: 2026-11-26

### DW-351: sim banner exits 130 on TERM as well as INT, while center now exits 143 on TERM.

status: done 2026-11-01
origin: spec-deferred 05678d9d50dc
source_spec: `tickets/epic-push-notifications/tickets/story-the-simulator-driver-reads-notification-center-on-the-unfold-plan.md`
severity: low
archived: 2026-11-26

### DW-352: Sign-out leaves the outgoing account's delivered notifications (love-note pushes and date reminders) in Notification Center, so the next person on a shared device can read them.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sign-out-clears-notifications
resolution-undo: b04da7f46545fbcaa346ae11efa04b980a6f5b208f9ab1392bb4755eae75bae2 2026-11-02 7374617475733a206f70656e
origin: spec-deferred story-3.2 plan
source_spec: `tickets/epic-push-notifications/tickets/story-sign-out-stops-a-device-s-pushes-plan.md`
severity: low
archived: 2026-11-26

### DW-353: A push_devices row outlives the install or session that registered it (reinstall, offline sign-out, or a session ended elsewhere), and only an APNs 410 removes it, which may never come.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sign-out-everywhere
resolution-undo: 051accdf846088fbef5b51bd6f3357876d3a16d827d043cb8100d2787d2fb8df 2026-11-02 7374617475733a206f70656e
origin: review story-3.2
source_spec: `tickets/epic-push-notifications/tickets/story-sign-out-stops-a-device-s-pushes-plan.md`
severity: low
archived: 2026-11-26

### DW-354: A reinstalled shell leaves its old token's push_devices row on the account; only the sender's APNs 410 cleanup removes it, which never runs on the local stack.

status: done 2026-11-01
origin: spec-deferred 24a607eba37a
source_spec: `tickets/epic-push-notifications/tickets/story-sign-out-stops-a-device-s-pushes-plan.md`
severity: low
archived: 2026-11-26

### DW-355: Every push to main now rebuilds both Edge Functions from the unpinned esm.sh import, so production functions can change with no reviewed change, and an esm.sh outage blocks a frontend-only site deploy.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-pin-edge-supabase-js
resolution-undo: c5ac684b11adaf4e0287144b8d69060bbd70dab23125f5b61f135345802238d2 2026-11-02 7374617475733a206f70656e
origin: review story-3.3
source_spec: `tickets/epic-push-notifications/tickets/story-every-edge-function-deploys-from-deploy-yml-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-356: A device that signs out offline leaves its old token's push_devices row, APNs keeps accepting pushes to that unregistered token with 200 instead of 410, so the sender never deletes it and sends to it on every note.

status: done 2026-11-02
origin: story-3.13
source_spec: `tickets/epic-push-notifications/tickets/story-pushes-arrive-through-apns-on-a-device-and-from-the-hosted-p-plan.md`
severity: low
archived: 2026-11-26

### DW-357: `src/types/database.types.ts` is not what AGENTS.md's regeneration command writes: since story 3.1 each regeneration has been reformatted to the file's style with the CLI's `ComputedFields: never` lines dropped, so the documented command now rewrites the whole file.

status: done 2026-11-01
origin: review story-3.4
source_spec: `tickets/epic-push-notifications/tickets/story-moods-photos-pokes-and-kisses-push-plan.md`
severity: low
archived: 2026-11-26

### DW-361: A push that arrives while Love Notes is in front can leave its badge showing on a real iPhone, because the second badge clear waits a fixed 1 s that was measured only on the simulator.

status: done 2026-11-01
origin: review story-3.8
source_spec: `tickets/epic-push-notifications/tickets/story-love-notes-stack-apart-and-the-badge-counts-unread-notes-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-363: A picture-only love note sent from the app is refused by love_notes_content_check: the composer clears as if it sent, the note shows as failed, and Retry fails the same way

status: done 2026-11-02
origin: story-3.10
source_spec: `tickets/epic-push-notifications/tickets/story-refactor-sweep-plan.md`
severity: medium
archived: 2026-11-26

### DW-364: sim help and AGENTS.md say center "ends on the Home Screen, except that a folded-landscape start gets its front app back", which misses a landscape start on a phone with no pose and a front step that found no app.

status: done 2026-11-02
origin: spec-deferred 608c912c1e07
source_spec: `tickets/epic-push-notifications/tickets/story-refactor-sweep-plan.md`
severity: low
archived: 2026-11-26

### DW-365: `scripts/sim-driver/pending.py` checks no record-level schema marker, so an iOS release that keeps the pending archive's key names but changes their meaning would decode without error

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sim-pending-schema-markers
resolution-undo: 29c914fde9708340ccb345f20f477c926e50327447685d7ef04c2cee1d2d3ad4 2026-11-02 7374617475733a206f70656e
origin: story-4.7
source_spec: `tickets/epic-date-reminders/tickets/story-the-simulator-driver-lists-an-app-s-scheduled-reminders-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-366: AGENTS.md's sentence on `sim schedule`/`sim unschedule` omits two side effects: both launch the host app and bring it to the front, and `sim permission reset --host` uninstalls the host and so wipes its pending requests

status: done 2026-11-01
origin: story-4.7
source_spec: `tickets/epic-date-reminders/tickets/story-the-simulator-driver-lists-an-app-s-scheduled-reminders-plan.md`
severity: low
archived: 2026-11-26

### DW-369: The AGENTS.md sentence on `sim schedule` does not say the host needs `sim permission allow --host` first, so a later story's first schedule exits 1 and has to be rerun.

status: done 2026-11-01
origin: spec-deferred e0029a1bba77
source_spec: `tickets/epic-date-reminders/tickets/story-the-simulator-driver-lists-an-app-s-scheduled-reminders-plan.md`
severity: low
archived: 2026-11-26

### DW-370: On a first sign-in the launch plan can find notification permission not yet granted, and nothing re-plans once the person taps Allow until the next launch.

status: done 2026-11-01
origin: spec-deferred ec751e5258fa
source_spec: `tickets/epic-date-reminders/tickets/story-the-planner-schedules-every-date-s-day-before-and-on-the-day-plan.md`
severity: low
archived: 2026-11-26

### DW-371: The `sim help` text and the AGENTS.md sim-driver sentence say `sim dates kinds|many` replace only the seeded events, but they first clear both people's anniversaries, the pair's couple_settings row

status: done 2026-11-01
origin: spec-deferred 356b1422e4d3
source_spec: `tickets/epic-date-reminders/tickets/story-the-planner-schedules-every-date-s-day-before-and-on-the-day-plan.md`
severity: low
archived: 2026-11-26

### DW-372: `sim pending` can report "nothing has been scheduled since ... installed" (and []) while requests are pending, because the simulator writes PendingNotifications.plist some time after `schedule`

status: done 2026-11-01
origin: spec-deferred 533ac45bf375
source_spec: `tickets/epic-date-reminders/tickets/story-the-planner-schedules-every-date-s-day-before-and-on-the-day-plan.md`
severity: low
archived: 2026-11-26

### DW-373: A re-plan cancels only the ids `getPending` reports, so if a follow-up re-plan's `getPending` misses requests the previous run just scheduled, ids above the new N stay pending.

status: done 2026-11-01
origin: spec-deferred 4cdc45753d6d
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-re-plan-on-every-change-stop-at-sign-out-stack-wit-plan.md`
severity: medium
archived: 2026-11-26

### DW-374: `src/types/database.types.ts` gets each new table's block inserted in the committed file's style, because `supabase gen types typescript --local` on CLI 2.122.0 no longer reproduces the committed

status: done 2026-11-02
origin: spec-deferred 8482db9d6aac
source_spec: `tickets/epic-date-reminders/tickets/story-dates-marked-for-the-countdown-remind-a-month-and-a-week-bef-plan.md`
severity: low
archived: 2026-11-26

### DW-375: The iOS simulator ignores a host clock jump until it is rebooted, and the sim driver has no step for it, so a check that moves the Mac clock to make a reminder fire sees nothing fire.

status: done 2026-11-02
origin: story 4.8 simulator checks, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
archived: 2026-11-26

### DW-376: A date reminder firing while the shell is in the foreground was never observed; the plugin's default `willPresent` should show a banner, but no check confirms it.

status: done 2026-11-02
origin: story 4.8 simulator checks, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
archived: 2026-11-26

### DW-377: An offline sign-out leaves the account's refresh token valid on the server indefinitely, because nothing revokes it once the device is back online and no session timebox is set.

status: done 2026-11-02
origin: story 4.8 thorough review, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
archived: 2026-11-26

### DW-378: While the app runs on a stored session the SDK cannot use, Realtime channels may join with the publishable key and stay muted after the token renews.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-realtime-recovery-after-renewal
resolution-undo: db00046158db0bae449549e28442c6371d4363a2028fc0fa225a0e94cabb8016 2026-11-02 7374617475733a206f70656e
origin: story 4.8 thorough review, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
archived: 2026-11-26

### DW-379: AGENTS.md does not yet state the session rules story 4.8 introduced.

status: done 2026-11-01
origin: story 4.8 thorough review, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-reminders-fire-at-9-00-and-a-tap-opens-home-plan.md`
severity: low
archived: 2026-11-26

### DW-380: A countdown mark on the partner's birthday is keyed `partner-birthday`, not by the partner, so after an unlink and a link to someone else it marks the new partner's birthday.

status: done 2026-11-02
origin: story 4.2 residual risk, carried in by story 4.4, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-dates-marked-for-the-countdown-remind-a-month-and-a-week-bef-plan.md`
severity: low
archived: 2026-11-26

### DW-381: Offline, or after a failed read, Settings shows the "Date reminders" switch on (disabled) while the saved copy says off, because nothing seeds the store's push preferences from the `push-preferences` local copy.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-push-preferences-saved-copy
resolution-undo: 56a0a8b609c0d775e125b17c47bb18a344e21e1a0204ed542d96495a1d8e50d6 2026-11-02 7374617475733a206f70656e
origin: story 4.3 review (rejected there under its unchanged-load-behaviour rule), carried in by story 4.4, 2026-11-01
source_spec: `tickets/epic-date-reminders/tickets/story-a-settings-switch-turns-date-reminders-off-plan.md`
severity: low
archived: 2026-11-26

### DW-382: The docs this sweep added for DW-372 say iOS writes PendingNotifications.plist "up to about 25 s after a schedule", but no measurement bounds the lag on a fresh install's first schedule.

status: done 2026-11-02
origin: spec-deferred 8a19bda4005c
source_spec: `tickets/epic-date-reminders/tickets/story-refactor-sweep-plan.md`
severity: low
archived: 2026-11-26

### DW-383: A device clock far ahead of real time, online, makes supabase-js refresh the session in a loop until GoTrue answers 429, and the SDK then signs the device out.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-session-device-relative-expiry
resolution-undo: ce31c7258ea1b5ae305ceb0e442d53638df4b42816fb54983de29c8dfd29184f 2026-11-02 7374617475733a206f70656e
origin: spec-deferred story-4-5-ship
source_spec: `tickets/epic-date-reminders/tickets/story-date-reminders-ship-to-the-owner-s-iphone-plan.md`
severity: low
archived: 2026-11-26

### DW-384: A session that ends without the app's Sign out (a refresh the SDK gives up on, or a sign-out of all devices from elsewhere) leaves the device's push_devices row on the account.

status: done 2026-11-02
origin: spec-deferred story-4-5-ship
source_spec: `tickets/epic-date-reminders/tickets/story-date-reminders-ship-to-the-owner-s-iphone-plan.md`
severity: low
archived: 2026-11-26

### DW-385: AGENTS.md's sim-driver paragraph does not name `sim reboot` or `sim watch`.

status: done 2026-11-02
origin: plan-dw-375-376-sim-reboot-and-watch review, 2026-11-02
source_spec: `plan-dw-375-376-sim-reboot-and-watch.md`
severity: low
archived: 2026-11-26

### DW-386: "Sign out of all devices" reports success when only this device was signed out.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sign-out-everywhere
resolution-undo: 051accdf846088fbef5b51bd6f3357876d3a16d827d043cb8100d2787d2fb8df 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L1, 2026-11-02
severity: medium
archived: 2026-11-26

### DW-387: "Sign out of all devices" acts on one tap, with no confirmation.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sign-out-everywhere
resolution-undo: 051accdf846088fbef5b51bd6f3357876d3a16d827d043cb8100d2787d2fb8df 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L16, 2026-11-02
severity: low
archived: 2026-11-26

### DW-388: App.tsx's auth-check comment says a present session means the callback outcome is null, which is false for an implicit-grant error redirect.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-auth-callback-comment
resolution-undo: e6ab390a78d48124a9fdc780e475154c434db77610befa807d870188423dccbc 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L17, verified 2026-11-02
severity: low
archived: 2026-11-26

### DW-389: A device that is only resumed keeps planning date reminders from stale copies: a mark, switch or partner birthday changed elsewhere arrives only after a full restart or reconnect.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-date-reminders-replan-timing
resolution-undo: bef106d32d6d3e89afddaca578b91d4c6b34a9a99e40b6aa110e3f7db7e29975 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A6/L3, 2026-11-02
severity: medium
archived: 2026-11-26

### DW-390: Date reminders fire with no sound.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-date-reminders-default-sound
resolution-undo: 4c116e065311b4a915de0daf0a0c2bc8378770ff6ce0121464318a44c7512fe7 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L2, 2026-11-02
severity: medium (unverified)
archived: 2026-11-26

### DW-391: The love-notes re-arm can get stuck reconnecting when its openChannel rejects.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-realtime-recovery-after-renewal
resolution-undo: db00046158db0bae449549e28442c6371d4363a2028fc0fa225a0e94cabb8016 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L4, 2026-11-02
severity: low
archived: 2026-11-26

### DW-392: Turning date reminders off cancels nothing while any other saved copy is missing.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-date-reminders-off-cancels-alone
resolution-undo: ac06a2ca4ec8837963f0ec6925b2f1334207ebbcd80800986a1e27e7948e4d78 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A7, 2026-11-02
severity: low
archived: 2026-11-26

### DW-393: A failed background refresh of the push settings disables an open Settings section.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-push-preferences-saved-copy
resolution-undo: 56a0a8b609c0d775e125b17c47bb18a344e21e1a0204ed542d96495a1d8e50d6 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L5, 2026-11-02
severity: low
archived: 2026-11-26

### DW-394: PushSettings.test.tsx asserts only that console.error was called.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-push-preferences-saved-copy
resolution-undo: 56a0a8b609c0d775e125b17c47bb18a344e21e1a0204ed542d96495a1d8e50d6 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A5, 2026-11-02
severity: low
archived: 2026-11-26

### DW-395: The countdown marks list offers dates that can never schedule a reminder.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-countdown-marks-list-matches-plan
resolution-undo: 96b338e4fac679710e3c04d2e8768cec101b1f4fe642204ed96b1344e5dcdbae 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A4/L10, 2026-11-02
severity: low
archived: 2026-11-26

### DW-396: The date reminders switch says "At 9:00 before each date.", but birthdays and anniversaries also remind on the day.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-countdown-marks-list-matches-plan
resolution-undo: 96b338e4fac679710e3c04d2e8768cec101b1f4fe642204ed96b1344e5dcdbae 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L11, 2026-11-02
severity: low
archived: 2026-11-26

### DW-397: `sim dates kinds|many|clear` leaves countdown marks and the date-reminders switch behind.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sim-dates-clear-marks
resolution-undo: bc6330b9d88371af0a1a8d44a6c0475988b2b4ec8826a2b408f3f7723e3dd3c7 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L6, 2026-11-02
severity: low
archived: 2026-11-26

### DW-398: AGENTS.md does not warn that every date-reminder re-plan cancels every pending local notification.

status: done 2026-11-02
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L14, 2026-11-02
severity: low
archived: 2026-11-26

### DW-399: settingsSlice.ts has grown to 1116 lines with six registerLocalCopy kinds.

status: done 2026-11-03
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding A2, 2026-11-02
severity: low
archived: 2026-11-26

### DW-400: The launch re-plan of date reminders waits for the slowest copy refresher, and the partner lookup has no request timeout.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-date-reminders-replan-timing
resolution-undo: bef106d32d6d3e89afddaca578b91d4c6b34a9a99e40b6aa110e3f7db7e29975 2026-11-02 7374617475733a206f70656e
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L9, 2026-11-02
severity: low (unverified)
archived: 2026-11-26

### DW-401: Date reminders may never fire on a device set to a non-Gregorian calendar.

status: done 2026-11-02
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L12, 2026-11-02
severity: low (unverified)
archived: 2026-11-26

### DW-402: A lost phone keeps its scheduled date reminders after "Sign out of all devices".

status: done 2026-11-02
origin: epic-date-reminders retrospective (tickets/epic-date-reminders/epic-date-reminders-retrospective.md), finding L8, 2026-11-02
severity: low
archived: 2026-11-26

### DW-403: center's restore on a Rotate-Left-only phone and tap(_:)'s coordinate fallback on the inner display have never been observed on a simulator.

status: done 2026-11-02
origin: split from DW-348 by the 2026-11-02 ledger triage
severity: medium (unverified)
archived: 2026-11-26

### DW-404: A failed center's restore skips its "could not restore" report: when die's exit (nested below cmd_center) runs center's EXIT trap, zsh 5.9 ends the trap as soon as a function it calls directly

status: done 2026-11-02
resolution: resolved by sweep bundle dw-sim-center-restore-subshell
resolution-undo: 52a3cbe47b39286c8cb6953e0f685f3409c738a1713e9c550f0323a99e5e80c8 2026-11-02 7374617475733a206f70656e
origin: spec-deferred 9f0d4541ec07
source_spec: `plan-dw-sim-center-one-screen.md`
severity: low
archived: 2026-11-26

### DW-405: center's one-screen check (no stacked cell left, and neither a drag nor a swipe down the list moves a cell) has not been run on a simulator.

status: done 2026-11-02
origin: spec-deferred f1809e113bbf
source_spec: `plan-dw-sim-center-one-screen.md`
severity: low
archived: 2026-11-26

### DW-406: After "Sign out everywhere", another device whose access token has not yet expired can re-register its push_devices row, so a lost phone opened within about an hour keeps receiving pushes until an

status: done 2026-11-02
resolution: resolved by sweep bundle dw-push-register-session-check
resolution-undo: 0a5864b1b6284bf808388361b35ec0695f3ddb78b43e86ad46388a30fc0f93fb 2026-11-02 7374617475733a206f70656e
origin: spec-deferred 15f1bfb60d36
source_spec: `plan-dw-sign-out-everywhere.md`
severity: medium
archived: 2026-11-26

### DW-407: DW-352's native removal is unverified on a shell: no simulator check yet shows sign-out emptying Notification Center of delivered pushes and date reminders.

status: done 2026-11-02
origin: spec-deferred e63b7bcda168
source_spec: `plan-dw-sign-out-clears-notifications.md`
severity: low
archived: 2026-11-26

### DW-408: An account switch without a sign-out (in place, or a fresh sign-in whose owner marker names another account) leaves the outgoing account's delivered notifications in Notification Center.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-account-switch-clears-delivered
resolution-undo: 92e0c22e3cba748ed6298bc6f8c758ca82890213e08ffd6f0f26614b21af443f 2026-11-02 7374617475733a206f70656e
origin: spec-deferred ff783ef05e40
source_spec: `plan-dw-sign-out-clears-notifications.md`
severity: low
archived: 2026-11-26

### DW-409: PartnerMoodView.kit.test.tsx "enables refresh when online" failed once under the full unit suite with the refresh button still `aria-busy` and disabled, and passed on 3 isolated reruns and 2 later

status: done 2026-11-02
resolution: resolved by sweep bundle dw-partner-mood-refresh-test-flake
resolution-undo: 4e6874687b678d5b27c3d7d79dc252b4e1195449554a010f7c0cbdc6540fa67a 2026-11-02 7374617475733a206f70656e
origin: spec-deferred 5bd4d01176e8
source_spec: `plan-dw-sign-out-clears-notifications.md`
severity: low
archived: 2026-11-26

### DW-410: The pinned esm.sh supabase-js 2.118.0 bundle still floats one transitive dependency: storage-js 2.118.0 imports iceberg-js through the range ^0.8.1.

status: done 2026-11-02
resolution: resolved by sweep bundle dw-edge-pin-iceberg-js
resolution-undo: 3e3cad4e23563016d63b082448d5ee7a9cc230415fc6fd9d1dcd33e84bbd304e 2026-11-02 7374617475733a206f70656e
origin: spec-deferred 3f3158bf60a9
source_spec: `plan-dw-pin-edge-supabase-js.md`
severity: medium
archived: 2026-11-26

### DW-411: After a stale-session boot the Mood screen never mounts the partner card, so a later renewal cannot bring it back until the screen is re-entered; the usePartnerMood realtime-lost error is therefore

status: done 2026-11-02
resolution: resolved by sweep bundle dw-mood-partner-lookup-on-renewal
resolution-undo: 1fef8da71dc9785856aad71f8c8803d5481f487b98c3027a7d1736d3769aa159 2026-11-02 7374617475733a206f70656e
origin: spec-deferred 22a6050e1943
source_spec: `plan-dw-realtime-recovery-after-renewal.md`
severity: low
archived: 2026-11-26

### DW-412: A register_push_device call that lands between unregister_all_push_devices() and the global sign-out still has a live session, so the session check accepts it and its push_devices row outlives "Sign

status: done 2026-11-02
origin: spec-deferred 716063194f07
source_spec: `plan-dw-push-register-session-check.md`
severity: medium
archived: 2026-11-26

### DW-413: On an account switch without a sign-out, a love-note push sent to the outgoing account between the Notification Center clear and the incoming account's `register_push_device` still lands, so it stays

status: done 2026-11-02
origin: spec-deferred 3168721c2825
source_spec: `plan-dw-account-switch-clears-delivered.md`
severity: low
archived: 2026-11-26

### DW-414: sim center's one-screen check counts every app's notifications, so another app's pile fails a read and the message blames the app read.

status: done 2026-11-02
origin: raised 2026-11-02 by the DW-407 simulator check (owner-run session)
severity: low
archived: 2026-11-26

### DW-415: sim signout fails whenever the shell shows its welcome screen.

status: done 2026-11-02
origin: raised 2026-11-02 by the DW-407 simulator check (owner-run session)
severity: low
archived: 2026-11-26

### DW-416: Remove the push sent to a partner when a date is added or changed.

status: done 2026-11-04
origin: owner decision 2026-11-02 during the Settings rework UX run (_bmad-output/initiative-my-love/ux-settings-page/.memlog.md, override entry)
severity: medium
archived: 2026-11-26

### DW-417: `npm run test:ci-local` skips the send-push Edge Function tests that CI runs.

status: done 2026-11-04
origin: bmad-project-context refresh, 2026-11-02
severity: low
archived: 2026-11-26

### DW-418: Enforce the eslint-disable reason rule with a lint rule.

status: done 2026-11-04
origin: bmad-project-context refresh, 2026-11-02
severity: low
archived: 2026-11-26

### DW-419: The Settings page stack's column-dock form has no end-to-end check.

status: done 2026-11-04
origin: story 5.1 review (epic-settings-rework), 2026-11-02
severity: low
archived: 2026-11-26

### DW-420: No test pins that sign-out keeps the device's photo-download choice.

status: done 2026-11-03
origin: story 5.1 review (epic-settings-rework), 2026-11-02
severity: low
archived: 2026-11-26

### DW-421: The Settings page stack's column-dock form has no end-to-end check (ledger DW-419).

status: done 2026-11-03
origin: spec-deferred b9cb78c93e32
source_spec: `tickets/epic-settings-rework/tickets/story-settings-opens-as-a-stack-of-pages-with-the-new-top-page-plan.md`
severity: low
archived: 2026-11-26

### DW-422: No test pins that sign-out keeps the device's photo-download choice (ledger DW-420).

status: done 2026-11-03
origin: spec-deferred ab598e369099
source_spec: `tickets/epic-settings-rework/tickets/story-settings-opens-as-a-stack-of-pages-with-the-new-top-page-plan.md`
severity: low
archived: 2026-11-26

### DW-423: Nothing ties a subpage row's visibility to its page's `available`, and the AGENTS.md subpage rule does not say to gate the row.

status: done 2026-11-03
origin: spec-deferred 445948d64bee
source_spec: `tickets/epic-settings-rework/tickets/story-settings-opens-as-a-stack-of-pages-with-the-new-top-page-plan.md`
severity: low
archived: 2026-11-26

### DW-424: After a live update, the native edge swipe on the first page may reload the app instead of doing nothing.

status: done 2026-11-03
origin: investigation (spike 5.2, 2026-11-02)
source_spec: `tickets/epic-settings-rework/tickets/spike-find-how-the-edge-swipe-returns-one-level-in-the-shell-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-425: Three native edge-swipe cases no device has checked: the first entry, the column on the left edge, and Home's message card.

status: done 2026-11-04
origin: review (spike 5.2, 2026-11-02)
source_spec: `tickets/epic-settings-rework/tickets/spike-find-how-the-edge-swipe-returns-one-level-in-the-shell-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-426: The anniversaries mirror still sits inside the persisted `settings` object that `settingsSlice` owns, though `datesSlice` now writes it.

status: done 2026-11-04
origin: spec-deferred (story 5.3, 2026-11-03)
source_spec: `tickets/epic-settings-rework/tickets/story-settings-state-splits-into-dates-profile-and-notifications-s-plan.md`
severity: low
archived: 2026-11-26

### DW-427: `DisplayNameSetup`'s `edit` mode, `onCancel` and `initialName` are unused, and its name rules duplicate `profileService.saveDisplayName`.

status: done 2026-11-03
origin: spec-deferred (story 5.7, 2026-11-03)
source_spec: `tickets/epic-settings-rework/tickets/story-profile-edits-name-and-birthday-on-one-field-pages-plan.md`
severity: low
archived: 2026-11-26

### DW-428: `PartnerMoodView` shows the Connect UI for one render before `loadPartner` raises `isLoadingPartner`, because it cannot tell "unanswered" from "unlinked".

status: done 2026-11-03
origin: spec-deferred (story 5.8, 2026-11-03)
source_spec: `tickets/epic-settings-rework/tickets/story-partner-page-shows-who-you-are-linked-to-plan.md`
severity: low
archived: 2026-11-26

### DW-429: `partnerService.getPartner` still selects `users.updated_at`, now unused.

status: done 2026-11-04
resolution: resolved by sweep bundle dw-partner-lookup-drop-updated-at
resolution-undo: 8308f83db6e5b35a306d1b0a75cb3a3ed5018f44d31442e24e30013160d3ab0d 2026-11-04 7374617475733a206f70656e
origin: spec-deferred (story 5.8, 2026-11-03)
source_spec: `tickets/epic-settings-rework/tickets/story-partner-page-shows-who-you-are-linked-to-plan.md`
severity: low
archived: 2026-11-26

### DW-430: An event's Icon row shows a text value and its Icon page uses check rows, where DESIGN.md asks for the glyph and the Form page's three-tile picker.

status: done 2026-11-03
origin: story 5.11 build (epic-settings-rework), 2026-11-03
severity: low
archived: 2026-11-26

### DW-431: An event's Icon row shows a text value and its Icon page uses check rows, where DESIGN.md asks for the glyph and the Form page's three-tile picker (ledger DW-430).

status: done 2026-11-03
origin: spec-deferred 6be699f2d039
source_spec: `tickets/epic-settings-rework/tickets/story-every-event-has-its-own-page-plan.md`
severity: low
archived: 2026-11-26

### DW-432: No E2E axe coverage of the new Settings pages since `events-accessibility` was deleted.

status: done 2026-11-04
origin: story 5.13 build (epic-settings-rework), 2026-11-03
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
archived: 2026-11-26

### DW-433: `reminderDateEntries` has no production caller now that `CountdownMarks` is gone.

status: done 2026-11-03
origin: story 5.13 build (epic-settings-rework), 2026-11-03
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
archived: 2026-11-26

### DW-434: Returning to the Dates list reloads its first window, so rows reached through `Load more`, or a date just added beyond that window, drop out of the list.

status: done 2026-11-03
origin: story 5.13 build (epic-settings-rework), 2026-11-03
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
archived: 2026-11-26

### DW-435: A date page or New event opened from Home neither slides in nor starts at the top, because the tap mounts the Settings stack fresh.

status: done 2026-11-03
origin: story 5.14 build (epic-settings-rework), 2026-11-03
source_spec: `tickets/epic-settings-rework/tickets/story-home-s-date-cards-and-add-button-open-the-date-pages-plan.md`
severity: low
archived: 2026-11-26

### DW-436: A date page or New event opened from Home neither slides in nor starts at the top, because the tap mounts the Settings stack fresh (DW-435).

status: done 2026-11-03
origin: spec-deferred 70fea21d81f5
source_spec: `tickets/epic-settings-rework/tickets/story-home-s-date-cards-and-add-button-open-the-date-pages-plan.md`
severity: low
archived: 2026-11-26

### DW-437: DW-425 still names story 15 as the one that checks its three cases by hand on the Duo, and it does not hold this story's simulator results; the ledger reserves that entry's text for the orchestrator.

status: done 2026-11-04
origin: spec-deferred f577620c7c17
source_spec: `tickets/epic-settings-rework/tickets/story-the-edge-swipe-returns-one-level-in-the-shell-plan.md`
severity: low
archived: 2026-11-26

### DW-438: The AGENTS.md Settings subpage rule names `subpageAvailable(path)` for any parent page's row, but the helper is local to `Settings.tsx`, and it overclaims that the row and the page "cannot disagree".

status: done 2026-11-04
origin: spec-deferred (story 5.16 review, 2026-11-03)
source_spec: `tickets/epic-settings-rework/tickets/story-refactor-sweep-plan.md`
severity: low
archived: 2026-11-26

### DW-439: The AGENTS.md Settings subpage rule names `subpageAvailable(path)` for any parent page's row, but the helper is local to `Settings.tsx`, and it overclaims that the row and the page "cannot disagree"

status: done 2026-11-04
origin: spec-deferred d7c5c24911d5
source_spec: `tickets/epic-settings-rework/tickets/story-refactor-sweep-plan.md`
severity: low
archived: 2026-11-26

### DW-440: A refresh while the Dates list shows, or a return after a refresh was skipped, replaces it with the server's first window, so rows reached through `Load more` drop out until it is tapped again.

status: done 2026-11-04
resolution: resolved by sweep bundle dw-events-paging-keeps-loaded-rows
resolution-undo: e37c31e4934a00a75715488978216525ae72a53a2c0007265b77f8a977cd922a 2026-11-04 7374617475733a206f70656e
origin: settings follow-up fixes on PR #449 (epic-settings-rework), 2026-11-03
source_spec: `tickets/epic-settings-rework/tickets/story-new-events-and-anniversaries-are-added-from-the-dates-list-plan.md`
severity: low
archived: 2026-11-26

### DW-441: The dock's walk back to Home has no way out if the browser never reports the back, which can leave every dock tap doing nothing.

status: done 2026-11-04
resolution: resolved by sweep bundle dw-dock-walk-recovery
resolution-undo: 0f35935022d8844b5fb144652561e964626cfcfa86b6a96dda3ba9a24ffcc438 2026-11-04 7374617475733a206f70656e
origin: epic-settings-rework retrospective (diff review, findings V1 and V2), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: medium
archived: 2026-11-26

### DW-442: The backlog live-update prompt story still has `hitl: true` and hands its check to a person on the owner's iPhone, though the simulator can run it.

status: done 2026-11-04
origin: epic-settings-rework retrospective (P1), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: medium
archived: 2026-11-26

### DW-443: The simulator driver tells the reader to run `sudo /bin/date`, which moves the Mac's clock.

status: done 2026-11-04
origin: epic-settings-rework retrospective (diff review, finding V3), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: high
archived: 2026-11-26

### DW-444: A failed Linked since read fails the whole partner lookup.

status: done 2026-11-04
origin: epic-settings-rework retrospective (diff review, finding V4), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-445: Reloading the page of an event beyond the first loaded window sends the reader to the Dates list as if the event were deleted.

status: done 2026-11-04
resolution: resolved by sweep bundle dw-events-paging-keeps-loaded-rows
resolution-undo: e37c31e4934a00a75715488978216525ae72a53a2c0007265b77f8a977cd922a 2026-11-04 7374617475733a206f70656e
origin: epic-settings-rework retrospective (diff review, finding V5), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-446: No check has scheduled a reminder through a date page's Remind me switch.

status: done 2026-11-04
origin: epic-settings-rework retrospective (S3), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-447: The Settings rework solved the same problems several ways across its pages and test files.

status: done 2026-11-04
origin: epic-settings-rework retrospective (duplication map and test kits), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-448: Only the Settings stack has ever been checked in the Duo's column form; every other view is unchecked.

status: done 2026-11-04
origin: epic-settings-rework retrospective (P5, S4), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: medium
archived: 2026-11-26

### DW-449: The simulator driver checks none of its prerequisites up front.

status: done 2026-11-04
origin: epic-settings-rework retrospective (P6), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-450: The simulator driver cannot hold a back swipe halfway, so it cannot see the picture that slides in.

status: done 2026-11-04
origin: epic-settings-rework retrospective (P3), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-451: The Settings Touch Floor and design-token measurement of 2026-11-04 was done once by hand and kept as no test.

status: done 2026-11-04
origin: epic-settings-rework retrospective (P2), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-452: A unit test still asserts a bare `console.error` call.

status: done 2026-11-04
origin: epic-settings-rework retrospective (Date Reminders follow-through, item 6), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-453: The Settings rework has three confirmation dialogs and two copies of the date delete flow.

status: done 2026-11-04
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-454: The Settings pages copy the Error box, the field constants, the display-name rule and the online check.

status: done 2026-11-04
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-455: The Settings test files copy shared helpers instead of importing them.

status: done 2026-11-04
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-456: The birthday and Linked since dates do not use the mock's format.

status: done 2026-11-04
origin: triage split of DW-447 (epic-settings-rework retrospective), 2026-11-04
source_spec: `tickets/epic-settings-rework/epic-settings-rework-retrospective.md`
severity: low
archived: 2026-11-26

### DW-457: The love-note picture viewer's Close button probably sits under the side column on the Duo.

status: done 2026-11-04
origin: triage of epic-settings-rework deferred work (DW-448 code read), 2026-11-04
severity: medium
archived: 2026-11-26

### DW-458: The partner-mood.spec.ts comment on loadPartner's reads is stale beyond the column this change fixed.

status: done 2026-11-04
origin: spec-deferred 4c682ad027bb
source_spec: `plan-dw-partner-lookup-drop-updated-at.md`
severity: low
archived: 2026-11-26

### DW-459: Fourteen unit test files outside Settings still define their own `setOnline`.

status: done 2026-11-04
origin: DW-455 fix (chore/resolve-open-dw), 2026-11-04
severity: low
archived: 2026-11-26

### DW-460: The Edge Functions, the site build and the admin scripts sign in with the legacy keys Supabase is retiring.

status: done 2026-11-05
origin: bmad-architecture review of the Daily Question spine (currency lens), 2026-11-05
source_spec: `architecture-daily-question/architecture-daily-question.md` (Deferred)
severity: medium
archived: 2026-11-26

### DW-461: E2E workers will share one coach pool, which clearPairDays cannot clear and NO ACTION keeps from being deleted while any day uses a row.

status: done 2026-11-05
origin: spec-deferred 0cf81e0eb41d
source_spec: `tickets/epic-daily-question/tickets/story-the-server-assigns-today-s-question-and-releases-a-pick-s-ch-plan.md`
severity: medium
archived: 2026-11-26

### DW-462: AGENTS.md says useAppStore.ts composes 14 slices; with dailyQuestionSlice it composes 15.

status: done 2026-11-06
origin: spec-deferred a1bf1d8a5ceb
source_spec: `tickets/epic-daily-question/tickets/story-both-partners-pick-today-s-question-and-see-the-reveal-plan.md`
severity: low
archived: 2026-11-26

### DW-463: origin/main and this epic each hold a migration at version 20261105010000, so once both reach main the hosted deploy skips one of them.

status: done 2026-11-06
origin: spec-deferred f2b78a48ca13
source_spec: `tickets/epic-daily-question/tickets/story-each-partner-s-day-runs-on-their-own-clock-plan.md`
severity: high
archived: 2026-11-26

### DW-464: The partner-connect poke test failed once while the realtime-recovery spec ran beside it.

status: done 2026-11-06
origin: spec-deferred d403f1340407
source_spec: `tickets/epic-daily-question/tickets/story-the-partner-s-pick-shows-without-a-reload-plan.md`
severity: medium (unverified)
archived: 2026-11-26

### DW-465: The partner-connect poke test failed once while the realtime-recovery spec ran beside it (ledger DW-464).

status: done 2026-11-06
origin: spec-deferred 1e1c7fb40342
source_spec: `tickets/epic-daily-question/tickets/story-the-partner-s-pick-shows-without-a-reload-plan.md`
severity: medium
archived: 2026-11-26

### DW-466: 24 existing test-file violations of TEA's write-time hook rules.

status: done 2026-11-06
origin: installing TEA's write-time enforcement hook (`.claude/hooks/tea-enforce.cjs`, TEA 4.0.0), 2026-11-06
severity: low
archived: 2026-11-26

### DW-480: The date-copy refresh tests still hard-wait 20 ms through `settleMs`, which the H1 regex cannot see.

status: done 2026-11-06
origin: DW-466 fix (fix/dw-466-tea-hook-findings), 2026-11-06
severity: low
archived: 2026-11-26

### DW-481: AGENTS.md does not describe the daily question's offline model: the data-model paragraph and the "new per-account offline data is a localCopy kind" rule both omit the pick-queue.

status: done 2026-11-06
origin: spec-deferred 9079f1c0545c
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
archived: 2026-11-26

### DW-482: A pick the server refuses shows a technical message, such as "[DailyQuestionApi.submitDailyPick] Database error: …".

status: done 2026-11-06
origin: story 6.10 refactor sweep, from the residual risks of stories 6.2 and 6.7, 2026-11-06
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
archived: 2026-11-26

### DW-483: A refused queued pick for a day no longer on screen is shown nowhere, and refused rows are never removed from the device.

status: done 2026-11-26
origin: story 6.10 refactor sweep, from story 6.7's residual risks, 2026-11-06
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
archived: 2026-11-28

### DW-484: An online pick whose request fails in transit shows a send error instead of being queued, even when the server committed it.
origin: story 6.10 refactor sweep, from the residual risks of stories 6.7 and 6.12, 2026-11-06
location: src/stores/slices/dailyDaySlice.ts:728-736 (`submitDailyPick`, the online branch, rethrows every online failure); src/components/DailyQuestion/DailyQuestion.tsx:343-361 (`DayCard` send)
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
reason: Send my pick queues only when `isOnline()` is false before the request. When the connection drops during the request, or the server commits the pick but answers after the 30 s `requestTimeout`, the action throws and Daily shows a send error; the pick is not queued. In the committed case the screen keeps offering the pick until the next read (a reload, the next open, or a partner's `daily_pick`), and a second Send returns the stored pick. Queuing on a transport failure would close both, since the RPC is idempotent. 2026-11-26 triage: the code moved to `dailyDaySlice.ts` (bf6a8a2d). Besides the reads named above, the app returning to the front and the 20:00:05 re-read (`useDailyDayRereads`, 54d788c9) also re-read, and the error shown is the technical transport text ("[DailyQuestionApi.submitDailyPick] Network error: …", `accountDataError.ts:106-123`). Waits for story 11.1 (criterion 3, the nudge prompt for an answer sent from the queue): landing first would lose the after-pick nudge offer for a timed-out pick, because a drained pick raises none today. Then a bundle (pick-unknown-send-queued) queues a pick whose request fails with `AccountDataError` code `transport`, with its original `pickedAt` and zone, and starts the drain; `invalid-response` stays an error. 2026-11-28 triage: story 11.1 has landed, so the wait is over: a pick confirmed by the drain raises the nudge prompt (`dailyQueuedPickSent`, dailyDaySlice.ts:521; DailyQuestion.tsx:623-628), and the 20:00:05 re-read named above was removed (6bb34b7c).
status: done 2026-11-28
resolution: an online pick whose request fails with a `transport` AccountDataError is queued with its own `picked_at` and zone and the drain starts (`invalid-response` still throws); proved by `dailyQuestionSlice.submit.test.ts` > "a request that fails in transit" (queues the pick with the instant and zone it was made in, shows it waiting and sends it from the queue; still throws an answer that did not parse; keeps the pick for its account but starts no drain when another account signed in meanwhile). Six older tests that used a transport failure as their failing case now use invalid-response or refused and keep their other assertions.

### DW-485: A queued pick waits for the next `online` event or start when another tab held the queue lock and closed before its pass finished.

status: done 2026-11-26
origin: story 6.10 refactor sweep, from story 6.7's residual risks, 2026-11-06
source_spec: `tickets/epic-daily-question/tickets/story-a-pick-made-offline-is-sent-when-the-connection-returns-plan.md`
severity: low
archived: 2026-11-28

### DW-486: A `daily_pick` broadcast that lands while the channel re-joins and re-reads the partner is dropped, so the partner's pick shows only on the next open.

status: done 2026-11-26
origin: story 6.10 refactor sweep, from story 6.6's review (rejected as low, kept as a residual risk), 2026-11-06
source_spec: `tickets/epic-daily-question/tickets/story-the-partner-s-pick-shows-without-a-reload-plan.md`
severity: low
archived: 2026-11-28

### DW-487: A failed IndexedDB read during a Daily copy merge rewrites the copy with only the new day.

status: done 2026-11-25
origin: story 6.10 refactor sweep, from story 6.5's review (rejected as low, kept as a residual risk), 2026-11-06
source_spec: `tickets/epic-daily-question/tickets/story-daily-shows-its-saved-day-offline-and-invites-an-unlinked-ac-plan.md`
severity: low
archived: 2026-11-26

### DW-488: The live check reads both pages after a reload, so a production break in the partner-has-picked update without a reload (R2) still ships unseen.
origin: spec-deferred b8c1506b047a
location: tests/live/daily-question-live.spec.ts:452-457 (B's reload before its pick), :473-478 (A's reload after B's pick)
source_spec: `tickets/epic-daily-question/tickets/story-after-every-deploy-a-test-checks-daily-on-the-real-website-plan.md`
severity: medium
reason: Before this change nothing checked Daily on the live site; this change adds the hidden-pick and reveal checks but each page reads its state after `pageB.reload()` / `pageA.reload()` (tests/live/daily-question-live.spec.ts), so a hosted Realtime or broadcast-authorization break is not caught. tests/e2e/daily/daily-question-live-pick.spec.ts checks the no-reload update locally only. A no-reload step needs the channel-joined wait that spec uses (the `SUBSCRIBED` log), which is more than a trivial addition. 2026-11-26 triage: the `SUBSCRIBED` log the local spec waits on is `logger.debug`, which prints only in DEV (`src/utils/logger.ts:6-8`), so it never prints on the live site; the live check needs a join signal a production build gives, such as the Realtime join reply on `mood-updates:<uid>` with the listener attached before navigation. `tests/**` does not trigger `deploy.yml` (`deploy.yml:14-15`), so the proof on production is the next deploy that is not test-only. Waits for story 11.1, whose criterion 20 rewrites the live check's nudge step (:384-414) to nudge from the prompt and then from the waiting card's button; then it is its own bundle. 2026-11-28 triage: story 11.1 has landed (6bb34b7c), so the wait on it is over; the reloads moved to :452-457 and :473-478.
status: done 2026-11-28
decision: 2026-11-28 fix-now — add a no-reload step to the live check: page A waits for its Realtime join, B picks, A shows the reveal without a reload; reload checks kept
resolution: tests/live/daily-question-live.spec.ts now has a no-reload step: before A's last reload it watches A's Realtime socket for the server's ok to the join of `mood-updates:<A's id>` (a production build gives this; the `SUBSCRIBED` log is DEV-only), waits for the join's `get_daily_day` read to settle, and after B's pick asserts A shows the reveal (mine, partner, "Different picks") from one `get_daily_day_by_id` answered 200 with no `get_daily_day` read started; the reload checks that followed are kept unchanged. Proven on the next non-test-only deploy (`tests/**` does not trigger deploy.yml).

### DW-489: Through the mise shims, a local Playwright run aimed at any stack but the default one reaches the default (shared) stack anyway, so a local run of the live spec on an isolated stack signs the bots up

status: done 2026-11-06
origin: spec-deferred 6aa6294b27c9
source_spec: `tickets/epic-daily-question/tickets/story-after-every-deploy-a-test-checks-daily-on-the-real-website-plan.md`
severity: medium
archived: 2026-11-26

### DW-490: An open Daily keeps showing the invitation to link after the partner accepts, until Daily is left and reopened.

status: done 2026-11-06
origin: epic 6 retrospective (Diff-scope review, R1), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-26

### DW-491: The write sheet opens after a failed or offline read, though it is meant to wait for the server's answer.

status: done 2026-11-26
origin: epic 6 retrospective (Diff-scope review, R2), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-28

### DW-492: Daily's saved copy can show an old pairing's day for today after a relink or `reset_bot_daily_days`.

status: done 2026-11-07
origin: epic 6 retrospective (Diff-scope review, R3), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-26

### DW-493: A queued pick confirmed during a same-account re-login is never announced, so the partner sees it only when their Daily next reads the day (an open, a return to the app or a later re-read).

status: done 2026-11-26
origin: epic 6 retrospective (Diff-scope review, R4), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-28

### DW-494: "{partner} gets it tomorrow" on the write sheet is false when partners are on different clocks and one is already past midnight.

status: done 2026-11-06
origin: epic 6 retrospective (Diff-scope review, R5), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-26

### DW-495: Opening Daily reads the day up to four times, and each linked read takes the pair's advisory lock and every read writes `user_time_zones`.

status: done 2026-11-26
origin: epic 6 retrospective (Diff-scope review, R6), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-28

### DW-496: The day-changed notice can stay above a day that needs no pick.

status: done 2026-11-26
origin: epic 6 retrospective (Diff-scope review, R8), 2026-11-06
source_spec: `tickets/epic-daily-question/epic-daily-question-retrospective.md`
severity: low
archived: 2026-11-28

### DW-497: The hosted database has never been compared with the migrations as a whole, so objects no migration created can still be there.
origin: owner request during loop run 20261105-224246-5db5 (story 6.11's live check), 2026-11-07
location: the hosted Supabase project; supabase/migrations/
source_spec: none
severity: low
reason: AGENTS.md records that the hosted database carries objects no migration created (tables and a function removed at e5f1ab6d, two photos policies at 8f9d35d4), and each was found only when a migration touched that table. Nothing compares the whole hosted schema with what the migrations build, so a leftover policy, grant or function elsewhere is found only by chance. A one-off, read-only comparison (`supabase db diff --linked`, or the hosted catalog read table by table) would list every difference; each leftover is then dropped by a migration with `drop … if exists` after the owner approves it. The post-deploy live check (story 6.11) covers Daily's gate only, not drift elsewhere. 2026-11-26 triage: `supabase db diff --linked` is not a read-only comparison: the pinned CLI 2.122.0's help says it may need `database_write`, and it builds a shadow database in local Docker (what it writes is UNVERIFIED). Read the hosted catalog with `supabase db query --linked` instead, under an access token scoped to `database_read` only, table by table, and run the same queries on the local stack.
status: done 2026-11-28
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
decision: 2026-11-26 line-after-send — after Send, when the answer's `write.target_day` differs from the date the sheet named, Daily shows one line naming the real day ("{partner} gets it on Sunday."); no migration and no extra request. Built after story 11.1, beside the nudge prompt that follows the sheet (criterion 2).
resolution: after a write sheet's send in this mount, when the shown day's `write.target_day` is not the date the sheet named as Send was tapped, Daily shows one line (inside the nudge prompt while it is open, otherwise at the top of the page; see the review follow-up), "{partner} gets it on Saturday." (`data-testid="daily-write-day"`, `role="status"`), whether or not the nudge prompt follows; no migration, no extra request. The sheet reports the named date through a new `onSent` prop; the weekday helpers moved to `src/components/DailyQuestion/writeDay.ts`. Proven by `DailyQuestion.afterPick.test.tsx` > "the date the question is asked moved while the sheet was open (DW-498)" (8 cases: Friday to Saturday, Saturday to Sunday, the unmoved cases with no line, the line with no prompt when the partner had answered, the line gone on the next day, no line for a move without a send in this mount); 4 of them failed before the fix. It is rendered through a small `WriteDayLine` component because computing it in the `DailyQuestion` body made the React Compiler lint (`react-hooks/preserve-manual-memoization`) reject two existing `useCallback`s.

### DW-499: The live Daily check once stalled on the writer's reload: the page sent no day read and missed the partner's pick broadcast.

status: done 2026-11-26
origin: deploy run 42340556736 (merge of PR #486), Live Daily Check, attempt 1, 2026-11-06; attempt 2 passed unchanged
source_spec: `tickets/epic-daily-question/tickets/story-after-every-deploy-a-test-checks-daily-on-the-real-website-plan.md`
severity: low
archived: 2026-11-26

### DW-500: A linked Partner page shows only the partner's name, with no card, loading block or error, when the slice holds an `unlinked` streak answer (or null with nothing loading) while a partner is shown.

status: done 2026-11-26
origin: spec-deferred df427a169e35
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
archived: 2026-11-28

### DW-501: The Connect screen's typed email, shown search answer and error line are lost whenever `loadPartner` runs while the account is unlinked.

status: done 2026-11-26
origin: spec-deferred 22a75e44ce54
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
archived: 2026-11-28

### DW-502: The streak error card offers no Retry, so an online transient failure with nothing shown stays until Realtime re-joins or the page is reopened.

status: done 2026-11-26
origin: spec-deferred 22cfebd7aa4f
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
archived: 2026-11-28

### DW-503: The interactions local-copy refresher still reads interactions on every signed-in start although no routed screen shows them, and the deleted interaction E2E specs leave that code without browser coverage until epic 10 deletes it.
origin: spec-deferred c9adea711391
location: src/stores/slices/interactionsSlice.ts:235
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
reason: interactionsSlice.ts:235 `registerLocalCopy(INTERACTIONS_COPY_KIND, ...)` still runs; tests/e2e/partner/interaction-record-ownership.spec.ts and tests/e2e/offline/interactions-offline-copy.spec.ts were deleted with the Poke/Kiss/Fart tiles (the API-level tests/api/interaction-record-ownership.spec.ts stays). The intent keeps the code for epic 10, so removing the refresher is out of this story. 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is restored. The removal is carried only by epic 10's Description ("each device's mood and interaction copies") and Done when ("A device upgraded from the old build keeps no mood or interaction copy"), which name no DW id; the epic 10 story that deletes the refresher names DW-503 in its verify and declares it in its plan's `closes_deferred`. Not loop work before then: story 7.2 left the interaction code to epic 10.
status: open
decision: 2026-11-26 epic-10 — the PO adds DW-503 to epic 10's Notes; it closes with the epic 10 story that deletes the interactions refresher.

### DW-504: After a relink to a new partner within one session, the previous couple's streak can show under the new partner's name until the new read lands, or for good if it fails.

status: done 2026-11-07
origin: spec-deferred 6244cfdb5f44
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
archived: 2026-11-26

### DW-505: When `subscribePartnerEvents` rejects, usePartnerStreakListener logs and holds nothing, with no retry, so the Partner page gets no live re-reads until it is reopened, the device reconnects or the session changes.

status: done 2026-11-26
origin: spec-deferred 7a52e464bc0a
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
archived: 2026-11-28

### DW-506: The week strip's "Today" sits on the server's date for the viewer's stored zone, which can be a day off from the device while travelling until a Daily fetch records the new zone.

status: done 2026-11-26
origin: spec-deferred 0339fde9918d
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-shows-the-couple-s-streak-in-place-of-the-p-plan.md`
severity: low
archived: 2026-11-26

### DW-507: The offline-pick E2E cannot tell the drain's own streak re-read from the refresher's or the Realtime re-join's.

status: done 2026-11-26
origin: spec-deferred 484f89571f2f
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-daily-shows-the-streak-the-week-and-a-missed-day-plan.md`
severity: low
archived: 2026-11-26

### DW-508: The waiting sentence reads "when Your partner answers too." with a capital Y mid-sentence when the partner's name is missing.

status: done 2026-11-07
origin: spec-deferred 254a73a92d5c
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-daily-shows-the-streak-the-week-and-a-missed-day-plan.md`
severity: low
archived: 2026-11-26

### DW-509: A failed IndexedDB read of daily-celebrated is taken as "nothing stored", so the claim re-seeds over a good stored value.

status: done 2026-11-25
origin: spec-deferred 2354bd4b96ec
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-streak-s-1-plays-once-for-each-new-day-plan.md`
severity: low
archived: 2026-11-26

### DW-510: After an in-session unlink and relink to a different partner, the Partner page shows the previous pair's past questions under the new partner's name until the new history read lands, or indefinitely

status: done 2026-11-07
origin: spec-deferred 744eb5a8fd58
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-partner-page-lists-past-questions-marked-same-or-differe-plan.md`
severity: low
archived: 2026-11-26

### DW-511: After an in-session relink to a different partner whose first history page is full, the history merge keeps the previous pair's older rows below it and shows them under the new partner's name.

status: done 2026-11-07
origin: spec-deferred 0672eff09fcf
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-see-all-opens-every-past-question-with-the-running-count-plan.md`
severity: low
archived: 2026-11-26

### DW-512: `daily-question-partner-linked.spec.ts` once failed in a full E2E run because a `get_daily_day` read was still in flight 15 s after A's channel joined.

status: done 2026-11-26
origin: spec-deferred refactor-sweep-7-10
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-refactor-sweep-plan.md`
severity: low
archived: 2026-11-26

### DW-513: After a server-side relink to a different partner, the +1 and milestone stay silent and Daily keeps the old pair's day.

status: done 2026-11-26
origin: epic 7 retrospective (D1 and D2), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-514: See all shows only its title when there is no past question, and offers no Retry when its first read fails online.

status: done 2026-11-26
origin: epic 7 retrospective (D5 and what is left of D4), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-515: The cold banner says "Yesterday was missed" when the missed day can be the day before yesterday.

status: done 2026-11-26
origin: epic 7 retrospective (D6), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-516: A failed partner lookup saves a day, a history page or the streak with no partner tag.

status: done 2026-11-26
origin: epic 7 retrospective (D7), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-517: The partner tag is asserted with a known partner on two of Daily's merge callers, and Daily's component fixtures use a partner state the app never reaches.

status: done 2026-11-26
origin: epic 7 retrospective (D9 and D10), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-518: `get_couple_streak` is read from many places at once, and each read walks the pair's whole history.

status: done 2026-11-26
origin: epic 7 retrospective (D11), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-519: A second celebration claim in one Daily mount can replace the overlay that is playing. PLAUSIBLE, not reproduced.

status: done 2026-11-26
origin: epic 7 retrospective (D12), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/epic-streak-and-partner-page-retrospective.md`
severity: low
archived: 2026-11-28

### DW-520: A sign-out between the last session check and the IndexedDB put can recreate the outgoing account's saved copy. UNVERIFIED as reachable.

status: done 2026-11-26
origin: epic 7 retrospective (P1, story 7.3's residual risk), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-streak-shows-offline-from-its-saved-copy-plan.md`
severity: low
archived: 2026-11-26

### DW-521: Offline, a short-lived Daily mount can claim the +1 and unmount before playing it. UNVERIFIED.

status: done 2026-11-26
origin: epic 7 retrospective (P1, story 7.5's residual risk), 2026-11-07; re-checked on main 8696807a, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-the-streak-s-1-plays-once-for-each-new-day-plan.md`
severity: low
archived: 2026-11-28

### DW-522: Offline, Past questions can show fewer days than the count above them.

status: done 2026-11-26
origin: epic 7 closure check, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-past-questions-show-offline-plan.md`
severity: low
archived: 2026-11-28

### DW-523: A milestone screen is lost for good on a device when its +1 is cut short.

status: done 2026-11-25
origin: epic 7 closure check, 2026-11-25
source_spec: `tickets/epic-streak-and-partner-page/tickets/story-every-25-days-the-milestone-screen-shows-its-badge-plan.md`
severity: medium
archived: 2026-11-26

### DW-524: `new-date-forms.spec.ts`'s add-an-anniversary test failed two weekly burn-ins while loading the partner's Dates list.

status: done 2026-11-26
origin: epic 7 closure check, from the scheduled Tests runs, 2026-11-25; not this epic's work
severity: low
archived: 2026-11-28

### DW-525: send-push does not check a pick's is_second against the posted kind, so a mis-posted daily_partner_picked or daily_both_answered sends the wrong copy and, because both kinds share the (daily_pick_id,

status: done 2026-11-26
origin: spec-deferred 3f83caf550f5
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-sender-knows-the-five-daily-pushes-plan.md`
severity: low
archived: 2026-11-26

### DW-526: A daily reminder's sender is users.partner_id while its day and streak come from the reminder's couple_days pair, so a re-pairing between enqueue and send would name the new partner on the old pair's day.

status: done 2026-11-26
origin: spec-deferred 184bc275beae
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-sender-knows-the-five-daily-pushes-plan.md`
severity: low
archived: 2026-11-26

### DW-527: tests/api/push-daily-sender.spec.ts fixes "today" and "two days ago" from the host clock when it seeds the pair, while send-push reads the recipient's date from its own now(), so a run that crosses

status: done 2026-11-26
origin: spec-deferred 5c56c69dc1e9
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-sender-knows-the-five-daily-pushes-plan.md`
severity: low
archived: 2026-11-26

### DW-528: The live daily-reminders cron job (every 5 minutes on real time) can act on api-spec accounts during a host-zone 08:00-08:30 or 20:00-20:30 window, so a tick that lands mid-spec makes push-daily-sender.spec.ts's hand-inserted reminder hit the (user_id, local_date, slot) key or adds daily records to push-partner-activity-trigger.spec.ts's by-token count of six.
origin: spec-deferred 2a1496a6b7b2
location: tests/api/push-daily-sender.spec.ts:99-107 (`addReminder`; the colliding call is :119, Bob today); tests/api/push-partner-activity-trigger.spec.ts:375-381 (the by-token count of six); supabase/migrations/20261126000000_daily_reminders_schedule.sql:206-210 (the daily-reminders job); supabase/tests/database/35_push_devices.sql:292, 307, 320, 349, 392, 407, 420, 441, 586, 602, 614, 627, 639 (unscoped queue reads)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-8-am-and-8-pm-pushes-are-scheduled-on-each-person-s-cloc-plan.md`
severity: low
reason: push-daily-sender.spec.ts setUpPair links a throwaway pair both ways, registers devices and seedPairDays writes a host-zone user_time_zones row, so enqueue_daily_reminders(now()) treats it as due; addReminder then asserts a null insert error (tests/api/push-daily-sender.spec.ts addReminder). push-partner-activity-trigger.spec.ts reads push_requests by token and expects toHaveLength(6) while the pool pair (linked, a stored zone from get_daily_day) holds devices. 35_push_devices.sql's unscoped net.http_request_queue counts are exposed the same way to a committed cron insert. Needs a tick inside a window during the few seconds a spec holds that state (about 0.1-0.2% of runs). Real low flake, deferred because developers are unlikely to meet it (review 2026-11-26: blind-hunter, edge-case-hunter, verification-gap). Fix: pause the job around the api leg or clear a cron-made row for (user, today, slot) before the spec inserts. 2026-11-26 triage: the title was cut by the harvest's 200-character clamp and is completed from the plan. The partner-activity and pgTAP sites are local-stack only: in CI no api spec writes a pool account's zone, and the Database Tests stack has no eligible account; CI also retries twice (`playwright.config.ts:102`). Pausing the job conflicts with DAILY-REM-011, which pins it active (`48_daily_reminders.sql:151-161`), and with the shared stack, where a killed run would leave it paused; scoping 35's reads by id prefix would weaken PUSH-DB-065 to 067. Waits for stories 11.1 and 11.2, which remove the nudge slots (11.1) and the morning and `evening_partner` kinds that `addReminder` inserts (11.2); 11.1 keeps the 08:00-08:30 window for held nudges (11.1 criterion 12). Then a bundle (api-specs-clear-of-reminder-ticks) waits clear of each */5 tick inside the host's 08:00-08:30 and 20:00-20:30 windows and excludes `daily_reminders` rows from 35's unscoped reads, keeping every "nothing queued" check as strong as before. 2026-11-28 triage: since story 11.2 (3b2261d0) the 08:00-08:30 tick inserts no reminder and only releases held nudges, so the morning half and the `morning`/`evening_partner` inserts are gone. What remains is the 20:00-20:30 tick inserting Bob's `evening_self` for today before the spec's own insert at :119 (the :191 call is two days ago and :222 is Alice, who has picked); `waitClearOfDailyTurns` waits only 10 s past the 20:00 turn (tests/support/helpers/events.ts:215), not the half hour after it. 35's unscoped reads see a committed cron insert for any eligible account, at any host time.
status: done 2026-11-28
resolution: new `waitClearOfReminderTicks` (tests/support/helpers/events.ts) waits past the daily-reminders job's host-clock ticks at 20:00 to 20:25 that a test's timeout could reach. It runs first in push-daily-sender.spec.ts's reminder test and in push-partner-activity-trigger.spec.ts's added-dates test, at the test start and away from the mood lines. 35_push_devices.sql now locks daily_nudges and daily_reminders (share row exclusive) after `begin`, so a tick that lands mid-file waits until the rollback; every unscoped queue read is unchanged. Proved by events.test.ts `msUntilClearOfReminderTicks` and `waitClearOfReminderTicks` (6 tests, red before the change) and PUSH-DB-122 (red without the lock line). A side check: with the lock held, a second session's write to daily_nudges hit its 1 s lock_timeout, so the job's first write blocks.

### DW-529: For partners on clocks four or more hours apart, the 8 PM evening_partner push can tell the earlier partner to nudge about a date the later partner can no longer pick, because the later partner's date

status: done 2026-11-26
origin: spec-deferred 916c1600ab8a
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-8-am-and-8-pm-pushes-are-scheduled-on-each-person-s-cloc-plan.md`
severity: low
archived: 2026-11-26

### DW-530: push-daily-reminders.spec.ts's guard stops the spec when any other linked account with a push device stores a zone due at its Kathmandu instants, such as a pair a killed run left behind.
origin: spec-deferred 64204ccf98b3
location: tests/support/helpers/daily-clock.ts:48-61 (`otherAccountsDueAt`); tests/api/push-daily-reminders.spec.ts:79-91 (the `dailyrem-` pair), :93-100 (the instants and the guard call); tests/api/push-daily-nudge-held.spec.ts:60-61, :131 (the `dailyheld-` pair and the same guard)
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-8-am-and-8-pm-pushes-are-scheduled-on-each-person-s-cloc-plan.md`
severity: low
reason: Pool accounts store the host zone (tests/support/factories/daily-question.ts seedPairDays; get_daily_day on sign-in). otherAccountsDueAt counts them as due and the spec stops before the rpc, loudly. No owner, partner or CI host is in a half-hour zone today. Real low defect, deferred because developers are unlikely to meet it and the fix (choosing the instants from the stored zones) adds logic (review 2026-11-26: intent-alignment). 2026-11-26 triage: the title was cut by the harvest's 200-character clamp (it ended at "Kathmandu 08:25 and") and is rewritten to the confirmed mechanism. The guard counts any account other than the pair that is linked both ways, holds a push device (:62) and stores a zone due at the instant: a throwaway pair or pool device left by a killed run, or a local-stack account with a device in the host's half-hour zone. Pool accounts hold no device while this spec runs, since only the two trigger specs register them and their cleanup deletes them. Absorbs DW-544 (a `dailyrem-` pair left behind by a killed run is counted by the same guard; excluding the prefix alone fails `expect(morning.data).toBe(2)`, because the rpc would also insert the leftover's rows, so the fix is the zone-chosen instant or an age-gated delete of the spec's own stale `dailyrem-` accounts before seeding). Waits for story 11.2, which rewrites this spec's assertions and its morning instant; then one bundle (reminders-spec-instant-from-zones) picks the pair's zone and instant from the zones the other eligible accounts store, keeping the guard as the final check with a message naming the accounts it counted. 2026-11-28 triage: 9f5eca46 moved `otherAccountsDueAt` into tests/support/helpers/daily-clock.ts; story 11.2 (3b2261d0) dropped the morning guard call, since an 08:25 tick now inserts nothing; story 11.1 (6bb34b7c) added the same guard at 08:25 Kathmandu to push-daily-nudge-held.spec.ts:131, whose `dailyheld-` Kathmandu pair a killed run also leaves behind, and each spec's leftover is due at the other's instant.
status: done 2026-11-28
resolution: new `deleteStaleKathmanduPairs` (tests/support/helpers/daily-clock.ts) deletes `dailyrem-`/`dailyheld-` throwaway accounts older than 10 minutes (`STALE_PAIR_AGE_MINUTES`, measured on the server's `auth.users.created_at`). It runs before push-daily-reminders.spec.ts and push-daily-nudge-held.spec.ts (in `setUpHeldPair`) make their pair. `otherAccountsDueAt` now returns the emails of the accounts it finds, and both guards assert `toEqual([])`, so a failure names them. New test tests/api/push-daily-stale-pairs.spec.ts creates a backdated, linked Kathmandu pair with devices, shows the guard counts it at 20:25, then shows it is deleted while a fresh pair is kept. With the delete disabled, that test fails at the `deleted` assertion after the guard has counted the leftover.

### DW-531: tests/api/push-daily-picks.spec.ts fixes today, yesterday and two days ago from the host clock when it seeds the pair, so a run that crosses host-local midnight between the seed and a pick fails

status: done 2026-11-26
origin: spec-deferred cf4802363580
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-picks-push-the-partner-and-both-answered-plan.md`
severity: low
archived: 2026-11-26

### DW-532: A sender whose clock is past midnight while the recipient's is still on the day can nudge about that day in a fresh slot of the sender's new date, which also spends that date's slot before the new day's question.

status: done 2026-11-26
origin: spec-deferred 900939320814
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-server-takes-a-nudge-and-pushes-it-plan.md`
severity: low
archived: 2026-11-26

### DW-533: record_daily_nudge reads the sender's stored zone twice (user_local_date, then daily_nudge_slot), so a zone written between the two statements gives the row a date from one zone and a slot from the other.

status: done 2026-11-26
origin: spec-deferred 54bfbe5d4e23
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-server-takes-a-nudge-and-pushes-it-plan.md`
severity: low
archived: 2026-11-26

### DW-534: tests/api/push-daily-nudge.spec.ts takes today from the host clock before seeding, so a run that crosses host-local midnight between the seed and the nudge fails spuriously.

status: done 2026-11-26
origin: spec-deferred e25547d0886d
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-server-takes-a-nudge-and-pushes-it-plan.md`
severity: low
archived: 2026-11-26

### DW-535: tests/e2e/daily/daily-question-nudge.spec.ts fails when a run crosses 20:00 or host-local midnight between the nudge and the reload.

status: done 2026-11-26
origin: spec-deferred bdab4a51c247
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
archived: 2026-11-26

### DW-536: The client keeps nudge.spent per (day_id, slot), while the server spends a slot per (sender-local date, slot), so a sender whose date has passed the shown day sees a greyed button the server would still accept.

status: done 2026-11-26
origin: spec-deferred d00b99c79ea2
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
archived: 2026-11-26

### DW-537: After a P0002 refusal (the pair changed) the nudge's re-read of the same day_id fails too, so the stale waiting card keeps an enabled button that fails on every tap.

status: done 2026-11-28
origin: spec-deferred 50678f62b2da
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
archived: 2026-11-28

### DW-538: Daily does not re-read at the sender's local midnight, so a page left open and visible across midnight keeps the old day.
origin: spec-deferred 300c948db47a
location: src/hooks/useDailyDayRereads.ts:17-38
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
reason: useDailyDayRereads arms only 20:00:05 and visibilitychange; Daily had no midnight re-read before this change either (pre-existing). A pick made then is refused day-changed and re-reads, but the nudge button shows the old day's state until a return or reload (review 2026-11-26: blind-hunter). 2026-11-26 triage: what remains once story 11.1 removes the slots and hides an unsent prompt Nudge and waiting-card button at the question's closing instant (criterion 14): the header, question, chip and week stay on the old day, and an open write sheet stays until its send is refused with DQ006. It waits for story 11.1 only because story 11.1 deletes the 20:00 timer in the same hook. Story 11.1 covers the button, so this fix is only the rest of the stale screen (header, question, chip and week, and the open write sheet): a one-entry bundle (daily-midnight-reread) re-reads the day and the streak just after the device's local midnight, re-armed daily and cleared on unmount or a session change, with one more read a few seconds later if the day is still not the device date; once story 11.1 lands the title drops "and its nudge slot".
status: done 2026-11-28
resolution: `useDailyDayRereads` now re-reads the day and the streak at each local 00:00:05, re-armed nightly, cleared on unmount and on a session change; 5 s after that read answers, when the shown day is still not the device's date, it reads both once more, and no more that night; a read that answers after unmount arms nothing. Proven by `src/hooks/__tests__/useDailyDayRereads.test.ts` (12 tests, 8 failed on the old hook). The old "no evening timer" test now checks 19:59 to 00:00:04.999 with no read and exactly one timer, instead of 48 hours with no timer at all, since the midnight timer is the fix (said in the commit). Side effect as triaged: a write sheet left open at midnight closes when the new day loads.
progress: 2026-11-26 epic 8 retrospective (F1e): the partner's midnight is not re-read either, so a page left open across it keeps an enabled Nudge button that DQ009 refuses on every tap. Story 11.1 covers that case: the day's answer gives the instant the question stops taking nudges, the end of that day on the partner's clock, and an unsent button is hidden then with no re-read (criterion 14). The stale day across the sender's own midnight remains.

### DW-539: A nudge request that times out after the server committed it shows "Your nudge could not be sent." although the push went out.

status: done 2026-11-26
origin: spec-deferred 31cd9232798f
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
archived: 2026-11-26

### DW-540: The 20:00 re-read uses the device's clock while the server's slot uses the stored zone, which differ when the same account reads Daily from a second device in another zone.

status: done 2026-11-26
origin: spec-deferred 24a822fb1e50
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-waiting-screen-s-nudge-button-nudges-the-partner-plan.md`
severity: low
archived: 2026-11-26

### DW-541: tests/e2e/daily/daily-question-after-pick-nudge.spec.ts fails when a run crosses 20:00 or host-local midnight between the pick and the reload.

status: done 2026-11-26
origin: spec-deferred 038b11dcab84
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-the-app-offers-a-nudge-right-after-a-pick-plan.md`
severity: low
archived: 2026-11-26

### DW-542: The live check's turn guard reads the host clock, so a local run on a host not on UTC can cross the bots' UTC midnight and, on bot A's writing day, fail on the wrong sheet.

status: done 2026-11-26
origin: spec-deferred 04fbea10cd5f
source_spec: `tickets/epic-daily-pushes-and-nudge/tickets/story-after-every-deploy-the-live-check-also-sends-a-nudge-plan.md`
severity: low
archived: 2026-11-28

### DW-543: send-push judges whether a pick's day is the recipient's current date when it sends, not when the pick was made.

status: done 2026-11-26
origin: epic 8 retrospective, 2026-11-26
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
archived: 2026-11-26

### DW-544: push-daily-reminders.spec.ts's guard counts a throwaway pair left behind by a killed run. PLAUSIBLE, not reproduced.

status: done 2026-11-26
origin: epic 8 retrospective, 2026-11-26
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
archived: 2026-11-26

### DW-545: send-push reads the couple's streak before it checks the recipient's switch.

status: done 2026-11-26
origin: epic 8 retrospective, 2026-11-26
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
archived: 2026-11-26

### DW-546: Three daily push api specs hand-write the couple-day lookup and the linked-pair recipe that shared helpers already give.

status: done 2026-11-26
origin: epic 8 retrospective, 2026-11-26
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
archived: 2026-11-28

### DW-547: A failed nudge (refused or transport) is logged twice.
origin: epic 8 retrospective, 2026-11-26
location: src/api/dailyQuestionApi.ts:339 (`logSupabaseError` on a refusal); src/services/accountDataError.ts:108 (`toAccountDataError` logs a transport failure); src/stores/slices/dailyDaySlice.ts:875, :880 (`sendDailyNudge` logs both again)
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Retrospective F6 (duplication map). `sendDailyNudge` logs a refusal before throwing `AccountDataError('refused')`, and `nudgeFailureMessage` logs the same failure again on its way to the line it shows. 2026-11-26 triage: a transport failure is logged twice too, by `toAccountDataError` (`accountDataError.ts:108`) and then by `nudgeFailureMessage`. Only `NudgeSheet.test.tsx:115,133,235` assert the second log, and the API's own log is never asserted. Waits for story 11.1, which rewrites the transport handling of both sends, the prompt's and the waiting card's button's (criterion 16); a timed-out send that turns out recorded must not log a failure. Then a small bundle with DW-537 (nudge-failure-path) logs each failed nudge once, where the error is mapped. 2026-11-28 triage: since story 11.1 (6bb34b7c) `sendDailyNudge` answers `failed` or `unchecked` instead of throwing, so `nudgeFailureMessage.ts:17` logs only an unexpected throw; the second log of a refusal or a transport failure is now the slice's (`dailyDaySlice.ts:875`, `:880`), and an `invalid-response` is logged only there.
status: done 2026-11-28
resolution: each failed nudge is logged once, in `dailyQuestionApi.sendDailyNudge` (an unreadable answer gains its log there); the slice's two console.error lines are removed. Proved by `dailyQuestionApi.test.ts` "logs %s once" (refusal, coded error, network failure, unreadable answer: one `[Supabase] DailyQuestionApi.sendDailyNudge:` call each) and `dailyQuestionSlice.nudge.test.ts` refusal and lost-answer cases asserting the store logs nothing.

### DW-548: Drop the `push_preferences` columns for New question and Partner picked once installed builds have taken story 11.2's update.
origin: epic 8 retrospective, 2026-11-26
location: push_preferences.daily_question, push_preferences.daily_partner_picked; supabase/tests/database/36_push_preferences.sql:111 (PUSH-PREF-009); supabase/tests/database/47_daily_pushes.sql:420-439 (DAILY-PUSH-051, 052, 056, 057); tests/api/push-preferences-old-build.spec.ts; src/types/database.types.ts
source_spec: `tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: Story 11.2 removes both switches and the pushes they controlled, but keeps the columns (owner, 2026-11-26): installed shells run the old web bundle until they take the live update, and that bundle reads both columns by name, so dropping them in the same deploy would fail its Settings reads. Drop them in a later migration, after the owner's and partner's shells run a bundle from story 11.2 or later, regenerating the types and updating PUSH-PREF-009 in the same change. 2026-11-26 triage: a precondition story 11.2 now states (criterion 6): its deploy stops the client selecting and upserting both columns (`pushPreferencesService.ts:99-100`, `:106`, `:134`, `:162`), since AD-10 (`architecture-daily-question.md:158`) requires stop reading, ship, then drop. Before the drop, read the hosted catalog of `push_preferences` for dependents, read-only (AGENTS.md). No gate line is added: this entry blocks no ticket, and a backlog file name is not a valid gate token. 2026-11-28 triage: story 11.2 (3b2261d0) met its criterion 6: src/services/pushPreferencesService.ts names neither column outside its header comment (:10-11), pinned by tests/unit/services/pushPreferencesService.test.ts:137-138 and :198-202. tests/api/push-preferences-old-build.spec.ts writes both columns as an old build does, so the drop removes or rewrites that spec too.
status: open
decision: 2026-11-26 epic-10 — rides epic 10's second-step `push_preferences` drop: one migration with the moods and pokes-and-kisses columns, one `npm run db:types` and one PUSH-PREF-009 edit; the PO adds it to epic 10's Notes and the drop story declares it in its plan's `closes_deferred`.

### DW-549: With no known partner and no connection, Daily's +1 never plays on that device until a partner is known.

status: done 2026-11-28
origin: review of the deferred-work agent run (bundle daily-celebration-claim-scope, DW-513), 2026-11-26
severity: low
archived: 2026-11-28

### DW-550: cross-device.spec.ts's custom-messages read after goto('/admin') can latch onto Home's refresher read, as DW-524's anniversaries read did.
origin: review of the deferred-work agent run (bundle observe-after-navigation-helper, DW-524), 2026-11-26
location: tests/e2e/account-data/cross-device.spec.ts:189-196 (`observeOn` on `CUSTOM_MESSAGES_READ` before `fresh.goto('/admin')`, after `signInFresh`)
severity: low
reason: `signInFresh` awaits only the favorites read, while sign-in also starts the message-data refresher, whose custom_messages read the navigation to /admin can cut off. `CUSTOM_MESSAGES_READ` ('**/rest/v1/custom_messages?*') pins a query-start '?', which `observeReadAfterNavigation`'s path-only glob refuses, so using the shared helper there needs that glob, or a path form of it, relaxed first. Not reproduced. 2026-11-28 triage: narrowed. The observer uses page.waitForRequest (playwright-utils observe-network-call.js:8), which sees only requests sent after it starts, and the refresher sends the custom_messages read together with the favorites read signInFresh waits for (messagesSlice.ts:346-349), so only a second refresher run in the gap (seeding and sign-in in one render, App.tsx:478-498) can be caught.
status: done 2026-11-28
resolution: observeReadAfterNavigation's pathOfRead now accepts a glob ending in `?*` (and then requires a query string), and cross-device.spec.ts's custom-message test observes the /admin read with it; proven by "accepts a read glob ending in ?*, requiring a query string as the glob does" in tests/unit/helpers/read-after-navigation.test.ts (fails without the helper change). The race itself was not reproduced, as the entry says.

### DW-551: Two offline E2E specs declare their own orderedPair, in a different shape from the one the daily-question factory now exports.
origin: review of the deferred-work agent run (bundle daily-push-specs-shared-pair-setup, DW-546), 2026-11-26
location: tests/e2e/offline/birthdays-wedding-offline.spec.ts:37; tests/e2e/offline/couple-settings-offline.spec.ts:29
severity: low
reason: Each returns an object for the couple_settings pair columns, while tests/support/factories/daily-question.ts exports a tuple, so one shared helper needs a choice of shape (AGENTS.md, Shared test helpers). Outside DW-546's four push specs.
status: done 2026-11-28
resolution: birthdays-wedding-offline.spec.ts and couple-settings-offline.spec.ts drop their own orderedPair and build user_a/user_b from the tuple tests/support/factories/daily-question.ts exports; the shared helper is unchanged. Refactor only, so no red test: every test in both specs passes.

### DW-552: A failed partner reload over a confirmed unlinked answer can still swap the Connect screen for the load error when the saved partner copy cannot be read.
origin: review of the deferred-work agent run (bundle partner-connect-survives-reload, DW-501), 2026-11-26
location: src/stores/slices/partnerSlice.ts:209, :225 (`partnerLoadError: !copy && get().partner === null`, which ignores `partnerKnown`)
severity: low
reason: After DW-501 a reload keeps PartnerConnect up while `partnerKnown`, but these two failure paths set `partnerLoadError` from the copy read and `partner` alone, so a failed copy read plus a failed server read over an in-memory unlinked answer shows PartnerLoadError and drops the typed email. A confirmed answer always writes a copy, so it needs the copy read itself to fail. 2026-11-28 triage: the premise is narrower than stated. The copy is also missing when the earlier writeLocalCopy of a confirmed answer failed (caught and only logged in loadPartner), not only when the copy read fails; both reach partnerSlice.ts:209 and :225 the same way.
status: done 2026-11-28
resolution: both failure paths in `loadPartner` (offline, failed server read) now raise `partnerLoadError` only when no copy was read, no partner is shown and `partnerKnown` is false (`nothingKnown()` in src/stores/slices/partnerSlice.ts); proved by tests/unit/stores/partnerSlice.localCopy.test.ts "a failed reload over a confirmed unlinked answer with no saved copy" (failed server read, offline) and src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx "keeps the typed email when the reload fails and the saved copy is gone (DW-552)", all three red before the fix and green after. The DW-501 retry test reached its load error through this bug (asserted partnerKnown true with partnerLoadError true); it now reaches the load error through a failed first read and keeps its retry assertions, explained in the commit.

### DW-553: lookupPartnerId's session reads and supabase-js's token wait before each request are still unbounded, so a stalled token refresh can hold the single-flight Daily read slot.

status: done 2026-11-28
origin: review of the deferred-work agent run (follow-up eb1fd874 to DW-495), 2026-11-26
severity: low
archived: 2026-11-28

### DW-554: On a device with nothing saved, the first +1 is lost when the day finishes before Daily's first claim answers.

status: done 2026-11-28
origin: investigation of a partner-streak.spec.ts:190 failure during the deferred-work agent run, 2026-11-26
severity: low
archived: 2026-11-28

### DW-555: `waitClearOfDailyTurns` still waits out 20:00, a turn that went with the nudge slots, and does not wait out 08:00, the turn a held nudge now has.
origin: build of story 11.1 (two nudges per question, held until the partner's 8 AM), 2026-11-27
location: tests/support/helpers/events.ts:221-285 (`msUntilClearOfDailyTurns`, hours `[0, 20]`; the six Daily specs that call `waitClearOfDailyTurns`); tests/unit/helpers/events.test.ts
severity: low
reason: The 20:00 turn existed because the nudge slot changed there (DW-534); story 11.1 removed the slots and the 20:00:05 re-read, so a run that starts near 20:00 now sleeps for nothing. A nudge the real clock sends is held before 08:00 on the partner's clock, which no spec waits out, so `push-daily-nudge.spec.ts` reads the row's `held` and asserts the branch the host clock is in instead of choosing one. Dropping 20:00 changes `events.test.ts`'s expectations and every spec's wait, so it is a change of its own.
status: done 2026-11-28
resolution: `msUntilClearOfDailyTurns` turns are now 00:00 and 08:00 (the hold boundary for a held nudge) instead of 00:00 and 20:00. A window walks every turn in order, so a second turn that the moved window reaches is waited out too. Comments are corrected in events.ts, push-daily-picks.spec.ts, push-daily-nudge.spec.ts and push-daily-sender.spec.ts. events.test.ts: the 20:00 cases now check 08:00, a new case checks that 20:00 no longer waits, and new cases cover the cascade and the 08:00 UTC turn. Every older check is kept, moved to the 08:00 turn.

### DW-556: A device clock behind the server's keeps the nudge controls enabled after the server's closing instant, so each tap gets DQ009 and "Your nudge could not be sent." until the device clock catches up.

status: done 2026-11-28
origin: spec-deferred 1d83c4e1a88d
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
archived: 2026-11-28

### DW-557: A definite PostgREST error on a nudge send (an expired-token 401, a PGRST code) is treated as a lost answer, so a failed re-read shows "couldn't check" instead of "could not be sent".
origin: spec-deferred 95aaaf1f39a2
location: src/api/dailyQuestionApi.ts (isNudgeOutcomeUnknown, sendDailyNudge catch)
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
reason: isNudgeOutcomeUnknown counts every 'transport' AccountDataError as unknown, and toAccountDataError maps non-refusal PostgREST errors to 'transport'. Only the failure wording differs, and Nudge is re-enabled either way. Real, low, rare; the fix adds a classification branch (review 2026-11-27: edge-case-hunter).
status: done 2026-11-28
resolution: a PostgREST error with a non-empty code (PGRST301, PGRST202, XX000, 57014...) maps to `refused` ("Your nudge could not be sent."); only the empty code of a network failure or timeout stays unknown; an unreadable 2xx answer counts as on record (`isNudgeAlreadySent`) and ends as sent like DQ010. Proved by `dailyQuestionApi.test.ts` "maps any other error the server answered with a code (%s) to a refusal", "leaves a network failure as the client reports it (the empty code) a transport error", "throws an invalid-response error, a sent nudge", and `dailyQuestionSlice.nudge.test.ts` "a nudge on record from the %s" cases for an unreadable answer.
progress: 2026-11-27 epic 11 retrospective (R5): an unreadable reply from send_daily_nudge (invalid-response, dailyQuestionApi.ts:308-313) is the same misclassification family: the re-read settles it when it succeeds, but when the re-read also fails the sender sees "couldn't check" for a nudge the server recorded.

### DW-558: A DQ010 "already sent" ending whose re-read fails marks the source sent only in memory, so an offline reload from the saved copy offers that control again until the next tap.

status: done 2026-11-28
origin: spec-deferred 453b05826acf
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
archived: 2026-11-28

### DW-559: The nudge prompt unmounts at the closing instant even while its send or the re-read after a lost answer is in progress, cutting short criterion 16's disabled-until-re-read.

status: done 2026-11-28
origin: spec-deferred 8aaa08e2e72d
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-two-nudges-per-question-held-until-the-partner-s-8-am-plan.md`
severity: low
archived: 2026-11-28

### DW-560: The story 11.2 migration fails the deploy if an old daily-reminders cron run inserts a morning row between its DELETE and the narrowed kind check, or deadlocks with that run.

status: done 2026-11-28
origin: spec-deferred ee5355ecc051
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/tickets/story-three-daily-pushes-and-three-switches-plan.md`
severity: low
archived: 2026-11-28

### DW-561: After a nudge ends as "already sent" or its answer is lost, the re-read can run under a different account, and the unit test that guarded this was narrowed without a stated reason.
origin: epic 11 retrospective, 2026-11-27
location: src/stores/slices/dailyDaySlice.ts:870 (DQ010 branch), :881 (lost-answer branch); tests/unit/stores/dailyQuestionSlice.nudge.test.ts:352-363
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: In sendDailyNudge both branches call readDayById(dayId) without first re-checking that the same session is still signed in; readDayById records whoever is signed in when it starts, so after an account switch it reads the old account's day as the new one. The server refuses that day for a different account, so nothing is written: the cost is a failed request, a logged error and possibly the wrong message. 857be1bf switched the "session changed, so no re-read" test from a network failure to a DQ009 refusal, the one branch that does check, and the commit does not say why it narrows (AGENTS.md, Known pitfalls). Retrospective finding R1.
status: done 2026-11-28
resolution: the already-sent and lost-answer branches of `sendDailyNudge` check the session before their re-read (answering `sent` and `unchecked`); the lost-answer session-change test narrowed by 857be1bf is restored next to the DQ009 one, with DQ010 and invalid-response cases: `dailyQuestionSlice.nudge.test.ts` "starts no re-read after %s when the session changed meanwhile".

### DW-562: A nudge that ends as sent after the fact ("already sent", or found sent by the re-read after a lost answer) never tells the partner's open Daily or the sender's other device.

status: done 2026-11-28
origin: epic 11 retrospective, 2026-11-27
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
archived: 2026-11-28

### DW-563: The re-read after a lost nudge answer runs at once, so a connection that fails while the server is still committing can show "Your nudge could not be sent." while the push goes out. PLAUSIBLE, not reproduced.

status: done 2026-11-28
origin: epic 11 retrospective, 2026-11-27
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
archived: 2026-11-28

### DW-564: The migration-replay helper's check for a migration's own transaction can be fooled by dollar-quote tags with digits or a stray $$ in a comment.
origin: epic 11 retrospective, 2026-11-27
location: tests/support/helpers/migration-replay.ts:122
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: The pattern /(\$[A-Za-z_]*\$)[\s\S]*?\1/ misses tags such as $fn1$, so a valid migration is wrongly rejected; a stray $$ in a comment can blank a real commit;, which the replay would then commit into the shared stack. Test tooling only. Retrospective finding R4.
status: done 2026-11-28
resolution: assertNoOwnTransactionControl (tests/support/helpers/migration-replay.ts) now uses a scanner, blankQuotedAndComments. It blanks `--` and nested `/* */` comments, string literals (including E-string escapes), quoted identifiers and dollar-quoted bodies whose tags may hold digits. It throws on quoted text that never closes. The check is exported and covered by the new tests/unit/helpers/migration-replay.test.ts (12 tests). 5 of them failed on the old regex: the $fn1$ tag, $$ in a line comment, $$ in a block comment or string, a commit after a comment on the same line, and a commit inside a comment or string. All 82 committed migrations get the same verdict and the same offending lines as before (69 refused, 13 accepted, diffed old against new). The 3 migrations the integration specs replay are accepted. The function's comment said 25 migrations manage their own transaction; that count was stale and now reads "Most".

### DW-565: Epic 11's tests duplicate the daily seed helpers and build the Sunday-to-Saturday week four times.
origin: epic 11 retrospective, 2026-11-27
location: tests/support/helpers/daily-clock.ts:36-91 (storeZone, seedPairDay) against tests/support/factories/daily-question.ts:91-160 (seedPairDays); tests/api/push-daily-reminders.spec.ts:84-90, :150-156; tests/unit/stores/dailyQuestionFixture.ts:114-121, :127-138; src/components/shared/__tests__/StreakRow.test.tsx:14-30; tests/e2e/partner/partner-streak.spec.ts:126-141
source_spec: `tickets/epic-simpler-daily-pushes-and-nudge/epic-simpler-daily-pushes-and-nudge-retrospective.md`
severity: low
reason: seedPairDay and storeZone repeat seedPairDays' assign_couple_day, daily_picks and user_time_zones SQL with a fixed zone instead of the host's, and push-daily-reminders.spec.ts still writes the same inserts inline; the calendar week is built separately in four test files. AGENTS.md's shared-helpers rule (DW-313) asks for one import. Retrospective finding G3.
status: done 2026-11-28
resolution: `seedPairDays` and `seedPairDay` share one SQL core in tests/support/factories/daily-question.ts (`pairDaySql` takes the zone, the time of each pick and an optional choice; `storeZoneSql`). `storeZone` uses it, and `seedPairDay` gains `choice`. push-daily-reminders.spec.ts now uses `storeZone` and `seedPairDay` instead of its two inline inserts. New tests/support/factories/calendar-week.ts (`sevenDatesFrom`, `sevenDatesEnding`, `calendarWeekFrom`) replaces the four week builders, in dailyQuestionFixture.ts (`calendarWeek` and inside `coupleStreak`), StreakRow.test.tsx (`weekEnding`, `DAYS`) and partner-streak.spec.ts. No test's checks changed. The new tests/unit/helpers/calendar-week.test.ts (5 tests) pins the builder.

### DW-566: Returning to Daily after midnight re-reads the day but not the streak

origin: dw-resolve 2026-11-28, raised while fixing DW-538
location: src/hooks/useDailyDayRereads.ts:89 (the visibilitychange handler calls only loadDailyDay)
severity: low
reason: A page hidden past midnight comes back on the new day with the header streak chip, week strip and cold banner still from the old date until a remount; nothing else re-reads the streak on visibilitychange (grep finds only this hook in src/ outside services). The midnight timer added for DW-538 re-reads both; the visibility handler does not. UNVERIFIED in a browser.
status: done 2026-11-28
resolution: the visibilitychange handler in useDailyDayRereads.ts re-reads the streak with the day, as the midnight timer does; proved by useDailyDayRereads.test.ts 'a page shown again after midnight re-reads the streak for the new day (DW-566)' (red on main).
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-567: partnerSlice's spinner keeps a partnerLoadError clause the store can no longer reach

origin: dw-resolve 2026-11-28, raised while fixing DW-552
location: src/stores/slices/partnerSlice.ts:169; src/components/Settings/__tests__/Settings.partner.test.tsx:166, Settings.dates.test.tsx:454-455, Settings.datePages.test.tsx:315, :827
severity: low
reason: After DW-552 the store never holds partnerKnown true with partnerLoadError true, so the spinner condition's `|| get().partnerLoadError` clause is dead and the component tests that mock that pair model a state the store cannot reach. Harmless as it stands.
status: done 2026-11-28
resolution: the unreachable `|| get().partnerLoadError` spinner clause is removed, and with it the same dead checks in Settings PartnerPage.tsx, DatePages.tsx and DatesPage.tsx; the component tests now mock the reachable pair with their assertions kept; partnerSlice.localCopy.test.ts 'never holds a load error over a known answer, on any load path' guards the rule (fails when nothingKnown drops !partnerKnown).
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-568: push-daily-sender.spec.ts still writes a pick with its own inline SQL

origin: dw-resolve 2026-11-28, raised while fixing DW-565
location: tests/api/push-daily-sender.spec.ts:274
severity: low
reason: The second test writes Bob's second pick as an inline daily_picks insert (zone read from user_time_zones), a fifth copy of the pick SQL that pairDaySql (tests/support/factories/daily-question.ts) now builds. It was outside DW-565's listed sites.
status: done 2026-11-28
resolution: push-daily-sender.spec.ts writes Bob's second pick through pairDaySql in the stored host zone instead of an inline daily_picks insert; both tests in the spec pass.
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-569: dailyQuestionFixture's streakWeek still builds its seven dates by hand

origin: dw-resolve 2026-11-28, raised while fixing DW-565
location: tests/unit/stores/dailyQuestionFixture.ts:102
severity: low
reason: streakWeek builds `2030-03-0${index + 1}` by hand instead of sevenDatesFrom('2030-03-01') from tests/support/factories/calendar-week.ts. It was outside DW-565's four listed builders.
status: done 2026-11-28
resolution: dailyQuestionFixture.ts streakWeek takes its dates from sevenDatesFrom('2030-03-01'); the 30 unit files that import the fixture stay green.
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-570: The live Daily check cannot tell a real announce failure from its own reload noise

origin: dw-resolve 2026-11-28, raised while fixing DW-488
location: tests/live/daily-question-live.spec.ts:423-427, :454, :468-474
severity: low
reason: Each reload in the live check aborts requests still in flight, so the dev server logs "[DailyQuestion] Could not announce the nudge/pick: TypeError: Failed to fetch" and "Failed to load today's question" on every run, on main too; the spec does not watch the console, so a real announce failure on the live site would look the same in its log.
status: done 2026-11-28
resolution: daily-question-live.spec.ts watches both pages for the announce and load-failure lines and fails on any not logged during its own navigation, and waits for each nudge's announce before the reload that follows it; proved in local mode by probes that made the nudge announce (prompt and button) throw: each run failed at the new check, and the normal run passes.
decision: 2026-11-28 fix-now — owner approved fixing the entries filed during the fix run in the follow-up PR

### DW-571: Four specs still keep their own copies of the love-notes join log, the upload route and the picture fixture

origin: bmad-build review 2026-11-28, bug-a-picture-only-love-note-never-sends
source_spec: `backlog/bug-a-picture-only-love-note-never-sends-plan.md`
location: tests/e2e/notes/love-notes-realtime.spec.ts:49, tests/e2e/partner/partner-connect.spec.ts:54, tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:74, tests/e2e/offline/needs-a-connection.spec.ts:75-79,412,449-452, tests/e2e/notes/notification-bell-kinds.spec.ts:51-54; line numbers at main `236fb147`
severity: low
reason: The picture-only bug's review moved NOTES_SUBSCRIBED_LOG into tests/support/helpers/request-tracker.ts and UPLOAD_FUNCTION, the PNG fixture and attachPicture into tests/support/helpers/love-notes.ts for its new spec, but the older specs keep their own copies (the DW-313 pattern); each copy can drift from the shared one. 2026-12-04 triage: all four specs still hold their copies at main `236fb147`; the lines moved, so the location is updated. A fifth spec, tests/e2e/notes/notification-bell-kinds.spec.ts:51-54, holds the same PNG bytes as tests/support/helpers/love-notes.ts:30.
status: open

### DW-572: A note's question box is budgeted at its two-line height, so a one-line box leaves a little empty space below the note in Love Notes.
origin: spec-deferred d54102ffc3ed
location: src/components/love-notes/MessageList.tsx:243
source_spec: `tickets/epic-reply-in-love-notes/tickets/story-a-text-reply-sent-from-the-reveal-shows-with-its-question-in-plan.md`
severity: low
reason: `calculateRowHeight` in MessageList.tsx adds `REPLY_BOX_HEIGHT` (128px, the `line-clamp-2` maximum) for every note with `replyDay`, because react-window needs a height before the row renders. A short question renders one line, about 20px shorter, so its row has that much extra space. Chosen in the first review pass of story 9.1 over overflow at narrow widths; a measured row height would remove it.
status: done 2026-11-30
progress: 2026-11-28 epic 9 retrospective (R7 d): no test asserts the 128px a box adds to a row (MessageList.tsx:243, :278), so a measured row height, or a change to the budget, has nothing to hold it.
resolution: fix(notes): size each love note by its measured height. MessageList measures every note's row (a ResizeObserver on a box inside the row, keyed by the note) and uses that height, so a reply's box adds only its real height; the 128px budget now seeds only a row never drawn. tests/e2e/notes/love-notes-row-heights.spec.ts checks a reply's row against its neighbour and the composer.

### DW-573: Past questions opened from a reply's box while offline can jump to that day's row later, when the connection returns, even after the reader scrolled.
origin: spec-deferred e8dfddf8e4db
location: src/components/PartnerView/PastQuestionsPage.tsx
source_spec: `tickets/epic-reply-in-love-notes/tickets/story-tapping-a-reply-s-question-opens-that-day-s-reveal-plan.md`
severity: low
reason: The target effect in PastQuestionsPage waits, rather than giving up, while an offline refusal is set and the list has not ended (review patch for Requirement 4). When the copy has no older row, nothing sets dailyHistoryEnd, so the target stays pending; when the device comes back online on the page, PartnerView re-reads, the error clears, the effect pages on and scrolls to the row however far the reader has scrolled since. UNVERIFIED in a browser; found by reading the effect. Clearing the target on the reader's own scroll, or giving up when the offline wait ends without the row, would remove it.
status: done 2026-11-28
resolution: resolved by story 9.3
resolution-undo: 200d35de95e19dcc9f84e0b12a1434576ff27ecf3d713319383fd50675d04d04 2026-11-28 7374617475733a206f70656e

### DW-574: A text reply reads the reply bar after the partner lookup, a picture reply before any wait, so the two can send different questions
origin: epic 9 retrospective, 2026-11-28
location: src/stores/slices/notesSlice.ts:1756-1772 (text path: draft read at :1771, after `await lookupPartnerId()` at :1758), :1826-1832 (picture path); tests/unit/stores/notesSlice.reply.test.ts:395; line numbers at main `236fb147`
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: When the partner is not yet loaded, the text path waits on lookupPartnerId() before it reads noteReplyDraft, so tapping X or starting another reply during that wait changes which question the text note carries; the picture path reads the draft before its first await. Plan 9.2's Boundaries say the picture path reads it "as the text path does", which is not so. The draft read, attach and clear are also written out twice, once per path (story 9.2 copied them on purpose). The only race test is the picture one. Narrow: the partner is almost always loaded. Reading the draft once at the top of sendNote, shared by both paths, with a text-path race test, removes both. Retrospective findings R1 and G2.
status: open

### DW-575: The reply bar survives a change of partner, so the next note names the old couple's day and is refused on every Retry
origin: epic 9 retrospective, 2026-11-28
location: src/stores/slices/dailyDaySlice.ts:451-458 (pair-change branch); src/stores/slices/authSlice.ts:199, :309; src/stores/slices/notesSlice.ts:1771, :1826, :1957; line numbers at main `236fb147`
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: noteReplyDraft is cleared only by sign-out, a send and X. The pair-change watcher resets history, today's day and the streak, but not the draft nor partnerHistoryTarget. The next note carries the old couple's day, the insert policy refuses it (couple_day_in_pair), and Retry resends the same day each time; a refused picture reply even puts the bar back. Needs a relink while a reply bar is open, so rare. Clearing the draft and the scroll target in the pair-change branch fixes it. Retrospective finding R2. 2026-12-04 triage: the code is as described at main `236fb147`, but the state is not reachable in the app: there is no unlink action (src/components/Settings/PartnerPage.tsx:13-14) and accept_partner_request refuses while either person has a partner (supabase/migrations/20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:170-176), so "rare" understates it: it needs a hand edit of the database.
status: done 2026-12-04
resolution: Close it: the app has no unlink, and the server refuses a new link while either person has a partner. Reopen if an unlink is ever built.

### DW-576: The reply bar always says "Replying to today's question", even when its day is no longer today
origin: epic 9 retrospective, 2026-11-28
location: src/components/love-notes/NoteReplyBar.tsx:32
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: The draft stays until sent, X or sign-out (owner decision 2026-11-28, epic Notes), so a bar left open past midnight names the previous day as "today". Labelling the bar with formatReplyDay(draft.day) when the day is not the device's date fixes it. Retrospective finding R3.
status: open
decision: 2026-12-04 fix-now — as recommended (answer 1: As recommended.)

### DW-577: The thread can jump while the reader scrolls back through older notes, when an older page's question boxes fill in. PLAUSIBLE, UNVERIFIED in a browser.
origin: epic 9 retrospective, 2026-11-28
location: src/stores/slices/notesSlice.ts:1554-1564 (fetchOlderNotes reads the page's boxes before the page lands); src/components/love-notes/MessageList.tsx (rewritten on react-virtuoso by 76b67a4c); line numbers at main `236fb147`
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: fetchOlderNotes puts an older page in, then fills its boxes afterwards (resolveReplyDays). Each box grows a row above the reader by 128px, and MessageList makes up for a filled-in box only when the reader is at the end. Found by reading; not seen in a browser. A browser run scrolling a seeded older page of replies would settle it (the retrospective's open question). Retrospective finding R4.
status: done 2026-12-04
resolution: Close it: story 14.1 fixed this on 30 November. Older notes now appear with their question boxes already in place, and a browser test checks that the reader's note does not move.

### DW-578: Three parts of the reply work have no test: an older page's boxes, the text-path draft race and the day delete
origin: epic 9 retrospective, 2026-11-28
location: tests/unit/stores/notesSlice.reply.test.ts:395; supabase/migrations/20261128140000_love_notes_reply_day.sql:28-30; supabase/tests/database/53_love_notes_partner_only.sql; line numbers at main `236fb147`
source_spec: `tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md`
severity: low
reason: (a) No unit test loads an older page holding a reply, so the resolveReplyDays call at notesSlice.ts:1297 could be deleted with every test green (notesSlice.reply.test.ts never calls fetchOlderNotes). (b) The text-path draft race in DW-574 has no test; the only race test is the picture one. (c) No pgTAP test deletes a day a note names, so `on delete set null` could become a cascade unnoticed (53_love_notes_partner_only.sql has no delete). One test story covers all three. Retrospective finding R7 (a)-(c); (d) is on DW-572. 2026-12-04 triage: part (a) is covered since 76b67a4c (2026-11-30) by tests/unit/stores/notesSlice.olderPageReplies.test.ts, which drives fetchOlderNotes with pages holding replies; the old location notesSlice.ts:1297 no longer holds that call. Parts (b) and (c) are still open at main `236fb147`.
status: open

### DW-579: A device clock set ahead marks love notes sent in the gap as read when an offline visit to Love Notes is sent later.
origin: spec-deferred fa0e1d466ea6
location: src/stores/slices/notificationsSlice.ts (markBellKindRead, sendPendingReads); supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, v_cutoff)
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: An offline visit is kept with the device clock (`bell-pending-reads`) and sent as `p_seen_at` once online, so a note sent after the visit stays unread (epic 12, owner decision on offline opening). `mark_notifications_read` clamps `p_seen_at` to the server's now(), which stops a clock set into the future from reading notes that do not exist yet, but a clock running N minutes ahead still reads every note the partner sent in the N minutes after the visit's real moment. Those lines go to Old, read, without the person having opened them. Needs a wrong device clock and a note inside the gap. A fix would stamp the visit with an estimate of the server clock (the offset seen on the last server answer). The Love Notes marker and the badge keep the server clock and are unaffected.
status: done 2026-12-04
resolution: Close it: it needs a wrong phone clock and a note sent within that error of an offline visit, no note is lost, and the fix would add a guessed server clock to every phone.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-580: AGENTS.md still calls the header bell native-only and lists neither the bell-lines nor the bell-pending-reads local-copy kind.
origin: spec-deferred 0723c4c8089e
location: AGENTS.md (Maintained by hand: the data-model paragraph and the native iOS shell paragraph)
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: medium
reason: Story 12.1 put the bell on every surface, but the "Maintained by hand" paragraph on the iOS shell still says "the header's native-only `Navigation/NotificationsBell.tsx`", and the data-model paragraph lists every local-copy kind without `bell-lines` (server answers of `get_notification_lines`) or `bell-pending-reads` (an offline visit's moment, kept until `mark_notifications_read` succeeds), and still says `daily-write-declined` and `daily-celebrated` are "the two kinds the server never fills" (`bell-pending-reads` is a third). An agent writing data-layer or bell code reads these as fact. The fix edits agent-context files, so it is deferred (follow-up review, blind hunter).
status: done 2026-11-29
resolution: AGENTS.md names the bell on every surface and lists `bell-lines` and `bell-pending-reads`, with `bell-pending-reads` as the third kind the server never fills: `c91992ed` on `loop/integration`, `711b121f` on PR #542.
decision: 2026-11-29 closed at epic 12's closure (retrospective action 5, owner approved)

### DW-581: public.notifications has no index on love_note_id or partner_id, so a love-note or account delete scans the table for its cascade.
origin: spec-deferred ae9bddf7f4c0
location: supabase/migrations/20261129000000_notification_history.sql:49-62
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: Both foreign keys cascade (`love_note_id` to love_notes, `partner_id` to auth.users), and the only indexes lead with `user_id` (`notifications_one_per_note (user_id, kind, love_note_id)`, `notifications_user_read_idx (user_id, read_at)`). Each love-note delete and each account delete therefore scans `notifications`. With two accounts the cost is nil today; Supabase's unindexed-foreign-key advisor will list both. Fix: a forward migration adding `(love_note_id)` and `(partner_id)` indexes.
status: done 2026-11-29
resolution: resolved by story 12.2
resolution-undo: ff3f1d924521fe08d5407cd2145cc5d940526527471f86bf266a02ab04a10fcc 2026-11-29 7374617475733a206f70656e

### DW-582: Bell items from an earlier partner are never read, trimmed or deleted, so every re-pairing leaves rows nothing shows or removes.
origin: spec-deferred 5923aab35146
location: supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, the trim delete)
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: `mark_notifications_read` marks and trims only `partner_id = get_my_partner_id()`, and `get_notification_lines` shows only the current partner's items (NOTIF-030 pins both). Items an earlier partner caused stay until that note or that account is deleted (the cascades). Growth is bounded by the notes an old partner sent and needs a re-pairing, so it is rare. A fix would trim or delete another pairing's items, which changes the planned decision that a same-partner re-link shows that partner's earlier lines again. 2026-12-04 triage: no app path unlinks a pair. users.partner_id is written only by accept_partner_request (20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:178-182), which refuses while either person has a partner (:170-176), and a deleted partner's items cascade away, so a re-pairing that leaves these rows needs a hand edit of the database.
status: done 2026-12-04
resolution: Close it: the app has no way to unlink a pair, the leftover rows are never shown, and deleting them would break the rule that re-linking the same partner brings their lines back.

### DW-583: A device clock set behind leaves love notes the person saw during an offline visit unread once the visit is sent.
origin: spec-deferred 19e06664c203
location: src/stores/slices/notificationsSlice.ts (markBellKindRead visitedAt); supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, v_cutoff); at PR #542 `7cc933fe`: src/stores/slices/notificationsSlice.ts:681 (`visitedAt` from the wall clock), :554-556 (a kept visit sent as `p_seen_at`); supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:13-16, :44-49
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: The mirror of DW-579. An offline visit, or an online one whose call failed, is kept with the device clock (`visitedAt` in `markBellKindRead`) and sent as `p_seen_at`; the server marks items with `created_at <= p_seen_at`. With the device N minutes behind, every note created in the N minutes before the visit's real moment stays unread on every device, though the person had Love Notes open. The online path sends no `p_seen_at` and is unaffected. Shares DW-579's fix: stamp the visit with an estimate of the server clock (follow-up review, edge-case hunter).
status: done 2026-12-04
resolution: Merge it into DW-579: it is the same fault seen from the other side, the phone's own clock stamping an offline visit, and one answer settles both.
decision: 2026-12-04 close-accepted — Closed as accepted together with DW-579 (answer 10): the same fault seen from the other side, and DW-579 closes in this run, so there is no open entry to merge into.

### DW-584: Until the partner lookup answers, the bell shows every saved line, so an earlier partner's lines can show at an offline start.
origin: spec-deferred 37c33025d80a
location: src/stores/slices/notificationsSlice.ts (bellLinesForPartner); src/components/Navigation/NotificationsBell.tsx
source_spec: `tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md`
severity: low
reason: `bellLinesForPartner` returns the account's saved lines unfiltered while `partnerKnown` is false. The `bell-lines` copy is keyed by account and replaced by each server answer (which holds only the current partner's lines, or none when unlinked), so it holds an earlier partner's lines only when the unlink or re-link happened on another device and this device has not read since. Starting this device offline then shows those lines until the partner is known. Story R11 reads strictly as "only lines for the current partner". Rare: needs a pairing change on another device and an offline start here. 2026-12-04 triage: since `e0bf4bd3` (2026-11-30) start-up awaits the saved partner (src/stores/slices/settingsSlice.ts:160; showSavedPartner sets `partnerKnown`, src/stores/slices/partnerSlice.ts:157-170), so after a reload the unfiltered branch (src/stores/slices/notificationsSlice.ts:337) runs only on a device with no saved partner copy. In the case the title names the saved partner copy is the earlier partner's too, so the filter passes those lines whichever branch runs.
status: done 2026-12-04
resolution: Close it: without a connection this device cannot know the pairing changed, so it shows the earlier partner everywhere; the first answer from the server replaces the lines.

### DW-585: A day on which no device opens the app gets no date-reminder line.
origin: spec-deferred b37d91575a86
location: src/services/bellDateReminders.ts (dueDateReminders); supabase/migrations/20261129010000_notification_kinds.sql (add_date_reminder_notifications)
source_spec: `tickets/epic-notification-bell/tickets/story-every-other-notification-shows-in-the-bell-plan.md`
severity: low
reason: Date reminders are planned on the devices, so the history gets a row only when some device is open at or after 9:00 and sends it (`sendDueDateReminders`: the launch refresh, a return to visible, `online`, and the 9:00 timer). The window is the device's local day (midnight up to now), so a reminder whose day passes with no device open is never written, and the next day's start does not look back. This is the design's choice (design notes: "a day on which no device opens the app gets no line"), recorded as a residual risk. A fix would send the last N days' due reminders and let the server's two-day window and unique index drop the repeats.
status: done 2026-11-29
resolution: resolved on PR #542 (`f7edaf0e`): the server writes each date reminder's line at 9:00 in the person's time zone through the `date-reminder-lines` job (migration `20261129030000_server_date_reminder_lines.sql`), whether or not a device opens the app; the device writer `bellDateReminders.ts` and `add_date_reminder_notifications` are removed.
decision: 2026-11-29 closed at epic 12's closure (retrospective action 5, owner approved)

### DW-586: Devices in different time zones write one date reminder twice, because the dedupe key includes the due instant.
origin: spec-deferred bb951a7370e6
location: supabase/migrations/20261129010000_notification_kinds.sql (notifications_one_date_reminder, add_date_reminder_notifications)
source_spec: `tickets/epic-notification-bell/tickets/story-every-other-notification-shows-in-the-bell-plan.md`
severity: low
reason: `add_date_reminder_notifications` stores one row per (user, text, due time) through a partial unique index. Two devices of the same person whose local 9:00 is a different instant (a phone and a laptop in different zones, or one with a wrong zone) send the same text with different due times, so the history shows the reminder twice. Same-zone devices (the normal case) send identical instants and collapse to one row. A fix would key on the text and the local calendar day the device planned for, sent with the reminder.
status: done 2026-11-29
resolution: resolved on PR #542 (`f7edaf0e`, `39595f80`): devices no longer write reminders; the server does, and `date_reminder_lines_written` (migration `20261129060000_date_reminder_lines_once.sql`) records one per person and day, so a time-zone change never writes a reminder twice.
decision: 2026-11-29 closed at epic 12's closure (retrospective action 5, owner approved)

### DW-587: Tapping a late-answer bell line while already on Past questions pushes a second /partner/history history entry.
origin: spec-deferred 12d6657d49b1
location: src/components/Navigation/NotificationsBell.tsx (handleLineTap, late-answer branch); src/stores/slices/navigationSlice.ts (openPartnerPage)
source_spec: `tickets/epic-notification-bell/tickets/story-the-bell-says-when-the-partner-answered-an-earlier-day-s-que-plan.md`
severity: low
reason: `handleLineTap`'s late-answer branch always calls `openPartnerPage('history', ...)`, which always `pushState`s (`navigationSlice.ts` openPartnerPage). The app header, and so the bell, shows over `/partner/history` only while the partner is loading or failed to load (`App.tsx:917`, `hasPartnerOwnBar`), so a tap there adds a duplicate entry and Back lands on the same page once. Rare: needs a tap during the loading block or a load error. A fix needs a new store action that sets `partnerHistoryTarget` without pushing when `partnerPath` is already `history` (quick review, story 12.4). 2026-12-04 triage: still true at main `236fb147`. `hasPartnerOwnBar` is now at src/App.tsx:993-994 (the reason's App.tsx:917 moved), handleLineTap at src/components/Navigation/NotificationsBell.tsx:296-308 and openPartnerPage at src/stores/slices/navigationSlice.ts:360-373.
status: open

### DW-588: The late-answer line stores its question's date with `::text`, whose format follows the session's DateStyle.
origin: epic 12 retrospective, 2026-11-29
location: supabase/migrations/20261129020000_late_answer_notification.sql:87
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: `add_late_answer_notification` writes `detail` as `v_day.day::text`. Its format follows the session's `DateStyle`, which is ISO on Supabase today, so the device reads YYYY-MM-DD. Under another DateStyle the device could not parse it: the line would read "{partner} answered an earlier question" and its tap would open Past questions at the top. `20261129050000_both_answered_question_date.sql` already writes the both-answered date with `to_char(..., 'YYYY-MM-DD')`; the same in a forward migration fixes this one. Retrospective finding E3.
status: open

### DW-589: A partner-request line stays after the request is declined or cancelled, and a repeated request adds another line.
origin: epic 12 retrospective, 2026-11-29
location: supabase/migrations/20261129010000_notification_kinds.sql:149-178 (add_partner_request_notification, partner_requests_notification_after_insert)
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: The trigger adds one item per pending `partner_requests` insert, keyed by the request's id, and only an insert fires it. Declining or cancelling the request leaves the line unread in New until a visit to Partner reads it, and a request sent again is a new row, so it adds a second line. Needs a declined, cancelled or repeated request, so rare. A fix would read or delete the line when its request leaves pending, and skip a new line while one from the same sender is unread. Retrospective finding E8. 2026-12-04 triage: the app has no cancel for a sent request (UPDATE on partner_requests is revoked from clients and the table has no DELETE policy), and the recipient's Decline is only on the Partner page (PartnerConnect, rendered by PartnerView.tsx:175), whose visit already marks partner_request lines read (useBellVisitReads.ts:32), so a request the recipient declines is read, not left unread in New. A line is left unread only when accept_partner_request declines both people's other pending requests (20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:188-193), which needs a third account. One item per new pending request is pinned as intended by NOTIF-KIND-013 (55_notification_kinds.sql:189-194).
status: done 2026-12-04
resolution: Close it: declining happens on the Partner page, which already marks the line read; the app has no cancel; the one leftover case needs a third account.

### DW-590: Three parts of the bell's read logic have no unit test: a mark while a read is loading, the server marking 0 while a line shows unread, and a line newer than a kept visit.
origin: epic 12 retrospective, 2026-11-29
location: src/stores/slices/notificationsSlice.ts:715-716 (`marked > 0 || showsUnread`), :295-306 (showVisit: a kept visit reads only lines up to its moment), :404 (serializeBell, already tested), line numbers at main `236fb147`; tests/unit/stores/notificationsSlice.bell.reads.test.ts (the mark tests since the split at `023ec635`); tests/unit/stores/notificationsSlice.bell.test.ts:336
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: No test runs a mark while a read is still in flight, so `serializeBell` could be deleted with every test green. No test covers a mark that the server answers with 0 while the screen still shows the kind unread (the `|| showsUnread` re-read), or a line newer than a kept visit staying unread when the visit is sent. One test story covers all three. Retrospective finding V1. 2026-12-04 triage: the first of the three parts was already tested when this was filed. With serializeBell's chain removed in a scratch copy, tests/unit/stores/notificationsSlice.bell.test.ts:336 ("fails a stuck read, keeps what is shown, and lets the mark queued behind it run", at `7cc933fe` line 1030) fails at :342. The other two still have no unit test: with `|| showsUnread` removed, and with the `latestAt <= visitedMs` test removed from showVisit, all 192 tests of the nine bell unit-test files pass.
status: open

### DW-591: No end-to-end test covers the nudge line, the dock staying free of dots, or "Update now" leaving New once applied.
origin: epic 12 retrospective, 2026-11-29
location: tests/e2e/notes/notification-bell-kinds.spec.ts; supabase/tests/database/55_notification_kinds.sql (NOTIF-KIND-001 pins the trigger set); src/components/Navigation/AppNavigation.tsx:125,222,254-262 (badge code still present, `App.tsx` passes none)
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: The nudge line is shown by pgTAP and unit tests only. Nothing checks in a browser that the dock carries no dot or count (an epic 12 Boundary), and nothing checks that "Update now" leaves the list once the update is applied (R1). That the 8 PM reminder adds no line is shown only by NOTIF-KIND-001 pinning the exact trigger set. Retrospective finding V2.
status: open

### DW-592: The bell's notification kinds and where each one leads are written in four places, so a new kind must be added to each by hand.
origin: epic 12 retrospective, 2026-11-29
location: src/services/notificationHistoryService.ts:31 (NOTIFICATION_KINDS), :47 (isDateKind); src/components/Navigation/NotificationsBell.tsx:87 (LINE_TARGET); src/hooks/useBellVisitReads.ts:30-41 (VISIT_KINDS, PARTNER_HISTORY_KINDS); the database's kind check, re-created in each notification migration; line numbers at PR #542 `7cc933fe`
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`
severity: low
reason: Refactor candidate. The list of kinds exists in the client and in the database check; the kind-to-place rule lives in `LINE_TARGET`, `VISIT_KINDS`/`PARTNER_HISTORY_KINDS`, `useLoveNotesReadMarker` and `isDateKind`, which mirrors the server's date-kind test. Read-marking is also written twice on each side (`markBellKindRead`/`markBellLineRead`; `mark_notifications_read`/`mark_notification_item_read`). One kind table driving the tap target, the visit reads and the date test would make the next kind one entry rather than new branches in `NotificationsBell.tsx` (462 lines after story 12.4). Retrospective findings G2 and G3. 2026-12-04 triage: three of the client places cannot be missed. With a probe kind added to NOTIFICATION_KINDS in a scratch copy, `tsc -p tsconfig.app.json` fails at src/components/Navigation/NotificationsBell.tsx:87 (LINE_TARGET, TS2741), :103 (LINE_ICON, TS2741) and :169 (lineText, TS2366). Only VISIT_KINDS and PARTNER_HISTORY_KINDS, isDateKind, useLoveNotesReadMarker and the database check are kept by hand. NotificationsBell.tsx is 530 lines at main `236fb147`.
status: done 2026-12-04
resolution: Close it: no new kind is planned, an automatic check already refuses a kind missing from three of the places, and rewriting working bell code changes nothing you can see.

### DW-593: The server's "added or last changed" check for a date reminder uses the whole row's updated_at, so an unrelated edit counts as a change to the date.
origin: PR #542 known limits, 2026-11-29
location: supabase/migrations/20261129060000_date_reminder_lines_once.sql:156 (couple_settings.updated_at), :159 and :168 (users.updated_at); supabase/migrations/20261129030000_server_date_reminder_lines.sql:263-275
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`; PR #542, Final Claude review triage
severity: low
reason: The job skips a reminder whose 9:00 came before its date was added or last changed, and takes "changed" from the row's `updated_at`. The wedding date and the relationship start share one `couple_settings` row, so changing the wedding date counts as changing the relationship start; any profile edit on `users` counts as a birthday change. Since the job runs every 5 minutes, this drops a line only when the job runs more than 5 minutes late and the edit lands in that gap (PR #542). A fix would keep a changed-at per date, or compare the date's own value. 2026-12-04 triage: the gap is the time between a reminder's 9:00 and the first job run at or after it, normally under a second because the job runs on */5 and 9:00 falls on a 5-minute mark; any delay of that run widens it, not only one of more than 5 minutes. A reminder skipped by that run is skipped by every later run, because updated_at stays later than its due time.
status: done 2026-12-04
resolution: Close it: the miss needs an edit in the same second as 9:00 or a rare server delay, and the fix is a database change to track each date's own last change.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-594: A kept bell visit still sends its device-clock moment, so a device clock running behind can leave a line the person saw unread.
origin: PR #542 known limits, 2026-11-29
location: src/stores/slices/notificationsSlice.ts:681 (`visitedAt` from the wall clock), :554-556 (a kept visit sent as `p_seen_at`); supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:13-16, :44-49; line numbers at PR #542 `7cc933fe`
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`; PR #542, Final Claude review triage
severity: low
reason: Since `20261129070000` an online mark sends the visit's age, measured on a steady clock, and the server marks up to its own now() minus that age. A visit kept offline, or an online mark that failed and was kept, still sends its wall-clock `p_seen_at`, because an age cannot be measured across a reload. With the device behind the server, lines created just before the visit's real moment stay unread on every device. This narrows DW-583 to the kept path; DW-583 and DW-579 still describe the online path as it was before PR #542. A fix would stamp the visit with an estimate of the server clock (the offset seen on the last server answer).
status: done 2026-11-29
resolution: duplicate of DW-583, which covers the same kept visit (offline, or an online mark that failed) sent with its device-clock `p_seen_at`; its locations moved to DW-583's location line. DW-583's "the online path is unaffected" still holds now that an online mark sends the visit's age.
decision: 2026-11-29 (owner) closed as a duplicate of DW-583

### DW-595: A bell visit kept before any partner is known is sent with no partner, so a re-link made elsewhere before it is sent can mark the new partner's lines.
origin: PR #542 known limits, 2026-11-29
location: src/stores/slices/notificationsSlice.ts:278-281 (keptVisitFate: no partner tag sends without one), :688-694 (the tag is left unset when neither the store nor the saved copy knows the partner); supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:63 (the partner check runs only when `p_partner_id` is given); line numbers at PR #542 `7cc933fe`
source_spec: `tickets/epic-notification-bell/epic-notification-bell-retrospective.md`; PR #542, Final Claude review triage
severity: low
reason: A visit is tagged with the partner it was made with, from the store or, on a cold start, the saved partner copy. When neither knows the partner, the visit is kept untagged and sent with no `p_partner_id`, so the server skips its pairing check. If the person re-linked on another device before it is sent, it marks the new partner's lines of that kind up to the visit's moment. Rare: needs an offline cold start with no saved partner, a visit, and a re-link elsewhere. Keeping the visit was chosen over dropping it (PR #542).
status: done 2026-12-04
resolution: Close it: keeping such a visit rather than dropping it was chosen when the bell was built and a test holds it; it needs a pairing with a different person.

### DW-596: A NotificationsBell unit test reads the real clock and has failed since midnight on 2026-11-30.
origin: found while verifying PR #544, 2026-11-30
location: src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:189-204 ("a tap on a daily_both_answered line reads its kind and opens daily"); src/components/Navigation/__tests__/NotificationsBellKit.tsx:43 (bellLine's fixed `latestAt`)
source_spec: none
severity: medium
reason: The test builds its line with `kindLine`, whose `latestAt` is fixed at 2026-11-29 and whose `detail` is null, and it does not fake the clock. A both-answered line with no date is worded from the day it arrived, so from 2026-11-30 on it is an earlier day's line, which opens Past questions instead of Daily, and the test fails on every run, on main as well (`npm run test:unit`: 1 failed, 5916 passed). The describe below it fakes the clock with `vi.setSystemTime`; doing the same here, or giving the line today's `detail`, would fix it.
status: done 2026-11-30
resolution: the test pins the clock to the line's arrival day with `vi.setSystemTime`, as the describe below it does.

### DW-597: A web page's take-over ask is sent once per waiting worker, so after a refusal it is never repeated and the page stays under the older worker until a refresh.
origin: spec-deferred e6e0b683fcac
location: src/services/webUpdates.ts
source_spec: `tickets/epic-backlog-fixes/tickets/bug-website-reloads-mid-use-on-update-plan.md`
severity: low
reason: `src/services/webUpdates.ts` asks from `onNeedRefresh`, which vite-plugin-pwa calls once per waiting worker (workbox-window `waiting`). When the worker refuses because a second window is open, and that window later closes, nothing asks again; the newer build's page stays under the older worker, whose precache lacks the newer build's lazy views, so opening one offline fails until the next refresh. Unverified half: whether an ask sent at the 15 s `MAX_WAIT_MS` cap on a page that never goes quiet also stays waiting for good, as an ask during the startup burst did in Playwright's Chromium.
status: open

### DW-598: AGENTS.md's pointer to the push-presentation test sits inside the managed bmad:context block, so the next context refresh deletes it.
origin: spec-deferred 00813605592a
location: AGENTS.md:41
source_spec: `tickets/epic-backlog-fixes/tickets/story-pushes-play-a-sound-and-show-a-banner-in-the-app-plan.md`
severity: low
reason: Story 13.2 added the line under "Running and verifying" (AGENTS.md line 40), which lies between <!-- bmad:context --> (line 1) and <!-- /bmad:context --> (line 92); the block's header says edits inside it are replaced on refresh, and hand-kept rules belong under "Maintained by hand" (line 94). Moving it edits an agent-context file, which build-auto triage routes to defer. 2026-12-04 triage: the line is now AGENTS.md:41, the block closes at line 95 and "Maintained by hand" starts at line 97. "Deletes it" overstates the risk: bmad-project-context's Refresh steps (SKILL.md) remove a line only when its evidence is gone and show every removal for approval, and scripts/push-presentation/test.zsh exists. Lines 6, 15, 35, 42, 43 and 77 of the block were also written by hand after the 2026-11-29 audit (d26e1587).
status: done 2026-12-04
resolution: Close it: the tool keeps a line while the test it points to exists and shows every removal for approval. Six other hand-written lines sit in the same part.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-599: supabase/functions/send-push/handler.test.ts is 1,628 lines, past AGENTS.md's 1,000-line limit for a test file, and needs splitting by subject.
origin: spec-deferred 773ff9d3967f
location: supabase/functions/send-push/handler.test.ts
source_spec: `tickets/epic-backlog-fixes/tickets/story-pushes-play-a-sound-and-show-a-banner-in-the-app-plan.md`
severity: low
reason: The file was 1,786 lines at c82a9261670f2e6ebd9b4a2b952f3e5c1b9877c5, before story 13.2; the story's assertion updates added 6 lines. AGENTS.md: "No test file passes 1,000 lines ... split the file by subject". Pre-existing, so not split in this story. Count corrected 2026-12-03 (epic 16 retrospective): 1,628 lines at `loop/integration` `650e36ec` (`wc -l`), down from 1,792 after story 16.5; still past the limit.
status: open

### DW-600: With Daily open, a partner's pick or nudge sends two get_daily_day_by_id reads, one from App's and one from Daily's useDailyPickListener.
origin: spec-deferred 321d844f48c5
location: src/App.tsx:641 (useDailyPickListener mount); src/components/DailyQuestion/DailyQuestion.tsx:885 (useDailyPickListener(dropNudgeOffer)); src/hooks/useDailyPickListener.ts:65-74
source_spec: `tickets/epic-backlog-fixes/tickets/story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f-plan.md`
severity: low
reason: Story 13.3 mounts useDailyPickListener() in App beside Daily's own mount (DailyQuestion.tsx useDailyPickListener(dropNudgeOffer)). Both handle daily_pick and daily_nudge with refreshDailyDay(day_id), which calls readDayById directly (dailyDaySlice.ts refreshDailyDay) and is not collapsed by createTrailingRead, so each signal reads the day twice and a failed re-read logs "[DailyQuestion] Failed to re-read a day:" twice. The result stays correct (mergeDailyDay never moves a day back). A fix lets Daily's mount subscribe for the onPartnerPick callback alone, leaving the re-reads to App's mount.
status: open

### DW-601: realtime-recovery-after-renewal.spec.ts DW-378-E2E-001 fails locally: a love-notes read starts on the receiver after the note is sent.
origin: spec-deferred 8906596a126e
location: tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:383
source_spec: `tickets/epic-backlog-fixes/tickets/story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f-plan.md`
severity: medium
reason: On 2026-11-30 the test failed 4 of 4 runs at tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:383 ("no love-notes read may deliver the note instead": expected 0 extra reads, received 1). It also failed 3 of 3 with story 13.3's only behaviour change (the App mount of useDailyPickListener) commented out, and the rest of 13.3's diff changes icons and a colour rule only, so 13.3 does not cause it. Cause UNVERIFIED: which code starts the extra love-notes read is not yet traced. To settle it, run the test at main on a clean local stack and log the stack of the love-notes request that starts after the send. (declared severity: medium (unverified))
status: done 2026-11-30
resolution: the cause is a gap in `useRealtimeMessages`: a sign-in renewal landing while the love-notes channel retries never re-read the thread, which story 13.3's earlier startup reads exposed. Fixed on PR #549 by `bf70e55d`. Bisect, 5 runs each: `2cf9b5ed` (before 13.3) 5 pass, `ccce1e42` (with 13.3) 0 pass, `bf70e55d` 5 pass (epic 13 retrospective, P3).

### DW-602: A love-note send that fails while Love Notes is closed loses its "Failed to send" text: the kept note shows again on return with no reason given.
origin: spec-deferred b4f20b629c43
location: src/components/love-notes/MessageInput.tsx:59
source_spec: `tickets/epic-backlog-fixes/tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note-plan.md`
severity: low
reason: `imageError` stays component state in MessageInput.tsx while the draft and in-flight flag moved to notesSlice. A generic failure that settles after the composer unmounted calls setImageError on the unmounted instance, so the remounted composer shows the kept text and picture with Send enabled and no message. Refusals still show in the page banner. Rare: it needs a picture send to fail during the seconds the person is on Daily or Past questions. Before story 13.4 the whole draft was dropped, so this is strictly better than before; the fix (move the error into the store, reset it on sign-out) adds a field and is more than a direct correction. 2026-12-04 triage: the example is wrong. No picture send shows the composer's own "Failed to send. Try again.": a picture failure is a refusal with its reason in the page banner, or a failed note in the thread. Only the rate limit (thrown before the first await, notesSlice.ts:1748) and a failed save to the note queue (text only, :1774-1785) show it, at main `236fb147` and at the origin e3823118 alike.
status: done 2026-12-04
resolution: Close it: a picture send never uses that line. Of the two failures that do, one is refused the moment you tap Send and the other needs the phone's own storage to fail during a slow connection.

### DW-603: tests/unit/stores/signOutClearsAccountState.test.ts is 1,173 lines, past AGENTS.md's 1,000-line limit for a test file, and needs splitting by subject.
origin: epic 13 retrospective (G1), 2026-11-30
location: tests/unit/stores/signOutClearsAccountState.test.ts
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: The file was 1,162 lines on main before story 13.4, which added 7 lines for the composer's three new fields. AGENTS.md: "No test file passes 1,000 lines ... split the file by subject". Story 13.4's plan named it only under Residual risks, with no ledger entry. 2026-12-04 triage: count corrected to 1,173 lines at main `236fb147` (`wc -l`), from 1,169. Epic 10's Notes (Decision 2026-11-06) and Done when already give the split, and the file's removal from `excludeGlobs` in `.tea/enforce-config.json`, to the story that removes its mood and interaction cases.
status: open

### DW-604: The Love Notes composer locator is copied into three specs instead of a shared helper.
origin: epic 13 retrospective (G2), 2026-11-30
location: tests/e2e/offline/web-update-no-reload.spec.ts:203 (with its own openLoveNotes at :205 and typeNote at :211); line numbers at main `236fb147`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Each spec defines `page.getByLabel('Love note message input')` itself. AGENTS.md: a helper a sibling spec defines locally moves to `tests/support/helpers/` and both specs import it. Story 13.4's review moved only `boxOn` and `openNotes`. 2026-12-04 triage: partly fixed. tests/support/helpers/love-notes.ts:39 exports `composerInput` (story 17.7, `350c28c4`), and love-notes-kept-draft.spec.ts:48 and love-notes-picture-only.spec.ts:48 import it. Only web-update-no-reload.spec.ts:203 still defines its own `composer`.
status: open

### DW-605: The dock's Daily flame trusts a saved streak answer without checking its day, so after midnight with a failed re-read, or on an offline start, it stays orange on a day nobody has answered.
origin: epic 13 retrospective (C1), 2026-11-30
location: src/stores/dockDailyFlame.ts:15-22 (reads `today_state` with no date); line numbers at PR #549 `6d685d93`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: `dockDailyFlame` colours the flame from `coupleStreak.streak.today_state` alone, and a failed read keeps the last answer, so yesterday's orange or blue carries into a new day until a re-read succeeds. Daily's chip already had this staleness; story 13.3 shows it on every view. Not exercised by any test.
status: done 2026-12-04
resolution: Close it as already fixed: the flame now goes plain at midnight and on an offline start, and tests check both at the button itself.

### DW-606: A love-note send that never settles keeps the composer locked, now across visits to Love Notes.
origin: epic 13 retrospective (C2), 2026-11-30
location: src/stores/slices/notesSlice.ts:651-679 (`insertNoteOnce`), :1250-1267 (`beginNoteComposerSend`/`endNoteComposerSend`); src/services/loveNoteImageService.ts:201-208 (`uploadCompressedBlob`); line numbers at main `236fb147`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: medium
reason: Story 13.4 moved the in-flight flag into the store so it outlives the composer. The send path has no request timeout (none in notesSlice.ts and none in the client's fetch), so a send that hangs keeps Send disabled until the app restarts, including after leaving Love Notes and coming back. How often a send hangs is UNVERIFIED. (declared severity: medium (unverified)) 2026-12-04 triage: narrower than stated. The partner lookup is bounded at 30 s (`requestTimeout()`, supabaseClient.ts:420) and the broadcast at 15 s (ephemeralBroadcast.ts:77). Unbounded are the picture upload fetch, both requests of `insertNoteOnce` and the reference check in `discardUnreferencedImage`. A text send does not hold the composer (it returns after queueing), but a hung `insertNoteOnce` in the drain blocks every later queued note until a restart.
status: open

### DW-607: Reported, not checked: a love-notes channel the server drops rejoins with no catch-up read, so notes sent during the gap may not show until the next read.
origin: epic 13 retrospective (C7), 2026-11-30
location: src/hooks/__tests__/useRealtimeMessages.retry.test.ts:607-609 (the `renewed=false` row asserts no catch-up); src/hooks/useRealtimeMessages.ts; line numbers at PR #549 `6d685d93`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Reported by the PR #549 review and not re-checked against the code. `bf70e55d` re-reads the thread when a sign-in renewal lands during the retries; the test row "does not catch up on a retried join with no signal during the retries" asserts that a plain server drop gets no re-read. Whether notes can be missed that way is UNVERIFIED. 2026-12-04 triage: checked against the code at main `236fb147` and true. `catchUpOnJoin` is set only in `rearm` (src/hooks/useRealtimeMessages.ts:693-696, :703), which runs on `online` and on a sign-in renewal, and `SUBSCRIBED` re-reads the thread only when it is set (:380-383), so a re-join after a drop with neither signal reads nothing; a broadcast is never re-sent. The test rows are now at retry.test.ts:606-659.
status: open

### DW-608: Reported, not checked: the shell counts Love Notes as on screen while a splash or a full-screen photo covers it, and the flag may survive a live-update bundle swap.
origin: epic 13 retrospective (C7), 2026-11-30
location: src/App.tsx:621-624 (`setLoveNotesOnScreen(currentView === 'notes')`); ios/App/App/PushPresentation.swift:32-58; line numbers at main `236fb147`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Reported by the PR #549 review and not re-checked. The flag follows `currentView` only, so a love note arriving while a splash or full-screen photo covers Love Notes would play its sound with no banner; and the native flag is not reset when the web bundle is swapped, so a stale `true` could hide a love note's banner on another screen. Both UNVERIFIED. 2026-12-04 triage: the bundle-swap half does not hold. The effect at src/App.tsx:621-624 runs once on every App mount as well as on each view change, so a stale native `true` is overwritten as soon as the swapped-in bundle's App mounts. The cover half holds by reading and was not seen on a device: the flag follows `currentView` alone, while the welcome splash replaces the whole tree (src/App.tsx:933) and the photo viewer is an overlay inside Love Notes (src/components/love-notes/LoveNoteMessage.tsx:550).
status: done 2026-12-04
resolution: Close it: the sound still plays and the note is in the conversation one tap away. The other reported worry, a stuck setting after an app update, cannot last.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-609: Reported, not checked: a half-written love note survives an unlink and a re-link, so it could be sent to a new partner.
origin: epic 13 retrospective (C7), 2026-11-30
location: src/stores/slices/notesSlice.ts:172-174 (`noteComposerText`, `noteComposerImage`); src/stores/slices/authSlice.ts:202-203 (reset only on sign-out); line numbers at main `236fb147`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Reported by the PR #549 review and not re-checked. Story 13.4 keeps the draft in the store and empties it on sign-out only; nothing found empties it on an unlink. Whether a person can unlink, re-link and still see the old draft is UNVERIFIED. 2026-12-04 triage: checked. Nothing empties the draft on a partner change, as reported, but a person cannot unlink or re-link in the app: there is no unlink action (src/components/Settings/PartnerPage.tsx:13-14) and accept_partner_request refuses while either person has a partner (supabase/migrations/20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:170-176). The draft is also in memory only (not in `partialize`, src/stores/useAppStore.ts:275-309).
status: done 2026-12-04
resolution: Close it: checked, and it cannot happen. The half-written note also lasts only until the app reloads, and only its writer can send it.

### DW-610: Reported, not checked: with two windows of the website open, a database schema bump in a newer build can break the older window's IndexedDB.
origin: epic 13 retrospective (C7), 2026-11-30
location: src/services/dbSchema.ts:569-681 (`onUpgradeBlocked`, the `blocking` handler); src/services/webUpdates.ts; line numbers at PR #549 `6d685d93`
source_spec: `tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md`
severity: low
reason: Reported by the PR #549 review and not re-checked. Since story 13.1 an open page stays on its build, so a second window on a newer build with a higher `DB_VERSION` makes the older window close its handle (`blocking`), after which its reads and writes fail until a refresh. What the person sees in that window is UNVERIFIED. 2026-12-04 triage: the code half is read at `236fb147`, still not run in a browser. `blocking()` closes the older window's handle (`dbSchema.ts:681-683`); each holder drops its cached handle on `versionchange` and reopens through `openMyLoveDB()` at that window's own `DB_VERSION` (`:676`), which IndexedDB refuses once the stored version is higher, so every later open there rejects until a refresh. The older window gets no reload dialog: `onUpgradeBlocked` runs only in the window doing the upgrade. What each screen shows stays UNVERIFIED.
status: open

### DW-611: Scrolling up for an older Love Notes page no longer retries failed question-box reads elsewhere in the thread.
origin: spec-deferred 1b0fcaa9425d
location: src/stores/slices/notesSlice.ts:1481-1631 (fetchOlderNotes, which no longer retries); the retries left are :1454 (fetchNotes) and :1660-1663 (addNote); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md`
severity: low
reason: 14.1 removed `void resolveReplyDays(userId, requestedInSession)` from `fetchOlderNotes` (src/stores/slices/notesSlice.ts, after `saveNotesCopy`). That call re-read every note in the whole thread whose box was still unresolved, so a reply note on the newest page whose box read failed at open used to fill in when the reader scrolled up; now it stays plain until the next `fetchNotes` (or `addNote`). Restoring the call would make a retried box grow above a stopped reader right after the page lands, which is the DW-577 movement this story removes, so it was not restored. Rare: needs a failed box read at open and no reload since. A fix would retry only notes outside the page, or retry on the next full load only. No test covers either behaviour.
status: done 2026-12-04
resolution: Close it: the box comes back the next time Love Notes loads, and trying again mid-scroll can make the thread jump, which you chose to remove on 30 November.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-612: Virtuoso's skipAnimationFrameInResizeObserver makes the Love Notes thread raise many "ResizeObserver loop completed with undelivered notifications" errors.
origin: spec-deferred 789cf17a1c9f
location: src/components/love-notes/MessageList.tsx:553; line number at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md`
severity: low
reason: The 61-test Playwright run of 14.1's Verification list logged 240 `[vite] (client) [Unhandled error] Error: ResizeObserver loop completed with undelivered notifications.` lines from the dev server. `MessageList.tsx` sets `skipAnimationFrameInResizeObserver` (needed for the picture-at-bottom test), which delivers resize callbacks synchronously, the documented cause of this browser error. No test failed and the app has no window error handler, so no user-visible effect was seen. UNVERIFIED: whether the react-window thread at b4d97d57 raised the same errors (not run on the baseline), and whether any error monitor or the Vite overlay in dev surfaces them. Settle it by running love-notes-row-heights.spec.ts on the baseline and counting the line. (declared severity: low (unverified))
status: done 2026-12-04
resolution: Close it: the list library documents the notice as harmless with the setting we use, the app never shows or acts on it, and the setting keeps picture notes in view.

### DW-613: Back from a reply's question box pressed before the lazy Daily or Partner chunk has loaded can leave Love Notes at the newest note.
origin: spec-deferred 75a536e8e490
location: src/App.tsx (Suspense around the lazy views), src/components/love-notes/LoveNotes.tsx
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe-plan.md`
severity: low
reason: Seen in the dev server's first run of love-notes-back-to-reply.spec.ts: with the Daily chunk not yet loaded, a box tap followed at once by Back did not remount Love Notes (its state, `restoreFrom` among it, was kept under the suspended boundary in App.tsx and its effects ran again), so the place kept by the tap was dropped by LoveNotes' effect and the list showed the newest note, not the tapped reply. The spec now waits for the opened page to show before pressing Back, so no test covers it. Needs a cold lazy chunk and a Back within its load time; production chunks are cached after the first visit. UNVERIFIED on a production build or a device. 2026-12-04 triage: the premise no longer holds. 06334cb7 (story 15.3, 2026-12-01) imports DailyQuestion and PartnerView statically (src/App.tsx:30-38), so nothing a reply's box opens (NoteReplyBox.tsx:95-103) can suspend the boundary at App.tsx:1130; the only lazy view left under it is MoodTracker.
status: done 2026-12-04
resolution: Close it: already fixed on 1 December, when Daily and Partner began shipping with the app instead of downloading on first open (commit 06334cb7).

### DW-614: The Back refresh fills question boxes whose first read failed above the restored reply, so the reply drifts down.
origin: epic 14 retrospective (R2), 2026-11-30
location: src/stores/slices/notesSlice.ts:1454 (`fetchNotes` calls `resolveReplyDays` after its page lands; `keepOlder` at :1428), :757-783 (`resolveReplyDays`); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced. The refresh after Back fills boxes whose first read failed, and each grows above the reader. This is the DW-577 movement on another path; story 14.1 accepted it only for a later load. Rare: needs a failed box read first. 2026-12-04 triage: MessageList gives Virtuoso no overscan, so only rows in view are mounted and measured; a box filling in a row above the view moves nothing until the reader scrolls to it. The reply moves only when the note that gains its box is on screen above it. Read from the code, UNVERIFIED in a browser.
status: done 2026-12-04
resolution: Close it: rare, the reply stays on screen, and a late box must grow its note whenever it arrives. Stopping that would need the hand-written scroll code epic 14 removed.

### DW-615: A successful older Love Notes page clears `notesIsLoading` without checking the load ticket, so a Back refresh can look settled early.
origin: epic 14 retrospective (R3), 2026-11-30
location: src/stores/slices/notesSlice.ts:1598-1609 (the ticket check at :1599, the success write at :1605-1609) and :1627-1630 (the failure write); src/components/love-notes/MessageList.tsx:399-442; line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Verified in the code; pre-existing (`76b67a4c~1` lines 1363–1367). The stale-thread branch checks `notesLoadTicket === loadTicket` before lowering the flag; the success branch does not. Story 14.2's one ask for older notes after Back reads that flag, so it can ask while another load still runs. No user-visible effect has been seen. 2026-12-04 triage: the Back case named here no longer reaches the success branch: since c00b0b59 a page asked for before the tap is dropped by `notesPlaceGen` (notesSlice.ts:1598), and no page can start during Back's refresh (:1485). The reachable case is the `love-notes` refresher (:941-944, signed-in start and reconnect) starting while an older page is in flight. The same-session failure write (:1627-1630) lowers the flag without the ticket check too.
status: open

### DW-616: An older Love Notes page's question-box reads have no time limit, so one hung read keeps the spinner up and blocks further history.
origin: epic 14 retrospective (R4), 2026-11-30
location: src/stores/slices/notesSlice.ts:791-809 (`readPageReplyDays`), :728-749 (`readReplyDay`); src/api/dailyQuestionApi.ts:253-255; line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced. Introduced by story 14.1, which makes a page wait for its box reads before it lands. A read that never answers holds the page and the spinner indefinitely. 2026-12-04 triage: the premise is wrong. Each box read is abandoned after 30 s: `fetchDailyDayById` carries `.abortSignal(requestTimeout())` (src/api/dailyQuestionApi.ts:253-255, `REQUEST_TIMEOUT_MS` 30_000 in src/services/accountDataError.ts:101-105, there since e7cd5acb, 2026-11-06), and `readReplyDay` turns the rejection into `undefined` (notesSlice.ts:735-742), so the page lands with that note plain. The spinner is held for at most 30 s, not indefinitely.
status: done 2026-12-04
resolution: Close it: the app already gives up on each of those requests after 30 seconds, and the older notes then appear without that one box.

### DW-617: After Back restores the thread at the bottom, following new notes waits on Virtuoso reporting the bottom, which no end-to-end test covers.
origin: epic 14 retrospective (R5), 2026-11-30
location: src/components/love-notes/MessageList.tsx:497 (`holdPlace`), :332 (`isAtBottom` starts false on a restore); src/components/love-notes/__tests__/MessageList.restore.test.tsx:191-200; line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Test gap. The bottom report is tested only on the unit test's stand-in for Virtuoso, and no Playwright test restores at the bottom and then receives a note.
status: open

### DW-618: A width change between the reply tap and Back (folding, unfolding or rotating the Duo, the side column appearing) restores a scroll distance measured at the old width.
origin: epic 14 retrospective (R6), 2026-11-30
location: src/stores/slices/notesSlice.ts:1241-1244 (`keepNoteThreadPlace`); src/components/love-notes/MessageList.tsx:379-382 (`getState`), :568-570 (`restoreStateFrom`); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced. Rows rewrap at the new width, so the kept distance points elsewhere. The retrospective expects the fix in epic 15 story 1, once backlog bug 10 (restore by note, not by distance), to cover it. 2026-12-04 triage: the kept place is not a bare distance. Virtuoso's snapshot holds every measured row size with the scroll position and restores both (react-virtuoso 4.18.24 dist/index.mjs:2117-2139). MessageList sets no overscan, so rows above the view are not mounted on Back and keep their old-width sizes: the same row should land at the top of the view, and only rows in view are measured at the new width. Story 15.1 did not restore by note (its plan says DW-618 stays open). UNVERIFIED in a browser: no test changes the width between the tap and Back.
status: open

### DW-619: Picture notes above the restored reply remount on Back at their loading-box size and then grow, which can push the reply down.
origin: epic 14 retrospective (R7), 2026-11-30
location: src/components/love-notes/MessageList.tsx:503-505; line numbers at `loop/integration` `5a473674`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Plausible, not reproduced; no Back test seeds a picture. The retrospective expects the fix in epic 15 story 1, once backlog bug 10, to cover it.
status: done 2026-12-01
resolution: resolved by story 15.2
resolution-undo: d544a6b2eabff02e4b73335e867f625ee6bf8a1c179c2e82184ea368e8a26b75 2026-12-01 7374617475733a206f70656e

### DW-620: Reported, not checked: three smaller Back and older-page miscounts in Love Notes.
origin: epic 14 retrospective (R8), 2026-11-30
location: src/stores/slices/notesSlice.ts:1448 (unsent notes placed after the server's page); src/components/love-notes/MessageList.tsx:130-164 (`compareNotes`, `olderAdded`), :387-419 (`askForOlderNotes`, asked only online); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: From the retrospective's review (Adversarial #3, #7, #9), not re-checked: a failed or queued note moved to the end by the Back refresh shifts the kept rows by one; `olderAdded` miscounts when an unsent note came first; coming back online near the top asks for no older page until a scroll. All UNVERIFIED. 2026-12-04 triage, each item read in the code at 236fb147: (1) verified, an unsent note with newer notes after it moves to the end on any refresh (notesSlice.ts:1448), so above the kept place it leaves the rows after it one row higher on Back; (2) `compareNotes` counts the server's page as an older page when the thread's first note was unsent, which keeps the reader at that note, and no wrong position was found, UNVERIFIED in a browser; (3) verified and written in the code (MessageList.tsx:387-388) and the 14.1 plan: back online, nothing asks for older notes until the next scroll.
status: open

### DW-621: The Love Notes list solves "ask for older notes later" twice, and `askForOlderNotes` is called from three places.
origin: epic 14 retrospective (G1), 2026-11-30
location: src/components/love-notes/MessageList.tsx:311 and :444-454 (14.1's `hasShownEnd` re-ask), :316-318 and :420-442 (14.2's `askWhenLoaded`/`sawLoad`/`rangeSeen`, an effect with no dependency list), :399-419 (`askForOlderNotes`); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Simplification: merge the two when the list is next touched.
status: done 2026-12-04
resolution: Close it: the two pieces wait for different moments, so merging them would only rename them, and it would risk the code that keeps your place in the thread.

### DW-622: Love Notes specs repeat the older-page read filter, `notesInStore` and the 40 px bubble check instead of sharing them.
origin: epic 14 retrospective (G2), 2026-11-30
location: tests/support/helpers/love-notes-thread.ts:4-5,201,235; tests/e2e/notes/love-notes-back-to-reply.spec.ts:272,309,314,335,355; tests/e2e/notes/love-notes-place-keeping.spec.ts:216; line numbers at `loop/integration` `5a473674`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: AGENTS.md: Supabase read globs are `*_READ` constants in `tests/support/helpers/reads.ts`, and a helper defined in a spec moves to `tests/support/helpers/`. The filter `created_at=lt.` is typed five times with no constant; `notesInStore` is defined three times, twice in one spec; the "bubble 40 px above the field" check is written four times; the helper's header names two importers, not three.
status: done 2026-12-01
resolution: resolved by story 15.1
resolution-undo: e1b87295ac236a934be2566e29189369873a1b82c39aa4c0133524d091ca61cc 2026-12-01 7374617475733a206f70656e

### DW-623: `readPageReplyDays` is a near-copy of `resolveReplyDays` in the notes store.
origin: epic 14 retrospective (G3), 2026-11-30
location: src/stores/slices/notesSlice.ts:757-772 and :791-809; line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Both deduplicate day ids, read them all and drop failures. Merge into one helper.
status: open

### DW-624: Unchecked: the header above the oldest Love Note is now a fixed 120 px (80 px before epic 14 while more notes remained), and "This is the beginning of your love story" may overlap the first note.
origin: epic 14 retrospective (S2), 2026-11-30
location: src/components/love-notes/MessageList.tsx:190,216-226 (`BeginningOfConversation` at :88-98); line numbers at main `236fb147`
source_spec: `tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md`
severity: low
reason: Epic 14 ruled out any change to how the thread looks. Nobody has looked at it on screen. Settle it with Playwright screenshots of the thread's top, with the spinner and with the beginning text, on the Duo folded and unfolded, at `5a473674` and at `76b67a4c~1` (retrospective action 4). UNVERIFIED. 2026-12-04 triage: the box around "This is the beginning of your love story" was 120 px before epic 14 as well (`76b67a4c~1` MessageList.tsx:330, `hasMore ? 80 : 120`) with the same contents, so only the box shown while more notes remain grew, from 80 to 120 px. By the classes' sizes the sentence ends 92 px down the 120 px box. Still not looked at on a screen.
status: open

### DW-625: A partner's note that reaches Love Notes in its first ~0.2 s shows fully, then dims as its fade finishes.
origin: backlog bug 9 review (pass 1, finding 3), 2026-11-30
location: src/components/love-notes/MessageList.tsx (`standInContext`, `enteringKeys: NO_KEYS`) and src/components/love-notes/ThreadStandIn.tsx
source_spec: `backlog/bug-love-notes-shows-its-notes-late-and-fades-them-in-when-it-opens-plan.md`
severity: low
reason: While react-virtuoso hides its list for about 170 ms on opening, the stand-in draws every note with no entrance; a note the opening's refresh brings inside that window shows at full opacity there, while Virtuoso's hidden row starts its 200 ms fade, so at the swap the note dips to the fade's current opacity. The owner's rule is that such a note fades in. It needs a server answer carrying a new note inside the window; the fix (holding entrance keys until Virtuoso has placed the list) adds state and branches.
status: open

### DW-626: Back from a reply's box opens Love Notes at the very top when the reader had scrolled exactly the 120 px header's height down at the tap.
origin: spec-deferred 162389366884
location: src/components/love-notes/MessageList.tsx:379-382 (`getState`), :568-570 (`restoreStateFrom`), :190 (`HEADER_HEIGHT`); node_modules/react-virtuoso/dist/index.mjs:2119, :2137, :1232; line numbers at main `236fb147`
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load-plan.md`
severity: low
reason: Found while building epic 15 story 1. react-virtuoso 4.18.24 saves a place as the scroll position minus the header's height (`getState`, dist/index.mjs:2119, `b -= C`) and restores it as `{ index: 0, align: 'start', offset: scrollTop }` (`ir`, :2137). A saved 0 matches `$e` (:1232), the "no initial location" check, so the restore never scrolls and the list opens at scroll 0, 120 px above the reply. The new Past questions test hit it because one wheel step is 120 px; the test now scrolls 150 px first. Rare: a finger scroll stops on an exact pixel only by chance. A fix must stay inside the epic 14 boundary (place kept only through Virtuoso's own settings), for example a header height Virtuoso cannot collide with, or a Virtuoso fix upstream.
status: open

### DW-627: An older page dropped because a reply's box was tapped is neither shown nor saved to the device, and is not asked for again if the device is offline at Back.
origin: spec-deferred b1a32f1c46e8
location: src/stores/slices/notesSlice.ts (fetchOlderNotes, the notesPlaceGen drop)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load-plan.md`
severity: low
reason: Found in epic 15 story 1's review. `fetchOlderNotes` returns before `saveNotesCopy` when `notesPlaceGen` moved, so the page read before the tap is thrown away and read again after Back. `askForOlderNotes` (MessageList.tsx) asks only online and within 10 rows of the top, so a device that goes offline between the tap and Back shows those older notes only once it is back online and the reader scrolls to the top. Before the fix the page was on screen and in the `love-notes` copy. Rare: it needs the connection to drop during the seconds on Daily or Past questions, and nothing is lost on the server. Keeping the page aside and landing it after Virtuoso has placed the restored list would fix it, which is more than a direct correction.
status: done 2026-12-04
resolution: Close it: very rare, nothing is lost, and those notes had never been shown. DW-620's fix also makes them load by themselves when the connection returns.

### DW-628: Start-up loads every saved love-note picture into memory and holds them all for the session, with no cap or eviction.
origin: spec-deferred fce1b3bcf1ae
location: src/services/heldImages.ts; src/stores/slices/notesSlice.ts (applySavedNotes, holdPicturesOf)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s-plan.md`
severity: low
reason: Found in story 15.2's review. `applySavedNotes` holds every picture in the `love-notes` copy, which keeps the whole confirmed thread (older pages included, `saveNotesCopy`); `heldImages.ts` never evicts before sign-out, and each entry keeps a blob URL and a loaded `HTMLImageElement` (pictures up to 2048 px). Start-up waits for the loads, bounded at 2 s (`HOLD_TIMEOUT_MS`). A row that fetched its picture itself makes a second URL for the same blob. Rare: it matters only for a thread with hundreds of saved pictures; for tens it costs milliseconds. A fix (hold only the newest page at start-up and the rest as their page draws, or an LRU cap) is more than a direct correction.
status: open
decision: 2026-12-04 to-po — as recommended (answer 2: As recommended.)

### DW-629: A removed note's picture can be held again, until sign-out, when a page's picture read was already running as the removal confirmed.
origin: spec-deferred 2bb98080c4f6
location: src/services/heldImages.ts (holdSavedImages); src/stores/slices/notesSlice.ts (removeNote)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s-plan.md`
severity: low
reason: Found in story 15.2's review. `removeNote` calls `releaseImages` then `deleteCachedImages`; a `holdSavedImages` started by `fetchNotes` or `fetchOlderNotes` that read the blob before the delete checks only `isCurrent()` and holds it again. The note is filtered out by `notesPendingRemoval`, so the picture is never shown; the leak is one blob URL until sign-out. Rare: it needs a removal confirmed during a page's picture read. The fix needs a removal guard in the hold, more than a direct correction.
status: open

### DW-630: The website's first load after a deploy (or a first visit) downloads a main chunk 97 kB gzip larger before the first screen.
origin: spec-deferred 9fa9e510026e
location: src/App.tsx:30-38
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-daily-photos-partner-and-settings-show-a-full-screen-spinner-plan.md`
severity: low
reason: Story 15.3 moved Daily, Photos, Partner, Settings and the shared useFocusTrap chunk into the main chunk: 217.48 kB (69.84 kB gzip) to 583.75 kB (166.83 kB gzip). Reloads served from the service worker's precache or the iOS shell's local bundle show no change: production build, CPU slowed 6x, 10 runs each twice, first screen median about 400 ms both, dock about 620-640 ms both. Only an uncached load on a slow link pays the download (the old worker does not hold the new build's hashed main chunk). Real but met only on slow connections right after a deploy; the alternative (preloading lazy chunks) contradicts the approach bug 9 set. Would settle: a throttled-network timing of the first load after a deploy, and an owner decision on the size budget.
status: done 2026-12-04
resolution: Close it: the larger download is what lets Daily, Photos, Partner and Settings open at once and with no connection, and the measurements found no slower start on later opens.

### DW-631: AGENTS.md's view-registration line calls App.tsx's render chain "home, then the lazy views", but Daily, Photos, Partner, Settings and Love Notes are now static imports.
origin: spec-deferred b0991921e18d
location: AGENTS.md:20
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-daily-photos-partner-and-settings-show-a-full-screen-spinner-plan.md`
severity: low
reason: AGENTS.md:20 describes the `currentView ===` render chain in `src/App.tsx` as "(home, then the lazy views)". Since bug 9 (Love Notes) and story 15.3 (Daily, Photos, Partner, Settings) those views are static imports; only MoodTracker and AdminPanel stay lazy. An agent adding a view may copy the lazy pattern, bringing back the full-screen spinner on its first opening that epic 15 removed. The fix edits an agent-context file, so it needs its own documentation-only commit, not this build.
status: open
decision: 2026-12-04 fix-now — as recommended (answer 3: As recommended.)

### DW-632: A Photos tile can start on a held image that has not finished loading, so it shows an empty card and then the photo with no fade, or a broken image if the load fails.
origin: spec-deferred ea364e16c53a
location: src/services/heldImages.ts (holdImage, heldImageUrl); src/components/PhotoGallery/PhotoGridItem.tsx
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit-plan.md`
severity: low
reason: Found in story 15.4's review. `holdImage` (src/services/heldImages.ts) puts the entry in the map, so `heldImageUrl` answers with its URL, as soon as the blob is read, before its `Image` has loaded. A batch that passed `HOLD_TIMEOUT_MS`, or a hold made by `holdIfOnFirstPage` (src/services/photoImageCache.ts), can leave an entry still loading when a tile mounts; `PhotoGridItem` then treats it as held (opacity 1, no placeholder, hook off). If that load then fails, `forget()` revokes the URL and the tile keeps a broken image at opacity 1 and never shows "Not saved on this device", because its `onError` sets `loadedUrl` to the same null. Rare: it needs a tile to mount within the load time of an image held moments before, or a corrupt cached blob. The fix (answer `heldImageUrl` only for a loaded entry) changes the module story 15.2's love-note rows share and their tests, which is more than a direct correction. 2026-12-04 triage: one premise is wrong. A damaged saved image shows a broken image on a tile's normal path too (PhotoGridItem.tsx:146-149), because usePhotoImage answers ready for any cached blob (usePhotoImage.ts:104), and "Not saved on this device" shows only when the hook answers unavailable or error (PhotoGridItem.tsx:62). So answering heldImageUrl only for a loaded entry removes the empty card, not the broken image of a damaged file. A love-note row starts on a still-loading held picture the same way (LoveNoteMessage.tsx:111-122).
status: open

### DW-633: Start-up and each photo-list answer now wait for the first page's saved images to be held (up to 2 s), and that wait was never measured.
origin: spec-deferred 45ab39f3c0b4
location: src/stores/slices/settingsSlice.ts:157-167; src/stores/slices/photosSlice.ts (showSavedPhotos, loadPhotos)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit-plan.md`
severity: medium
reason: Found in story 15.4's review. `initializeApp` (src/stores/slices/settingsSlice.ts) now awaits `showSavedPhotos()`, which reads up to 20 cached images from IndexedDB and waits for them to load, capped at `HOLD_TIMEOUT_MS` (2 s), before the start-up screen clears, on every reload whatever the route. Each `loadPhotos` server answer (also the sign-in refresher) waits on `holdPage` before it is shown and saved, though already-held paths are skipped at once. The build measured only dock tap to Photos' first frame (no slower than the baseline). Unverified: medium if true. Would settle: reload-to-first-dock-frame timings on a production build with 20 seeded 2048x1536 JPEGs and the CPU slowed 4x, fix against baseline. (declared severity: medium (unverified))
status: open
decision: 2026-12-04 to-po — as recommended (answer 4: As recommended.)

### DW-634: Two e2e tests failed once in a full run and passed in four later runs: love-notes-saved-pictures Back from Past questions, and photos-offline with storage refused.
origin: spec-deferred 977cf960fc0f
location: tests/e2e/notes/love-notes-saved-pictures.spec.ts:261; tests/e2e/offline/photos-offline.spec.ts:137
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit-plan.md`
severity: low
reason: Seen in story 15.4's verification, 2026-12-01: the first full run of the Verification Playwright set (38 tests, 2 workers) failed "[P0] Back from Past questions, after tapping an earlier day's reply" in tests/e2e/notes/love-notes-saved-pictures.spec.ts on `toBeInViewport`, and "[P1] with storage refused, the oldest image is left out and shows a placeholder offline" in tests/e2e/offline/photos-offline.spec.ts. Both passed in the next four runs (24, 38 and 60 tests, repeat-each up to 3). The later runs overwrote the failure artifacts, so the errors beyond the first line are lost. Cause UNVERIFIED: load on the shared local stack, or a timing gap in either spec. Would settle: a burn-in of both specs with `--repeat-each=20` keeping the traces of any failure. (declared severity: low (unverified)) 2026-12-04 triage: the Love Notes failure is the one c4b27806 (2026-12-01 03:05, PR #561's branch) fixed in toNewest; that commit is not in story 15.4's baseline 5a95df04, so 15.4's verification ran the unfixed test. The photos-offline test calls reloadWithoutServerThenGoOffline, whose go-offline-before-the-code-arrived race 304fd42f fixed later the same morning; UNVERIFIED that this was the failure seen, since its artifacts were lost. PR #561's Burn-In passed on all three shards at head 304fd42f with both specs among its changed files.
status: done 2026-12-04
resolution: Close it: both tests were corrected the same morning, and the repeated runs before that work was merged passed.

### DW-635: A partner who chose the display name "Partner" loses "· shared with Partner" on Photos, because the store cannot tell that name from the placeholder.
origin: spec-deferred c1d13d610e41
location: src/components/PhotoGallery/PhotoGallery.tsx (partnerName); src/api/partnerService.ts (UNNAMED_PARTNER_NAME)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-y-and-p-and-no-partner-name-until-a-network-read-plan.md`
severity: low
reason: Found in story 15.5. `partnerService.getPartner` stores the literal `UNNAMED_PARTNER_NAME` ('Partner') as `displayName` for a partner with no chosen name, and Photos now reads the name from the store and counts that value as no name, so a partner who really chose "Partner" shows no "· shared with" (the badge is "P" either way). `displayNameRefusal` does not refuse the name "Partner". Harmless cosmetic loss; the fix would be a separate "named" flag on `PartnerInfo`, which this story's Never list rules out.
status: done 2026-12-04
resolution: Close it: it needs a partner named exactly "Partner", and only three words on one page go missing. A fix would change the saved partner details that many screens read.

### DW-636: When more than 30 saved past questions show and the reader scrolls past the 30th before a full first page answers, the list shrinks to the server's 30 under them.
origin: spec-deferred d1f09869244b
location: src/stores/slices/dailyHistorySlice.ts (showSavedHistoryStep, loadDailyHistory)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days-plan.md`
severity: low
reason: Found in story 15.6 (the exposure its plan names). The saved done days now show from the first frame, all of them (the copy has no cap and the background fill saves every older done day). A full first page replaces a list filled from the copy rather than merging with it, the rule a failed first read already used, so a reader who scrolled past the 30th saved row before the page answers sees the list cut to the server's 30 rows, paging on from there. Not measured: it needs more than 30 answered days and a slow first read. Would settle: merge by day_id and keep the saved rows older than the page's oldest once the copy is known to be complete.
status: done 2026-12-04
resolution: merged into DW-638

### DW-637: partner-past-questions-offline's relink test fails often on a 409 from get_daily_day, with or without story 15.6's change.
origin: spec-deferred 13faf782eecc
location: tests/e2e/partner/partner-past-questions-offline.spec.ts:402
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days-plan.md`
severity: low
reason: Seen in story 15.6's verification, 2026-12-01: run alone with --repeat-each=12 --workers=4, "a reload whose reads fail shows C's name..." failed 7 of 12 times with the change and 4 of 12 on the baseline slice and settings code, each time on the network-error monitor's "POST 409 .../rpc/get_daily_day". The test relinks throwaway A from B to C and reloads, so two Daily reads for the new pair may race on the server. Cause UNVERIFIED: the 409 body was not read. Would settle: read the 409 body in a trace and compare the two get_daily_day calls the reload makes. (declared severity: low (unverified)) 2026-12-04 triage: the premise that two Daily reads race on the server does not hold: assign_couple_day takes the pair's advisory lock and inserts on conflict do nothing (20261105030000_daily_question_days_and_picks.sql:28-29, :293-298). ddb9786f on PR #561's branch names the cause: the test's cleanup deleted the throwaway accounts under a day read still in flight, which broke a foreign key (the 409). ddb9786f, 5cdbf4cb, b5124388 and 07688147 fixed the test; none is in story 15.6's baseline 8bb7997b, so 15.6 ran the unfixed test with and without its change.
status: done 2026-12-04
resolution: Close it: the test was corrected the same morning to wait for the app to finish reading, and the repeated runs before the merge passed.

### DW-638: After a start, a reply box's jump to a past question older than the 30 newest loses its row when the server's first page replaces the saved list.
origin: spec-deferred c5546a44d5e2
location: src/stores/slices/dailyHistorySlice.ts (loadDailyHistory, historyFromCopy); src/components/PartnerView/PastQuestionsPage.tsx:149-160
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days-plan.md`
severity: medium
reason: Found in story 15.6's follow-up review. Start-up lays every saved done day on dailyHistory (historyFromCopy true). A reply box opening /partner/history with a target finds that row in the saved list, scrolls to it and clears the target (PastQuestionsPage's target effect runs before PartnerView's loadDailyHistory). The first full server page then replaces the list with the newest 30 (kept is empty after a copy fill), so a target older than those 30 is gone and nothing scrolls back to it. Needs only more than 30 answered days and a box tapped after a fresh start; no slow read or reader scroll, so it is wider than the scroll-past-30 entry above. Same root cause as that entry: the plan's intent replaces a copy fill and never merges. Holding the target until the first read settles is no trivial fix: a target opened from the bell on Partner starts no new read, so it would never clear. Would settle: the merge that entry names (keep saved rows older than the page once the copy is complete), or a target that knows whether a first-page read is still due. 2026-12-04 triage: still true at 236fb147 (dailyHistorySlice.ts:256 empties a copy-filled list before a full page). One sentence above does not match the code: a bell line tapped on Partner does start a read (NotificationsBell.tsx:306, since 45acb4e4, 2026-11-29), so a target held until the first read settles would clear there; it would still shrink the list and page back to the row, so the merge stays the recommended fix. Absorbs DW-636 (On Past questions, with more than 30 answered questions saved, the list can shrink to 30 under you if you scroll down quickly before the server answers.).
status: open

### DW-639: Home's empty events line can flash before a saved anniversary's card if the anniversaries copy read lands after start-up ends.
origin: spec-deferred fb559eb4fb17
location: src/App.tsx (getEventsSlotView call); src/stores/slices/datesSlice.ts (loadAnniversariesFromServer)
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-home-s-no-upcoming-events-yet-waits-for-the-server-although-the-plan.md`
severity: low
reason: Found in story 15.7's second review. `eventsSavedEmpty` knows only the events copy, but Home's Upcoming list also counts anniversaries (`getUpcomingDateCards`, `rawEventCount` adds `anniversaries.length`). Anniversaries are not persisted with `settings`; their saved copy is laid on the mirror by `loadAnniversariesFromServer`, which `refreshLocalCopies()` starts in an App effect, outside `initializeApp`'s `Promise.all`. For a couple with saved anniversaries and no upcoming events, a reload onto Home shows "No upcoming events yet" until that read lands, if it lands after start-up ends. In practice it lands first: it is one IndexedDB get started beside start-up, which first awaits `storageService.init`, the bundled-message read and nine copy reads. Not observed; users are unlikely to meet it. Would settle: lay the saved anniversaries in start-up (a `showSavedAnniversaries` beside `showSavedEvents`), or count the flag only once the anniversaries copy has been read.
status: open

### DW-640: Four first-frame checks still copy the first-counted-frame block that story 15.8 moved into firstCountedFrame in first-frames.ts.
origin: spec-deferred 340958e6bb16
location: tests/support/helpers/first-frames.ts
source_spec: `tickets/epic-saved-data-on-the-first-frame/tickets/bug-settings-profile-shows-the-email-a-moment-after-the-page-plan.md`
severity: low
reason: The same eight lines (reload: first frame with the dock; otherwise the first frame after actionAt, with the two premise checks) are copied in tests/e2e/home/events-empty-first-frame.spec.ts expectLineAtOnce, tests/e2e/navigation/views-first-frame.spec.ts expectOpenedAtOnce, tests/e2e/partner/partner-past-questions-first-frame.spec.ts expectSavedDaysAtOnce and tests/support/helpers/first-frames.ts expectNotesShownAtOnce. AGENTS.md's shared-helper rule asks for one copy; a change to what counts as the first frame would have to be made five times and the copies would diverge. Pre-existing: story 15.8 only stopped adding a fifth copy.
status: open

### DW-641: Test constants PHONE_VIEWPORT (390x844) and the kit ink colours are copied into each spec instead of shared from tests/support/helpers.
origin: spec-deferred 17d3e394cf8d
location: tests/support/helpers/streak-up.ts:76 (the shared PHONE_VIEWPORT); local copies in tests/e2e/home/home-date-entry-points.spec.ts:28, tests/e2e/navigation/dock.spec.ts:22, tests/e2e/navigation/settings-navigation-rules.spec.ts:35 and tests/e2e/settings/ anniversary-pages:25, date-pages:32, dates-list:35, event-pages:26, new-date-forms:29, partner-page:24, settings-stack:22, settings-touch-floor:29 (.spec.ts); ink at tests/e2e/notes/notes-kit.spec.ts:34-37 and tests/e2e/daily/streak-week-today.spec.ts:34; line numbers at main `236fb147`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-today-s-flame-in-the-streak-week-row-is-filled-once-both-hav-plan.md`
severity: low
reason: PHONE_VIEWPORT = { width: 390, height: 844 } is declared locally in partner-page, new-date-forms, date-pages, event-pages, anniversary-pages, settings-stack and home-date-entry-points specs, and story 16.1's streak-week-today.spec.ts adds another; the kit ink RGB values are also in notes-kit.spec.ts:35-36. AGENTS.md asks for a shared helper that the specs import. Pre-existing pattern; consolidating it touches specs outside this story, so a change to the phone size or the ink token needs one edit per copy. 2026-12-04 triage: streak-week-today.spec.ts no longer declares PHONE_VIEWPORT; it imports the one story 16.2 (`7d216ee2`) exported from tests/support/helpers/streak-up.ts:76 (`a55f3827`), as eleven other specs do. Eleven specs still declare their own (the entry named seven), and eight more type `{ width: 390, height: 844 }` in place: login-kit, home-kit, theme-sweep, love-notes-load-failed, notes-kit, partner-streak, birthdays-wedding and settings-kit. streak-week-today.spec.ts:34 still types the ink values notes-kit.spec.ts:34-37 holds.
status: open

### DW-642: logout.spec.ts "the server ending the session elsewhere, then sign in" fails now and then with "Network errors detected".
origin: spec-deferred ed872ec53b3a
location: tests/e2e/auth/logout.spec.ts:278
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-the-first-screen-after-sign-in-already-shows-the-right-dock-plan.md`
severity: low
reason: Seen by the story 16.3 build in 1 of 4 runs with src/App.tsx and LoginScreen.tsx reverted to the baseline (e077fdac), so it predates this change; it passes when run alone. Cause UNVERIFIED: which request the network-error monitor caught was not recorded. 2026-12-04 triage: the request the monitor caught is recorded in 1f64164f (2026-12-02, PR #566, on main): get_daily_day sent with no user token after the session ended, answered 401 and discarded by the app. That commit gives the test its own watcher, watchFailedRequests (tests/support/helpers/failed-requests.ts).
status: done 2026-12-04
resolution: Close it: the test was corrected on 2 December and that correction is on main.

### DW-643: A page kept in memory past midnight keeps yesterday's orange streak until its re-read answers, and for good when that read fails (the rest of DW-605 after story 16.4).
origin: spec-deferred 5a15d593df94
location: src/stores/slices/dailyStreakSlice.ts:147
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md`
severity: medium
reason: Story 16.4 re-dates the streak only where the saved copy is read (streakOnDay in readSavedStreak), and showSavedStreakStep lays that copy over an empty store only (`get().coupleStreak === null`, src/stores/slices/dailyStreakSlice.ts). A page that was backgrounded overnight and brought back with no reload, or left on screen across midnight, still holds yesterday's answer in the store: useDailyDayRereads calls loadCoupleStreak on `visibilitychange` and at 00:00:05, the guard skips the saved copy, and the dock fire, Daily's chip and the Partner card stay orange until the server answers, or for good offline. The ticket puts "an app left open across midnight whose re-read fails" out and says "this story covers opening the app", so the build did not change it. How often the iPhone app resumes rather than starts fresh is UNVERIFIED, so the grade is the higher one. A fix would pass the store's own streak through streakOnDay when a read starts; that changes what an app left open shows, which the ticket excludes, so it needs the product owner's decision. Same root as DW-605, whose offline-start half this story fixed; file as one with it. Found by the story 16.4 review.
status: done 2026-12-03
resolution: `loadCoupleStreak` passes a streak already in memory through `streakOnDay` before the read starts, and the store shows the server's own answer through it when that lands dated before the device's date (src/stores/slices/dailyStreakSlice.ts), so an app kept open or behind past midnight leaves yesterday's orange at once and stays right when the read fails; the stored copy is unchanged. `fix(daily): a streak dated before the device's date is shown on the device's date` and its review fix; tests/unit/stores/coupleStreakPastMidnight.test.ts and the past-midnight test in tests/e2e/daily/streak-new-day.spec.ts.

### DW-644: A saved orange streak read in a later calendar week shows the saved week's flames under this week's weekday letters, with no today slot, until the server answers.
origin: spec-deferred bcd7b3d68d8a
location: src/services/dailyStreakCopy.ts:74
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md`
severity: low
reason: streakOnDay (src/services/dailyStreakCopy.ts) hands a saved `calendar_week` that does not hold the device's date on exactly as saved, and StreakRow draws it: on a Sunday after a Saturday save, or any later week, Daily's strip and the Partner card show last week's seven flames under S M T W T F S with none marked today, so last week's done dates read as this week's. Story 16.4's screenshots new-week-daily.png and new-week-partner.png (tests/e2e/daily/streak-new-day.spec.ts, "a streak saved in an earlier week") show a Saturday flame filled orange on a Wednesday. The dock fire, the chip and the card are right (plain and grey). Before story 16.4 the same stale week showed with its last date drawn as today's done flame, so this is not new; that story took the today mark off. Rare: the row is only on Daily and the Partner page, and online the server's answer has usually arrived before either is opened, so it shows on a slow answer or offline in a new week; that is why it is filed rather than rejected. Showing the new week instead means building a calendar week on the device, which goes past the owner's exception "for the day change only" (2026-12-02), so it needs the owner's decision. Found by the story 16.4 review.
status: done 2026-12-03
resolution: `streakOnDay` builds the device's Sunday-to-Saturday week when the saved `calendar_week` does not hold the device's date (open up to the device's date, upcoming after), so the row shows this week with today marked and no flame under the wrong letter (src/services/dailyStreakCopy.ts). Same commits as DW-643; tests/unit/services/dailyStreakCopy.test.ts and 'a streak saved in an earlier week shows this week with today marked' in tests/e2e/daily/streak-new-day.spec.ts.

### DW-645: A both-answered push taken late can replace a newer saved streak of the same date, so the dock can lose its orange fire until the server answers, or for good offline.
origin: spec-deferred 64af0f6dbbb6
location: src/services/pushedStreak.ts:65
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: mergePushedStreak drops a pushed streak only when the saved copy's date (the last day of its week) is later (savedCopyIsNewer, src/services/pushedStreak.ts). On the same date it always replaces the copy, and showSavedStreakStep then lays it over what is shown. The plan assumed a both-answered push always says today is done; it does not: a late second pick on yesterday's question sends a push whose streak is dated today with today not done (tests/api/push-daily-picks.spec.ts asserts exactly that payload). If such a push is delivered or taken after the app saved a later answer of the same date (Apple holds a push for a phone that is off; on the simulator a push for a closed shell arrives a second after the launch, after start-up's own read), the older streak replaces the newer copy: online for the length of one server read, offline until the next answer. It needs a late delivery and a state that changed in between, so it is rare; that is why it is filed rather than rejected. A fix needs a decision: either the push carries the instant it was read at and the copy keeps one too, or a same-date push never moves today's state back (as mergeDailyDay never moves a day back). Found by three reviewers of story 16.5.
status: open

### DW-646: At start-up a pushed streak can be laid over the server's answer when that answer lands during the saved-streak step's two storage reads.
origin: spec-deferred 0aca8564563f
location: src/stores/slices/dailyStreakSlice.ts:191-204 (`showSavedStreakStep`)
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: showSavedStreakStep (src/stores/slices/dailyStreakSlice.ts) sets the store when `pushed` is true whatever is shown, and showSavedStreak's isCurrent does not include the read counter. Start-up's showSavedStreak and the refresher's loadCoupleStreak share one take and both learn `pushed`; if the refresher's server answer were set between showSavedStreak's take and its own set, the pushed streak would replace that answer in the store until the next streak read (the copy ends up the server's). The window is two IndexedDB reads against a whole network round trip that starts after the same reads, so it was not reproduced and is very unlikely; filed as rare but real. A fix: remember what was shown when the step began and overwrite only if it is still that, with a test that holds a storage read open.
status: open

### DW-647: The both-answered push waits on the couple_streak read with no time limit, so a read that stalls instead of failing could hold the push until the function is killed.
origin: spec-deferred 05b625c12aa6
location: supabase/functions/send-push/handler.ts:672
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: medium
reason: handler.ts reads the streak in the same Promise.all as the name, devices and badge reads (readPushedStreak). A rejection or a non-object answer is caught and the push goes out without the streak, but nothing bounds how long the read may take. The three older reads in that Promise.all are unbounded too, so a stalled database already held the push before this story; what is new is one more call, to a heavier function. Unverified: whether couple_streak can stall on its own while the other reads answer was not shown. What would settle it: the hosted function's logs and durations for daily_both_answered after deploy, or a load test of couple_streak for a pair with a long history (see DW-518). A fix would race the read against a short timeout and send without the streak. Added 2026-12-03 (epic 16 retrospective): the streak read starts in the same Promise.all as the devices read (handler.ts lines 667 to 672), so it also runs when the recipient has no registered phone and no push will be sent; a fix should read it only once a device is known. (declared severity: medium (unverified))
status: open

### DW-648: Nothing checks after a deploy that the hosted send-push can read couple_streak; a failure there only logs, and every both-answered push would go out without its streak.
origin: spec-deferred 5dd83795b38e
location: supabase/functions/send-push/index.ts:183
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: medium
reason: By design a failed streak read is logged with console.error in the Edge Function's log and the push is sent as before, so a hosted failure (a grant or signature that differs from the local stack's) would show nowhere a person looks. Every check of story 16.5 ran against the local stack. Unverified: the hosted project has the same migration that grants couple_streak to service_role, so the read is expected to work. What would settle it: after the deploy, read the newest hosted push_requests row whose daily_pick_id is set and confirm its payload holds `streak` and aps['mutable-content']. (declared severity: medium (unverified))
status: open

### DW-649: AGENTS.md's new sandbox-push line forbids printing a device push token or passing it as an argument, but sim push-token prints it and --token passes it.
origin: spec-deferred dafd78a225db
location: AGENTS.md:43
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: The line story 16.5 added under Running and verifying ends "Never print, write or pass as an argument the three APNS_* values or a device's push token." The driver the same line documents does both with the token: `sim push-token` prints it for a check to capture, and `sim sandbox-push --token TOKEN`, `sim banner --sandbox --token TOKEN` and `apns-send.mjs TOKEN FILE` take it as an argument. The team id is also already public as DEVELOPMENT_TEAM in ios/App/App.xcodeproj/project.pbxproj. The rule that holds: the key and the key id are never printed, written or passed as an argument; a push token never goes into a plan, a report, a commit or a saved output. Deferred because a review may not edit AGENTS.md; the sentence should be reworded to that. 2026-12-04 triage: b752b7aa (2026-12-02) reworded the sentence, now at AGENTS.md:43: a push token is printed and passed only between the driver's own commands and never put in a plan, a report, a commit or a saved output. The line still keeps all three APNS_* values out of output and arguments, team id included, which matches scripts/sim-driver/sim:884-887.
status: done 2026-12-04
resolution: Close it: the line was reworded on 2026-12-02 (b752b7aa) and now matches what the tool does.

### DW-650: UNVERIFIED on a real iPhone: the simulator holds a push for a shell closed about 18 s or more until it next runs; a phone doing the same would never open orange from closed.
origin: spec-deferred 703270606dbc
location: scripts/sim-driver/README.md
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: medium
reason: Seen on the iOS 27.2 simulator on 2026-12-02: when the shell's process ends, SpringBoard moves its push topic "from Enabled to Opportunistic", and about 18 s later the simulator's push service tells Apple. From then on Apple answers 200 and holds the push until the shell next runs (a push to a shell closed for 3 minutes did not arrive in 60 s and arrived within a second of `xcrun simctl launch`). The simulator proof therefore pushes within a second or two of closing the shell. If a real phone held a push for a closed app the same way, the banner would not show while the app is closed and the notification extension would run only after the app was opened, so the closed case of story 16.5 would do nothing there (the background case is not affected). Whether a phone does this is unverified; pushes to a closed phone are the app's existing feature, which suggests it does not. What would settle it: after the reinstall, close the app on the owner's phone for a minute, have the partner answer (declared severity: medium (unverified)) 2026-12-04 triage: the reason above lost the end of its last sentence. The source plan (line 58) ends: What would settle it: after the reinstall, close the app on the owner's phone for a minute, have the partner answer second, and see whether the banner arrives and the app opens on the orange fire.
status: open

### DW-651: PushedStreakStore.take reads streak.json and then deletes it, so a push the notification extension saves between the two steps is deleted unread.
origin: spec-deferred 0c7040dd2bbf
location: ios/App/Shared/PushedStreakStore.swift:60
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: take (ios/App/Shared/PushedStreakStore.swift) reads the file with Data(contentsOf:) and then calls removeStreak(); the extension is another process and can write a newer streak.json in between, which the delete then removes while the older one is returned. The window is microseconds and a server read follows every take, so online the server's answer corrects it at once; offline the older pushed streak would show. Not reproduced; filed as rare but real. A fix: move the file aside first, then read and delete the moved file, with a case in scripts/pushed-streak/main.swift; it is a native change, so it needs a shell rebuild and the simulator check again.
status: done 2026-12-04
resolution: Close it: the window is microseconds, the server corrects the streak at once, and a fix would need a new install on both phones for something nobody would see.

### DW-652: A pushed streak from a former partner (a late push after re-pairing) replaces the current pair's saved streak, which then shows nothing offline until the server answers.
origin: spec-deferred 95611a4234d6
location: src/services/pushedStreak.ts:104
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md`
severity: low
reason: mergePushedStreak checks the push's user_id but not its partner_id (src/services/pushedStreak.ts): it saves the streak tagged with the push's partner. readSavedStreak shows a copy only for the current partner, so a streak pushed for an earlier pairing and delivered late is never shown, but it has replaced the current pair's copy, and an offline start then has no saved streak until the server answers and rewrites it. It needs an account that changed partner and a push held from before the change, which this couple app is unlikely to see; filed as rare but real. A fix would pass the current partner into mergePushedStreak and drop a push for another one.
status: done 2026-12-04
resolution: Close it: it needs a change of partner, which the app has no way to make, and the server's next answer would put the streak right anyway.

### DW-653: Past midnight, a day left on screen whose re-read fails keeps the "Today's question" label above yesterday's date.
origin: follow-up build to the epic 16 retrospective (S2, S3), 2026-12-03
location: src/components/DailyQuestion/DailyQuestion.tsx:200 (`StreakHeader`, :189-225)
severity: low
reason: `StreakHeader` always titles the day "Today's question". When the app is kept open or behind past midnight and the day's re-read fails or the app is offline, `dailyDaySlice` keeps the day on screen unless a saved day for the new date exists, so the label sits above yesterday's date (seen in the past-midnight screenshot of tests/e2e/daily/daily-streak-up-waits.spec.ts: "Today's question / Tuesday, December 1" on 2 December). The streak beside it is now on the device's date, and the sentence and Waiting card are hidden when the streak marks that day done; the label is the part left. Fixing it needs either new words for a day that is not today or hiding the label, which is the owner's choice.
status: open
decision: 2026-12-04 fix-now — as recommended (answer 5: As recommended.)

### DW-654: A day on screen with no own pick, beside a streak that marks its date done, still says the partner "hasn't picked yet" and offers Send.
origin: follow-up build to the epic 16 retrospective (S2), 2026-12-03
location: src/components/DailyQuestion/DailyQuestion.tsx:428-432 (`DayCard`, the `partnerStatus` line)
severity: low
reason: The streak marks a date done only when both have answered, so the saved day can be `none` beside it only when the own pick was made on another device and this one has not read it yet (a pushed streak opened offline, or a failed day read). `streakSaysDayDone` hides the "Your half is in" sentence, the Waiting card and the nudge sheet for a saved `me` day; the `none` and `partner` states were outside that fix, so the card still reads "<partner> hasn't picked yet" with the two choices and Send. Offline, a pick sent then is queued as any offline pick is; online, the server answers with the day it already holds, so Send brings the reveal. Needs two devices on one account, so rare.
status: open

### DW-655: The +1 wait reads the streak's seven-date week, so a half-answered day seven or more dates old, left on screen beside a streak whose today is not done, is not held back.
origin: follow-up build to the epic 16 retrospective (S2), 2026-12-03
location: src/components/DailyQuestion/streakClaimWait.ts:56-59 (`streakSaysDayDone`)
severity: low
reason: `streakSaysDayDone` looks the day on screen up in `streak.week`, the seven dates ending on the streak's date. A day seven or more dates before the streak's date is not in it, so a grey or blue streak cannot make the +1 wait beside it or hide the Waiting card (an orange streak still waits beside any day that is not its own date answered by both). Reaching it needs the same day on screen for a week with every day read failing, while streak reads succeed.
status: done 2026-12-04
resolution: Close it: the server tells the phone about the last seven days only, and reaching this takes a week of failed loads beside working streak loads.

### DW-656: After a both-answered push, Daily opened offline plays the +1 and shows the orange badge while the card still says "Your half is in", and the +1 does not replay when the reveal loads.
origin: epic 16 retrospective (S2), 2026-12-03
location: src/components/DailyQuestion/DailyQuestion.tsx:753-776 (the +1 claim waits for any finished day read, `readFor`) and 864-871 (the "Your half is in" sentence); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: medium
reason: Read in the code, not run. The push carries the streak but not the day's question (story 16.5). When the app is opened offline after the push, or the day's read fails, the saved day is still `me` while the saved streak says today is done: the +1 is claimed and played, the badge is orange, and the card says the streak lights up when the partner answers. The claim is recorded, so the +1 does not play again when the reveal loads. A follow-up build on the local branch `fix/streak-day-edges-and-plus-one-wait` changes this (`db30fb67`, `7f97a638`, `2d494215`: the +1 waits for the day's own answer and Daily hides what the streak contradicts); it is not merged and has no pull request as of 2026-12-03. Close this entry when that change reaches main; until then the fault is on `loop/integration` and on pull request #566.
status: done 2026-12-03
resolution: the +1's claim waits while the streak marks the date of the day on screen as done and that day is not answered by both (`claimWaitsForDay`, src/components/DailyQuestion/streakClaimWait.ts), so nothing plays or is stored until the day's own answer arrives, and Daily hides the "Your half is in" sentence, the Waiting card and the nudge sheet meanwhile (`streakSaysDayDone`). Reproduced in the browser before the fix, in both the pushed-offline and the failed-day-read forms: tests/e2e/daily/daily-streak-up-waits.spec.ts. `fix(daily): the streak's +1 waits for the day's own answer` and the two fixes after it.

### DW-657: A saved streak that is grey or blue and dated before the device's date is shown unchanged, so the week row marks yesterday's slot as today until the server answers, and for good offline.
origin: epic 16 retrospective (S3), 2026-12-03
location: src/services/dailyStreakCopy.ts:65 (`streakOnDay` returns any streak that is not orange as saved); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Verified in the code; as built, not a slip: story 16.4's ticket moved "today" to the device's date only for a saved orange streak, and `tests/unit/services/dailyStreakCopy.test.ts` pins it. It is the same-week twin of DW-644 and goes past the "day change only" exception the owner approved for story 16.4, so widening it was the retrospective's open question 2. A follow-up build on the local branch `fix/streak-day-edges-and-plus-one-wait` changes this (`13ce0427`, `d9d26629`, with AGENTS.md's Daily streak line reworded in `e80ae004` and `eaef92b0`); it is not merged and has no pull request as of 2026-12-03. Close this entry when that change reaches main.
status: done 2026-12-03
resolution: `streakOnDay` moves any streak dated before the device's date, grey and blue included, to the device's date (src/services/dailyStreakCopy.ts); the owner asked for the wider rule on 2026-12-02 and AGENTS.md's Daily streak line states it. `fix(daily): a streak dated before the device's date is shown on the device's date`; tests/unit/services/dailyStreakCopy.test.ts and 'a grey streak saved yesterday opens with the device's date as today on every frame' in tests/e2e/daily/streak-new-day.spec.ts.

### DW-658: A both-answered push that lands in the same instant as a log-out can leave the outgoing account's streak file in the shared folder of the signed-out iPhone app until the next sign-in.
origin: epic 16 retrospective (S4), 2026-12-03
location: ios/App/Shared/PushedStreakStore.swift:45-54 (`save`) against 79-82 (`clear`); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Verified in the code, not reproduced. `save` reads the registered account, then writes `streak.json`; the notification extension is another process, so a log-out's `clear` can run between the two steps, and the file is then written after the folder was emptied. Nothing shows it: with no account registered the next `take` deletes any waiting streak and hands nothing over, and a streak for another account is deleted unread (lines 60-76). The cost is one account's streak file left on a signed-out phone until the next sign-in. A fix is a native change (write, then re-check the account and delete on a mismatch, with a case in `scripts/pushed-streak/main.swift`), so it needs a shell rebuild, the simulator check again and a reinstall. Sits beside DW-651, the same store's read-then-delete gap.
status: done 2026-12-04
resolution: Close it: the app deletes that file unread at the next sign-in and never shows it, and a fix would need a new install on both phones.

### DW-659: Unseen: in the iPhone app, after a Google sign-in the sign-in wait shows "Signing in..." with a spinner on the password button, which was not used, while the Google button still reads "Redirecting to Google...".
origin: epic 16 retrospective (S6), 2026-12-03
location: src/components/LoginScreen/LoginScreen.tsx:132 (`isLoading = submitting || signingIn`), 369-380 (the password button) and 401-405 (the Google button); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Read in the code, never seen on a screen: no test and no screenshot covers it. Story 16.3's wait raises `signingIn` for any sign-in from the login screen, and the password button shows its spinner and "Signing in..." whenever `isLoading` is true, whichever button started the sign-in. In the shell the Google sign-in sheet returns to the login screen, so both buttons could show a busy state for up to 1.5 s. What would settle it: a Playwright screenshot of the login screen with `signingIn` raised after the Google path, at 390x844; then decide which button, if either, shows the wait.
status: open

### DW-660: Nothing ties the iPhone app's field names for a pushed streak to the push the server really sends; its test and the simulator proof both use a push written by hand.
origin: epic 16 retrospective (V5), 2026-12-03
location: supabase/functions/send-push/payload.ts:106-110 (`PushedStreak`); ios/App/Shared/PushedStreakStore.swift:46-48; scripts/sim-driver/check-pushed-streak.zsh:255-277 (`make_payload`); line numbers at `loop/integration` `650e36ec`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Verified in the code. The pushed streak's shape is written three times, in three languages: the server (`payload.ts`), the iPhone app (`PushedStreakStore.swift` reads `kind`, `streak` and `streak.user_id`) and the web code (`PushedStreakSchema`). `tests/api/push-daily-picks.spec.ts` parses the server's recorded push with the web code's schema, so those two are tied. The Swift side is checked only by `scripts/pushed-streak/test.zsh` and by `check-pushed-streak.zsh`, and both build their push by hand, so renaming a field on the server would fail neither while the app silently kept nothing. A fix: feed the Swift check a payload file that the API spec (or the Edge Function's own test) writes from the server's real output.
status: open

### DW-661: Epic 16's specs repeat each other's steps: the Settings log-out, the sign-in form, the every-frame fire check, the on-screen check and the saved-streak type are each written in two or three files.
origin: epic 16 retrospective ("The same thing written twice by different tickets"), 2026-12-03
location: tests/e2e/auth/logout.spec.ts:72-79 and 213-227; tests/e2e/auth/sign-in-first-frame.spec.ts:106-119 and 271-285; tests/e2e/daily/streak-pushed.spec.ts:68, 202-207, 264-270, 320-325 and 345-365; tests/e2e/daily/streak-new-day.spec.ts:91 and 117-179; tests/e2e/daily/streak-week-today.spec.ts:70-86; tests/support/helpers/streak-up.ts:88-136; tests/support/helpers/throwaway-account.ts:45-52; tests/e2e/notes/notification-bell.spec.ts:398-411; line numbers at main `236fb147`
source_spec: `tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md`
severity: low
reason: Verified in the code. Each story's build wrote its own copy because it did not know the other's, against AGENTS.md's shared-helpers rule. (1) Logging out from Settings with the `**/auth/v1/logout**` interception: logout.spec.ts, sign-in-first-frame.spec.ts and streak-pushed.spec.ts. (2) Filling in the sign-in form: `signInAgain` (logout.spec.ts) and `signInWithHeldReads` (sign-in-first-frame.spec.ts), beside the older `signIn` in throwaway-account.ts. (3) "Every frame shows this fire": helpers in streak-new-day.spec.ts, three hand-written loops in streak-pushed.spec.ts. (4) "Inside the screen and clear of the dock": `expectRowOnScreen` (streak-week-today.spec.ts) and `expectBarButton` (streak-up.ts). (5) `type SavedStreak`, identical in streak-new-day.spec.ts and streak-pushed.spec.ts. The phone screen size is DW-641, not repeated here. Move each to `tests/support/helpers/` and import it; the unmerged follow-up branch `fix/streak-day-edges-and-plus-one-wait` reworks several of these files, so check what is left once it lands. 2026-12-04 triage: the follow-up branch `fix/streak-day-edges-and-plus-one-wait` landed as PR #572 (`27349327`) and all five items are still on main at `236fb147`; the lines moved, so the location is updated. tests/e2e/notes/notification-bell.spec.ts:398-411 holds a fourth copy of the Settings log-out with the `**/auth/v1/logout**` interception.
status: open

### DW-662: Once in a full browser-test run, a reply the sender had just sent was missing from the sender's own Love Notes thread while the partner's thread showed it.
origin: proof runs for PR #573 (numbered Playwright runs), 2026-12-03
location: src/stores/slices/notesSlice.ts:1414-1420 (fetchNotes keeps only notes that still carry a tempId); tests/e2e/notes/love-notes-reply.spec.ts:361 (`expectBox(noteOn(own, first), ownSide)`, the check that failed; line number at `236fb147`)
source_spec: none
severity: medium
reason: Seen once, not reproduced. In one of two full `tests/e2e` runs going side by side (run 1, pairs 2 and 3; the other run passed 495 of 495), the check that the sender's own thread shows the reply with its question box timed out: the box was found three times but not visible, and the failure screenshot of the sender's page shows only the earlier plain note, with the reply gone, while the partner's page shows the reply and its box. The note's text is unique to the test and both pages are the run's own pair, so another run's accounts are not involved. The test then passed 16 times in a row on its own and 10 more times in each of two runs going at once (with `love-notes-realtime.spec.ts`). Not established: whether the app can drop a just-sent note from the sender's thread (for example a thread read that was answered before the insert and lands after it) or the test reads the thread at a moment the app is entitled to redraw it. Start from `notesSlice.sendNote` and the `love-notes` copy's refresh. 2026-12-04 triage: the question the entry leaves open is answered from the code, not from a run: the app can drop the note. fetchNotes rebuilds the thread from the server page plus the notes that still carry a tempId (notesSlice.ts:1414-1420, :1448); a note the drain has confirmed (confirmOptimisticNote, :1090) or the partner's broadcast added (addNote, :1638) has none, so a page read before the insert and applied after it (:1451) drops the note and saves the copy without it (:1453). The test sends straight after opening Love Notes (love-notes-reply.spec.ts:357-358), while the mount's read is in flight.
status: open

### DW-663: AGENTS.md's day-change wait rule does not say waitClearOfDailyTurns takes the turn hours to avoid, so a spec whose pages sit in fixed zones has no pointer to it.
origin: spec-deferred 3c1ba0436632
location: AGENTS.md:78
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-browser-tests-no-longer-fail-when-a-run-crosses-a-day-change-plan.md`
severity: low
reason: Story 17.1 gave `waitClearOfDailyTurns(testInfo, timeZone?, turnHours?)` and `msUntilClearOfDailyTurns` an optional list of whole wall-clock hours that replaces 00:00 and 08:00 (`tests/support/helpers/events.ts`); `tests/e2e/daily/daily-late-answer.spec.ts` passes 10 and 11 on UTC, the midnights of Pacific/Kiritimati and Pacific/Pago_Pago. AGENTS.md, Known pitfalls ("A test that seeds or reads a date from the host clock calls `waitClearOfDailyTurns(testInfo)`...") still names only "midnight and 08:00; pass 'UTC' where the data turns on UTC". The story could not edit AGENTS.md: INV-1 keeps it to test files and INV-2 sends any other change to the ledger. Fix: add to that rule that a test whose data turns at other hours passes them as the third argument. Found by the story's review (2026-12-03, quick lens).
status: open
decision: 2026-12-04 fix-now — as recommended (answer 6: As recommended.)

### DW-664: A seeded Settings date can still leave a bell reminder on the pool pair when a test holds it across 9:00 on a reminder day.
origin: spec-deferred e38a1dc43a6d
location: tests/support/helpers/pair-dates.ts
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-settings-date-tests-check-dates-they-seeded-themselves-plan.md`
severity: low
reason: seedPairDates (tests/support/helpers/pair-dates.ts) stamps each seeded date's updated_at with the seed instant, so the local stack's date-reminder-lines job (every 5 minutes) passes over it: plan_date_reminder_lines keeps a line only when its 9:00 moment is at or after the date's changed_at (supabase/migrations/20261129030000_server_date_reminder_lines.sql:202). One window is left: a test that seeds before 9:00:00 in the account's stored zone and still holds the date when the job's 9:00 tick runs, on one of the days the fixed dates have a line (own birthday 4 Apr: 4-5 Mar, 28-29 Mar, 3-5 Apr; partner birthday 23 Nov: 23-24 Oct, 16-17 Nov, 22-24 Nov; the start date 15 Jun and wedding date 18 Sep the same way when the pair's couple_settings row already existed). The job then inserts notifications rows of kind date_reminder and date_reminder_lines_written rows for both partners; teardown restores only the seeded columns and the row audit does not count notifications (tests/support/helpers/row-audit.ts), so they stay on the pair. The two tests hold their dates for about 3 seconds, so this is about one run in a million; not reproduced. A full fix would wait clear of 9:00 in the pair's stored zone before seeding, or delete the pair's date_reminder rows at teardown. Filed rather than fixed because either adds a guard for a state not shown to occur. 2026-12-04 triage: three specs call seedPairDates now, not two: tests/e2e/home/together-card-years.spec.ts:70 (story 17.10) seeds a start five years and three days before the page clock, whose next reminder day is about eleven months away, so it adds no exposure.
status: done 2026-12-04
resolution: Close it: never seen, far less than one run in ten thousand, and it would only leave a stray line on a test account.

### DW-665: Specs that arm a plain read observer just before a reload can fail with "No response received" when the page being left starts the same read.
origin: spec-deferred 148f846076d1
location: tests/e2e/daily/daily-pinned-line.spec.ts:178
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-browser-checks-after-a-reload-wait-for-the-server-s-answer-plan.md`
severity: low
reason: `interceptNetworkCall`'s observe mode (and the standalone `observeOn`) takes the first matching request whichever document sent it, and throws when the reload cuts that request off. Story 17.3 met it in `tests/e2e/daily/daily-pinned-line.spec.ts`, test 12.3-E2E-004: 1 failed of 37 on the first full run of the ticket's eight-spec command, then 3 of 3 with the order forced (a held day read started on the page being left after the observer was armed). That test now uses `observeReadAfterNavigation` (`tests/support/helpers/read-after-navigation.ts`), which takes only a read the loaded document sent. The same pattern is left in the same file's second-session reload (`observeOn` on `DAILY_DAY_READ`, then `second.reload()` at line 184): Daily re-reads the day on every channel join (`useDailyPickListener.ts:81-82`), and `second` joined long before, so the exposure there is small and it was not reproduced. No other spec was swept. UNVERIFIED: how many other sites arm a plain observer before a `reload` or `goto` on a read the page being left starts by itself (the bell's lines on every channel join and every 30 seconds, the daily day on every channel join). Fix: sweep `tests/e2e` for that pattern and switch each site to `observeReadAfterNavigation`. Found by story 17.3's build and its review (2026-12-03, quick lens). Epic 17 retrospective R2, 2026-12-04, checked on main at `2da62a63`: three more sites arm a plain observer right before a reload, none reproduced as a failure: `tests/e2e/notes/love-notes-reply.spec.ts:282-293` (`reloadThread`: `observeOn` on `LOVE_NOTES_READ`, then `page.reload()`, then a wait for `notesIsLoading` false), `tests/e2e/settings/date-pages.spec.ts:133-135` (`interceptNetworkCall` on `COUPLE_SETTINGS_READ`, then `page.reload()`) and `tests/e2e/navigation/settings-navigation-rules.spec.ts:117-122` (`interceptNetworkCall` on `UPCOMING_EVENTS_READ`, then `page.reload()`, then a wait for `eventsIsLoading` false, which can already be false before the reloaded page asks the server). The sweep this entry asks for covers them. 2026-12-04 triage: swept every `.reload()` under tests/e2e and tests/support at 236fb147: twenty sites arm a plain observer right before a reload, in fourteen specs and tests/support/helpers/settings-screen.ts:87 (reloadDatesList). Seven watch DAILY_DAY_READ (daily-pinned-line:178, daily-question-after-pick-nudge:67, daily-question-pick-and-reveal:110 and :138, daily-streak-up:77, daily-streak-milestone:79, daily-question-write-tomorrow:50), two LOVE_NOTES_READ (love-notes-reply:283, display-name-setup:399), five COUPLE_SETTINGS_READ (couple-start-date:136, date-pages:133, birthdays-wedding:247, :335, :360) and six a glob that pins query parameters (settings-navigation-rules:117, settings-screen.ts:87, events-history-pagination:491, display-name-setup:132 and :195, account-data:168). The fix as written needs one more step: pathOfRead (read-after-navigation.ts:57-64) refuses a glob that pins query parameters, so those six cannot switch until the helper accepts them. Sites before a `goto` were not swept.
status: open

### DW-666: No test pins the events page cap: a 500-page getEventsPage request cut down to one page still passes every unit test.
origin: spec-deferred 0df2a05c018b
location: tests/unit/services/eventsService.test.ts:322
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-service-unit-tests-fail-when-the-error-or-query-they-name-is-plan.md`
severity: low
reason: tests/unit/services/eventsService.test.ts, "never asks one request for more rows than PostgREST returns", checks only an upper bound (range.to + 1 <= 1000). MAX_EVENTS_PAGES_PER_READ (src/services/eventsService.ts:276) is 19; lowered to 1, a 500-page request reads one page per window and the test stays green. A search of tests/ and src/ for the constant, "19 * PAGE_SIZE" and "to: 950" finds no assertion on the cap or its range. The fix the source names (verified-findings-2026-12-02.md, section D item 10): assert query.range equals { from: 0, to: 19 * PAGE_SIZE } in that test. Not done in story 17.4 because the story and the epic's Boundaries put that pin out of scope; found by the story's review and present before it. Low: a developer-only gap, and a wrongly lowered cap would only make a deep refresh read fewer rows, with Load more still continuing from the cursor.
status: open

### DW-667: Three checks in Settings.eventPages.test.tsx recompute daysFromToday() after the fixture was built, so they fail on a working app when a run crosses local midnight.
origin: spec-deferred 30bed6c88693
location: src/components/Settings/__tests__/Settings.eventPages.test.tsx:229
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-component-and-daily-api-unit-tests-hold-at-any-hour-and-pin-plan.md`
severity: low
reason: src/components/Settings/__tests__/Settings.eventPages.test.tsx. The file's beforeEach seeds `events: [makeEvent()]`, whose date is `daysFromToday(10)` read at that moment (settingsPageKit.tsx:46). Line 229 ("opens from its Dates row titled with the event...") later asserts the Date row against `formatListDate(daysFromToday(10), new Date())`, and line 747 ("is a date field holding the saved date...") asserts the field's value against `formatDateISO(daysFromToday(10))`; in the same test line 758 recomputes `daysFromToday(-30)` after reading it at line 750 for the save. When local midnight falls between the first read and the later one, the test expects a day later than the page shows and fails with the app right. This is the same defect as section F item 4's old line 312 (verified-findings-2026-12-02.md), which story 17.6 showed failing under a faked clock; these three lines were read, not run under one. The window is the time from beforeEach to the assertion, once a day. Not fixed in story 17.6: the story names seven findings and their narrowest fixes, and item 5 pins only "counts today as upcoming" in this file. Found by the story's review, present before it. Fix: pin `Date` in the file's beforeEach (`vi.useFakeTimers({ toFake: ['Date'] })` and `vi.setSystemTime`), as Settings.dates.test.tsx now does; the file's afterEach already restores real timers. The file is 983 lines, so the fix has room for two or three lines. No open ledger entry names this file (searched deferred-work.md for "eventPages" and "daysFromToday").
status: open

### DW-668: A love-note send's failure banner stays on screen after a later send succeeds, because a successful send clears only the database-refusal banner.
origin: spec-deferred 22f0c87a18ff
location: src/stores/slices/notesSlice.ts:1087 (text drain), :1985 (picture send), :2233 (Retry); line numbers at main `236fb147`
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-love-note-stays-in-the-box-when-the-partner-lookup-fails-plan.md`
severity: low
reason: `notesSlice.ts` clears `notesError` after a successful send only when it equals `NOTE_REFUSED_MESSAGE` (the text drain at 1018-1020, the picture send at 1924-1926, the retry at 2174-2176). Any other send reason ("TypeError: Failed to fetch", an offline sentence, "Failed to send note") stays until Dismiss is tapped or the thread loads again. So a failed partner lookup shows its reason, the person taps Send again, the note is delivered, and the failure still shows above it. Not caused by story 17.7: before it, a text note whose lookup failed set the same banner and a retyped note that then sent left it up in the same way, as an offline refusal followed by a send still does. Story 17.7 makes the sequence more likely, since the kept note is now re-sent with one tap. No test covers a refused send followed by a successful one; the new browser spec taps Dismiss between its sends. A fix changes when the banner clears, which E17-REQ-33 to E17-REQ-43 do not name (INV-9), so it was not made here. Epic 17 retrospective R10, 2026-12-04, checked on main at `2da62a63`: still no test sends successfully after a refused send with the banner left up; `tests/e2e/notes/love-notes-send-refused.spec.ts` taps Dismiss (its helper at line 145) before every send, so a fix needs a new test for that sequence.
status: open

### DW-669: The composer's picture preview box stretches across the whole row, leaving an empty grey area beside a thumbnail that is at most 200px wide.
origin: spec-deferred 357007642629
location: src/components/love-notes/ImagePreview.tsx:80
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-love-note-stays-in-the-box-when-the-partner-lookup-fails-plan.md`
severity: low
reason: Seen in story 17.7's 390x844 screenshots `picture-lookup-failed.png` and `no-partner.png`: a 160px-wide picture sits at the left of a full-width grey box, and the remove button is at the row's far right, away from the picture. `ImagePreview.tsx:80` wraps the preview in `relative inline-block`, but the wrapper is a child of the composer's `flex flex-col` column (`MessageInput.tsx`), which stretches it to the row's width; the inner `bg-card2` box (84) fills it while the image is capped at `max-w-50` (89). A real photo is capped at the same 200px, so the grey area shows for every attached picture. Pre-existing: story 17.7 does not touch `ImagePreview.tsx`. UNVERIFIED against a design: no design board for the preview was checked, so whether the box was meant to hug the thumbnail is the reading of `inline-block`, not a confirmed spec.
status: open

### DW-670: deletePhoto still deletes a photo's album row when Storage refuses the file delete by policy, because a refusal answers with no error, the same as a file already gone.
origin: spec-deferred d7252eebcb76
location: src/services/photoService.ts:452
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-photo-stays-in-the-album-when-its-stored-file-could-not-be-plan.md`
severity: low
reason: Measured on the local stack on 2026-12-03 (storage-api v1.98.8, CLI 3.4.0, supabase-js `storage.from('photos').remove([path])`, two throwaway accounts): a delete of another account's file answers HTTP 200 `[]`, which supabase-js gives as `{ data: [], error: null }`, and the file stays. A delete of a file already gone answers exactly the same. `photoService.deletePhoto` stops only on `error` (story 17.8's fix), so after a refused file delete it goes on to delete the row and the stored file is left with no row, the outcome story 17.8 fixes for a delete that answers an error. Pre-existing, not caused by story 17.8: the code before it deleted the row after any file delete. Not fixed there because E17-REQ-37 requires that a file already gone still removes the row, and the two answers cannot be told apart without another read, which E17-REQ-36 and E17-REQ-37 do not name (INV-9). Reachability UNVERIFIED. On a stack built from the migrations an owner's delete is not refused: `deletePhoto` checks `photo.user_id` first and the one `storage.objects` DELETE policy for the bucket (`20251203190800_create_photos_table.sql`) allows the owner's own folder, where uploads go. Would settle it: a read of the hosted project's `storage.objects` policies for the `photos` bucket, and of whether any `photos.storage_path` sits outside its owner's folder. A fix would list the file after a delete that removed nothing, and keep the row when the file is still there. Filed rather than rejected as an unlikely low: it is the same lost-file outcome as the bug this story fixes. Story 17.12 measured the same Storage on the same stack (2026-12-03, a throwaway spec, plan "Storage's answers, measured on this stack"): a refused delete answers no error and `[]`, and an allowed delete lists the file it removed. So a refused delete looks like a file already gone, but not like a delete that removed a file. Owner decision 2026-12-04 (epic 17 retrospective action 4): leave this deferred, because the app refuses another account's photo before it calls Storage and an owner's own delete is not refused on a stack built from the migrations.
status: open

### DW-671: On a phone the photo upload dialog's two caption hints wrap side by side with no gap and read as one muddled sentence.
origin: spec-deferred ca67b9a3ce8c
location: src/components/PhotoUpload/PhotoUpload.tsx:385
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-the-photo-upload-dialog-has-no-tags-field-plan.md`
severity: low
reason: `PhotoUpload.tsx:385` puts "Supports emoji and multiple lines" and "500 characters remaining" in one `flex items-center justify-between` row with no gap. At 390x844 with the 84 px side column the dialog's panel is 274 px wide, each hint wraps to two lines, and the two sit flush against each other, so the row reads "Supports emoji and 500 characters / multiple lines remaining". Seen in story 17.9's screenshot `upload-dialog-390.png`, both before and after the Tags field was removed. The two hints together need about 380 px on one line and the panel's inner width is 318 px on a plain 390 px phone (no side column), so they wrap there too (widths estimated from the screenshot, not measured). Not caused by story 17.9, which does not touch that row; its ticket says the caption field must not change (INV-9), so no fix was made here. A fix is a layout choice: a gap between the hints, or the countdown on its own line.
status: open
decision: 2026-12-04 fix-now — as recommended (answer 7: As recommended.)

### DW-672: Two database test files fail on a local stack that browser tests have used, because they count every account's notification rows instead of only their own.
origin: spec-deferred a6b478afd8f5
location: supabase/tests/database/55_notification_kinds.sql:143
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-server-tests-refuse-what-the-partner-request-bell-and-daily-plan.md`
severity: medium
reason: `supabase test db` (CLI 3.4.0) on the loop's shared local stack, 2026-12-03, with story 17.11's files in place: 44 of 46 files pass. `55_notification_kinds.sql` fails NOTIF-KIND-007 (have 1327, want 0), NOTIF-KIND-016 (have 426, want 0), NOTIF-KIND-019 (have 3, want 2) and NOTIF-KIND-020 (have 278, want 0), then stops at line 333 with "more than one row returned by a subquery used as an expression" after 23 of its 60 tests. `56_late_answer_notification.sql` fails NOTIF-LATE-003 (have 126, want 0). Cause, measured: `public.notifications` on that stack held 2,250 committed rows, the oldest from 2026-11-29, left by browser test runs. The failing checks count the table by kind with no account filter (55: lines 141-146, 218-222, 269-273 and 278-282, and line 333 reads "the" event row of every account; 56: line 134). With the table emptied inside the test's own transaction (`begin; delete from public.notifications; \i <file>`, rolled back, 2,250 rows still there afterwards) 55 passes 60 of 60 and 56 passes 26 of 26. Not caused by story 17.11: it changes neither file and commits no row. Not fixed here because INV-1 limits this story's diff to its three test files. A stack built fresh from the migrations has an empty table, so these checks pass there; that CI is green on them is UNVERIFIED (no CI run was read). A fix scopes each count to the file's own users, as line 153 of `56_late_answer_notification.sql` does. Reproduced 2026-12-04 on main at `2da62a63` with CLI 3.5.0 on the shared local stack: 45 of 47 files pass; 55 fails tests 7 (have 77), 16 (have 50), 19 (have 3, want 2) and 20 (have 300), then stops at line 333 after 23 of 60; 56 fails test 3 (have 92). CI's Database Tests job passes on a fresh stack (PR #579, head `0149551b`), so only local runs fail. Filed as backlog bug 10 (`_bmad-output/backlog/bug-database-tests-fail-on-a-local-stack-that-browser-tests-have-used.md`), 2026-12-04.
status: open

### DW-673: The Photos bucket has no list of accepted file types, so it stores a GIF, or a file of any type, sent straight to Storage; only the photo's album row refuses a type.
origin: spec-deferred 85c8ad64dce9
location: supabase/migrations/20251203190800_create_photos_table.sql:85
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-server-tests-accept-and-refuse-pictures-as-the-rules-say-plan.md`
severity: low
reason: Read on the local stack on 2026-12-03 (CLI 3.4.0, storage-api v1.98.8): `storage.buckets.allowed_mime_types` is NULL for `photos`; the bucket row carries only `file_size_limit` 10485760. No migration and no `supabase/config.toml` section sets a type list (`grep -rn allowed_mime_types supabase/migrations supabase/config.toml` finds only a commented-out sample). Measured the same day with a pool account signed in through supabase-js: `storage.from('photos').upload('<own id>/probe-<n>.gif', <14 bytes starting GIF89a>, { contentType: 'image/gif' })` answered with the stored path and no error, and the service client listed the file. The probe file was removed. The trace's PHOTO-10 recommendation and story 17.12's ticket say the bucket refuses a GIF. It does not: the type rule is the `valid_mime_type` check on `public.photos` (JPEG, PNG, WebP), which refuses the album ROW, already tested by `tests/api/check-constraint-error-mapping.spec.ts` (case `valid_mime_type`). Story 17.12 pins no acceptance of a GIF file, so the bucket can be given a type list without changing a test. Reach: the app itself never sends another type, since `imageCompressionService.ts:137` refuses a file outside `IMAGE_VALIDATION.ALLOWED_MIME_TYPES` before any upload and the file picker lists the same three types. A signed-in person calling Storage directly can store any file up to 10 MB in their own folder; it gets no album row, so the app never shows it, and only they and their partner can read it. UNVERIFIED: whether the hosted project's `photos` bucket has a type list (the hosted catalog was not read). Not fixed here: INV-1 keeps this story to test files and a fix is a migration (`update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'photos'`), with a test that a GIF file is then refused. `love-notes-images` has no type list and no size limit of its own either (both NULL on the local stack); its uploads go through the upload function, which checks both, but a direct upload to that bucket is held only to the file-name ending.
status: open

### DW-674: The love-notes-images bucket has no size cap or type list, so a direct upload to Storage skips the upload function's 5 MB cap, 10-a-minute limit and content check.
origin: spec-deferred 540bdf7d9ddf
location: supabase/migrations/20251205000001_add_love_notes_images.sql:12
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-server-tests-accept-and-refuse-pictures-as-the-rules-say-plan.md`
severity: medium
reason: Read on the local stack on 2026-12-03 (CLI 3.4.0, storage-api v1.98.8): `storage.buckets.file_size_limit` and `allowed_mime_types` are both NULL for `love-notes-images`. `supabase/migrations/20251205000001_add_love_notes_images.sql:12-14` creates the bucket with `id, name, public` only and no later migration changes it (`grep -rn "storage.buckets" supabase/migrations`). The bucket's INSERT policy (`20251205000002_add_mime_validation.sql`) checks only that the folder is the caller's own id and that the file name ends in jpg, jpeg, png or webp. Seen working: `tests/api/love-note-picture-access.spec.ts` (story 17.12) stores its picture with the uploader's own signed-in client, `storage.from('love-notes-images').upload('<own id>/….png', …)`, with no call to the upload function, and Storage accepts it. Reach: the app always uploads through the `upload-love-note-image` function, which checks sign-in, the 5 MB cap, the shared 10-a-minute count and the file's real contents. A signed-in person calling Storage directly is held only to the file-name ending and the stack-wide 50 MiB limit (`supabase/config.toml:106`), in their own folder; only they and their partner can read the file. UNVERIFIED: whether the hosted project's bucket has a size cap or type list (the hosted catalog was not read), and whether sign-up is open on the hosted project (`enable_signup = true` in the local config). Found by story 17.12's review. Pre-existing and not fixed there: INV-1 keeps that story to test files. A fix is a migration (a `file_size_limit` of 5242880 and `allowed_mime_types` on the bucket, or an INSERT policy that only the service role passes, since the function uploads with the caller's token today), with a test that a direct upload over the cap is refused. Story 17.12's two picture tests upload a 70-byte PNG named .png directly, so a size cap and a type list that includes PNG change neither; an INSERT policy that refuses direct uploads would need them to seed through the service client.
status: open

### DW-675: A typed password under 6 characters never shows the sign-in screen's own message: the field's minimum-length rule stops the form first, so the trace's AUTH-02 line stays open.
origin: spec-deferred df697adf87e3
location: src/components/LoginScreen/LoginScreen.tsx:359
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-sign-in-screen-tests-check-every-message-and-button-the-scre-plan.md`
severity: low
reason: Measured on 2026-12-03 at `d7683ce6` with Playwright's Chromium and WebKit against `npx vite --mode test` at 390x844: with a valid email and the password `12345` typed key by key, "Sign in" is enabled, a click sends no request to `/auth/v1/token`, and `login-error` never appears (count 0). The password field reports `validity.tooShort = true` and the browser shows its own bubble (Chromium: "Please lengthen this text to 6 characters or more (you are currently using 5 characters)."; WebKit: "Use at least 6 characters"). Cause: `src/components/LoginScreen/LoginScreen.tsx:359` gives the password field `minLength={6}`, so the browser refuses the submit before `handleSubmit` runs and the branch at lines 170-173 (`setError('Password must be at least 6 characters')`) is not reached by typing. It is reached only when the value was put in by a script (a browser counts a field as too short only after a person's own edit), which is UNVERIFIED for password managers. The trace's AUTH-02 says a password under 6 characters "shows 'Password must be at least 6 characters'". The app differs: a person sees the browser's bubble instead. "Nothing is sent" holds. Under E17-REQ-32 story 17.13 adds no test for this line and leaves it open; a component test could reach the branch only through a raw form submit, a state a typing person cannot produce. Not fixed here: INV-1 keeps this story to test files. A fix is an app choice: drop `minLength` (and `noValidate` or not) so the app's own message shows, or delete the unreachable branch and reword the trace line. DW-290 (done 2026-09-26, archived) named the same branch as "probably unreachable for typed input"; the code was left as it is. 2026-12-04 triage: the branch at LoginScreen.tsx:170-173 is not unreachable, so "delete the unreachable branch" is not one of the fixes. DW-290's resolution (archive) records a Playwright check in which a value put in by a script, as a password manager or autofill can, skips the field's minimum-length rule and reaches the branch, which then shows the sentence. The choices are to drop `minLength` so typed input shows the app's sentence too, or to reword the trace line. The story's plan corrects the same paragraph under Corrections (2026-12-03).
status: open
decision: 2026-12-04 fix-now — as recommended (answer 8: As recommended.)

### DW-676: StreakUp.test.tsx carries a second copy of DailyQuestion.celebration.test.tsx's motion/react mock instead of both files importing one shared kit.
origin: spec-deferred f24f899575c4
location: src/components/DailyQuestion/__tests__/StreakUp.test.tsx:17-47; src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:44-73
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-daily-tests-read-the-labels-and-the-1-screen-plan.md`
severity: low
reason: Found by the quick review of story 17.15 on 2026-12-03 and checked against both files. `src/components/DailyQuestion/__tests__/StreakUp.test.tsx:17-47` and `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:44-73` each build the same mock: a `byTag` map, `motionFor`, a `forwardRef` wrapper and `m: new Proxy(...)`. They differ in one thing: the new one writes `initial` and `animate` into `data-initial` / `data-animate`, the old one drops them and writes `data-motion`. AGENTS.md ("Shared test helpers") says a helper a sibling file defines locally moves to a shared file and both import it. Harm: a change to how the mock renders a motion element has to be made twice, and the two can drift. No test is wrong today. Not fixed in 17.15: the fix edits `DailyQuestion.celebration.test.tsx`, which this story's plan kept untouched (977 lines, 23 under the limit), and it is more than a direct correction: a new kit file plus an import swap in a file with about 60 tests. It is a low defect a developer meets only when changing the mock, so it is filed rather than rejected. Shared fix: one `*Kit.tsx` in `src/components/DailyQuestion/__tests__/` exporting a mock factory that takes the hoisted Reduce Motion flag, renders the plain tag and writes all three attributes (a superset of both); each file loads it with `vi.mock('motion/react', async () => (await import('./<kit>')).<factory>(motion))`, as `DailyQuestion.test.tsx:25-35` loads its shared mocks. The celebration file gets about 30 lines shorter. 54 other test files mock `motion/react` inline, each in its own shape; they are not part of this entry.
status: open

### DW-677: A custom message picked as today's and then made a draft stays today's message until the date changes: the remembered pick is honoured without checking it is still active.
origin: spec-deferred 9fe48dd0a55e
location: src/stores/slices/messagesSlice.ts:464
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-home-tests-cover-the-message-pick-the-together-card-and-upco-plan.md`
severity: low
reason: Read at 09e7928c, not run in the app. `updateCurrentMessage` (src/stores/slices/messagesSlice.ts:464) recomputes only when the remembered id is missing from `messages`; it never checks the id against `rotationPool`, the list with drafts (custom messages with `active: false`) left out. `updateCustomMessage` (messagesSlice.ts:702-750, reached from the edit form's active switch) sets `active` and reloads `messages`, and nothing removes the id from `messageHistory.shownMessages`; the only prune is the sign-out one (authSlice.ts:476-479). So a message shown today and then switched off is still today's message after a reload. Rare: the person must switch off the very message Home shows that day. Story 17.17's requirement says a draft is "never the day's message"; its new test ("updateCurrentMessage with a draft custom message > never picks the draft, on any of 30 days in a row", tests/unit/stores/updateCurrentMessageStaleCache.test.ts) covers the pick with nothing remembered, which is the trace's HOME-01 line "A custom message that is a draft is left out of the daily pick". Fix: test the remembered id against `rotationPool` at :464, with a unit test that remembers a draft's id for today and expects another message. Found by the story 17.17 review; an app change, so out of a test story (INV-1, INV-2). 2026-12-04 triage: still true at 236fb147. The check at :464 alone changes Home only at the next start: loadMessages keeps currentMessage while its id is still in `messages` (messagesSlice.ts:313) and calls updateCurrentMessage only when there is none (:319), so the fix also needs a re-pick after updateCustomMessage makes today's message a draft.
status: open

### DW-678: Six Settings test files still declare their own PARTNER, and five their own LINKED, instead of importing the two fixtures settingsPageKit.tsx now exports.
origin: spec-deferred ce7b600d35df
location: src/components/Settings/__tests__/settingsPageKit.tsx:18
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-date-page-tests-cover-no-length-limit-a-real-date-and-a-date-plan.md`
severity: low
reason: src/components/Settings/__tests__/. `grep -l "const PARTNER: PartnerInfo"` lists Settings.anniversaryPages, Settings.dates, Settings.eventPages, Settings.datePages, Settings.partner and Settings.newDatePages (.test.tsx); `grep -l "^const LINKED"` lists the first four and Settings.newDatePages. Five of the six PARTNER copies are identical to the kit's (id partner-1, Harper, linkedSince null, birthday 1991-04-04); Settings.partner.test.tsx:41 differs (linkedSince set, birthday null). Three LINKED copies equal the kit's (both dates null); Settings.dates.test.tsx:54 and Settings.datePages.test.tsx set both dates. AGENTS.md (Where things are, shared test helpers) says to import a fixture from a `__tests__/*Kit` file rather than copy it, as DW-313 did for other files. Present before story 17.18, whose review found it: that story's new file would have been the seventh copy, so it added `PARTNER` and `LINKED` to settingsPageKit.tsx:18-32 and imports them; the sibling files were left alone because the story adds tests and rewrites none. Fix: each sibling imports the kit's two fixtures and spreads its own differences over them (`{ ...LINKED, relationshipStart, weddingDate }`, `{ ...PARTNER, linkedSince, birthday }`). It removes about 12 lines from each file, which helps Settings.datePages.test.tsx (984 lines) and Settings.eventPages.test.tsx (983). No open ledger entry names it (searched deferred-work.md for "settingsPageKit", "const PARTNER", "const LINKED").
status: open

### DW-679: The already-deleted anniversary browser test fails on a working app if the app re-reads anniversaries on its own between the partner's delete and the Delete tap.
origin: spec-deferred e355fe2c48e2
location: tests/e2e/settings/anniversary-pages.spec.ts:227
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-date-page-tests-cover-no-length-limit-a-real-date-and-a-date-plan.md`
severity: low
reason: tests/e2e/settings/anniversary-pages.spec.ts, "[P1] a delete of an anniversary the partner already deleted is done, and it leaves the list". Before the admin client deletes the row the test asks the store for one more read and waits for it, which covers every read the app had started by then (the queue in src/services/accountDataQueue.ts sends them in call order). It cannot cover a read the app starts afterwards: src/hooks/useDatesChangedListener.ts re-reads on a Realtime re-join (a SUBSCRIBED after the channel's first join, line 65) and on a return to the front (line 52). Such a read answered after the delete replaces the whole list (`mirrorAnniversaries`, datesSlice.ts), the open page leaves for the Dates list (AnniversaryPages.tsx:116-118), and the tap on `settings-anniversary-delete` finds no button. UNVERIFIED as a failure: read from the code, never seen in a run (the spec passed on each of its runs in story 17.18). The window is the two admin calls and one tap, well under a second, and needs the local Realtime socket to drop and re-join inside it. `events-write-failures.spec.ts:252`, the event test this one is modelled on, has the same window for events and has no drain at all. No direct fix is known: holding the app's reads with a route would also hold the read the test relies on. Named in the story's plan (Implementation Notes, Review patch 1) and filed under the plan's exposures rule.
status: done 2026-12-04
resolution: Close it: never seen, no fix is known, and the test already waits for every read the app had started.

### DW-680: events-write-failures.spec.ts:276 asserts that no settings-date-error box shows, but that box belongs to the event page, which is already gone, so the check cannot fail.
origin: spec-deferred 082bee251e2a
location: tests/e2e/settings/events-write-failures.spec.ts:276
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-date-page-tests-cover-no-length-limit-a-real-date-and-a-date-plan.md`
severity: low
reason: tests/e2e/settings/events-write-failures.spec.ts, "[P1] a delete of an event deleted elsewhere is done, and it leaves the list". Line 275 waits for the URL `/settings/dates`; line 276 then asserts `settings-date-error` has count 0. That test id is the Error box of the event's own page (`DatePage` in src/components/Settings/DatePages.tsx:78, which EventPages renders); the Dates list's box is `settings-dates-error` (DatesPage.tsx:232). Once the URL check has passed the event page is unmounted, so the box cannot be there, and "no error is shown" rests on the URL check alone. Present before story 17.18; its review found the same line in the anniversary test the story modelled on this one, where it was replaced. Fix, as applied there: `await expect(page.getByRole('alert')).toHaveCount(0)` after the Dates heading is visible (every Settings Error box is an `ErrorBox` with `role="alert"`). Not changed in story 17.18, which adds tests and rewrites none of the existing ones.
status: open

### DW-681: Store tests that end right after a successful picture send do not wait for the send's unawaited love-notes copy write, which AGENTS.md's pitfall on fire-and-forget work forbids.
origin: spec-deferred 311e571c4abc
location: tests/unit/stores/notesSlice.reply.test.ts:216
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-love-notes-tests-run-the-real-picture-checks-and-read-the-di-plan.md`
severity: low
reason: A successful picture `sendNote` starts `void saveNotesCopy(userId, requestedInSession)` (`src/stores/slices/notesSlice.ts:1932`) and returns without waiting for it; `saveNotesCopy` logs `[NotesSlice] Failed to save the love-notes copy:` when the write fails (643). AGENTS.md, Known pitfalls: a test that starts fire-and-forget work a store action logs from waits for it to finish before it ends, because a line logged after a Vitest file ends is reported as an unhandled `EnvironmentTeardownError` and the run exits 1 with every test green. `tests/unit/stores/notesSlice.reply.test.ts` "stores the day, shows the box on the optimistic and the confirmed note, and clears the bar" (216-240) awaits the send, asserts and ends with no wait on the copy; its `afterEach` only signs the stores out. Story 17.19's review found the same in its own new test and fixed it there with `vi.waitFor(async () => expect(await copyIds()).toEqual(['server-1']))`. Pre-existing: story 17.19 does not touch `notesSlice.reply.test.ts`. UNVERIFIED: no failing run was seen, and how many other store tests end the same way was not counted (every test that awaits a successful picture `sendNote` and then ends is a candidate). CI shuffles the unit suite, so any of them can be the last test in its file. 2026-12-04 triage: line numbers moved. At main `236fb147` the picture send's unawaited write is `src/stores/slices/notesSlice.ts:1993` and `saveNotesCopy` is 702-714 (the log line is 713). The same unawaited `void saveNotesCopy(...)` is in the queue drain (1091), the sent-by-another-tab path (1023) and `addNote` (1659). A grep finds 46 picture `sendNote` call sites in nine files under `tests/unit/stores` (reply 12, sendRefused 9, idempotency 9, localCopyWrites 7, sessionGuard 3, offlineQueue 2, pictureSend 2, signInRenewal 1, queueRateLimit 1); which end on a successful send was not checked one by one.
status: open

### DW-682: The photo upload action refuses at 94.95 percent of 1 GB and warns at 79.95, a twentieth of a point before the 95 and 80 the trace states and the service's own level uses.
origin: spec-deferred 05d4acfb7409
location: src/stores/slices/photosSlice.ts:340
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-photo-upload-tests-run-the-real-check-the-limits-and-a-whole-plan.md`
severity: low
reason: `checkStorageQuota` judges its level on the unrounded percent (`src/services/photoService.ts:154-160`) and returns the percent rounded to one decimal (line 167). The store action compares that rounded figure: `quota.percent >= 95` refuses (`src/stores/slices/photosSlice.ts:340`) and `quota.percent >= 80` warns (line 351). Worked out with the service's own arithmetic on 2026-12-04: 1,019,517,862 bytes of own photos is 94.95000001 percent, which rounds to 95, so the action refuses with "Storage nearly full (95%) - delete photos to continue" while the service answers `approaching`; 1,019,517,861 bytes rounds to 94.9 and uploads. 858,456,589 bytes is 79.95000007 percent, rounds to 80 and raises "Storage 80% full - consider deleting old photos" while the service answers `none`. The refusal therefore starts about 537 KB before 95 percent of 1 GB. The trace's PHOTO-04 states "The refusal starts at exactly 95%, measured against 1 GB" (`_bmad-output/test-artifacts/trace/traceability-matrix-system.md:5547`). Recorded under E17-REQ-32: story 17.21's tests pin 94 and 95, and 79 and 80, at whole points, which pass on the app; no test names the twentieth of a point, and no failing test was written. Reach: a person whose own photos total between 94.95 and 95 percent of 1 GB is refused, shown 95%. A fix is one choice of figure for both places: the action reading the service's level, or both comparing the same percent.
status: open

### DW-683: The start-up screen does not wait for the bell's saved lines, so the bell's dot is on the first frame after a reload only by a device read finishing about 2 ms earlier.
origin: spec-deferred 565f55b4abd3
location: src/stores/slices/settingsSlice.ts:157
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-dock-bell-and-offline-strip-tests-measure-and-read-what-show-plan.md`
severity: low
reason: `initializeApp` clears the start-up screen after awaiting the saved copies of eight things (`src/stores/slices/settingsSlice.ts:157-166`: notes, partner, own profile, daily day, streak, past questions, photos, events). The bell's saved lines are not among them: they are read by `loadBellLines` step 1 (`src/stores/slices/notificationsSlice.ts:654-661`), which the local-copy refresher and `useBellListener` start on their own and nothing awaits. AGENTS.md's first-frame rule (Maintained by hand, last item) says every screen shows the data saved on the device on its first frame, and the bell's dot is in the header of every screen but Settings and Past questions. Measured once on 2026-12-04 on the local stack with a temporary probe in story 17.22's new browser test (a store subscription added by an init script, removed before the commit), on the reload with the bell's read aborted: the saved line reached the store at 474.6 ms and the start-up screen cleared at 476.7 ms, 2.1 ms later; the first frame with the dock was sampled at 487.4 ms. So the dot was on that frame, and the test's check that every frame from the first one with the dock has the dot passed on the three green runs made (42 frames counted on the measured run). No frame without the dot was seen. UNVERIFIED: whether the order can turn on a slower machine, with the 50 read lines the server keeps, or with a visit kept offline (a second device read in `withKeptVisits`). If it turns, the bell shows no dot for a frame or more after start-up. No test checks that frame: story 17.22's browser test (`tests/e2e/notes/notification-bell.spec.ts`, "[P1] SHELL-18 after a reload whose read of the lines gets no answer, and then offline, the saved line and both dots show") first asserted the dot in every frame from the first one with the dock, and with step 1 delayed by 300 ms on purpose that assertion reported 17 of 53 frames. Its review (2026-12-04) took the assertion out, because it could fail on a working app, so the first frame is unguarded until the app awaits the read. When it does, add the every-frame check back (`installFirstFrames` with `watch: ['nav-notifications-dot']`, `firstCountedFrame(recording, true)`). Not fixed in story 17.22: the fix is app code (INV-1, INV-2). It would be an action that runs step 1 alone, awaited in the same `Promise.all` as the other eight.
status: open

### DW-684: In the iPhone app a switch of accounts with no log out unregisters the device from Apple, so SHELL-25's "without unregistering" cannot be shown there and stays open.
origin: spec-deferred 35f651763089
location: src/stores/slices/authSlice.ts:422
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md`
severity: low
reason: Seen on 2026-12-04 at `083c4982` on the iPhone 18 Pro Max simulator (iOS 27.2), the shell built from the working tree against the local stack. With Casey signed in, every sign-in of Casey's was ended on the local server (a password sign-in there, then `POST /auth/v1/logout?scope=global`). Pressing Photos, "Seeded photo 1", Delete photo and Delete then showed the login form (`sim dump`: an Email field, a Password field, "Sign in"), and Casey still had the same number of photos on the server, so the delete was never sent. `sim signin other` then signed Harper in from that login form. After it `push_devices` (read as `user_id` only) held Casey's row still and a second, new row for Harper; the table's token is unique and `register_push_device` moves a row whose token another account registers (`supabase/migrations/20261031000000_push_devices.sql`), so the device had a new token, which is what an unregister from Apple followed by a new registration gives. Cause, from the code: `photoService.deletePhoto` asks `supabase.auth.getUser()` first (`src/services/photoService.ts:424`); the SDK removes the stored session when the server says it is gone (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:2726-2729`); that is a transition to signed out, so `discardAccountState` runs with no user and calls `stopPushesForSignOut` (`src/stores/slices/authSlice.ts:422`), the same clearing a log out runs, unregister included. The in-place branch (`clearDeliveredForSwitch`, `authSlice.ts:423`) needs a sign-in while another account's session is still live, and the app shows the login screen only when there is no session (`src/App.tsx:852-855`), so no screen of the shell reaches it. The other caller (`authSlice.ts:547`, a fresh sign-in whose owner marker names another account) is not reached here either: the sign-out above already cleared the marker. The trace's SHELL-25 says "switching accounts without logging out clears delivered notifications and the badge", with the stated behaviour "without unregistering". What a person sees holds and is now proven on the simulator (`switch: notification center`, `switch: badge` in `scripts/sim-driver/check-sign-out.zsh`): Notification Center and the badge are empty after the switch. "Without unregistering" does not hold on this path and stays proven only by the unit test with mocked plugins (`tests/unit/stores/signOutStopsDevicePushes.test.ts:141`). Under E17-REQ-32 story 17.23 leaves that stated behaviour open. Not fixed here: INV-1 keeps this story to `scripts/sim-driver/**`. The choice is the owner's or a developer's: reword the trace line to what the shell does (a switch is a sign-out followed by a sign-in), or keep it as a rule for the web app only, where a second tab can sign in over a live session.
status: done 2026-12-04
resolution: Close it: nothing is wrong in the app. The checklist line gets reworded at its planned re-run to say what the iPhone app does.
decision: 2026-12-04 close-accepted — as recommended (answer 10: As recommended.)

### DW-685: `sim badge` prints `badge: none` and exits 0 whenever an app is in front, whatever the icon's badge is, so a check that reads it without pressing Home first passes on a badge that is still there.
origin: spec-deferred 6ce06c9abed4
location: scripts/sim-driver/RunnerUITests/Notify.swift:444
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md`
severity: low
reason: Seen 2026-12-04 on the iPhone 18 Pro Max simulator (iOS 27.2): with the shell in front and badge 3 on its icon, `sim badge` printed `badge: none`; after `sim background` it printed `badge: 3 new items`. The step reads the Home Screen icon's value (`scripts/sim-driver/RunnerUITests/Notify.swift:444-449`) and reports `none` when it finds no value, which is also what an icon that is not on screen gives. The command was like this before story 17.23; that story's `check-sign-out.zsh` presses Home before every badge read (`look_badge`) and the README now says so, but `sim badge` itself and its `sim help` text are unchanged, so another caller still gets a wrong `none` with no error. Found by the story's review. A fix is the driver's: press Home in `cmd_badge` (which then needs a Device Hub window, as `center` does), or fail when the icon is not on screen instead of printing `none`; either needs a simulator run to prove.
status: open

### DW-686: `check-pushed-streak.zsh --only` accepts a pattern such as `'c*'`, after which no case runs and the script prints that every case passed and exits 0.
origin: spec-deferred 566eac72a462
location: scripts/sim-driver/check-pushed-streak.zsh:82
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md`
severity: low
reason: `scripts/sim-driver/check-pushed-streak.zsh:82` checks the argument with `(( ${CASES[(I)$only]} ))`, and zsh's `(I)` subscript matches a pattern, while `wants` (line 374) compares the argument to each case name exactly. So `--only 'c*'` passes the check, every `wants` is false, and the last line says "every case passed (only c*)". Story 17.23's new script copied the line and its review found it; there it is fixed with `(Ie)` (an exact match). The same one-letter fix applies here; it was left alone because that script is not part of story 17.23. Not run: read from the code, and the same line behaved so in `check-sign-out.zsh` before its fix (`--only 's*'` was accepted).
status: open

### DW-687: `check-sign-out.zsh`'s step "unregistered from Apple" assumes a simulator gets a new push token after an unregister; if Apple ever hands back the same one, the step fails on a working app.
origin: spec-deferred e8a236da50b7
location: scripts/sim-driver/check-sign-out.zsh
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md`
severity: low
reason: UNVERIFIED as a failure: it has not happened. The step (`unreachable: unregistered from Apple`, `scripts/sim-driver/check-sign-out.zsh`) passes when the local server holds 2 push rows for Casey after a sign-out with the server unreachable and a new sign-in, which is true only when the device registers under a token different from the one its old row holds. On 2026-12-04, on the iPhone 18 Pro Max simulator (iOS 27.2, Xcode 27.2), the token was new in every run with the app unchanged (3 runs: 2 full, 1 of the case alone) and the same in every run with `PushNotifications.unregister()` taken out (3 runs). Apple does not promise a new token after `unregisterForRemoteNotifications`, so another iOS or Xcode release could keep it, and the step would then fail with the app correct. What would settle it: the step's result on the next Xcode or simulator runtime; if a kept token is seen with the unregister in place, the step needs another signal for the unregister. (declared severity: low (unverified))
status: open

### DW-688: The first `sim center` after a simulator boot once printed its JSON line and exited 1 with nothing on stderr; the cause is not known.
origin: spec-deferred b272281438ee
location: scripts/sim-driver/sim
source_spec: `tickets/epic-test-review-fixes-2026-12/tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md`
severity: low
reason: UNVERIFIED cause. Seen once by story 17.23's builder on 2026-12-04, right after `xcrun simctl boot` of the iPhone 18 Pro Max (iOS 27.2): `sim center` printed its JSON line and exited 1 with no message; `ax state` had said `orientation: unknown` just after the boot and `portrait` from then on, and every later `sim center` in the story's runs exited 0, by the builder's report and the main session's four runs. A guess, not checked: `center`'s restore (`center_restore` in `scripts/sim-driver/sim`) compares the orientation with the one recorded at the start, and `unknown` at the start can never be restored, which turns exit 0 into 1; but that path prints a "could not restore" line, and none was seen. `check-sign-out.zsh` retries its Notification Center reads within their limit, so one such exit does not fail a step. What would settle it: boot a simulator, run `sim center` at once and read `ax state` before and after. (declared severity: low (unverified))
status: open

### DW-689: Photo service unit tests have two fake photo servers, and the shared one's file delete always succeeds, so a delete test built on it cannot reach the kept-row path.
origin: epic 17 retrospective (R1), 2026-12-04
location: tests/unit/services/fakePhotosBackend.ts:204; tests/unit/services/photoService.deletePhoto.test.ts:23-73
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code. Line numbers at main `2da62a63`. Story 17.8 built its own hoisted fake in `photoService.deletePhoto.test.ts:23-73`, whose Storage `remove` answers whatever the test sets. Story 17.21 later built the shared `fakePhotosBackend.ts` (used by `photoService.storageQuota.test.ts` and `photoService.idempotency.test.ts`), whose `remove()` (line 204) always succeeds. A future delete test on the shared fake cannot make the file delete fail, so it cannot reach the path where `deletePhoto` keeps the album row (`src/services/photoService.ts:453`). AGENTS.md's shared-helpers rule asks for one copy. Fix: give the shared fake a failing-`remove` option and move 17.8's test onto it. Prevention (retrospective): a story that adds a "shared" fixture moves the existing copies onto it. 2026-12-04 triage: the shared fake's query builder (tests/unit/services/fakePhotosBackend.ts:97-193) also has no row delete(), so deletePhoto cannot run on it at all today; moving story 17.8's test onto it needs a row delete and a record of the deletes asked for, as well as a settable remove answer.
status: open

### DW-690: Home's Upcoming layout test clears the pair's events but not their anniversaries, so an anniversary a failed run left behind can change the rows it measures.
origin: epic 17 retrospective (R3), 2026-12-04
location: tests/e2e/home/upcoming-layout.spec.ts:57
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code, not reproduced. Line numbers at main `2da62a63`. `seedLayoutEvents` calls `clearPairEvents` (line 57) and then seeds events; nothing clears the pair's anniversary rows, which Home's Upcoming also lists. A run that failed before its teardown can leave one, and the next run then measures a grid with an extra row. Fix: clear the pair's anniversaries too before seeding, or seed the layout so a leftover anniversary cannot sort among the measured rows.
status: open

### DW-691: The test helper that lists the photo account's stored files reads only the first 1,000, so leftovers from failed runs can hide a file a test expects.
origin: epic 17 retrospective (R4), 2026-12-04
location: tests/support/helpers/photos.ts:231
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code, not reproduced. Line numbers at main `2da62a63`. The helper lists the signed-in account's folder with `list(userId, { limit: 1000 })` (line 231) and compares the names with the rows it reads. The test account's folder collects files that failed runs did not remove, so past 1,000 files a new upload can fall outside the page read and the test fails on a working app. Fix: page through the listing, or list only the file names the test's own rows name.
status: open

### DW-692: The photo upload dialog and the love-note picker accept pictures up to 25 MB, but the Photos bucket refuses anything over 10 MB and the love-note upload function over 5 MB.
origin: epic 17 retrospective (R6), 2026-12-04
location: src/config/images.ts:31; supabase/functions/upload-love-note-image/handler.ts:78
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Pre-existing. Agent report, partly verified. Line numbers at main `2da62a63`. Verified: `IMAGE_VALIDATION.MAX_FILE_SIZE_BYTES` is 25 MiB (`src/config/images.ts:31`); the love-note upload function's `MAX_FILE_SIZE_BYTES` is 5 MiB (`handler.ts:78`); story 17.12 measured the Photos bucket answering 413 for one byte over 10 MiB (`tests/api/photos-bucket-rules.spec.ts`). The pictures are shrunk before upload, so most never reach the caps. UNVERIFIED: that a failed shrink sends the original file, and what the person sees when a 10 to 25 MB photo or a 5 to 25 MB note picture is then refused (the retrospective's agent report says a general error). Settle it by reading the compression fallback and running an upload whose shrink fails. 2026-12-04 triage: its two UNVERIFIED lines are settled by reading main 236fb147, not by running an upload. A failed shrink does send the original: compressImage catches every failure and returns the file with fallbackUsed true (src/services/imageCompressionService.ts:109-125), and no caller reads fallbackUsed or checks the size against the destination's cap. Photos then shows 'Upload failed - no photo returned' (photoService.ts:405-408 returns null, photosSlice.ts:363-365). Love Notes marks the note 'Failed to send · Tap to retry' and Retry re-sends the same blob, so it fails every time (notesSlice.ts:1908-1919, :2146-2149). In Photos the dialog loads the picture first (PhotoUpload.tsx:99-105), so a file the browser cannot open stops with 'Failed to load image' and never reaches the fallback. What either looks like on a screen is still UNVERIFIED.
status: open
decision: 2026-12-04 fix-now — as recommended (answer 9: As recommended.)

### DW-693: A love note with a picture asks the server for the partner before it checks the picture, so a picture of the wrong type is refused only after a server round trip, and when that lookup fails the person sees its reason instead of the picture's.
origin: epic 17 retrospective (R7), 2026-12-04
location: src/stores/slices/notesSlice.ts:1832-1848
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code, not run. Line numbers at main `2da62a63`. The picture send calls `lookupPartnerId()` at line 1832 and `imageCompressionService.validateImageFile` only at line 1848. The order predates story 17.7, which swapped `getPartnerId` for `lookupPartnerId` in place. A file the type check would refuse at once first waits on the lookup, and if that lookup fails the person sees the lookup's reason instead of the file's. Fix: check the file before the lookup. 2026-12-04 triage: the order in sendNote is as described, but the premise that a person meets it is wrong: MessageInput.handleImageSelect runs the same validateImageFile when the picture is chosen (src/components/love-notes/MessageInput.tsx:96-101) and never attaches a file that fails, and that is the only place a file enters the composer (:108), so the check in sendNote cannot fail for a file the app passes.
status: done 2026-12-04
resolution: Close it: the typing box checks a picture when it is chosen and never attaches a wrong one, so the order of the later check changes nothing.

### DW-694: A love-note send that fails after the signed-in account changed returns as if it succeeded, so the composer clears for an account that is no longer signed in.
origin: epic 17 retrospective (R8), 2026-12-04
location: src/stores/slices/notesSlice.ts:2033-2039
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code, not run. Line numbers at main `2da62a63`. In the send's failure path `if (!ownsRequest()) return;` (line 2033) comes before `if (!inThread) throw new NoteRefusedError(...)` (line 2039), so when the account changed during the send the action returns normally, and the composer then clears as for a sent note (the retrospective's reading; not run here). Rare: it needs a sign-out or account switch during the send. Fix: decide what a send that outlived its account returns, and test that the composer keeps its text. 2026-12-04 triage: the premise is wrong. `sendNote` does return normally at :2033, but MessageInput.tsx:167 clears the composer only through `endNoteComposerSend`, which returns false and writes nothing when `userId` or `authSessionVersion` changed since `beginNoteComposerSend` (notesSlice.ts:1257-1267); covered by MessageInput.keptDraft.test.tsx:195.
status: done 2026-12-04
resolution: Close it: the writing box checks that the same sign-in is still current before it changes anything, so the next account's note is left alone. Two tests already prove it.

### DW-695: A sign-in screen unit test mocks a rejected sign-in, an answer the real signIn never gives, against AGENTS.md's "mock only answers the server can return".
origin: epic 17 retrospective (R9), 2026-12-04
location: src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx:130-145
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code. Line numbers at main `2da62a63`. The test "shows the unexpected-error message and frees Sign in when sign-in throws" sets `actions.signIn.mockRejectedValue(new TypeError('Failed to fetch'))`; its own comment says the real `signIn` returns every failure as `error`. Story 17.13's review rejected the finding as testing the screen's own guard; the retrospective re-raises it because AGENTS.md says to mock only answers the server can return, and a guard no real answer reaches is tested against an impossible state. To settle: either show a path where the real `signIn` rejects, or drop or rewrite the test.
status: done 2026-12-04
resolution: Close it and keep the test: it guards the page's "unexpected error" safety net, says so itself, and matches an earlier settled test on the same page.

### DW-696: Six smaller test-helper faults found by the epic 17 retrospective: a path reader, a JPEG size reader, a held read never released, a wait that hangs under a frozen clock, a time-zone-dependent spec and a late bell-dot check.
origin: epic 17 retrospective (R11), 2026-12-04
location: tests/support/helpers/storage-rules.ts:72; tests/support/helpers/jpeg.ts:15; tests/support/helpers/abort-reads.ts:56; tests/support/helpers/local-copy.ts:93; tests/e2e/settings/dates-list.spec.ts
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: From the retrospective's whole-diff review (re-checked there against the code); the helpers were located on main for this entry, not re-read, and no fault was run. Line numbers at main `2da62a63`. (1) `storedObject` (`storage-rules.ts:72`) misreads a path with no folder. (2) `jpegSize` (`jpeg.ts:15`) misreads a JPEG with filler bytes between segments. (3) `holdReadsThenFail` (`abort-reads.ts:56`) never releases its held reads when a test fails before it would. (4) `savedByLoadedDocument` (`local-copy.ts:93`) waits until its timeout under a frozen page clock. (5) `dates-list.spec.ts` sets no browser time zone, so it fails on a host at UTC+12 or later. (6) The bell reload test checks the dot only eventually; its first-frame margin is DW-683. Fix each where it lives; none affects a passing run today.
status: open

### DW-697: notesSlice.ts repeats its partner lookup-and-throw block five times, two of them identical.
origin: epic 17 retrospective (architecture delta), 2026-12-04
location: src/stores/slices/notesSlice.ts:1327, 1514, 1758, 1832, 2117
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code. Line numbers at main `2da62a63`. Each of the five sites calls `lookupPartnerId()` and throws `lookupFailure(lookup, <offline sentence>, <failed sentence>)` on an error; the picture send (1832) and the retry (2117) are identical, both with `IMAGE_NOTE_NEEDS_CONNECTION` and `NOTE_SEND_FAILED_MESSAGE`. The file grew from 2,459 to 2,486 lines in story 17.7. Fix: one local helper that does the lookup, the throw and the session re-check.
status: open

### DW-698: Epic 17's tests repeat each other's code: the note bubble finder in five specs, the log-out steps three more times, and story 17.7's message sentences typed in two test files.
origin: epic 17 retrospective (D1), 2026-12-04
location: tests/e2e/offline/love-notes-offline-copy.spec.ts:62; tests/e2e/offline/needs-a-connection.spec.ts:414; tests/e2e/offline/love-notes-offline-send.spec.ts:43; tests/e2e/notes/love-notes-picture-only.spec.ts:68; tests/e2e/auth/logout.spec.ts:134; tests/e2e/notes/love-notes-send-refused.spec.ts:52, 54; tests/unit/stores/notesSlice.sendRefused.test.ts:86, 96; src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx:101, 108; line numbers at main `236fb147`
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code. Line numbers at main `2da62a63`. (1) A `noteBubble` function is defined in each of the five specs above (story 17.14 added the `logout.spec.ts` copy). (2) `logout.spec.ts` intercepts `**/auth/v1/logout**` and logs out by hand at lines 214, 242, 375, 401, 428, 539 and 607; DW-661 already asks for one log-out helper, so fix both together. (3) The banner sentences story 17.7 checks are typed as constants in `love-notes-send-refused.spec.ts:62-63` and again in `tests/unit/stores/notesSlice.sendRefused.test.ts`. The retrospective's fourth item, `love-notes-send-refused.spec.ts` repeating `openNotesThread`, is no longer on main. DW-676 and DW-678 hold the motion mock and the Settings fixtures and are not repeated here. Fix: move each to `tests/support/helpers/` (or a shared kit) and import it, per AGENTS.md's shared-helpers rule. 2026-12-04 triage: love-notes-send-refused.spec.ts:62-63 hold `NO_PARTNER` and `COMPOSER_MESSAGE`; the two banner sentences typed again in notesSlice.sendRefused.test.ts:86 and :96 are at :52 and :54, and MessageInput.sendRefused.test.tsx:101 and :108 type `SERVER_UNREACHABLE` and `COMPOSER_MESSAGE` a third time. The note bubble finder also exists as `noteOn` (tests/e2e/notes/love-notes-reply.spec.ts:227) and `messageOf` (tests/e2e/notes/love-notes-back-to-reply.spec.ts:154). The log-out interception in logout.spec.ts is at :213, :241, :374, :400, :427, :538 and :606.
status: open

### DW-699: Epic 17's tests stray from three project patterns: typed Supabase paths instead of reads.ts constants, a typed 390x844 viewport, and negated checks on console spies that the lint rule does not see.
origin: epic 17 retrospective (D2), 2026-12-04
location: tests/e2e/notes/love-notes-send-refused.spec.ts:70, 225, 328; tests/e2e/photos/photo-delete-file-failure.spec.ts:42-43; tests/e2e/photos/photo-upload-flow.spec.ts:62; eslint.config.js:175
source_spec: `tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md`
severity: low
reason: Verified in the code. Line numbers at main `2da62a63`. (1) AGENTS.md says Supabase read globs are the `*_READ` constants in `tests/support/helpers/reads.ts`; `love-notes-send-refused.spec.ts` types `'/rest/v1/users'` at lines 225 and 328, `photo-delete-file-failure.spec.ts:42-43` types `/storage/v1/object/photos` and `/rest/v1/photos`, and `photo-upload-flow.spec.ts:62` types `/rest/v1/photos`. (2) `love-notes-send-refused.spec.ts:70` types `{ width: 390, height: 844 }` instead of `PHONE_VIEWPORT`. (3) Epic 17 added `.not.toHaveBeenCalled()` checks on console spies (`photoService.deletePhoto.test.ts:207, 220`, `navigationSlice.dockWalk.test.ts:143, 167, 184`, `imageCompressionService.test.ts:141`); the lint selector at `eslint.config.js:175` matches only the bare positive form, so these pass lint. Open question: whether the AGENTS.md console-spy rule should cover the negated form; an absence check is meaningful, but it passes on a spy that was never attached. `together-card-years.spec.ts` seeding from `clockAnchor()` without `waitClearOfDailyTurns` was judged correct by the retrospective and is not filed. 2026-12-04 triage: part (3)'s worry does not hold. Vitest's `toHaveBeenCalled` throws a TypeError on a function that is not a spy before it reads the negation (`node_modules/vitest/dist/chunks/index.D5jWOaqm.js:1898-1922`), so `.not.toHaveBeenCalled()` cannot pass on a spy that was never attached; each of the six named checks has its spy attached in the same file, and the sixth file's path is `src/services/__tests__/imageCompressionService.test.ts`. Part (2) is the same copy open DW-641 holds. Part (1)'s five lines are pathnames, not read globs, and 117 lines in 51 spec files under `tests/e2e` type a Supabase path the same way.
status: open
