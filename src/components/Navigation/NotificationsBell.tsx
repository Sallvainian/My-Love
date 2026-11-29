/**
 * NotificationsBell
 *
 * The header's bell, in its top-left slot on every surface: the website, the
 * Home Screen web app and the native shell. It is sized and coloured like the
 * Settings gear. A tap opens the Notifications drop-down under it, a history
 * (epic 12) with New and Old tabs, opening on New: New holds the pinned Daily
 * line while today's question is unanswered, then "Update now" while a live
 * update is ready (the native shell only, never the website, never Old), and
 * then the unread lines; Old holds the read ones. A line names the partner
 * ("{partner} sent you a love note", "{partner} added a photo", "{name} sent
 * you a partner request", "{partner} added an event: {title}", a date
 * reminder's own text, "{partner} nudged you", "You both answered today's
 * question" ("{Weekday}'s" once that date is before the device's date, worded
 * when shown: `bothAnsweredText`), "{partner} answered {Weekday}'s question" for an
 * earlier day); every
 * kind has its icon, its sentence and the place a tap opens
 * (`LINE_TARGET`: love note Love Notes, photo Photos, the partner kinds Partner,
 * the date kinds Home, the daily kinds Daily, a late answer Past questions at
 * that day, `/partner/history`, and so does a both-answered line once its
 * question's date is before the device's: `pastQuestionsDay`). A tap closes
 * the list and opens that place; it reads the line's kind (`markBellKindRead`), except a date line
 * (an event, an anniversary, a date reminder), where it reads that one line
 * (`markBellLineRead`) because opening Home never reads one. Opening the list
 * or switching tabs reads nothing.
 *
 * The pinned line (story 12.3), "You haven't answered today's question" on the
 * Daily flame, is not a history line: it is derived on the device from the shown
 * day and the pick queue (`isTodayUnanswered`), never stored, never counted,
 * never in Old. A tap closes the list and opens Daily, and marks nothing: the
 * line and its dot stay until the person answers. With no partner it is hidden.
 *
 * The bell carries a red dot while the pinned line shows, an update is ready or
 * any line is unread, and an unread line carries one too. Only the current partner's lines show
 * (`bellLinesForPartner`), except a partner request, which shows whoever sent it
 * and while no partner is linked. The list is as wide as its longest line, at least
 * `min(320px, the room)` and at most the room between the dock sides and two
 * gutters, so a line shows whole and wraps only past the screen.
 *
 * The drop-down is an overlay, not a view: no URL, no history entry. It is
 * portalled to <body>, because the header's backdrop-filter makes it the
 * containing block of any fixed child. A transparent full-screen catcher under
 * the card takes a tap outside it, so that tap closes the list and presses
 * nothing underneath, the bell included. It also closes on a change of view and
 * when the app goes to the background.
 */
import { AnimatePresence, m as motion, useReducedMotion } from 'motion/react';
import {
  Bell,
  BellRing,
  CalendarHeart,
  CalendarPlus,
  CircleCheck,
  Flame,
  HandHeart,
  Heart,
  History as HistoryIcon,
  Image as ImageIcon,
  RefreshCw,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { parseEventDate } from '../../services/eventsService';
import { getUpdateStatus, openUpdateConfirm, subscribeUpdateStatus } from '../../services/nativeUpdates';
import {
  type BellLine,
  type NotificationKind,
  isDateKind,
} from '../../services/notificationHistoryService';
import type { ViewType } from '../../stores/slices/navigationSlice';
import { bellLinesForPartner } from '../../stores/slices/notificationsSlice';
import { isTodayUnanswered } from '../../stores/dailyUnanswered';
import { useAppStore } from '../../stores/useAppStore';
import { formatDateISO } from '../../utils/dateUtils';
import { GROUP_TILE } from '../shared/kitClasses';

type BellTab = 'new' | 'old';

/** The room for the list between the dock's sides and two 16px gutters. */
const LIST_ROOM = 'calc(100vw - var(--dock-left) - var(--dock-right) - 32px)';

/** Where a tap on a line of each kind opens. */
const LINE_TARGET: Record<NotificationKind, ViewType> = {
  love_note: 'notes',
  photo: 'photos',
  partner_request: 'partner',
  partner_accept: 'partner',
  event: 'home',
  anniversary: 'home',
  date_reminder: 'home',
  daily_nudge: 'daily',
  // Daily while its question is today's; an earlier day's opens Past questions.
  daily_both_answered: 'daily',
  // Past questions, a page of the Partner view, opened with a scroll target.
  daily_late_answer: 'partner',
};

/** The icon on each kind's tile. */
const LINE_ICON: Record<NotificationKind, LucideIcon> = {
  love_note: Heart,
  photo: ImageIcon,
  partner_request: UserPlus,
  partner_accept: UserCheck,
  event: CalendarPlus,
  anniversary: CalendarHeart,
  date_reminder: BellRing,
  daily_nudge: HandHeart,
  daily_both_answered: CircleCheck,
  daily_late_answer: HistoryIcon,
};

/** The English long weekday of a `YYYY-MM-DD` date ("Monday"), `null` when it is not a date. */
function weekdayOf(date: string | null): string | null {
  const parsed = date ? parseEventDate(date) : null;
  return parsed ? parsed.toLocaleDateString('en-US', { weekday: 'long' }) : null;
}

/**
 * Whether `date` is a `YYYY-MM-DD` date before `today` (the device's date): a
 * both-answered line about it names its weekday rather than "today's", and a
 * tap on it opens Past questions at that day rather than Daily.
 */
function isEarlierDay(date: string | null, today: string): date is string {
  // A valid YYYY-MM-DD date compares as a string as the days do.
  return weekdayOf(date) !== null && date! < today;
}

/**
 * The question date a both-answered line is worded from (and opens): its
 * `detail`, or for a line written before 20261129050000 with `null`, the day
 * it arrived (the device's date then). A stored weekday is no date, and passes
 * through for `bothAnsweredText` to show as stored.
 */
function bothAnsweredDate(line: BellLine, detail: string | null): string | null {
  const arrived = new Date(line.latestAt);
  return detail ?? (Number.isNaN(arrived.getTime()) ? null : formatDateISO(arrived));
}

/**
 * The both-answered line's sentence, worded when it is shown, as the late-answer
 * line is: "today's" while the question's date is not before `today` (the
 * device's date; a later date is a device whose zone is behind the recipient's
 * stored one, as when travelling), its weekday once it is earlier. Since
 * 20261129050000 `detail` is that date. A line written
 * before it holds `null` for a question that was the recipient's date when the
 * line arrived (so its date is the arrival's) or the weekday of an earlier one,
 * shown as it was stored.
 */
function bothAnsweredText(line: BellLine, detail: string | null, today: string): string {
  const date = bothAnsweredDate(line, detail);
  const weekday = weekdayOf(date);
  if (weekday && !isEarlierDay(date, today)) return "You both answered today's question";
  if (weekday) return `You both answered ${weekday}'s question`;
  // An older line's weekday; anything else names no day.
  return detail && !/\d/.test(detail)
    ? `You both answered ${detail}'s question`
    : 'You both answered a question';
}

/**
 * The line's sentence, worded after its push: names the partner, counts what
 * is counted, no exclamation mark. `fallbackName` is "Your partner"; `today`
 * is the device's date (`YYYY-MM-DD`).
 */
function lineText(line: BellLine, fallbackName: string, today: string): string {
  const name = line.partnerName?.trim() || fallbackName;
  const detail = line.detail?.trim() || null;
  switch (line.kind) {
    case 'love_note':
      return line.count === 1
        ? `${name} sent you a love note`
        : `${name} sent you ${line.count} love notes`;
    case 'photo':
      return line.count === 1 ? `${name} added a photo` : `${name} added ${line.count} photos`;
    case 'partner_request':
      // The asker is not a partner yet, so a missing name reads "Someone".
      return `${line.partnerName?.trim() || 'Someone'} sent you a partner request`;
    case 'partner_accept':
      return `${name} accepted your partner request`;
    case 'event':
      return detail ? `${name} added an event: ${detail}` : `${name} added an event`;
    case 'anniversary':
      return detail ? `${name} added an anniversary: ${detail}` : `${name} added an anniversary`;
    case 'date_reminder':
      return detail ?? 'A date is coming up';
    case 'daily_nudge':
      return `${name} nudged you`;
    case 'daily_both_answered':
      return bothAnsweredText(line, detail, today);
    case 'daily_late_answer': {
      const weekday = weekdayOf(detail);
      return weekday ? `${name} answered ${weekday}'s question` : `${name} answered an earlier question`;
    }
  }
}

/**
 * Where on Past questions a tap on `line` opens: a late answer's day (`null`,
 * the page's top, when its date does not parse), and a both-answered line's
 * question date once it is before `today`, decided as `bothAnsweredText` words
 * it ("Monday's" opens Monday; "today's" opens Daily). `undefined`: the line
 * opens its kind's view (`LINE_TARGET`). A both-answered line written before
 * 20261129050000 with no date opens the day it arrived, as it is worded; one
 * holding a stored weekday has no exact date and opens Daily.
 */
function pastQuestionsDay(line: BellLine, today: string): string | null | undefined {
  if (line.kind === 'daily_late_answer') {
    return line.detail && parseEventDate(line.detail) ? line.detail : null;
  }
  if (line.kind === 'daily_both_answered') {
    const date = bothAnsweredDate(line, line.detail?.trim() || null);
    if (isEarlierDay(date, today)) return date;
  }
  return undefined;
}

const ROW =
  'flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent active:bg-tint';

interface NotificationsBellProps {
  /** The current view; a change closes the drop-down. */
  currentView: ViewType;
}

export function NotificationsBell({ currentView }: NotificationsBellProps) {
  const status = useSyncExternalStore(subscribeUpdateStatus, getUpdateStatus);
  // "Update now" exists only in the native shell; the website never shows it.
  const updateReady = Capacitor.isNativePlatform() && status.state === 'ready';
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BellTab>('new');
  const listId = useId();
  const newPanelId = useId();
  const oldPanelId = useId();

  const bellLines = useAppStore((state) => state.bellLines);
  const partner = useAppStore((state) => state.partner);
  const partnerKnown = useAppStore((state) => state.partnerKnown);
  const markBellKindRead = useAppStore((state) => state.markBellKindRead);
  const markBellLineRead = useAppStore((state) => state.markBellLineRead);
  const setView = useAppStore((state) => state.setView);
  const openPartnerPage = useAppStore((state) => state.openPartnerPage);
  const loadDailyHistory = useAppStore((state) => state.loadDailyHistory);

  const { unreadLines, readLines } = useMemo(() => {
    const shown = bellLinesForPartner(bellLines, partner?.id ?? null, partnerKnown);
    return {
      unreadLines: shown
        .filter((line) => !line.isRead)
        .sort((a, b) => Date.parse(b.latestAt) - Date.parse(a.latestAt)),
      readLines: shown
        .filter((line) => line.isRead)
        .sort((a, b) => Date.parse(b.readAt ?? b.latestAt) - Date.parse(a.readAt ?? a.latestAt)),
    };
  }, [bellLines, partner?.id, partnerKnown]);
  // Story 12.3: derived, not a bell line. The selector reads the device's date,
  // and the day re-read at midnight (`useDailyDayRereads`, mounted in App) sets
  // `dailyDayLoading` first, so the store change re-evaluates it then.
  const pinnedUnanswered = useAppStore((state) => isTodayUnanswered(state, formatDateISO(new Date())));
  const showDot = pinnedUnanswered || updateReady || unreadLines.length > 0;
  const partnerFallbackName = partner?.displayName?.trim() || 'Your partner';
  // Read at every render, so a line is worded against the device's date when
  // the list opens.
  const today = formatDateISO(new Date());

  // A change of view closes the list (adjusting state while rendering, so the
  // new view never paints with it open).
  const [openedView, setOpenedView] = useState(currentView);
  if (openedView !== currentView) {
    setOpenedView(currentView);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') setOpen(false);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [open]);

  const handleEntryTap = () => {
    setOpen(false);
    openUpdateConfirm();
  };

  // Reads the line and opens the place it came from. A date line is read on its
  // own, since opening Home reads none; every other kind reads with its kind
  // (the place's own visit reads it too). The lines turn read once the server
  // has answered; a failure leaves them unread.
  const handleLineTap = (line: BellLine) => {
    setOpen(false);
    const day = pastQuestionsDay(line, today);
    if (day !== undefined) {
      // Past questions at that day: the page matches the row by the date. A
      // late answer with no parseable date opens the page at its top.
      void markBellKindRead(line.kind);
      openPartnerPage('history', day ? { scrollToDay: { dayId: null, day } } : undefined);
      // Partner's load effect runs on mount only, so already on that view the
      // page needs its own read for its "first read of this visit" to settle.
      if (currentView === 'partner') void loadDailyHistory();
      return;
    }
    if (isDateKind(line.kind)) {
      void markBellLineRead(line);
    } else {
      void markBellKindRead(line.kind);
    }
    setView(LINE_TARGET[line.kind]);
  };

  // A tap opens Daily and marks nothing; the line stays until the person answers.
  const handlePinnedTap = () => {
    setOpen(false);
    setView('daily');
  };

  const toggle = () => {
    if (!open) setTab('new');
    setOpen((wasOpen) => !wasOpen);
  };

  const renderLine = (line: BellLine) => {
    const Icon = LINE_ICON[line.kind];
    return (
      <button
        key={line.key}
        type="button"
        onClick={() => handleLineTap(line)}
        className={ROW}
        data-testid="notification-line"
        data-kind={line.kind}
        data-unread={line.isRead ? 'false' : 'true'}
      >
        <span className={GROUP_TILE} aria-hidden="true">
          <Icon className="h-4.5 w-4.5" />
        </span>
        <span
          className={`min-w-0 flex-1 text-[15px] wrap-break-word text-ink ${line.isRead ? 'font-normal' : 'font-semibold'}`}
        >
          {lineText(line, partnerFallbackName, today)}
        </span>
        {!line.isRead && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger"
            data-testid="notification-line-dot"
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  const tabClass = (value: BellTab) =>
    `min-h-11 rounded-full px-4 text-sm font-semibold transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent ${
      tab === value ? 'bg-tint text-accent' : 'text-muted'
    }`;

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        className={`relative flex min-h-11 min-w-11 items-center justify-center rounded-full transition-colors hover:text-ink active:text-ink ${
          open ? 'text-ink' : 'text-muted'
        }`}
        data-testid="nav-notifications"
        aria-label="Notifications"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
      >
        <Bell className="h-5 w-5" />
        {showDot && (
          <span
            className="absolute top-2.5 right-2.75 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-glass"
            data-testid="nav-notifications-dot"
            aria-hidden="true"
          />
        )}
      </button>

      {createPortal(
        <>
          {open && (
            <div
              className="fixed inset-0 z-105"
              onClick={() => setOpen(false)}
              data-testid="notifications-catcher"
              aria-hidden="true"
            />
          )}
          <AnimatePresence>
            {open && (
              <motion.div
                key="notifications-list"
                id={listId}
                role="group"
                aria-label="Notifications"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                // Hangs 4px below the header (4rem under the status bar), lined
                // up with the bell's 12px inset. As wide as its longest line, at
                // least min(320px, the room) and at most the room, so a line is
                // never cut and wraps only past the screen; scrolls past 12px
                // above the dock.
                style={{
                  top: 'calc(env(safe-area-inset-top) + 4rem + 4px)',
                  minWidth: `min(320px, ${LIST_ROOM})`,
                  maxWidth: LIST_ROOM,
                  maxHeight:
                    'calc(100dvh - env(safe-area-inset-top) - 4rem - 4px - var(--dock-top) - 12px)',
                }}
                className="fixed left-3 z-110 flex w-max flex-col overflow-y-auto rounded-[20px] border border-line bg-card p-2 shadow-float"
                data-testid="notifications-list"
              >
                <div role="tablist" aria-label="Notification lists" className="flex justify-center gap-1 pb-1">
                  <button
                    type="button"
                    role="tab"
                    id={`${newPanelId}-tab`}
                    aria-selected={tab === 'new'}
                    aria-controls={newPanelId}
                    onClick={() => setTab('new')}
                    className={tabClass('new')}
                    data-testid="notifications-tab-new"
                  >
                    New
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id={`${oldPanelId}-tab`}
                    aria-selected={tab === 'old'}
                    aria-controls={oldPanelId}
                    onClick={() => setTab('old')}
                    className={tabClass('old')}
                    data-testid="notifications-tab-old"
                  >
                    Old
                  </button>
                </div>
                {tab === 'new' ? (
                  <div
                    role="tabpanel"
                    id={newPanelId}
                    aria-labelledby={`${newPanelId}-tab`}
                    className="flex flex-col gap-1"
                  >
                    {pinnedUnanswered && (
                      <button
                        type="button"
                        onClick={handlePinnedTap}
                        className={ROW}
                        data-testid="notification-pinned-line"
                      >
                        <span className={GROUP_TILE} aria-hidden="true">
                          <Flame className="h-4.5 w-4.5" />
                        </span>
                        <span className="min-w-0 flex-1 text-[15px] font-semibold wrap-break-word text-ink">
                          You haven&apos;t answered today&apos;s question
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger"
                          data-testid="notification-pinned-dot"
                          aria-hidden="true"
                        />
                      </button>
                    )}
                    {updateReady && (
                      <button
                        type="button"
                        onClick={handleEntryTap}
                        className={ROW}
                        data-testid="notifications-update-entry"
                      >
                        <span className={GROUP_TILE} aria-hidden="true">
                          <RefreshCw className="h-4.5 w-4.5" />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="text-[15px] font-semibold text-ink">Update now</span>
                          <span className="text-[13px] leading-[1.4] text-muted">
                            A new version of My Love is ready.
                          </span>
                        </span>
                      </button>
                    )}
                    {unreadLines.map(renderLine)}
                    {!pinnedUnanswered && !updateReady && unreadLines.length === 0 && (
                      <p
                        className="flex min-h-11 items-center justify-center text-sm text-muted"
                        data-testid="notifications-empty"
                      >
                        No new notifications
                      </p>
                    )}
                  </div>
                ) : (
                  <div
                    role="tabpanel"
                    id={oldPanelId}
                    aria-labelledby={`${oldPanelId}-tab`}
                    className="flex flex-col gap-1"
                  >
                    {readLines.map(renderLine)}
                    {readLines.length === 0 && (
                      <p
                        className="flex min-h-11 items-center justify-center text-sm text-muted"
                        data-testid="notifications-empty"
                      >
                        No earlier notifications
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </>,
        document.body
      )}
    </>
  );
}
