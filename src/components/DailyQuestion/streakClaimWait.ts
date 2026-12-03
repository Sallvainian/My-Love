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
 * In both cases, whenever the unfinished day on screen is the very date the
 * streak says is done (`streakSaysDayDone`), the page also shows nothing that
 * says the partner has not answered it: the streak, the server's own answer,
 * says they have.
 *
 * @module components/DailyQuestion/streakClaimWait
 */

import type { CoupleStreak, DailyDaySnapshot } from '../../api/dailyQuestionApi';

/**
 * True while `streak` says the date of `shown`, the day on screen, is done and
 * `shown` is not answered by both: the streak's own date while `today_state` is
 * orange, or a date its `week` marks done. The partner has then answered that
 * day and the device does not hold the reveal yet (a pushed streak opened
 * offline, a day whose read failed, yesterday's day still up past midnight). Two
 * readers: the +1's claim waits (`claimWaitsForDay`), and Daily hides what says
 * the partner has not answered (the "Your half is in" sentence, the waiting card
 * with its Nudge button, the nudge prompt). False beside a day answered by both,
 * and beside a day whose date the streak does not mark done.
 */
export function streakSaysDayDone(streak: CoupleStreak, shown: DailyDaySnapshot): boolean {
  if (shown.state === 'both') return false;
  const ownDate = streak.week[streak.week.length - 1].day;
  return (
    (streak.today_state === 'orange' && shown.day === ownDate) ||
    streak.week.some((entry) => entry.day === shown.day && entry.state === 'done')
  );
}

/**
 * True while `streak` says a date is done whose reveal `shown`, the day on
 * screen, should be and is not: the streak's own date (`today_state` orange)
 * when `shown` is not that date answered by both, or the date of `shown` itself
 * when `shown` is not answered by both. A streak whose today is not done (grey or
 * blue) never waits beside a day whose date it does not mark done (today's own
 * unfinished day), nor beside any day answered by both.
 */
export function claimWaitsForDay(streak: CoupleStreak, shown: DailyDaySnapshot): boolean {
  const ownDate = streak.week[streak.week.length - 1].day;
  if (streak.today_state === 'orange' && shown.day !== ownDate) return true;
  return streakSaysDayDone(streak, shown);
}
