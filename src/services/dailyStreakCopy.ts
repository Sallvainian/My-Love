/**
 * The `daily-streak` local copy: the account's last `ok` couple streak
 * (architecture AD-13).
 *
 * The value is a `CoupleStreak` exactly as `get_couple_streak` answered it; the
 * client never computes it, with one exception the owner approved (2026-12-02):
 * `readSavedStreak` hands a saved orange today dated before the device's date on
 * as not yet done, with the device's date as today (`streakOnDay`), so a new day
 * never opens on yesterday's orange. Only what is handed on changes: the stored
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
 * The seven `YYYY-MM-DD` dates ending on `last`, oldest first, or `null` when
 * `last` is no date.
 */
function sevenDatesEnding(last: string): string[] | null {
  const end = parseEventDate(last);
  if (!end) return null;
  return Array.from({ length: 7 }, (_, index) =>
    formatDateISO(new Date(end.getFullYear(), end.getMonth(), end.getDate() - (6 - index)))
  );
}

/**
 * A saved streak as it stands on the device's date `today` (`YYYY-MM-DD`).
 *
 * A streak's date is the last date of its `week`. When that date is before
 * `today` and the streak says today is done (`today_state` orange), the done
 * day is a past one and nobody has answered on `today` yet, so the streak is
 * handed on as not yet done: `today_state` grey, `week` the seven dates ending
 * on `today` (each with its saved state, a date not saved `open`), and, when
 * the saved `calendar_week` holds `today`, every `upcoming` date in it up to
 * `today` now `open`. A `calendar_week` that does not hold `today` (the device
 * is in a later week) is handed on exactly as saved: it is never replaced by a
 * newer one. Every count and every saved date's state is kept, and no date is
 * marked missed: whether a date closed is the server's to say.
 *
 * Any other streak (blue, grey, or dated `today` or later) is returned as it
 * is, as is one whose `today` is not a date.
 */
export function streakOnDay(streak: CoupleStreak, today: string): CoupleStreak {
  const savedDay = streak.week[streak.week.length - 1].day;
  if (streak.today_state !== 'orange' || savedDay >= today) return streak;
  const dates = sevenDatesEnding(today);
  if (!dates) return streak;
  const saved = new Map(streak.week.map((entry) => [entry.day, entry.state]));
  const onDay: CoupleStreak = {
    ...streak,
    today_state: 'grey',
    week: dates.map((day) => ({ day, state: saved.get(day) ?? 'open' })),
  };
  if (streak.calendar_week?.some((entry) => entry.day === today)) {
    onDay.calendar_week = streak.calendar_week.map((entry) =>
      entry.state === 'upcoming' && entry.day <= today ? { ...entry, state: 'open' } : entry
    );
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
