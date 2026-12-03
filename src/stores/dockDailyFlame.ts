/**
 * Which colour the dock's Daily flame takes, if any (story 13.3).
 *
 * One rule, read from the server's streak and never counted on the device:
 * `orange` when `get_couple_streak` answered `ok` with `today_state` orange,
 * `blue` when it is blue (a frozen streak, held 0 included), and `null`, the
 * plain flame, for grey, no answer yet, `unlinked`, or a partner known to be
 * null. A failed read leaves `coupleStreak` as it was, so the flame keeps its
 * colour. A streak shown from the saved copy has already been read for the
 * device's date (`streakOnDay` in `services/dailyStreakCopy.ts`), and one in
 * memory is moved to it when a read starts (`loadCoupleStreak`): an orange
 * dated an earlier date arrives here grey, so a new day opens on the plain
 * flame, and an app kept open past midnight goes to it with no answer.
 */

import type { AppState } from './types';

export type DockDailyFlameState = Pick<AppState, 'coupleStreak' | 'partner' | 'partnerKnown'>;

export function dockDailyFlame(state: DockDailyFlameState): 'orange' | 'blue' | null {
  const { coupleStreak, partner, partnerKnown } = state;
  if (partnerKnown && partner === null) return null;
  if (coupleStreak === null || coupleStreak.status !== 'ok') return null;
  const todayState = coupleStreak.streak.today_state;
  return todayState === 'orange' || todayState === 'blue' ? todayState : null;
}
