/**
 * The `daily-streak` local copy: the account's last `ok` couple streak
 * (architecture AD-13).
 *
 * The value is a `CoupleStreak` exactly as `get_couple_streak` answered it; the
 * client never computes it, with one exception the owner approved (2026-12-02):
 * a streak dated before the device's date is handed on as it stands on the
 * device's date (`streakOnDay`): the device's date is today, an orange today is
 * not yet done and the week row is the device's week, so a new day never opens
 * on yesterday's streak. `readSavedStreak` does it for the saved copy, and
 * `loadCoupleStreak` (`dailyStreakSlice`) for a streak already in memory when a
 * read starts. The device decides nothing else: no count changes and no date
 * is ever marked missed. Only what is handed on changes: the stored
 * copy stays as the server gave it. It also records the partner it was read with
 * (`partner_id`, as the `daily-days` copy does), and `readSavedStreak` shows it
 * only for that partner: a copy saved before the tag has no `partner_id` and reads
 * as partner `null`, so it is hidden once a partner is known. Only a successful
 * server answer reaches this module: `ok` replaces the copy, and `unlinked`
 * deletes it (a missing copy already reads as "nothing to show"). A failed read never gets here, so it leaves the
 * copy as it was. Sign-out removes the kind with the account's other copies
 * (`deleteAccountCopies`).
 *
 * @module services/dailyStreakCopy
 */

import {
  type CoupleStreak,
  type CoupleStreakAnswer,
  CoupleStreakSchema,
} from '../api/validation/dailyQuestionSchemas';
import { formatDateISO } from '../utils/dateUtils';
import { type PartnerTag, resolvePartnerTag } from './dailyPartnerTag';
import { parseEventDate } from './eventsService';
import { deleteLocalCopy, readLocalCopy, readLocalCopyStatus, writeLocalCopy } from './localCopy';

export const DAILY_STREAK_COPY_KIND = 'daily-streak';

/**
 * The seven `YYYY-MM-DD` dates from `offset` days after `from`, oldest first, on
 * the local calendar.
 */
function sevenDatesFrom(from: Date, offset: number): string[] {
  return Array.from({ length: 7 }, (_, index) =>
    formatDateISO(new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset + index))
  );
}

/**
 * A streak as it stands on the device's date `today` (`YYYY-MM-DD`).
 *
 * A streak's date is the last date of its `week`. When that date is before
 * `today`, the streak is handed on with `today` as its date, whatever its
 * colour, and nothing else is decided here:
 *
 * - `today_state`: an orange today says a past date is done and nobody has
 *   answered on `today` yet, so it becomes grey; grey stays grey and blue stays
 *   blue.
 * - `week`: the seven dates ending on `today`, each with its saved state, a
 *   date never saved `open`.
 * - `calendar_week`, when the streak has one (a copy saved before story 11.3
 *   has none, and still has none): the Sunday-to-Saturday week holding `today`.
 *   When that is the saved week, every `upcoming` date in it up to `today` is
 *   now `open`. When the device is in a later week, that week is built: each
 *   date with its saved state where the saved `week` or `calendar_week` has
 *   it, `open` for an unsaved date up to `today`, `upcoming` for the dates
 *   after it.
 *
 * Every count (`held`, `run`, `milestones`, `same`, `done`, `missed`) and
 * every saved date's state is kept, a past date saved `open` stays `open`, and
 * no date is marked missed: whether a date closed is the server's to say.
 *
 * A streak dated `today` or later is returned as it is, the very same object
 * (callers compare with `===` to see whether anything moved), as is one read
 * with a `today` that is not a date.
 */
export function streakOnDay(streak: CoupleStreak, today: string): CoupleStreak {
  const savedDay = streak.week[streak.week.length - 1].day;
  if (savedDay >= today) return streak;
  const todayDate = parseEventDate(today);
  if (!todayDate) return streak;
  // What the server said about each date: an `upcoming` date is one it never spoke for.
  const saved = new Map<string, CoupleStreak['week'][number]['state']>();
  for (const entry of streak.calendar_week ?? []) {
    if (entry.state !== 'upcoming') saved.set(entry.day, entry.state);
  }
  for (const entry of streak.week) saved.set(entry.day, entry.state);
  const onDay: CoupleStreak = {
    ...streak,
    today_state: streak.today_state === 'orange' ? 'grey' : streak.today_state,
    week: sevenDatesFrom(todayDate, -6).map((day) => ({ day, state: saved.get(day) ?? 'open' })),
  };
  if (streak.calendar_week) {
    onDay.calendar_week = streak.calendar_week.some((entry) => entry.day === today)
      ? streak.calendar_week.map((entry) =>
          entry.state === 'upcoming' && entry.day <= today ? { ...entry, state: 'open' } : entry
        )
      : sevenDatesFrom(todayDate, -todayDate.getDay()).map((day) => ({
          day,
          state: day > today ? 'upcoming' : (saved.get(day) ?? 'open'),
        }));
  }
  return onDay;
}

/**
 * The saved streak read with `partnerId`, as it stands on the device's date
 * `today` (`streakOnDay`), or `null` when there is none, it was read with
 * another partner (an untagged copy counts as partner `null`), the read failed
 * or the value is malformed. The stored copy is never rewritten.
 */
export async function readSavedStreak(
  userId: string,
  partnerId: string | null,
  today: string
): Promise<CoupleStreak | null> {
  const saved = await readLocalCopy<unknown>(userId, DAILY_STREAK_COPY_KIND);
  const parsed = CoupleStreakSchema.safeParse(saved);
  if (!parsed.success) return null;
  const tag = (saved as { partner_id?: unknown }).partner_id;
  return (typeof tag === 'string' ? tag : null) === partnerId
    ? streakOnDay(parsed.data, today)
    : null;
}

/**
 * Save a successful server answer: `ok` writes its streak tagged with the
 * partner it was read with, `unlinked` deletes the copy. When the partner is
 * `unknown` (the lookup failed) an `ok` keeps the stored copy's tag, and with
 * no stored copy it is untagged; a failed read of the stored copy then writes
 * nothing. Writes only while `isCurrent()` holds, checked right before the
 * write or delete. Throws when the storage fails.
 */
export async function saveStreakAnswer(
  userId: string,
  answer: CoupleStreakAnswer,
  partner: PartnerTag,
  isCurrent: () => boolean
): Promise<void> {
  if (answer.status !== 'ok') {
    if (!isCurrent()) return;
    await deleteLocalCopy(userId, DAILY_STREAK_COPY_KIND);
    return;
  }
  let stored: string | null = null;
  if (partner.status === 'unknown') {
    const read = await readLocalCopyStatus<unknown>(userId, DAILY_STREAK_COPY_KIND);
    if (read.status === 'failed') return;
    const tag = (read.status === 'found' ? read.value : null) as { partner_id?: unknown } | null;
    stored = typeof tag?.partner_id === 'string' ? tag.partner_id : null;
  }
  if (!isCurrent()) return;
  await writeLocalCopy(userId, DAILY_STREAK_COPY_KIND, {
    ...answer.streak,
    partner_id: resolvePartnerTag(partner, stored),
  });
}
