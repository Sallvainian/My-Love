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

/** The path of the `love_notes_visible` view the thread reads. */
export const LOVE_NOTES_VISIBLE_PATH = '/rest/v1/love_notes_visible';

/** The love-notes thread (`notesSlice.fetchNotes`). */
export const LOVE_NOTES_READ = `**${LOVE_NOTES_VISIBLE_PATH}?*`;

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

/** The path of the `events` table. */
export const EVENTS_PATH = '/rest/v1/events';

/** An events write from the Settings form or list (`eventsService`): the POST
 * insert, the PATCH update or the DELETE. Observe it with that `method`; the
 * reads are {@link UPCOMING_EVENTS_READ} and {@link PAST_EVENTS_READ}. */
export const EVENTS_WRITE = `**${EVENTS_PATH}*`;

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
export const USERS_READS = `**${USERS_PATH}?*`;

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

/** The path of the `get_daily_day` RPC (see {@link DAILY_DAY_READ}). */
export const DAILY_DAY_PATH = '/rest/v1/rpc/get_daily_day';

/** Today's day (`dailyQuestionApi.fetchDailyDay`): the `get_daily_day` RPC. Observe it with `method: 'POST'`. */
export const DAILY_DAY_READ = `**${DAILY_DAY_PATH}`;

/** The couple's streak on the Partner screen (`dailyQuestionApi.fetchCoupleStreak`): the `get_couple_streak` RPC. Observe it with `method: 'POST'`. */
export const COUPLE_STREAK_READ = '**/rest/v1/rpc/get_couple_streak';

/** The couple's past questions on the Partner screen (`dailyQuestionApi.fetchDailyHistory`): the `get_daily_history` RPC. Observe it with `method: 'POST'`. */
export const DAILY_HISTORY_READ = '**/rest/v1/rpc/get_daily_history';

/** The path of the `submit_daily_pick` RPC (see {@link DAILY_PICK_SEND}). */
export const DAILY_PICK_PATH = '/rest/v1/rpc/submit_daily_pick';

/** A pick's send (`dailyQuestionApi.submitDailyPick`): the `submit_daily_pick` RPC. Observe it with `method: 'POST'`. */
export const DAILY_PICK_SEND = `**${DAILY_PICK_PATH}`;

/** The path of the `submit_written_question` RPC (see {@link WRITTEN_QUESTION_SEND}). */
export const WRITTEN_QUESTION_PATH = '/rest/v1/rpc/submit_written_question';

/** The writer's question for tomorrow (`dailyQuestionApi.submitWrittenQuestion`): the `submit_written_question` RPC. Observe it with `method: 'POST'`. */
export const WRITTEN_QUESTION_SEND = `**${WRITTEN_QUESTION_PATH}`;

/** A named day's re-read after a partner's `daily_pick` (`dailyQuestionApi.fetchDailyDayById`): the `get_daily_day_by_id` RPC. Observe it with `method: 'POST'`. */
export const DAILY_DAY_BY_ID_READ = '**/rest/v1/rpc/get_daily_day_by_id';

/** The path of the `send_daily_nudge` RPC (see {@link DAILY_NUDGE_SEND}). */
export const DAILY_NUDGE_PATH = '/rest/v1/rpc/send_daily_nudge';

/** A nudge's send (`dailyQuestionApi.sendDailyNudge`): the `send_daily_nudge` RPC. Observe it with `method: 'POST'`. */
export const DAILY_NUDGE_SEND = `**${DAILY_NUDGE_PATH}`;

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

/*
 * Paths and globs a spec routes on, waits on or counts by, typed here once so
 * no spec spells a Supabase path itself. `*_PATH` is a request's pathname
 * (`new URL(url).pathname`), `*_PART` a fragment for `url.includes(...)`, and
 * `*_REQUESTS` a glob for every request to it whatever its method. A glob that
 * differs from another by one character is a constant of its own, because the
 * request set it matches differs: `*_REQUESTS` ends in `*`, `*_ALL_REQUESTS` in
 * `**`, and `*_QUERY_*` in `?`.
 */

/** The Supabase services the app's requests go to, by path prefix. */
export const SUPABASE_SERVICE_PATHS = ['/rest/v1', '/storage/v1', '/auth/v1', '/functions/v1'];

/** The REST prefix with its closing slash, for `url.includes(...)`. */
export const REST_API_PART = '/rest/v1/';

/** The auth prefix with its closing slash, for `url.includes(...)`. */
export const AUTH_API_PART = '/auth/v1/';

/** The Edge Functions prefix with its closing slash, for `pathname.includes(...)`. */
export const FUNCTIONS_API_PART = '/functions/v1/';

/** Every REST request, whatever the table. */
export const REST_ALL_REQUESTS = '**/rest/v1/**';

/** The path of a table, for a counter that matches a request's path. */
export function restTablePath(table: string): string {
  return `/rest/v1/${table}`;
}

/** Every request to a table that carries a query string. */
export function tableQueryAllRequests(table: string): string {
  return `**/rest/v1/${table}?**`;
}

// ---- Auth ----

/** The token endpoint, sign-in and refresh, as a pathname and as a fragment. */
export const AUTH_TOKEN_PATH = '/auth/v1/token';

/** Every request to the token endpoint. */
export const AUTH_TOKEN_REQUESTS = '**/auth/v1/token**';

/** Every request for the signed-in user (`auth.getUser`, a metadata write). */
export const AUTH_USER_REQUESTS = '**/auth/v1/user**';

/** The sign-out endpoint, as a pathname. */
export const AUTH_LOGOUT_PATH = '/auth/v1/logout';

/** Every request to the sign-out endpoint. */
export const AUTH_LOGOUT_REQUESTS = '**/auth/v1/logout**';

/** The Google sign-in redirect, `signInWithOAuth`: the glob a route answers. */
export const AUTH_AUTHORIZE_ALL_REQUESTS = '**/auth/v1/authorize**';

/** The same redirect, the glob a wait observes. */
export const AUTH_AUTHORIZE_REQUESTS = '**/auth/v1/authorize*';

// ---- Storage and Realtime ----

/** A Storage object's path prefix, for `pathname.includes(...)`. */
export const STORAGE_OBJECT_PART = '/storage/v1/object/';

/**
 * The base of `httpSend`'s REST endpoint, as far as the path is shared by every
 * topic; the topic and event follow it. Never match it on its own:
 * `love-notes:` and `mood-updates:` sends share it, so a mood sync landing
 * mid-test would resolve the wait with an unrelated request. Build the whole
 * path with {@link broadcastSendPath}, or append the encoded topic.
 */
export const REALTIME_BROADCAST_PATH = '/realtime/v1/api/broadcast/';

/** The broadcast REST endpoint for one topic and event (`httpSend`). */
export function broadcastSendPath(topic: string, event: string): string {
  const base = `${REALTIME_BROADCAST_PATH}${encodeURIComponent(topic)}`;
  return `${base}/events/${encodeURIComponent(event)}`;
}

// ---- Tables ----

/** Every request to the `events` table, whatever its method (see {@link EVENTS_WRITE}). */
export const EVENTS_REQUESTS = `**${EVENTS_PATH}*`;

/** Every request to `events` and anything under it. */
export const EVENTS_ALL_REQUESTS = '**/rest/v1/events**';

/** A list read of `events`, which carries a query string, for `url.includes(...)`. */
export const EVENTS_QUERY_PART = '/rest/v1/events?';

/** The path of the `anniversaries` table. */
export const ANNIVERSARIES_PATH = '/rest/v1/anniversaries';

/** The anniversaries list read, which carries a query string. */
export const ANNIVERSARIES_QUERY_REQUESTS = '**/rest/v1/anniversaries?*';

/** Every request to `anniversaries` and anything under it. */
export const ANNIVERSARIES_ALL_REQUESTS = '**/rest/v1/anniversaries**';

/** Every request to the `users` table with a query string, whatever its method
 * (the same glob as {@link USERS_READS}, named for a spec that routes or waits on a save). */
export const USERS_REQUESTS = `**${USERS_PATH}?*`;

/** The display-name reads of `users`: the setup gate and the own-profile read. */
export const USERS_DISPLAY_NAME_REQUESTS = '**/rest/v1/users?select=display_name**';

/** Every `users` read that selects a partner column. */
export const USERS_PARTNER_SELECT_REQUESTS = '**/rest/v1/users?select=partner*';

/** A `users` read whose selection starts with `id`: the partner's record. */
export const USERS_SELECT_ID_READ = '**/rest/v1/users?select=id*';

/** Every `photos` request that carries a query string. */
export const PHOTOS_QUERY_ALL_REQUESTS = '**/rest/v1/photos?**';

/** The path of the `moods` table. */
export const MOODS_PATH = '/rest/v1/moods';

/** The path of the `custom_messages` table. */
export const CUSTOM_MESSAGES_PATH = '/rest/v1/custom_messages';

/** Every request to `custom_messages` and anything under it. */
export const CUSTOM_MESSAGES_ALL_REQUESTS = '**/rest/v1/custom_messages**';

/** Every request to `message_favorites`, whatever its method. */
export const FAVORITES_REQUESTS = '**/rest/v1/message_favorites*';

/** A `message_favorites` request that carries a query string. */
export const FAVORITES_QUERY_REQUESTS = '**/rest/v1/message_favorites?*';

/** Every request to `message_favorites` and anything under it. */
export const FAVORITES_ALL_REQUESTS = '**/rest/v1/message_favorites**';

/** Every request to `couple_settings` and anything under it. */
export const COUPLE_SETTINGS_ALL_REQUESTS = '**/rest/v1/couple_settings**';

/** The path of the `push_preferences` table. */
export const PUSH_PREFERENCES_PATH = '/rest/v1/push_preferences';

/** The path of the `countdown_marks` table. */
export const COUNTDOWN_MARKS_PATH = '/rest/v1/countdown_marks';

/** The `unregister_all_push_devices` RPC, which a sign-out sends. */
export const UNREGISTER_PUSH_DEVICES_REQUESTS = '**/rest/v1/rpc/unregister_all_push_devices*';

// ---- Love notes ----

/** Every request to `love_notes`, whatever its method. */
export const LOVE_NOTES_REQUESTS = '**/rest/v1/love_notes*';

/** Every request to `love_notes` and anything under it, `love_notes_visible` too. */
export const LOVE_NOTES_ALL_REQUESTS = '**/rest/v1/love_notes**';

/** Every `love_notes` request that carries a query string. */
export const LOVE_NOTES_QUERY_ALL_REQUESTS = '**/rest/v1/love_notes?**';

/** A thread read, which carries a query string, for `url.includes(...)`. */
export const LOVE_NOTES_VISIBLE_QUERY_PART = '/rest/v1/love_notes_visible?';

/** Every request to the thread's view. */
export const LOVE_NOTES_VISIBLE_REQUESTS = '**/rest/v1/love_notes_visible*';

/** Every request to the thread's view and anything under it. */
export const LOVE_NOTES_VISIBLE_ALL_REQUESTS = '**/rest/v1/love_notes_visible**';

/** The path of the `love_note_removals` table, written when a note is removed for the partner. */
export const LOVE_NOTE_REMOVALS_PATH = '/rest/v1/love_note_removals';

// ---- Daily ----

/** Every request to the `get_daily_day_by_id` RPC, one character wider than {@link DAILY_DAY_BY_ID_READ}. */
export const DAILY_DAY_BY_ID_REQUESTS = '**/rest/v1/rpc/get_daily_day_by_id*';

// ---- Partner ----

/** The partner search (`partnerService.searchUsers`): the `find_partner_by_email` RPC. */
export const PARTNER_SEARCH_READ = '**/rest/v1/rpc/find_partner_by_email';

/** The path of the `get_my_pending_partner_requests` RPC. */
export const PENDING_REQUESTS_PATH = '/rest/v1/rpc/get_my_pending_partner_requests';

/** The incoming requests (`partnerService.getPendingRequests`): the `get_my_pending_partner_requests` RPC. */
export const PENDING_REQUESTS_READ = `**${PENDING_REQUESTS_PATH}`;

/** A partner request's send: the POST into `partner_requests`, and anything under it. */
export const PARTNER_REQUEST_SEND = '**/rest/v1/partner_requests*';

/** The POST insert into `partner_requests`, matched exactly. */
export const PARTNER_REQUEST_INSERT = '**/rest/v1/partner_requests';

/** Every request to `partner_requests` and anything under it. */
export const PARTNER_REQUESTS_ALL_REQUESTS = '**/rest/v1/partner_requests**';

/** An incoming request's accept: the `accept_partner_request` RPC. */
export const PARTNER_REQUEST_ACCEPT = '**/rest/v1/rpc/accept_partner_request';

/** An incoming request's decline: the `decline_partner_request` RPC. */
export const PARTNER_REQUEST_DECLINE = '**/rest/v1/rpc/decline_partner_request';
