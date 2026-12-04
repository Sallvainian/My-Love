/**
 * Daily Streak Slice
 *
 * The couple's streak (Partner page and Daily): `coupleStreak` holds the
 * last `get_couple_streak` answer (`{ status: 'ok', streak }`, `{ status:
 * 'unlinked' }`, or `null` before any), `coupleStreakLoading` a read in flight
 * and `coupleStreakError` the message of the last failed read.
 * `loadCoupleStreak` never throws; a failure keeps the answer shown and sets
 * the error, and only a successful answer writes the field and clears it. The
 * last `ok` streak is the `daily-streak` local copy (`services/dailyStreakCopy.ts`):
 * `loadCoupleStreak` shows it first, but only over `null` (an answer in memory
 * is at least as new), and a successful answer then replaces it (`ok`) or
 * deletes it (`unlinked`); a failed read leaves it. The copy is tagged with the
 * partner it was read with and shown only for the current partner
 * (`shownPartnerId`), as the saved days are. It is read for the device's date:
 * a streak dated before it is shown as it stands on that date (the device's
 * date as today, an orange today not yet done, the device's week), until the
 * server answers for that date (`streakOnDay`). A streak already in memory gets
 * the same whenever a read is asked for: `loadCoupleStreak` moves it to the
 * device's date at once, before any await, so an app kept open or behind past
 * midnight leaves yesterday's orange even when the read then fails; the saved
 * copy is still laid over nothing only. The server's own answer gets it too: an
 * `ok` answer dated before the device's date when it lands (a read asked for
 * before midnight, a server clock a little behind) is shown as it stands on the
 * device's date, and saved to the copy as given. In the iOS shell the saved-streak step first
 * takes the streak a "You both answered" push left while the app was closed or
 * behind (`mergePushedStreak`, `services/pushedStreak.ts`): it is a
 * `get_couple_streak` answer newer than the copy, so it is written into the copy
 * and then shown over a streak already in memory too, until the server's read
 * answers. Not over a server answer that was shown while the step ran, though:
 * that one is newer than the push and stays. Start-up (`showSavedStreak`) and
 * coming back to the front (`loadCoupleStreak`) both pass that step.
 * Overlapping calls collapse: one read
 * runs per signed-in identity and pair, and a call that arrives meanwhile asks for
 * one more read after it (never joins it, so the read starts after its cause) and
 * gets that trailing pass's promise; the call that started the running read keeps
 * the promise of its own pass (`trailingRead.ts`). Only the newest
 * started read writes (a sequence counter), and a read that outlives the session
 * or its pair writes nothing, to the field or to the copy. `signedOutState()` clears all
 * three fields.
 * Daily shows the streak too, so `submitDailyPick` and the queue drain
 * (`dailyDaySlice`) re-read it (`void loadCoupleStreak()`) after each pick the
 * server confirmed, once the session is still current; a queued pick and a
 * refused row do not.
 *
 * When the shown partner changes from one id to another in a session, the day
 * slice's one pair-change subscriber calls `resetCoupleStreakForNewPair`: the
 * streak, its error and loading flag are cleared and the read in flight for the
 * old pair writes nothing (the sequence counter is bumped). A streak that was
 * shown or being read is then read again for the new partner, since Daily's
 * read effect does not re-run on a partner change.
 *
 * The streak's +1 (R4) is claimed through `claimStreakCelebration(streak)`: the
 * Daily view calls it for each `ok` streak it shows, except while that streak's
 * claim waits for its day (`claimWaitsForDay` in
 * `components/DailyQuestion/streakClaimWait.ts`: the streak says a date is done
 * whose reveal is not on screen), and the device-state
 * `daily-celebrated` kind (`services/dailyCelebrated.ts`) decides under a lock
 * whether that held total is new to this device and, in the same claim, whether
 * its milestone screen has yet to show. Both claims pass the partner known when
 * the claim is made (`mergePartnerId`, the source the saved days are tagged
 * from), which the kind stores with its value: a value tagged with another
 * partner is re-seeded, not played, and with no known partner nothing is
 * claimed. `claimStreakCelebration` stores the held total alone;
 * `claimStreakMilestone(streak)` stores the milestone count just before its
 * screen shows (R5), so a +1 cut short leaves the milestone for the next open of
 * Daily. Both hold no state here, so sign-out needs nothing in
 * `signedOutState()` (the kind goes with `deleteAccountCopies`). Neither throws.
 */

import {
  fetchCoupleStreak,
  type CoupleStreak,
  type CoupleStreakAnswer,
} from '../../api/dailyQuestionApi';
import { AccountDataError } from '../../services/accountDataError';
import {
  type CelebrationClaim,
  claimCelebration,
  claimMilestone,
  NO_CELEBRATION,
} from '../../services/dailyCelebrated';
import {
  DAILY_STREAK_COPY_KIND,
  readSavedStreak,
  saveStreakAnswer,
  streakOnDay,
} from '../../services/dailyStreakCopy';
import { registerLocalCopy } from '../../services/localCopy';
import { mergePushedStreak } from '../../services/pushedStreak';
import { formatDateISO } from '../../utils/dateUtils';
import { mergePartnerId, NO_PARTNER_TAG, shownPartnerId } from '../dailyPartnerIds';
import type { AppState, AppStateCreator } from '../types';
import { createTrailingRead } from '../trailingRead';

/**
 * The partner a celebration claim is made for: the id the saved days would be
 * tagged with, or `null` when none is known (an `unlinked` or failed lookup),
 * and then nothing is claimed.
 */
const claimPartnerId = async (get: () => AppState, userId: string): Promise<string | null> => {
  const tag = await mergePartnerId(get, userId);
  return tag.status === 'linked' ? tag.partnerId : null;
};

export interface DailyStreakSlice {
  /** The last server answer for the couple's streak, or `null` before any. */
  coupleStreak: CoupleStreakAnswer | null;
  /** A `loadCoupleStreak` request is in flight. */
  coupleStreakLoading: boolean;
  /** The message of the last failed streak read; cleared by the next answer. */
  coupleStreakError: string | null;

  /**
   * Read the couple's streak from the server. Never throws; a failure keeps what
   * is shown. An `ok` streak already shown and dated before the device's date is
   * first moved to that date (`streakOnDay`), before the read starts, and an
   * `ok` answer dated before it is shown moved the same way.
   */
  loadCoupleStreak: () => Promise<void>;
  /**
   * Show the saved streak without asking the server, over nothing only (or over
   * the streak shown, when a push just brought a newer one into the shell; a
   * server answer shown during the call stays):
   * start-up calls it so a reload onto Partner opens on the streak. Never
   * throws, and nothing is written once the session or pair changed.
   */
  showSavedStreak: () => Promise<void>;
  /**
   * The old pair's streak is gone and its read in flight writes nothing; a
   * streak that was shown or being read is read again for the new partner.
   * Called only by `dailyDaySlice`'s pair-change subscriber.
   */
  resetCoupleStreakForNewPair: () => void;
  /**
   * Ask whether `streak`'s held total is new to this device (`claimCelebration`)
   * and, when it is, record it as celebrated. Resolves `play: true` once per
   * new held total, with `milestone` when the streak's milestone count is new to
   * this device too; else `play: false`, with `milestone` when that held total's
   * +1 was claimed and its milestone screen is still owed. Never throws: a
   * failure is logged and answers `NO_CELEBRATION`, as does no signed-in user or
   * a session that changed meanwhile. With no known partner nothing is claimed
   * and nothing is written.
   */
  claimStreakCelebration: (streak: CoupleStreak) => Promise<CelebrationClaim>;
  /**
   * Claim the milestone screen for `streak` just before showing it
   * (`claimMilestone`): `true` once per milestone on this device. Nothing is
   * recorded once `canShow()` is false (the view is gone), so it stays owed.
   * Never throws: a failure is logged and answers `false`, as does no signed-in
   * user or a session that changed meanwhile.
   */
  claimStreakMilestone: (streak: CoupleStreak, canShow: () => boolean) => Promise<boolean>;
}

export const createDailyStreakSlice: AppStateCreator<DailyStreakSlice> = (set, get, _api) => {
  registerLocalCopy(DAILY_STREAK_COPY_KIND, () => get().loadCoupleStreak());

  // The newest started `loadCoupleStreak`: an older read that lands later writes nothing.
  let streakSeq = 0;

  // The new pairs seen: bumped only by `resetCoupleStreakForNewPair`, so a read
  // started for the new pair never joins one started for the old pair.
  let pairEpoch = 0;

  // The server answers shown so far: bumped where `readStreakOnce` sets one, so
  // the saved-streak step can tell an answer that landed during its awaits from
  // the saved copy another saved-streak step laid meanwhile.
  let serverAnswers = 0;

  /**
   * `answer` as the store shows it now: an `ok` streak dated before the
   * device's date is moved to that date (`streakOnDay`). The very same object
   * when nothing moved, and for `unlinked`.
   */
  const onDeviceDate = (answer: CoupleStreakAnswer): CoupleStreakAnswer => {
    if (answer.status !== 'ok') return answer;
    const onDay = streakOnDay(answer.streak, formatDateISO(new Date()));
    return onDay === answer.streak ? answer : { status: 'ok', streak: onDay };
  };

  /**
   * The streak in memory, moved to the device's date with no await: a streak
   * answered before midnight no longer says today is done. Written only when
   * it moved; the stored copy is not touched.
   */
  const showStreakOnDeviceDate = (): void => {
    const shown = get().coupleStreak;
    if (!shown) return;
    const onDay = onDeviceDate(shown);
    if (onDay !== shown) set({ coupleStreak: onDay });
  };

  /**
   * Step 1 of a streak read, while `isCurrent()`: the saved streak, laid over
   * nothing only, unless a push just brought a newer one (the shell only), which
   * is saved first and then laid over the streak shown too. A server answer
   * shown during the step's awaits (`serverAnswers` moved: start-up runs this
   * step beside the refresher's read) is left alone, as the push is older than
   * it. The saved copy another saved-streak step laid meanwhile is no server
   * answer: the pushed streak is newer than it and goes over it.
   */
  const showSavedStreakStep = async (
    requestedBy: string,
    isCurrent: () => boolean
  ): Promise<void> => {
    const answersAtStart = serverAnswers;
    const pushed = await mergePushedStreak(requestedBy, isCurrent);
    if (!isCurrent()) return;
    const savedFor = await shownPartnerId(get, requestedBy);
    if (!isCurrent()) return;
    const saved = await readSavedStreak(requestedBy, savedFor, formatDateISO(new Date()));
    if (!isCurrent()) return;
    const shown = get().coupleStreak;
    if (saved && (shown === null || (pushed && serverAnswers === answersAtStart))) {
      set({ coupleStreak: { status: 'ok', streak: saved } });
    }
  };

  /** One read: the saved streak, then the server's answer. Never throws. */
  const readStreakOnce = async (trailingRequested: () => boolean): Promise<void> => {
    const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
    if (!requestedBy) return;
    const mine = ++streakSeq;
    const isCurrent = () =>
      get().userId === requestedBy &&
      get().authSessionVersion === requestedInSession &&
      streakSeq === mine;

    set({ coupleStreakLoading: true });

    // 1. The saved streak, at once, over nothing only.
    await showSavedStreakStep(requestedBy, isCurrent);
    if (!isCurrent()) return;

    try {
      // 2. The server's answer, shown and then saved.
      const answer = await fetchCoupleStreak();
      if (!isCurrent()) return;
      // Counted as it is shown: a saved-streak step still open then leaves it up.
      serverAnswers += 1;
      // Shown as it stands on the device's date now: an answer worked out for an
      // earlier date (the read was asked for before midnight, or the server's
      // clock is a little behind) must not bring yesterday's orange back. The
      // copy below still takes the answer as given.
      // A trailing pass already asked for runs next in this session and pair (a
      // change of either would have failed `isCurrent`), so the streak stays
      // loading until its answer: Daily's claim gate waits for a settled streak.
      set({
        coupleStreak: onDeviceDate(answer),
        coupleStreakLoading: trailingRequested(),
        coupleStreakError: null,
      });
      try {
        // Only an `ok` answer is tagged; `unlinked` deletes the copy and needs no partner.
        const partner =
          answer.status === 'ok' ? await mergePartnerId(get, requestedBy) : NO_PARTNER_TAG;
        if (!isCurrent()) return;
        await saveStreakAnswer(requestedBy, answer, partner, isCurrent);
      } catch (error) {
        console.error("[DailyQuestion] Failed to save the couple's streak copy:", error);
      }
    } catch (error) {
      if (!isCurrent()) return;
      // An offline refusal is expected, not a fault: the error is still set.
      if (!(error instanceof AccountDataError && error.code === 'offline')) {
        console.error("[DailyQuestion] Failed to load the couple's streak:", error);
      }
      set({
        coupleStreakLoading: false,
        coupleStreakError:
          error instanceof Error ? error.message : "Could not load your couple's streak.",
      });
    }
  };

  // The tab's streak reads, one in flight plus one trailing pass per identity
  // and pair: see `trailingRead.ts`.
  const streakReads = createTrailingRead(() => {
    const { userId, authSessionVersion } = get();
    return userId ? `${userId}:${authSessionVersion}:${pairEpoch}` : null;
  }, readStreakOnce);

  return {
    coupleStreak: null,
    coupleStreakLoading: false,
    coupleStreakError: null,

    loadCoupleStreak: () => {
      // Before the read, which may wait behind a running one, fail, or never be
      // sent: what is shown leaves yesterday at once. Signed out there is no
      // streak to move (`signedOutState()` clears it).
      showStreakOnDeviceDate();
      return streakReads.call();
    },

    showSavedStreak: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const epoch = pairEpoch;
      const isCurrent = () =>
        get().userId === requestedBy &&
        get().authSessionVersion === requestedInSession &&
        pairEpoch === epoch;
      try {
        await showSavedStreakStep(requestedBy, isCurrent);
      } catch (error) {
        console.error('[DailyQuestion] Failed to show the saved streak:', error);
      }
    },

    resetCoupleStreakForNewPair: () => {
      // Daily's read effect does not re-run on a partner change, so a streak that
      // was shown or being read is read again for the new partner.
      const streakWanted = get().coupleStreak !== null || get().coupleStreakLoading;
      streakSeq += 1;
      pairEpoch += 1;
      set({ coupleStreak: null, coupleStreakLoading: false, coupleStreakError: null });
      if (streakWanted && get().userId) void get().loadCoupleStreak();
    },

    claimStreakCelebration: async (streak) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return NO_CELEBRATION;
      const sessionIsCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      try {
        const partnerId = await claimPartnerId(get, requestedBy);
        if (!sessionIsCurrent()) return NO_CELEBRATION;
        // A partner change while the claim runs makes `streak` the old pair's.
        const isCurrent = () =>
          sessionIsCurrent() && (get().partner?.id ?? partnerId) === partnerId;
        const claim = await claimCelebration(requestedBy, partnerId, streak, isCurrent);
        return isCurrent() ? claim : NO_CELEBRATION;
      } catch (error) {
        if (sessionIsCurrent()) {
          console.error('[DailyQuestion] Could not record the streak celebration:', error);
        }
        return NO_CELEBRATION;
      }
    },

    claimStreakMilestone: async (streak, canShow) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return false;
      const sessionIsCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      try {
        const partnerId = await claimPartnerId(get, requestedBy);
        if (!sessionIsCurrent()) return false;
        const isCurrent = () =>
          sessionIsCurrent() && (get().partner?.id ?? partnerId) === partnerId;
        const claimed = await claimMilestone(
          requestedBy,
          partnerId,
          streak,
          () => isCurrent() && canShow()
        );
        return claimed && isCurrent();
      } catch (error) {
        if (sessionIsCurrent()) {
          console.error('[DailyQuestion] Could not record the milestone as shown:', error);
        }
        return false;
      }
    },
  };
};
