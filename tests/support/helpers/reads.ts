/**
 * Read globs — one per server read a spec waits on before it asserts, plus a
 * few write globs (`LOVE_NOTE_SEND`, `*_SAVE`, `*_WRITE`).
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * Each read glob goes to `interceptNetworkCall({ method: 'GET', url })`, and
 * each write glob to the same call with the write's own method. Either is
 * armed before the `goto`, `reload`, dock click or save that sends the request
 * and awaited before the first step that depends on it. The utility matches the
 * whole request URL with picomatch, so three rules shape every pattern here:
 *
 * - `*` never crosses a `/`, and PostgREST's query string has none, so one `*`
 *   spans any stretch of it.
 * - `?` is picomatch's single-character wildcard: `table?*` matches the
 *   literal `?` that starts the query string, but also any other character
 *   there, so `love_notes?*` would match `love_notes_visible` too.
 * - postgrest-js strips the spaces from `select` and sends its commas as
 *   `%2C`, so a column list is written with `%2C`.
 *
 * Several tables are read more than one way on the same screen (the photos
 * quota read, the partner lookups on `users`, the moods backfill and the
 * partner card), so each pattern pins the query parameters that tell its read
 * apart. A bare table glob would resolve on whichever sibling read went first.
 */

/** Home's and Settings' upcoming window (`eventsService.getEventsPage`). Each
 * load sends it alongside {@link PAST_EVENTS_READ}; only load-more adds `or=`. */
export const UPCOMING_EVENTS_READ = '**/rest/v1/events*event_date=gte.*';

/** The past window of the same load. */
export const PAST_EVENTS_READ = '**/rest/v1/events*event_date=lt.*';

/** A load-more read: only it carries the `or=` cursor filter (`eventsService.getEventsPage`). */
export const HISTORY_PAGE_READ = '**/rest/v1/events?*&or=*';

/** One event read by id (`eventsService.getEvent`): an event page whose event lies beyond the list's window. */
export const EVENT_BY_ID_READ = '**/rest/v1/events?*id=eq.*';

/** The gallery list (`photoService.listAllPhotos`); the `select=file_size`
 * quota read has no `order=`. */
export const PHOTOS_LIST_READ = '**/rest/v1/photos?*order=created_at.desc*';

/** The love-notes thread (`notesSlice.fetchNotes`). */
export const LOVE_NOTES_READ = '**/rest/v1/love_notes_visible?*';

/** The filter only the thread's older-page read carries (`notesSlice.fetchOlderNotes`). */
export const OLDER_NOTES_FILTER = 'created_at=lt.';

/** Whether `url` is the thread's older-page read, not its newest page. */
export function isOlderNotesRead(url: string): boolean {
  return url.includes('love_notes_visible') && url.includes(OLDER_NOTES_FILTER);
}

/** The path of the `love_notes` table, for a counter that matches a request's
 * path rather than its whole URL (`trackReads`). */
export const LOVE_NOTES_PATH = '/rest/v1/love_notes';

/** The path of the `users` table, for the same kind of counter. */
export const USERS_PATH = '/rest/v1/users';

/** The path of the `photos` table: a photo's row write and row delete, for a
 * listener that compares a request's path. */
export const PHOTOS_PATH = '/rest/v1/photos';

/** The path a photo's stored file is deleted at: Storage's `photos` bucket. */
export const PHOTO_FILES_PATH = '/storage/v1/object/photos';

/** Every request to the `photos` table, whatever its method: the gallery list
 * ({@link PHOTOS_LIST_READ}) and the `select=file_size` quota read, and also a
 * photo's row write and row delete. A spec that routes on it holds or aborts
 * them all; a spec that waits on the list read uses {@link PHOTOS_LIST_READ}. */
export const PHOTOS_READS = '**/rest/v1/photos*';

/** Every request for a Storage object, in any bucket and whatever its method: a
 * download and a signed URL, and also an upload and a delete. A spec that
 * routes on it holds or aborts them all. */
export const STORAGE_OBJECT_READS = '**/storage/v1/object/**';

/** The path of the `edit_love_note` RPC, for a counter that compares a request's path. */
export const LOVE_NOTE_EDIT_PATH = '/rest/v1/rpc/edit_love_note';

/** A love note's send: the POST upsert into `love_notes` (`notesSlice.sendNote`).
 * Observe it with `method: 'POST'`; the thread view is only ever read. */
export const LOVE_NOTE_SEND = `**${LOVE_NOTES_PATH}?*`;

/** A custom message's save: the POST into `custom_messages`
 * (`customMessagesApi`). Observe it with `method: 'POST'`; the list is read
 * through {@link CUSTOM_MESSAGES_READ}. */
export const CUSTOM_MESSAGE_SAVE = '**/rest/v1/custom_messages*';

/** An events write from the Settings form or list (`eventsService`): the POST
 * insert, the PATCH update or the DELETE. Observe it with that `method`; the
 * reads are {@link UPCOMING_EVENTS_READ} and {@link PAST_EVENTS_READ}. */
export const EVENTS_WRITE = '**/rest/v1/events*';

/** An anniversaries write from an anniversary's page or the New anniversary
 * form (`anniversariesService`): the POST insert, the PATCH update or the
 * DELETE. Observe it with that `method`; the read is {@link ANNIVERSARIES_READ}. */
export const ANNIVERSARIES_WRITE = '**/rest/v1/anniversaries*';

/** The couple's settings row (`coupleSettingsService`). */
export const COUPLE_SETTINGS_READ = '**/rest/v1/couple_settings*';

/** A save of that row: the POST upsert into `couple_settings`. Observe it with
 * `method: 'POST'`. */
export const COUPLE_SETTINGS_SAVE = '**/rest/v1/couple_settings*';

/** The account's anniversaries (`anniversariesService.fetchAnniversaries`). */
export const ANNIVERSARIES_READ = '**/rest/v1/anniversaries*';

/** The account's custom messages (`customMessagesApi.fetchCustomMessages`). */
export const CUSTOM_MESSAGES_READ = '**/rest/v1/custom_messages?*';

/** The account's favorite keys (`messageFavoritesApi.fetchFavoriteKeys`). */
export const FAVORITES_READ = '**/rest/v1/message_favorites?select=message_key*';

/** Every request to the `users` table, whatever its method: Love Notes' name
 * reads, the own-profile and partner refreshers and the display-name gate, and
 * also a name or birthday save (the PATCH to `users?id=eq.*`, the URL of
 * {@link OWN_PROFILE_WRITE}). A spec that routes on it holds or aborts a profile
 * save too. For a route that holds or aborts them all; a spec that waits on one
 * read uses its own glob below. */
export const USERS_READS = '**/rest/v1/users?*';

/** Every read of the signed-in user's `partner_id`. Three places send it: the
 * partner lookup (`lookupPartnerId` in `supabaseClient`, which a love note's
 * send, the thread load and Realtime delivery all go through),
 * `partnerService.getPartner`'s first read, and `partnerService.sendPartnerRequest`'s
 * check that the sender has no partner yet. All three send
 * `users?select=partner_id`, so no glob tells them apart: a route on this one
 * fails or answers them all. */
export const PARTNER_ID_READS = '**/rest/v1/users?select=partner_id*';

/** The signed-in user's own profile (`profileService`). */
export const OWN_PROFILE_READ = '**/rest/v1/users?select=display_name%2Cbirthday*';

/** A write to the signed-in user's own profile row (`profileService.saveDisplayName` / `saveBirthday`). */
export const OWN_PROFILE_WRITE = '**/rest/v1/users?id=eq.*';

/** The linked partner's record (`partnerService.getPartner`). */
export const PARTNER_RECORD_READ = '**/rest/v1/users?select=id%2Cemail%2Cdisplay_name%2Cbirthday*';

/** {@link PARTNER_RECORD_READ}, pinned to one partner's id. */
export function partnerRecordRead(partnerId: string): string {
  return `**/rest/v1/users?select=id%2Cemail%2Cdisplay_name%2Cbirthday&id=eq.${partnerId}*`;
}

/** The accepted partner request that dates the link (`partnerService.getPartner`),
 * the source of the Partner page's Linked since. Pool couples are linked without
 * a request, so a real read answers no row; a spec that needs a date fulfils it. */
export const LINKED_SINCE_READ = '**/rest/v1/partner_requests?select=updated_at*';

/** The display-name gate's read of the signed-in user's own name
 * (`supabaseClient`), which decides whether the setup screen shows. */
export function gateNameRead(userId: string): string {
  return `**/rest/v1/users?select=display_name&id=eq.${userId}*`;
}

/** The signed-in user's mood history backfill (`moodSlice`'s
 * `moodApi.getMoodHistory` pages of 500). */
export function ownMoodHistoryRead(userId: string): string {
  return `**/rest/v1/moods?*user_id=eq.${userId}*limit=500*`;
}

/**
 * The `timeout` for the standalone `interceptNetworkCall` on a page in a second
 * browser context, which the fixture cannot reach (it is bound to `page` and
 * drops `timeout`). Mirrors `use.actionTimeout` in `playwright.config.ts`.
 */
export const SECOND_CONTEXT_READ_TIMEOUT = 15_000;

/** Today's day (`dailyQuestionApi.fetchDailyDay`): the `get_daily_day` RPC. Observe it with `method: 'POST'`. */
export const DAILY_DAY_READ = '**/rest/v1/rpc/get_daily_day';

/** The couple's streak on the Partner screen (`dailyQuestionApi.fetchCoupleStreak`): the `get_couple_streak` RPC. Observe it with `method: 'POST'`. */
export const COUPLE_STREAK_READ = '**/rest/v1/rpc/get_couple_streak';

/** The couple's past questions on the Partner screen (`dailyQuestionApi.fetchDailyHistory`): the `get_daily_history` RPC. Observe it with `method: 'POST'`. */
export const DAILY_HISTORY_READ = '**/rest/v1/rpc/get_daily_history';

/** A pick's send (`dailyQuestionApi.submitDailyPick`): the `submit_daily_pick` RPC. Observe it with `method: 'POST'`. */
export const DAILY_PICK_SEND = '**/rest/v1/rpc/submit_daily_pick';

/** The writer's question for tomorrow (`dailyQuestionApi.submitWrittenQuestion`): the `submit_written_question` RPC. Observe it with `method: 'POST'`. */
export const WRITTEN_QUESTION_SEND = '**/rest/v1/rpc/submit_written_question';

/** A named day's re-read after a partner's `daily_pick` (`dailyQuestionApi.fetchDailyDayById`): the `get_daily_day_by_id` RPC. Observe it with `method: 'POST'`. */
export const DAILY_DAY_BY_ID_READ = '**/rest/v1/rpc/get_daily_day_by_id';

/** A nudge's send (`dailyQuestionApi.sendDailyNudge`): the `send_daily_nudge` RPC. Observe it with `method: 'POST'`. */
export const DAILY_NUDGE_SEND = '**/rest/v1/rpc/send_daily_nudge';

/** The bell's lines (`notificationHistoryService.fetchNotificationLines`): the `get_notification_lines` RPC. Observe it with `method: 'POST'`. */
export const NOTIFICATION_LINES_READ = '**/rest/v1/rpc/get_notification_lines';

/** A love note's edit (`notesSlice.editNote`): the `edit_love_note` RPC. Observe it with `method: 'POST'`. */
export const LOVE_NOTE_EDIT = `**${LOVE_NOTE_EDIT_PATH}`;

/**
 * Every RPC the app calls only to read. PostgREST takes an RPC as a POST, so a
 * watch for writes cannot tell these from a write by method and names them to
 * skip them (`isReadOnlyRpc`). tests/unit/helpers/reads.test.ts keeps the list
 * equal to the read RPCs `src` calls: the bell's read was added after the first
 * such watch and was counted as a write whenever it landed inside one.
 */
export const READ_ONLY_RPCS = [
  'find_partner_by_email',
  'get_couple_streak',
  'get_daily_day',
  'get_daily_day_by_id',
  'get_daily_history',
  'get_my_pending_partner_requests',
  'get_notification_lines',
] as const;

/** Whether a request path is one of the app's read-only RPCs. */
export function isReadOnlyRpc(pathname: string): boolean {
  return READ_ONLY_RPCS.some((name) => pathname === `/rest/v1/rpc/${name}`);
}

/**
 * Whether a request path is the bell's visit mark, the `mark_notifications_read`
 * RPC (`notificationHistoryService.markNotificationsRead`). Entering Love Notes,
 * Photos or Partner sends it in the background: `markBellKindRead` checks the
 * connection, reads the device's saved visits, then sends, so a mark that began
 * online can leave after the device has gone offline (it fails there and the
 * visit is kept for later). A call that begins offline only keeps the visit and
 * sends nothing, so offline no tap sends it. It writes, so it is not in
 * `READ_ONLY_RPCS`; a watch for the writes an offline tap makes names it apart
 * to skip it. Online, other things send it too, a tap on a bell line among
 * them: never skip it in a watch that runs online.
 */
export function isBellVisitMark(pathname: string): boolean {
  return pathname === '/rest/v1/rpc/mark_notifications_read';
}
