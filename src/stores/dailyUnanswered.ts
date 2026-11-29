/**
 * Whether today's Daily question still waits for the person's answer.
 *
 * One rule, derived on the device and never stored, that the notification
 * bell's pinned line reads (story 12.3) and the dock's Daily flame can share
 * (story 13.3). `today` is the device's date as `YYYY-MM-DD` (`formatDateISO`).
 *
 * It is true while a partner is linked and either
 *   - the shown day is the device's date and its state is `none` or `partner`
 *     (the person's own pick is missing) with no pending queued pick for that
 *     `day_id` (a `failed` pick is refused for good, so it covers nothing), or
 *   - the device's date has moved past the shown day, whatever its state: a pick
 *     is dated by the device, so nothing can have been answered on this device
 *     for a day it has not read yet, and the line then shows exactly at midnight,
 *     offline included.
 *
 * It is false with no day read, an `unlinked` answer, a known null partner, and
 * a shown day ahead of the device's date.
 */

import type { AppState } from './types';

export type DailyUnansweredState = Pick<
  AppState,
  'dailyDay' | 'dailyQueuedPicks' | 'partner' | 'partnerKnown'
>;

export function isTodayUnanswered(state: DailyUnansweredState, today: string): boolean {
  const { dailyDay, dailyQueuedPicks, partner, partnerKnown } = state;
  if (dailyDay === null || dailyDay.status !== 'ok') return false;
  if (partnerKnown && partner === null) return false;

  const { day, day_id: dayId, state: answerState } = dailyDay.snapshot;
  // `YYYY-MM-DD` strings order as dates do.
  if (day > today) return false;
  if (day < today) return true;
  if (answerState === 'me' || answerState === 'both') return false;
  return !dailyQueuedPicks.some((pick) => pick.day_id === dayId && !pick.failed);
}
