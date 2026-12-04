/**
 * Daily History Slice
 *
 * The couple's past questions (Partner page): `dailyHistory`
 * holds `get_daily_history`'s pages read so far (the pair's done days as
 * snapshots, newest first, 30 a page; `null` before any answer or saved day, `[]` for none
 * or unlinked), `dailyHistoryLoading` a read of the first page in flight and
 * `dailyHistoryError` the message of the last failed read. The saved days
 * come first: `showSavedDailyHistory` (awaited by `initializeApp`, so a reload
 * onto Partner or Past questions has them before the start-up screen ends) and
 * the start of `loadDailyHistory` (which starts it without awaiting it, beside
 * its server read; an answer landing first outruns it) lay the current
 * partner's saved done days (the `daily-days` copy) on the field while it is `null`, marked as filled from the
 * copy with `dailyHistoryEnd` set, so the card and the page show them on their
 * first frame; nothing saved writes nothing. `loadDailyHistory` reads the first
 * page and merges it: a full page replaces only the newest
 * rows (rows paged in from the server older than its oldest day stay,
 * `dailyHistoryEnd` as it was, or false when none stay; for a list filled from
 * the copy see below), a short page is the whole list (it replaces all and sets
 * `dailyHistoryEnd`). `loadMoreDailyHistory` reads the page before the oldest
 * row, appends the rows not yet present and sets `dailyHistoryEnd` when the page
 * is short; it does nothing unless signed in with rows, not at the end and not
 * already loading more (`dailyHistoryLoadingMore`), and writes nothing when the
 * session changed or the list's oldest day is no longer the one it asked
 * before, or when the pair changed. Both never throw: a failure keeps the rows
 * shown and sets the error (an offline refusal is not logged). Only the newest
 * started first-page read writes (its own sequence counter), nothing if the
 * session or the pair changed. Every
 * page read is merged into the `daily-days` copy (the same map as Daily's days,
 * no cap), and a failed first read with nothing shown fills the list from that
 * copy through the same saved read (the current partner's `both` days, newest
 * first, `dailyHistoryEnd` set), and a failed read never writes the copy. An
 * offline refusal (of the first page or of a "more") with rows already shown
 * appends the saved rows older than the oldest shown, sets `dailyHistoryEnd`
 * and marks the list as filled from the copy; with no older saved row nothing
 * changes.
 *
 * A list filled from the copy (saved at start-up, at the start of a read, or
 * after a failure) and the next successful first page (DW-638, DW-636): a short
 * page replaces it. A full page keeps the list's rows older than the page's
 * oldest day below the page, but only when the copy is known to be complete:
 * the page and those rows together reach the streak's `done` (the server's
 * count of the pair's done days, the check `fillCopyInBackground` makes), read
 * from an `ok` streak whose last read did not fail, once no streak read is in
 * flight. The list then never shrinks under a reader who scrolled past the
 * 30th row or was taken to an older row by a reply's question box; it stays
 * marked as filled from the copy with `dailyHistoryEnd` set, as nothing older
 * is left to page. Rows are kept by date: for every date in the page the
 * server's row wins. When the copy is not known complete (no streak answer, a
 * failed streak read, or fewer rows than `done`) the page replaces the whole
 * list and the paging resumes, so no list with a gap is ever paged from.
 *
 * The copy is filled in the background too: after a full first page lands
 * online, `fillCopyInBackground` pages every older done day into the
 * `daily-days` copy only (never into `dailyHistory`), through `mergeDailyDays`,
 * until a short page, a page that goes no further back, or until the saved done
 * days for the partner reach the streak's `done` (it waits for a streak read
 * under way and reads the count before each page, so a copy already complete
 * asks for nothing). One fill runs at a time per session and pair; a session or
 * pair change stops it before its next write, an offline refusal or a failure
 * ends it quietly or with a log, and it never sets the error fields.
 * `loadDailyHistory` resolves after it. `signedOutState()` clears all seven fields.
 *
 * When the shown partner changes from one id to another in a session, the day
 * slice's one pair-change subscriber calls `resetDailyHistoryForNewPair`: the
 * past questions and their errors, loading flags and end flag are cleared, and
 * the reads in flight for the old pair write nothing, to the fields or to the
 * copy (the sequence counter and a generation are bumped).
 */

import {
  DAILY_HISTORY_PAGE_SIZE,
  type DailyDaySnapshot,
  fetchDailyHistory,
} from '../../api/dailyQuestionApi';
import { AccountDataError } from '../../services/accountDataError';
import { mergeDailyDays, readSavedDailyHistory } from '../../services/dailyDaysCopy';
import { mergePartnerId, shownPartnerId } from '../dailyPartnerIds';
import type { AppStateCreator } from '../types';

export interface DailyHistorySlice {
  /**
   * The pair's past questions, newest first: the saved done days from start-up,
   * then the server's pages; `null` until a server answer or a saved day is there.
   */
  dailyHistory: DailyDaySnapshot[] | null;
  /** A `loadDailyHistory` request is in flight. */
  dailyHistoryLoading: boolean;
  /** The message of the last failed history read; cleared by the next answer. */
  dailyHistoryError: string | null;
  /** That failed read was an offline refusal, not a server or network fault. */
  dailyHistoryErrorOffline: boolean;
  /** That failed read was a `loadMoreDailyHistory`, not the first page. */
  dailyHistoryErrorMore: boolean;
  /** The oldest page of past questions has been read (a page shorter than a full one). */
  dailyHistoryEnd: boolean;
  /** A `loadMoreDailyHistory` request is in flight. */
  dailyHistoryLoadingMore: boolean;

  /** Read the first page of past questions and merge it into the field. Never throws; a failure keeps what is shown. */
  loadDailyHistory: () => Promise<void>;
  /** Read the page of past questions before the oldest row shown and append it. Never throws; a failure keeps what is shown. */
  loadMoreDailyHistory: () => Promise<void>;
  /**
   * Lay the current partner's saved done days on `dailyHistory` while it is
   * `null` (nothing written when none are saved, a read has answered, or the
   * session or the pair changed meanwhile). A device read only; never throws.
   * Awaited by `initializeApp`.
   */
  showSavedDailyHistory: () => Promise<void>;
  /**
   * The old pair's past questions are gone and their reads in flight write
   * nothing. Called only by `dailyDaySlice`'s pair-change subscriber.
   */
  resetDailyHistoryForNewPair: () => void;
}

const isOfflineRefusal = (error: unknown): boolean =>
  error instanceof AccountDataError && error.code === 'offline';

export const createDailyHistorySlice: AppStateCreator<DailyHistorySlice> = (set, get, api) => {
  // The newest started `loadDailyHistory`: an older read that lands later writes nothing.
  let historySeq = 0;
  // The shown history was filled from the copy (at start-up, at the start of a
  // read, or after a failed first read): the next successful first page keeps
  // its older rows only when they complete the list (`savedRowsCompleting`),
  // and replaces it otherwise.
  let historyFromCopy = false;
  // Bumped when the shown partner changes: a history read started under an
  // older generation belongs to the old pair and writes nothing.
  let pairGeneration = 0;
  // The background copy fill under way, if any: one at a time per session and pair.
  let activeFill: { userId: string; version: number; generation: number } | null = null;

  /**
   * Rows saved in the copy older than the oldest shown are appended to the list
   * after an offline refusal, which then counts as filled from the copy. Writes
   * nothing when the copy has no older row, the list is empty, or the session,
   * the pair or the list's oldest day changed meanwhile.
   */
  const appendSavedOlder = async (userId: string, inSession: () => boolean) => {
    const asked = get().dailyHistory?.at(-1)?.day;
    if (asked === undefined) return;
    const partnerId = await shownPartnerId(get, userId);
    if (!inSession()) return;
    const saved = await readSavedDailyHistory(userId, partnerId);
    if (!inSession()) return;
    const rows = get().dailyHistory;
    if (!rows || rows[rows.length - 1]?.day !== asked) return;
    const present = new Set(rows.map((row) => row.day_id));
    const older = saved.filter((row) => row.day < asked && !present.has(row.day_id));
    if (older.length === 0) return;
    historyFromCopy = true;
    set({ dailyHistory: [...rows, ...older], dailyHistoryEnd: true });
  };

  /**
   * The current partner's saved done days, laid over nothing only while
   * `isCurrent()`; the list then counts as filled from the copy (see
   * `savedRowsCompleting` for what the next successful first page does with
   * it). Writes nothing when none are saved.
   */
  const showSavedHistoryStep = async (userId: string, isCurrent: () => boolean) => {
    // Nothing to lay it on: skip reading the whole copy
    if (get().dailyHistory !== null) return;
    const partnerId = await shownPartnerId(get, userId);
    if (!isCurrent()) return;
    const saved = await readSavedDailyHistory(userId, partnerId);
    if (!isCurrent() || get().dailyHistory !== null || saved.length === 0) return;
    historyFromCopy = true;
    set({ dailyHistory: saved, dailyHistoryEnd: true });
  };

  /** Resolves once no streak read is in flight (or `inSession` stops holding). */
  const streakSettled = (inSession: () => boolean) =>
    new Promise<void>((resolve) => {
      if (!get().coupleStreakLoading || !inSession()) return resolve();
      const unsubscribe = api.subscribe(() => {
        if (get().coupleStreakLoading && inSession()) return;
        unsubscribe();
        resolve();
      });
    });

  /**
   * The rows of a list filled from the copy that a full first page (`days`)
   * keeps below it (DW-638): the shown rows older than the page's oldest day,
   * and only when the page and they together reach the streak's `done`, the
   * server's count of the pair's done days, so the merged list has no gap and
   * nothing older is left to page. The count is read from an `ok` streak whose
   * last read did not fail (a failed read leaves a streak that may be the saved
   * one, counted on an earlier day), after a streak read in flight has settled:
   * every caller starts a streak read just before this one (the Partner view's
   * mount, `usePartnerStreakListener`) or runs on a Partner view that has (the
   * bell), and start-up reads the streak too. Empty when there is no such row,
   * the copy is not known complete, or `isCurrent` stopped holding during the
   * wait.
   */
  const savedRowsCompleting = async (
    days: DailyDaySnapshot[],
    isCurrent: () => boolean
  ): Promise<DailyDaySnapshot[]> => {
    const oldestDay = days[days.length - 1].day;
    const below = () => (get().dailyHistory ?? []).filter((row) => row.day < oldestDay);
    if (below().length === 0) return [];
    await streakSettled(isCurrent);
    if (!isCurrent()) return [];
    const { coupleStreak, coupleStreakError } = get();
    if (coupleStreak?.status !== 'ok' || coupleStreakError !== null) return [];
    const kept = below();
    return days.length + kept.length >= coupleStreak.streak.done ? kept : [];
  };

  /**
   * Page every done day older than `cursor` into the `daily-days` copy and
   * nothing else, until a short page, a page that goes no further back, the
   * streak's `done` is saved for the partner, or the session or the pair
   * changes. Never throws and never sets a field.
   */
  const fillCopyInBackground = async (userId: string, startCursor: string) => {
    const version = get().authSessionVersion;
    const generation = pairGeneration;
    const inSession = () =>
      get().userId === userId &&
      get().authSessionVersion === version &&
      pairGeneration === generation;
    if (
      activeFill &&
      activeFill.userId === userId &&
      activeFill.version === version &&
      activeFill.generation === generation
    ) {
      return;
    }
    const mine = { userId, version, generation };
    activeFill = mine;
    try {
      // The server's count decides when the copy is complete; wait for a read under way.
      await streakSettled(inSession);
      if (!inSession()) return;
      const partner = await mergePartnerId(get, userId);
      // A full first page means the server has a partner; anything but `linked`
      // here is a failed lookup, and an untagged day would be hidden once paged in.
      if (partner.status !== 'linked' || !inSession()) return;
      const { partnerId } = partner;
      let cursor = startCursor;
      for (;;) {
        if (!inSession()) return;
        const streak = get().coupleStreak;
        const wanted = streak?.status === 'ok' ? streak.streak.done : null;
        if (wanted !== null) {
          const saved = await readSavedDailyHistory(userId, partnerId);
          if (!inSession() || saved.length >= wanted) return;
        }
        const days = await fetchDailyHistory(cursor);
        if (!inSession()) return;
        await mergeDailyDays(userId, days, partner, inSession);
        const oldest = days[days.length - 1];
        if (days.length < DAILY_HISTORY_PAGE_SIZE || !oldest || oldest.day >= cursor) return;
        cursor = oldest.day;
      }
    } catch (error) {
      if (!inSession() || isOfflineRefusal(error)) return;
      console.error('[DailyQuestion] Failed to fill the past questions copy:', error);
    } finally {
      if (activeFill === mine) activeFill = null;
    }
  };

  return {
    dailyHistory: null,
    dailyHistoryLoading: false,
    dailyHistoryError: null,
    dailyHistoryErrorOffline: false,
    dailyHistoryErrorMore: false,
    dailyHistoryEnd: false,
    dailyHistoryLoadingMore: false,

    loadDailyHistory: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const mine = ++historySeq;
      const generation = pairGeneration;
      const inSession = () =>
        get().userId === requestedBy &&
        get().authSessionVersion === requestedInSession &&
        pairGeneration === generation;
      const isCurrent = () => inSession() && historySeq === mine;

      set({ dailyHistoryLoading: true });
      // The saved days, over nothing only, while the server is asked: an answer that
      // lands first leaves the list non-null, so the saved read then writes nothing.
      void showSavedHistoryStep(requestedBy, isCurrent).catch((error) => {
        console.error('[DailyQuestion] Failed to show the saved past questions:', error);
      });
      try {
        const days = await fetchDailyHistory();
        if (!isCurrent()) return;
        const oldest = days[days.length - 1];
        const fullPage = days.length >= DAILY_HISTORY_PAGE_SIZE && oldest !== undefined;
        // A full page over a list filled from the copy: the saved rows below it stay
        // when they complete the list (the check may wait for a streak read).
        const saved =
          fullPage && historyFromCopy ? await savedRowsCompleting(days, isCurrent) : [];
        if (!isCurrent()) return;
        if (saved.length > 0) {
          // Still a list from the copy, whole down to its oldest day: nothing to page.
          set({
            dailyHistory: [...days, ...saved],
            dailyHistoryEnd: true,
            dailyHistoryLoading: false,
            dailyHistoryError: null,
            dailyHistoryErrorOffline: false,
            dailyHistoryErrorMore: false,
          });
        } else if (fullPage) {
          // A list filled from the copy and not known complete is replaced: this
          // page is the first thing loaded.
          const loaded = historyFromCopy ? [] : (get().dailyHistory ?? []);
          historyFromCopy = false;
          // A full first page: rows paged in below it stay, `dailyHistoryEnd` as it
          // was; with none kept (an earlier empty read set it) there is more to page.
          const kept = loaded.filter((row) => row.day < oldest.day);
          set({
            dailyHistory: [...days, ...kept],
            ...(kept.length === 0 ? { dailyHistoryEnd: false } : {}),
            dailyHistoryLoading: false,
            dailyHistoryError: null,
            dailyHistoryErrorOffline: false,
            dailyHistoryErrorMore: false,
          });
        } else {
          // A short page is the whole list.
          historyFromCopy = false;
          set({
            dailyHistory: days,
            dailyHistoryEnd: true,
            dailyHistoryLoading: false,
            dailyHistoryError: null,
            dailyHistoryErrorOffline: false,
            dailyHistoryErrorMore: false,
          });
        }
        // Save the page for offline; the session decides, not a newer read.
        if (days.length === 0) return;
        const partner = await mergePartnerId(get, requestedBy);
        if (!inSession()) return;
        await mergeDailyDays(requestedBy, days, partner, inSession);
        // A full page means older done days exist: save them for offline too.
        const oldestRead = days[days.length - 1];
        if (days.length >= DAILY_HISTORY_PAGE_SIZE && oldestRead && inSession()) {
          await fillCopyInBackground(requestedBy, oldestRead.day);
        }
      } catch (error) {
        if (!isCurrent()) return;
        // An offline refusal is expected, not a fault: the error is still set.
        if (!isOfflineRefusal(error)) {
          console.error('[DailyQuestion] Failed to load the past questions:', error);
        }
        set({
          dailyHistoryLoading: false,
          dailyHistoryError:
            error instanceof Error ? error.message : 'Could not load your past questions.',
          dailyHistoryErrorOffline: isOfflineRefusal(error),
          dailyHistoryErrorMore: false,
        });
        // Nothing shown: fill the list from the copy (never written on a failure).
        if (get().dailyHistory === null) {
          await showSavedHistoryStep(requestedBy, isCurrent);
        } else if (isOfflineRefusal(error)) {
          // Rows shown: the saved ones older than the oldest follow them.
          await appendSavedOlder(requestedBy, isCurrent);
        }
      }
    },

    loadMoreDailyHistory: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      const loaded = get().dailyHistory;
      const asked = loaded?.[loaded.length - 1]?.day;
      if (!requestedBy || asked === undefined) return;
      if (get().dailyHistoryEnd || get().dailyHistoryLoadingMore) return;
      const generation = pairGeneration;
      const inSession = () =>
        get().userId === requestedBy &&
        get().authSessionVersion === requestedInSession &&
        pairGeneration === generation;

      set({ dailyHistoryLoadingMore: true });
      try {
        const days = await fetchDailyHistory(asked);
        if (!inSession()) return;
        const rows = get().dailyHistory ?? [];
        // A first-page re-read can have replaced the tail while this ran.
        if (rows[rows.length - 1]?.day !== asked) {
          set({ dailyHistoryLoadingMore: false });
          return;
        }
        const present = new Set(rows.map((row) => row.day_id));
        set({
          dailyHistory: [...rows, ...days.filter((row) => !present.has(row.day_id))],
          dailyHistoryEnd: days.length < DAILY_HISTORY_PAGE_SIZE,
          dailyHistoryLoadingMore: false,
          // An older page answers only a failed "more": a failed first page
          // stays failed (and its Retry stays) until the first page is read.
          ...(get().dailyHistoryErrorMore
            ? { dailyHistoryError: null, dailyHistoryErrorOffline: false, dailyHistoryErrorMore: false }
            : {}),
        });
        if (days.length === 0) return;
        const partner = await mergePartnerId(get, requestedBy);
        if (!inSession()) return;
        await mergeDailyDays(requestedBy, days, partner, inSession);
      } catch (error) {
        if (!inSession()) return;
        if (!isOfflineRefusal(error)) {
          console.error('[DailyQuestion] Failed to load more past questions:', error);
        }
        // A failed first page still pending outranks this: it keeps the error
        // (and its Retry) until a first-page read answers.
        if (get().dailyHistoryError !== null && !get().dailyHistoryErrorMore) {
          set({ dailyHistoryLoadingMore: false });
          return;
        }
        set({
          dailyHistoryLoadingMore: false,
          dailyHistoryError:
            error instanceof Error ? error.message : 'Could not load your past questions.',
          dailyHistoryErrorOffline: isOfflineRefusal(error),
          dailyHistoryErrorMore: true,
        });
        // Offline, the saved rows older than the oldest shown follow it.
        if (isOfflineRefusal(error)) await appendSavedOlder(requestedBy, inSession);
      }
    },

    showSavedDailyHistory: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const generation = pairGeneration;
      const isCurrent = () =>
        get().userId === requestedBy &&
        get().authSessionVersion === requestedInSession &&
        pairGeneration === generation;
      try {
        await showSavedHistoryStep(requestedBy, isCurrent);
      } catch (error) {
        console.error('[DailyQuestion] Failed to show the saved past questions:', error);
      }
    },

    resetDailyHistoryForNewPair: () => {
      historySeq += 1;
      pairGeneration += 1;
      historyFromCopy = false;
      set({
        dailyHistory: null,
        dailyHistoryLoading: false,
        dailyHistoryError: null,
        dailyHistoryErrorOffline: false,
        dailyHistoryErrorMore: false,
        dailyHistoryEnd: false,
        dailyHistoryLoadingMore: false,
      });
    },
  };
};
