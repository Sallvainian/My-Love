/**
 * PastQuestionsPage -- every past question of the couple, at `/partner/history`.
 *
 * A page of the Partner view (`partnerPath` `'history'`), not a view of its own,
 * so the dock keeps Partner lit. It has its own sticky bar with a back arrow in
 * place of the app header (the App hides the header for it, as for Settings),
 * the title, the streak's "Same pick on {same} of your {done} days" (only with an
 * `ok` streak; the counts are the server's) and a card with every day both
 * partners picked, newest first: the question, its date, the two picks and the
 * server's own Same or Different (`snapshot.same`). A sentinel after the last
 * row, watched by an `IntersectionObserver` with a 600px margin, asks the slice
 * for the next page (`loadMoreDailyHistory`) as the list nears its end.
 *
 * Without a day to show it never paints the title alone. The saved done days
 * are in the store from start-up (and the read lays them first), so with any
 * saved the page opens on them. A `null` history with no failed read (nothing
 * saved and the first read has not answered or started) counts as loading,
 * shown as a loading card; a read that answered with no day both
 * partners picked shows a muted "No past questions yet" card (`[]` is none,
 * `null` is not loaded, which is why `PartnerView` passes the history through).
 * A first read that failed with no row to show gets the error box with a Retry
 * (online only) that runs the first read again; a failed "more" under rows
 * keeps its own Retry.
 *
 * A reply's question box, or a bell line saying the partner answered an earlier
 * day, opens the page with a scroll target (`partnerHistoryTarget`: the day's
 * `day_id`, or null for a bell line, and its date; a row is matched by `day_id`
 * when there is one, else by its date, `data-day`). Once the page is up it
 * scrolls that row to the middle of the screen, loading older days
 * (`loadMoreDailyHistory`) while the row is not in the list, and clears the
 * target when it has scrolled. It gives up, leaving the page at its top and
 * clearing the target, when the list ends, when the oldest loaded day is older
 * than the target's day (that day was never shown), or when a read failed with
 * something other than the offline refusal. It waits while the history is `null`
 * (an offline first read fills it from the copy a moment later), while a
 * first-page or "more" read is in flight, while an offline refusal is shown
 * (the saved older rows are appended a moment after it) and until the first
 * read of this visit has settled (the list in the store may be left over from
 * the last visit, and that read starts just after this page mounts). A target
 * still waiting when the device comes back online is given up, so the re-read
 * never moves the page later. The target is never cleared by an effect
 * cleanup, so React's `StrictMode` double run keeps it.
 *
 * Back runs `history.back()` when the app created the entry; on a page a fresh
 * load opened it replaces the entry with `/partner` instead of leaving the app.
 * It sits inside `<main>`, so it inherits `--dock-clearance` and
 * `--dock-left`/`--dock-right`; its glass reaches under the side column as the
 * app header's does.
 *
 * @component
 */

import { Check, ChevronLeft, Heart } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CoupleStreak, DailyDaySnapshot } from '../../api/dailyQuestionApi';
import { parseEventDate } from '../../services/eventsService';
import { replaceWithPartnerTop } from '../../stores/slices/navigationSlice';
import { useAppStore } from '../../stores/useAppStore';
import { NetworkStatusIndicator } from '../shared';
import { SECONDARY_BUTTON } from '../shared/kitClasses';

type ShownDay = DailyDaySnapshot & {
  my_choice: NonNullable<DailyDaySnapshot['my_choice']>;
  partner_choice: NonNullable<DailyDaySnapshot['partner_choice']>;
};

function isShown(day: DailyDaySnapshot): day is ShownDay {
  return day.state === 'both' && day.my_choice !== null && day.partner_choice !== null;
}

/** `Wed, Nov 4`, with `, 2025` when the year is not the current one. */
function formatDay(day: string): string {
  const date = parseEventDate(day);
  if (!date) return day;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

interface PastQuestionsPageProps {
  partnerName: string;
  /** `null` before the first read answered (or filled the list); `[]` once it found no day. */
  history: DailyDaySnapshot[] | null;
  /** The couple's streak, when it was read; the summary needs it. */
  streak: CoupleStreak | null;
}

export function PastQuestionsPage({ partnerName, history, streak }: PastQuestionsPageProps) {
  const showPartnerPage = useAppStore((state) => state.showPartnerPage);
  const loadMoreDailyHistory = useAppStore((state) => state.loadMoreDailyHistory);
  const loadDailyHistory = useAppStore((state) => state.loadDailyHistory);
  const dailyHistoryEnd = useAppStore((state) => state.dailyHistoryEnd);
  const dailyHistoryLoading = useAppStore((state) => state.dailyHistoryLoading);
  const dailyHistoryLoadingMore = useAppStore((state) => state.dailyHistoryLoadingMore);
  const dailyHistoryError = useAppStore((state) => state.dailyHistoryError);
  const dailyHistoryErrorOffline = useAppStore((state) => state.dailyHistoryErrorOffline);
  const dailyHistoryErrorMore = useAppStore((state) => state.dailyHistoryErrorMore);
  const isOnline = useAppStore((state) => state.syncStatus.isOnline);
  const target = useAppStore((state) => state.partnerHistoryTarget);
  const clearPartnerHistoryTarget = useAppStore((state) => state.clearPartnerHistoryTarget);
  const listRef = useRef<HTMLDivElement>(null);
  // The first-page read of this visit has finished. The store's list can be left
  // over from the last visit, so only a settled read says the list is current.
  // Watched through `subscribe`, which sees every `set` even when React batches.
  const [firstReadSettled, setFirstReadSettled] = useState(false);
  useEffect(
    () =>
      useAppStore.subscribe((state, previous) => {
        if (previous.dailyHistoryLoading && !state.dailyHistoryLoading) setFirstReadSettled(true);
      }),
    []
  );
  const sentinelRef = useRef<HTMLDivElement>(null);

  const days = useMemo(() => (history ?? []).filter(isShown), [history]);

  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, []);

  // Re-observed whenever the rows change (a sentinel still in view after a page
  // landed reports again and loads the next one), when the device comes back
  // online (a "more" that failed offline is tried again) and when a first-page
  // read settles, even one that added no row. Nothing is observed while that
  // read runs or while it has failed: an older page cannot answer a failed
  // first page, whose Retry is the way on.
  const rowCount = days.length;
  const firstPageFailed = dailyHistoryError !== null && !dailyHistoryErrorMore;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || dailyHistoryEnd || typeof IntersectionObserver === 'undefined') return;
    if (dailyHistoryLoading || firstPageFailed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMoreDailyHistory();
      },
      { rootMargin: '0px 0px 600px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [rowCount, dailyHistoryEnd, isOnline, dailyHistoryLoading, firstPageFailed, loadMoreDailyHistory]);

  // Scroll to the day a reply's question box named, paging older days until its
  // row is in the list. Runs again whenever the list or a read changes.
  useEffect(() => {
    if (!target) return;
    // By the day's id when the opener knows it, else by its date (unique within
    // the current pair's list).
    const row = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[data-day-id]') ?? []
    ).find((el) =>
      target.dayId !== null ? el.dataset.dayId === target.dayId : el.dataset.day === target.day
    );
    if (row) {
      row.scrollIntoView?.({ block: 'center' });
      clearPartnerHistoryTarget();
      return;
    }
    if (history === null || dailyHistoryLoading || dailyHistoryLoadingMore) return;
    if (!firstReadSettled) return;
    const oldest = days.at(-1)?.day;
    if (dailyHistoryEnd || (oldest && oldest < target.day)) {
      clearPartnerHistoryTarget();
      return;
    }
    // An offline refusal sets the error first and appends the saved older rows
    // (and the end flag) a moment later: wait for them, and never page, which
    // would be refused again.
    if (dailyHistoryError !== null && dailyHistoryErrorOffline) return;
    if (dailyHistoryError !== null) {
      clearPartnerHistoryTarget();
      return;
    }
    void loadMoreDailyHistory();
  }, [
    target,
    days,
    history,
    dailyHistoryEnd,
    dailyHistoryLoading,
    dailyHistoryLoadingMore,
    dailyHistoryError,
    dailyHistoryErrorOffline,
    firstReadSettled,
    loadMoreDailyHistory,
    clearPartnerHistoryTarget,
  ]);

  // The offline wait ends when the device comes back online: a target the saved
  // history did not reach is given up then, so the re-read that follows never
  // moves a page the reader may have scrolled since.
  const wasOnline = useRef(isOnline);
  useEffect(() => {
    const cameBack = !wasOnline.current && isOnline;
    wasOnline.current = isOnline;
    if (cameBack && target) clearPartnerHistoryTarget();
  }, [isOnline, target, clearPartnerHistoryTarget]);

  const goBack = () => {
    if (window.history.state?.inApp === true) {
      window.history.back();
      return;
    }
    replaceWithPartnerTop();
    showPartnerPage('');
  };

  return (
    <div data-testid="partner-history">
      <div className="safe-top sticky top-0 z-30" data-testid="partner-history-bar">
        <div className="h-16" />
        {/* The glass reaches up behind the status bar and out under the side column. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 -right-(--dock-right) -left-(--dock-left) h-[calc(4rem+env(safe-area-inset-top))] border-b border-line bg-glass backdrop-blur-lg"
        />
        <div className="absolute inset-x-0 top-[env(safe-area-inset-top)] mx-auto flex h-16 max-w-2xl items-center px-2">
          <button
            type="button"
            onClick={goBack}
            aria-label={`Back to ${partnerName}`}
            data-testid="partner-history-back"
            className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:text-ink focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronLeft className="h-[22px] w-[22px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Under the bar: with no app header above, the banner would sit under the status bar. */}
      <NetworkStatusIndicator showOnlyWhenOffline />

      <div className="mx-auto flex max-w-2xl flex-col gap-3.5 px-4 pt-1 pb-6">
        <div className="flex flex-col gap-1 px-1">
          <h1
            className="font-serif text-[30px] leading-[1.1] font-semibold text-ink"
            data-testid="partner-history-title"
          >
            Past questions
          </h1>
          {streak && (
            <p className="text-sm text-muted" data-testid="partner-history-summary">
              Same pick on {streak.same} of your {streak.done} {streak.done === 1 ? 'day' : 'days'}
            </p>
          )}
        </div>

        {/* Nothing answered yet counts as loading: the first read starts after the
            first paint, and `null` is not "no past question". */}
        {days.length === 0 && (dailyHistoryLoading || (history === null && !dailyHistoryError)) && (
          <div
            className="flex flex-col items-center gap-3 rounded-[20px] border border-line bg-card px-5 py-10 text-center shadow-card"
            data-testid="partner-history-loading"
          >
            <Heart className="h-8 w-8 animate-pulse fill-current text-accent" aria-hidden="true" />
            <p className="text-sm text-muted">Loading your past questions...</p>
          </div>
        )}

        {/* A read that answered with no day both partners picked. */}
        {history !== null &&
          days.length === 0 &&
          (history.length === 0 || dailyHistoryEnd) &&
          !dailyHistoryLoading &&
          !dailyHistoryLoadingMore &&
          !dailyHistoryError && (
            <div
              className="rounded-[20px] border border-line bg-card px-5 py-10 text-center shadow-card"
              data-testid="partner-history-empty"
            >
              <p className="text-sm text-muted">No past questions yet</p>
            </div>
          )}

        {days.length > 0 && (
          <div
            ref={listRef}
            className="rounded-[20px] border border-line bg-card px-3.5 shadow-card"
          >
            {days.map((day) => {
              const same = day.same === true;
              return (
                <div
                  key={day.day_id}
                  className="flex flex-col gap-1.5 border-b border-line px-0.5 py-3 last:border-b-0"
                  data-testid="partner-history-row"
                  data-day-id={day.day_id}
                  data-day={day.day}
                  data-same={same ? 'true' : 'false'}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="min-w-0 text-[15px] font-semibold text-ink"
                      data-testid="partner-history-question"
                    >
                      {day.question.this} or {day.question.that}?
                    </span>
                    <span
                      className="shrink-0 text-xs text-muted"
                      data-testid="partner-history-date"
                    >
                      {formatDay(day.day)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex h-[26px] items-center rounded-full bg-tint px-2.5 text-xs font-semibold text-accent"
                      data-testid="partner-history-mine"
                    >
                      You: {day.question[day.my_choice]}
                    </span>
                    <span
                      className="inline-flex h-[26px] items-center rounded-full bg-ptint px-2.5 text-xs font-semibold text-partner"
                      data-testid="partner-history-theirs"
                    >
                      {partnerName}: {day.question[day.partner_choice]}
                    </span>
                    {same ? (
                      <span
                        className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-good"
                        data-testid="partner-history-mark"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Same
                      </span>
                    ) : (
                      <span
                        className="ml-auto text-xs font-semibold text-muted"
                        data-testid="partner-history-mark"
                      >
                        Different
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* A failed read: above an empty list, or under the rows unless it was the
            offline refusal; those rows stay valid and the banner says why. */}
        {dailyHistoryError && (days.length === 0 ? !dailyHistoryLoading : !dailyHistoryErrorOffline) && (
          <div
            className="flex flex-col gap-3 rounded-[20px] bg-dtint px-4 py-3 text-sm font-medium text-danger"
            data-testid="partner-history-error"
          >
            <span>{dailyHistoryError}</span>
            {/* Nothing re-asks after a failed read under the rows (the sentinel
                stays in view after a "more"), and nothing does after a failed first
                read with no rows (it is not observed), so the person does: Retry runs
                the read that failed. A failed "more" at the end has none left to ask. */}
            {isOnline && !(dailyHistoryErrorMore && dailyHistoryEnd) && (
              <button
                type="button"
                className={SECONDARY_BUTTON}
                disabled={dailyHistoryErrorMore ? dailyHistoryLoadingMore : dailyHistoryLoading}
                onClick={() =>
                  void (dailyHistoryErrorMore ? loadMoreDailyHistory() : loadDailyHistory())
                }
                data-testid="partner-history-retry"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <div ref={sentinelRef} aria-hidden="true" className="h-px" data-testid="partner-history-sentinel" />
      </div>
    </div>
  );
}
