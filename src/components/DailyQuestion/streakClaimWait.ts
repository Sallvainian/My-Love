/**
 * Whether the streak's +1 must wait for the day it is for.
 *
 * A +1 belongs to a new held total, and that total can come from an earlier
 * date (both answered yesterday, Daily first opened today), so a claim does not
 * need today's day to be finished. But the streak can say a date is done before
 * the device holds that date's reveal: the "You both answered" push carries the
 * streak and not the day (`services/pushedStreak.ts`), and a streak read can
 * answer while the day's read fails. The day on screen is then still the saved
 * one, "Your half is in", or another date's. The claim then waits for the
 * server's answer about the day (owner, 2026-12-02): nothing plays and nothing
 * is stored meanwhile. It waits in two cases:
 *
 * - The streak says its own date is done (`today_state` orange; its date is the
 *   last date of its `week`) and the day on screen is not that date answered by
 *   both.
 * - The streak marks the date of the day on screen as done while that day is not
 *   answered by both, whatever the streak says about today. After midnight this
 *   is yesterday's half-answered day still on screen (the app stayed open and
 *   today's read failed or ran offline) beside a streak that already stands on
 *   the new date, today open: the server's own answer, or yesterday's orange
 *   moved to the device's date (`streakOnDay`). The wait ends when the server
 *   answers about the day on screen: its reveal, or today's day in its place.
 *
 * Only `week` is read: it holds every date up to the streak's own that
 * `calendar_week` does, with the same state.
 *
 * @module components/DailyQuestion/streakClaimWait
 */

import type { CoupleStreak, DailyDaySnapshot } from '../../api/dailyQuestionApi';

/**
 * True while `streak` says a date is done whose reveal `shown`, the day on
 * screen, should be and is not: the streak's own date (`today_state` orange)
 * when `shown` is not that date answered by both, or the date of `shown` itself
 * when `shown` is not answered by both. A streak whose today is not done (grey or
 * blue) never waits beside a day whose date it does not mark done (today's own
 * unfinished day), nor beside any day answered by both.
 */
export function claimWaitsForDay(streak: CoupleStreak, shown: DailyDaySnapshot): boolean {
  const answeredByBoth = shown.state === 'both';
  if (streak.today_state === 'orange') {
    const doneDate = streak.week[streak.week.length - 1].day;
    if (shown.day !== doneDate || !answeredByBoth) return true;
  }
  return (
    !answeredByBoth &&
    streak.week.some((entry) => entry.day === shown.day && entry.state === 'done')
  );
}
