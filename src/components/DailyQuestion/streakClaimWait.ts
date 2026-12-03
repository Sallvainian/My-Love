/**
 * Whether the streak's +1 must wait for the day it is for.
 *
 * A +1 belongs to a new held total, and that total can come from an earlier
 * date (both answered yesterday, Daily first opened today), so a claim does not
 * need today's day to be finished. But a streak that itself says today is done
 * (`today_state` orange; its date is the last date of its `week`) can reach the
 * device before that date's reveal does: the "You both answered" push carries
 * the streak and not the day (`services/pushedStreak.ts`), and a streak read can
 * answer while the day's read fails. The day on screen is then still the saved
 * one, "Your half is in", or another date's. That claim waits for the server's
 * answer about the date (owner, 2026-12-02): nothing plays and nothing is stored
 * until the day on screen is that date with both answers in.
 *
 * @module components/DailyQuestion/streakClaimWait
 */

import type { CoupleStreak, DailyDaySnapshot } from '../../api/dailyQuestionApi';

/**
 * True while `streak` says its date is done and `shown`, the day on screen, is
 * not that date answered by both. A streak whose today is not done (grey or
 * blue) never waits, whatever day is on screen.
 */
export function claimWaitsForDay(streak: CoupleStreak, shown: DailyDaySnapshot): boolean {
  if (streak.today_state !== 'orange') return false;
  const doneDate = streak.week[streak.week.length - 1].day;
  return shown.day !== doneDate || shown.state !== 'both';
}
