/**
 * Events test helpers — the couple pair, its rows, and the dates they carry.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel, so each
 * helper module is imported directly.
 *
 * ── Why this module exists ────────────────────────────────────────────────
 *
 * `resolveAppUserId`, `resolveOwnPair` and `clearPairEvents` were previously
 * hand-copied into every spec that touched `public.events`. Measured with
 * `grep -rln` over `tests/` and `_bmad-output/test-artifacts/` on 2026-08-19:
 * `resolveAppUserId` in 7 files, `resolveOwnPair` in 6, `clearPairEvents` in 6
 * — `tests/e2e/home/events.spec.ts`, `tests/e2e/settings/events-crud.spec.ts`,
 * four ATDD specs, and two automation specs. `data-factories.md` sets the
 * extraction bar at three or more consumers of the same thing; this is eight.
 *
 * The duplication is not cosmetic. `clearPairEvents` is the teardown that keeps
 * one worker's rows out of another worker's premise, and eight independent
 * copies is eight chances for one of them to drift into deleting more than its
 * own pair — which is exactly what AGENTS.md's worker-pool rule forbids.
 *
 * ── What is deliberately NOT here ─────────────────────────────────────────
 *
 * No Playwright fixture wrapper. These are pure functions over the
 * `supabaseAdmin` fixture the project already composes at
 * `tests/support/fixtures/index.ts:35`, and wrapping them would add an entry
 * point without adding meaning. It also keeps them usable from the `api`
 * project and the `chromium` project alike. Same call as
 * `tests/support/helpers/rls-security.ts`, which this module's shape follows.
 */
import type { Page, TestInfo } from '@playwright/test';
import { getWorkerPairEmails } from '../auth/worker-pool';
import type { TypedSupabaseClient } from '../factories';
import { formatDateISO } from '../../../src/utils/dateUtils';

/** Rows read per window and per load-more page. */
export const EVENTS_PAGE_SIZE = 50; // src/services/eventsService.ts DEFAULT_EVENTS_PAGE_SIZE (module-private)

/** The icon set `events.icon`'s CHECK constraint admits
 * (`supabase/migrations/20260818000002_create_events_table.sql:22`). */
export type EventIcon = 'ring' | 'plane' | 'calendar';

/** `email` → `public.users.id`. `public.users.id` is a PK on `auth.users(id)`
 * (`20251203000001_create_base_schema.sql:14`), so the same uuid is what
 * `events.user_id` references and what `getUserAccessToken` takes. */
export async function resolveAppUserId(
  supabaseAdmin: TypedSupabaseClient,
  email: string
): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('email', email)
    .single();

  if (error || !data?.id) {
    throw new Error(`Could not resolve app user for ${email}: ${error?.message ?? 'not found'}`);
  }

  return data.id;
}

/**
 * This worker's own pair, resolved to `public.users.id`s.
 *
 * Keyed on `TEST_PARALLEL_INDEX` through `getWorkerPairEmails()`, the same
 * slot the browser's auth fixture signs in with, never `TEST_WORKER_INDEX` —
 * the two diverge whenever a worker restarts, and a spec that followed the
 * other index would write another worker's rows (`auth/worker-pool.ts`).
 * Throws outside a worker rather than falling
 * back to a default pair, so a misconfigured run fails loudly instead of
 * quietly sharing one identity.
 */
export async function resolveOwnPair(
  supabaseAdmin: TypedSupabaseClient
): Promise<{ userId: string; partnerId: string }> {
  const pair = getWorkerPairEmails();
  if (!pair) {
    throw new Error('resolveOwnPair: no worker identity (TEST_PARALLEL_INDEX unset)');
  }

  const [userId, partnerId] = await Promise.all([
    resolveAppUserId(supabaseAdmin, pair.user1Email),
    resolveAppUserId(supabaseAdmin, pair.user2Email),
  ]);

  return { userId, partnerId };
}

/**
 * Remove every event owned by either half of THIS worker's pair, and only that
 * pair.
 *
 * Rows created through the UI have ids the test never learns, so deleting by
 * `user_id` is the only handle there is. The result is checked rather than
 * ignored: a silently-failed clear leaves stray rows that break the next test's
 * premise and fail it as "empty state not visible", pointing at the wrong code.
 */
export async function clearPairEvents(
  supabaseAdmin: TypedSupabaseClient,
  userId: string,
  partnerId: string
): Promise<void> {
  const { error } = await supabaseAdmin.from('events').delete().in('user_id', [userId, partnerId]);
  if (error) {
    throw new Error(`Failed to clear events for the worker pair: ${error.message}`);
  }
}

/** Resolve this worker's pair and clear both halves in one call — the shape an
 * `afterEach` wants. */
export async function clearOwnPairEvents(supabaseAdmin: TypedSupabaseClient): Promise<void> {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  await clearPairEvents(supabaseAdmin, userId, partnerId);
}

/** Overridable fields for {@link seedEvent}. `userId` and `label` have no
 * sensible default — the row's owner and its identity are what the test is
 * about. */
export interface SeedEventOverrides {
  userId: string;
  label: string;
  /** A bare `"YYYY-MM-DD"`. `event_date` is a Postgres `date`, not a
   * timestamptz. Required: a default would have to read the live clock, so
   * build it with `isoDateDaysFromNow(dayOffset, anchor)` from the test's own
   * anchor. */
  eventDate: string;
  description?: string | null;
  icon?: EventIcon;
}

/**
 * Seed one `public.events` row directly and return its id.
 *
 * API-first setup, per `data-factories.md`: a test whose subject is the *read*
 * path, or the partner's view, should not spend a UI round trip creating its
 * premise. Columns are snake_case because this goes to PostgREST, not through
 * `eventsService`.
 *
 * Deliberately does NOT default `icon`: omitting it is how a test exercises the
 * column's server-side `default 'calendar'`
 * (`20260818000002_create_events_table.sql:22`), and a client-side default here
 * would hide that.
 */
export async function seedEvent(
  supabaseAdmin: TypedSupabaseClient,
  overrides: SeedEventOverrides
): Promise<string> {
  const { userId, label, eventDate, description, icon } = overrides;

  const { data, error } = await supabaseAdmin
    .from('events')
    .insert({
      user_id: userId,
      label,
      event_date: eventDate,
      ...(description !== undefined ? { description } : {}),
      ...(icon !== undefined ? { icon } : {}),
    })
    .select('id')
    .single();

  if (error || !data?.id) {
    throw new Error(`Failed to seed event "${label}": ${error?.message ?? 'no row returned'}`);
  }

  return data.id;
}

/**
 * A `"YYYY-MM-DD"` calendar date `dayOffset` days from the anchor's LOCAL day.
 * The anchor is required, so no fixture date is read off Node's clock behind
 * the test's back. Where the test pins a page clock, pass the instant it
 * installed (`clockAnchor()` and its variants below); otherwise capture one
 * `const anchor = new Date()` and pass it to every related call, so a midnight
 * crossing cannot shift later rows. The supplied anchor is never mutated.
 *
 * Delegates to the production `formatDateISO` rather than re-padding by hand.
 * The two specs that reached this module had one hand-rolled copy each — one
 * padding manually, one already calling `formatDateISO` — and a second
 * implementation of a date rule is exactly where an off-by-one gets in. Never
 * `toISOString().split('T')[0]`: that is UTC-based and names the next day east
 * of UTC and the previous one west of it, which is the off-by-one this whole
 * feature exists to avoid (`src/utils/dateUtils.ts:126-128`).
 */
export function isoDateDaysFromNow(dayOffset: number, anchor: Date): string {
  // Carry only calendar components: the anchor's time can fall in a DST gap
  // on the target day and normalize into the following date.
  const date = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + dayOffset);
  return formatDateISO(date);
}

/** The page's own local date, `YYYY-MM-DD`, read from its clock (an installed one included). */
export async function pageDate(page: Page): Promise<string> {
  return page.evaluate(() => {
    const now = new Date();
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  });
}

/**
 * The instant to install as a page clock before seeding calendar-day fixtures:
 * the latest LOCAL 12:00 at or before `now`.
 *
 * Noon sits 12 hours from both midnights, so a fixture derived from it cannot
 * cross a day boundary however long the test runs, and the anchor is between
 * 0 and 24 hours BEHIND real time — never ahead. A page clock ahead of the
 * session's mint time makes supabase-js refresh the token, and that refresh
 * re-renders the app on its own (`tests/e2e/home/events-read-window.spec.ts`
 * header). Built from calendar components, never parsed from a string.
 *
 * Derived from the live day rather than pinned to a fixed calendar date: a
 * fixed date would collide unique `created_at` rows across reruns and put the
 * page clock arbitrarily far behind server timestamps.
 */
export function clockAnchor(now: Date = new Date()): Date {
  const anchor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (anchor > now) anchor.setDate(anchor.getDate() - 1);
  return anchor;
}

/**
 * How far before local midnight a test that crosses it installs its page clock. Long
 * enough that a slow page load cannot cross the day before the first assertion runs,
 * short enough that the jump over midnight stays far below any access-token lifetime, so
 * no token refresh can re-render the app at the crossing
 * (`tests/e2e/home/events-read-window.spec.ts` header).
 */
export const CROSSING_LEAD_MINUTES = 5;

/**
 * The instant to install as a page clock in a test that crosses local midnight with the
 * app open: `CROSSING_LEAD_MINUTES` before the midnight that starts `day`'s local day
 * (the live day by default). The page's date is then the PREVIOUS calendar day, behind
 * real time and never ahead of it, for the reason `clockAnchor` gives; the test crosses
 * with `page.clock.fastForward(CROSSING_LEAD_MINUTES * 60_000 + ...)`. Built from calendar
 * components, never parsed from a string. The one exception to "install `clockAnchor()`".
 */
export function clockBeforeMidnight(day: Date = new Date()): Date {
  const beforeMidnight = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0);
  beforeMidnight.setMinutes(beforeMidnight.getMinutes() - CROSSING_LEAD_MINUTES);
  return beforeMidnight;
}

/**
 * How far past a turn the guard sleeps: long enough for the work a turn starts (a
 * `daily-reminders` tick's run, the release of a held nudge) to have landed.
 */
const PAST_TURN_MS = 10_000;

/**
 * The clock a Daily turn is read on: the host's (omitted) or UTC, where the live
 * check's bots run.
 */
export type DailyTurnZone = 'UTC';

/** The wall-clock hours a Daily turn falls on when a caller names none: 00:00 and 08:00. */
const DAILY_TURN_HOURS: readonly number[] = [0, 8];

/** Wall-clock `hour:minute` on the day `dayOffset` days from `now`'s, on the host clock or UTC. */
function wallClock(now: Date, dayOffset: number, hour: number, minute: number, timeZone?: DailyTurnZone): Date {
  return timeZone === 'UTC'
    ? new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset, hour, minute)
      )
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute);
}

/**
 * The milliseconds from `now` until a test that may run for `windowMs` has none of
 * `turns` inside [start - 10 s, start + `windowMs`], or 0 when it has none now. A turn
 * inside the window moves the start to 10 s past it, and the turns are walked in order,
 * so a later turn that the moved window then reaches is waited out too.
 */
function msUntilClearOf(now: Date, windowMs: number, turns: Date[]): number {
  let start = now.getTime();
  for (const turn of [...turns].sort((a, b) => a.getTime() - b.getTime())) {
    const until = turn.getTime() - start;
    if (until > -PAST_TURN_MS && until <= windowMs) start = turn.getTime() + PAST_TURN_MS;
  }
  return start - now.getTime();
}

/**
 * The milliseconds to wait before a test that starts at `now` and may run for
 * `windowMs` can no longer have a Daily turn inside it, or 0 when none can.
 *
 * The turns are wall-clock 00:00 (the Daily day changes) and 08:00 (a nudge sent
 * before it on the partner's clock is held, and the `daily-reminders` job releases it
 * from 08:00; DW-555), on the host clock by default or, with `timeZone` 'UTC', on the
 * UTC clock the live check's bots run on (DW-542). A caller whose data turns at other
 * hours names them in `turnHours` (whole hours on the same clock), and those are then
 * the only turns: a spec whose pages sit in fixed zones passes the zones' midnights as
 * UTC hours. A turn inside
 * [now - 10 s, now + `windowMs`] makes the answer "sleep until 10 s past that
 * turn": the lower bound is the same 10 s, so a start just after a turn waits
 * out the work that turn starts as well. Built from calendar components
 * (`new Date(y, m, d, h)`, or `Date.UTC` for UTC), never parsed from a string,
 * so a DST day's turn is the wall-clock one; the day before and after are tried
 * so a window that straddles midnight finds it.
 *
 * Why a wait and not a skip: a skip would drop P0 coverage silently on those runs.
 * Used by `waitClearOfDailyTurns` for the six Daily specs that seed or read a
 * date and assert it later (DW-527, DW-531, DW-534, DW-535, DW-541, and the live
 * check on UTC, DW-542).
 */
export function msUntilClearOfDailyTurns(
  now: Date,
  windowMs: number,
  timeZone?: DailyTurnZone,
  turnHours: readonly number[] = DAILY_TURN_HOURS
): number {
  const turns = turnHours.flatMap((hour) =>
    [-1, 0, 1].map((dayOffset) => wallClock(now, dayOffset, hour, 0, timeZone))
  );
  return msUntilClearOf(now, windowMs, turns);
}

/**
 * Sleep past a Daily turn (00:00 or 08:00, on the host clock or on UTC when
 * `timeZone` is 'UTC') that falls inside this test's own timeout window (or just
 * behind it), and extend the timeout by the wait. Call it before the first seed,
 * clear or read that depends on the date or on whether a nudge is held.
 *
 * The window is `testInfo.timeout` because a test that ends in time cannot cross
 * a turn it started clear of, whatever it does inside. The timeout is extended
 * first: the wait itself counts against it. A no-op on a clear clock. Pass 'UTC'
 * as `timeZone` where the data turns on UTC, not on the host clock, and the hours
 * in `turnHours` where it turns at hours other than 00:00 and 08:00, which are
 * then not waited out.
 */
export async function waitClearOfDailyTurns(
  testInfo: TestInfo,
  timeZone?: DailyTurnZone,
  turnHours?: readonly number[]
): Promise<void> {
  await sleepExtending(
    testInfo,
    msUntilClearOfDailyTurns(new Date(), testInfo.timeout, timeZone, turnHours)
  );
}

/**
 * The milliseconds to wait before a test that starts at `now` and may run for
 * `windowMs` has no tick of the live `daily-reminders` job inside it that can insert a
 * reminder on the host clock, or 0 when none can (DW-528).
 *
 * The job runs every five minutes on real time
 * (`supabase/migrations/20261126000000_daily_reminders_schedule.sql`), and
 * `enqueue_daily_reminders` inserts an `evening_self` row for every eligible person
 * whose clock reads 20:00 to 20:30 and who has not picked
 * (`20261127010000_three_daily_pushes.sql`), so the ticks that can are the host's 20:00,
 * 20:05, ... 20:25. A tick inside [now - 10 s, now + `windowMs`] moves the start to 10 s
 * past it, and the next tick is then tried against the moved window. Wall-clock ticks,
 * built from calendar components, the day before and after included.
 */
export function msUntilClearOfReminderTicks(now: Date, windowMs: number): number {
  const ticks = [-1, 0, 1].flatMap((dayOffset) =>
    [0, 5, 10, 15, 20, 25].map((minute) => wallClock(now, dayOffset, 20, minute))
  );
  return msUntilClearOf(now, windowMs, ticks);
}

/**
 * Sleep past every tick of the `daily-reminders` job that could insert a reminder for a
 * host-zone account inside this test's timeout window (`msUntilClearOfReminderTicks`),
 * and extend the timeout by the wait. Call it first in a test whose linked pair holds a
 * device and a host-zone stored zone and has not picked today, where a reminder the job
 * inserts would collide with the test's own row or add to a count of push requests.
 */
export async function waitClearOfReminderTicks(testInfo: TestInfo): Promise<void> {
  await sleepExtending(testInfo, msUntilClearOfReminderTicks(new Date(), testInfo.timeout));
}

async function sleepExtending(testInfo: TestInfo, waitMs: number): Promise<void> {
  if (waitMs <= 0) return;
  if (testInfo.timeout > 0) testInfo.setTimeout(testInfo.timeout + waitMs);
  await new Promise<void>((done) => setTimeout(done, waitMs));
}

function landsOnLeapDay(dayOffset: number, anchor: Date): boolean {
  const date = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + dayOffset);
  return date.getMonth() === 1 && date.getDate() === 29;
}

/**
 * `clockAnchor(now)`, stepped back a day at a time while any of `dayOffsets`
 * would land on 29 February — for birthday fixtures, whose year `yearsBack`
 * moves usually has no 29 February.
 *
 * Moving the fixture date instead would change the day count a test asserts;
 * moving the anchor keeps every offset's count exact. One step is not always
 * enough: with adjacent offsets it moves the next offset onto 29 February, so
 * the anchor keeps stepping until none lands there. It only ever moves back,
 * so it stays behind real time.
 */
export function clockAnchorAvoidingLeapDay(dayOffsets: number[], now: Date = new Date()): Date {
  const anchor = clockAnchor(now);
  while (dayOffsets.some((dayOffset) => landsOnLeapDay(dayOffset, anchor))) {
    anchor.setDate(anchor.getDate() - 1);
  }
  return anchor;
}

/**
 * A birthday: the `"YYYY-MM-DD"` `dayOffset` days from the anchor's local day,
 * `yearsBack` years earlier — so its next occurrence is exactly `dayOffset`
 * days away and the person turns `yearsBack` on it. Throws on 29 February;
 * build the anchor with `clockAnchorAvoidingLeapDay`.
 */
export function isoBirthdayDaysFromNow(dayOffset: number, yearsBack: number, anchor: Date): string {
  if (landsOnLeapDay(dayOffset, anchor)) {
    throw new Error('A 29 February birthday; build the anchor with clockAnchorAvoidingLeapDay');
  }
  const date = isoDateDaysFromNow(dayOffset, anchor);
  return `${Number(date.slice(0, 4)) - yearsBack}${date.slice(4)}`;
}

/**
 * A `Date` at LOCAL midnight for a bare `"YYYY-MM-DD"`, ready for
 * `listDate` or `dayMonth`.
 *
 * Never `new Date(isoDate)`: the date-only string form is ECMA-262's UTC-midnight
 * parse and names the previous day west of UTC — the single bug
 * `src/services/eventsService.ts:1-24` exists to prevent.
 */
export function localDateFromIso(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}
