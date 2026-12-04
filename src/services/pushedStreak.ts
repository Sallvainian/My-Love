/**
 * The couple's streak a "You both answered" push carried into the iOS shell.
 *
 * The server puts `get_couple_streak`'s answer for the receiving account in
 * that push (`supabase/functions/send-push`), and the shell's notification
 * service extension keeps it in a store the app shares
 * (`ios/App/Shared/PushedStreakStore.swift`), only for the account the app last
 * said is signed in. `mergePushedStreak` takes it through the `PushedStreak`
 * plugin (`ios/App/App/PushedStreak.swift`) and writes it into the
 * `daily-streak` copy as the server answer it is (`saveStreakAnswer`), tagged
 * with the push's `partner_id`, so the next `readSavedStreak` shows it before
 * the server's own read answers. Nothing is worked out here: the streak is
 * stored as given. The one check made on it is whether the saved copy is the
 * newer answer: Apple can deliver a push late, after the app saved a later
 * answer, and such a streak is dropped rather than put back over the newer
 * copy. A copy dated later (the last day of its `week`, as the server dated
 * it) is newer; on the same date, so is a copy saved with the push's partner
 * that counts more done days (`done`, which never goes down for a pair).
 *
 * `take({ userId })` is also how the shell learns who is signed in, so it is
 * called at every saved-streak read (`dailyStreakSlice`'s saved-streak step),
 * whether or not a push is waiting; `clearPushedStreak` is sign-out's
 * (`deleteAccountData`), after which the extension drops every push. Both do
 * nothing on the website, in the Home Screen web app, or in a shell installed
 * before the plugin: no call, no log. Neither throws.
 *
 * @module services/pushedStreak
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  type CoupleStreak,
  CoupleStreakSchema,
  PushedStreakSchema,
} from '../api/validation/dailyQuestionSchemas';
import { DAILY_STREAK_COPY_KIND, saveStreakAnswer } from './dailyStreakCopy';
import { readLocalCopy } from './localCopy';

/** `ios/App/App/PushedStreak.swift`: the shell's store of the pushed streak. */
interface PushedStreakPlugin {
  /** Records `userId` as signed in and resolves its waiting streak, once, as `pushed`. */
  take(options: { userId: string }): Promise<{ pushed?: unknown }>;
  /** Sign-out: no account is signed in and nothing waits. */
  clear(): Promise<void>;
}

const PLUGIN = 'PushedStreak';

const PushedStreak = registerPlugin<PushedStreakPlugin>(PLUGIN);

/**
 * Logged, once, for a pushed streak that fails `PushedStreakSchema`, followed by
 * the fields that failed (their names, never their values); the shell has
 * already deleted it.
 */
export const PUSHED_STREAK_WRONG_SHAPE =
  '[PushedStreak] The pushed streak is not in the expected shape and was dropped';

/** The date a streak was read on, as the server gave it: the last day of its `week`. */
const streakDate = (streak: CoupleStreak): string => streak.week[streak.week.length - 1].day;

/**
 * True when the saved copy is a newer answer than `pushed`: the push arrived
 * late and the app already holds what the server said after it. A copy dated
 * after the push is newer. On the same date the two are told apart by `done`,
 * the pair's count of done days, which only grows: a copy saved with the
 * push's partner (`partnerId`) that counts more is newer, as when a late second
 * pick on yesterday's question pushes "today not done" and both then answer
 * today's before the push is taken (DW-645). No saved copy, or one that cannot
 * be read, is not newer.
 */
async function savedCopyIsNewer(
  userId: string,
  pushed: CoupleStreak,
  partnerId: string
): Promise<boolean> {
  const copy = await readLocalCopy<unknown>(userId, DAILY_STREAK_COPY_KIND);
  const saved = CoupleStreakSchema.safeParse(copy);
  if (!saved.success) return false;
  const savedDate = streakDate(saved.data);
  const pushedDate = streakDate(pushed);
  if (savedDate !== pushedDate) return savedDate > pushedDate;
  // The schema drops the tag, so it is read from the stored value.
  const savedWith = (copy as { partner_id?: unknown }).partner_id;
  return savedWith === partnerId && saved.data.done > pushed.done;
}

function hasPlugin(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable(PLUGIN);
}

/**
 * The take in flight per account, with whether it wrote the copy. `take`
 * deletes what it returns, so two reads that overlap (start-up's saved-streak
 * step and the copy refresher) must share one call or the second would find
 * nothing and miss that the copy just changed.
 */
const inFlight = new Map<string, Promise<boolean>>();

async function takeAndSave(userId: string, isCurrent: () => boolean): Promise<boolean> {
  let pushed: unknown;
  try {
    pushed = ((await PushedStreak.take({ userId })) ?? {}).pushed;
  } catch (error) {
    console.error('[PushedStreak] Could not take the pushed streak:', error);
    return false;
  }
  if (pushed === undefined || pushed === null) return false;
  const parsed = PushedStreakSchema.safeParse(pushed);
  if (!parsed.success) {
    console.error(
      PUSHED_STREAK_WRONG_SHAPE,
      parsed.error.issues.map((issue) => issue.path.join('.') || '(the whole object)')
    );
    return false;
  }
  const { user_id: pushedFor, partner_id: partnerId, answer } = parsed.data;
  // The shell hands over only the registered account's streak; checked again
  // here, since a push can race a sign-out.
  if (pushedFor !== userId) return false;
  try {
    if (await savedCopyIsNewer(userId, answer.streak, partnerId)) return false;
    if (!isCurrent()) return false;
    await saveStreakAnswer(userId, answer, { status: 'linked', partnerId }, isCurrent);
    return true;
  } catch (error) {
    console.error('[PushedStreak] Could not save the pushed streak:', error);
    return false;
  }
}

/**
 * Takes the streak a push left for `userId` and saves it as the `daily-streak`
 * copy. Resolves `true` only when it wrote the copy and `isCurrent()` still
 * holds, so the caller knows the saved streak is newer than the one it shows;
 * `false` when nothing waited, it was for another account, in the wrong shape
 * (logged once, `PUSHED_STREAK_WRONG_SHAPE`), dated before the saved copy, or
 * dated the same as a copy saved with the same partner that counts more done
 * days, the session changed, the plugin or the storage failed (logged), or
 * there is no plugin. Callers that overlap for one account share one take, and the copy is
 * written under the first caller's `isCurrent`. Never throws.
 */
export async function mergePushedStreak(
  userId: string,
  isCurrent: () => boolean
): Promise<boolean> {
  if (!hasPlugin()) return false;
  let merge = inFlight.get(userId);
  if (!merge) {
    merge = takeAndSave(userId, isCurrent).finally(() => {
      if (inFlight.get(userId) === merge) inFlight.delete(userId);
    });
    inFlight.set(userId, merge);
  }
  return (await merge) && isCurrent();
}

/**
 * Empties the shell's store at sign-out: the account is forgotten and a waiting
 * streak deleted, so a push for the outgoing account is dropped from then on.
 * Does nothing without the plugin. Never throws; logs only a failure.
 */
export async function clearPushedStreak(): Promise<void> {
  if (!hasPlugin()) return;
  try {
    await PushedStreak.clear();
  } catch (error) {
    console.error('[PushedStreak] Could not clear the pushed streak:', error);
  }
}
