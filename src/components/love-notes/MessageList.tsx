/**
 * MessageList Component
 *
 * Virtualized scrollable list for Love Notes messages with infinite scroll.
 * Runs on TanStack Virtual (`useVirtualizer`), which measures each row itself,
 * so this file holds no measured row height and no scroll position (its one
 * height, the estimate, is the library's required `estimateSize` option):
 * every move of the list goes through the library's options, its size-change
 * callback and its methods, called from the app's own events (epic 19, INV-1).
 *
 * Features:
 * - Virtualized rendering (60fps with 1000+ messages)
 * - Infinite scroll pagination (loads older messages when scrolling up)
 * - Opens at the newest note (`scrollToEnd`) and follows new messages while at
 *   the end (`followOnAppend`), and stays at the end when the list's height
 *   changes there (the on-screen keyboard)
 * - Keeps a reader who has stopped scrolling still when a note above them
 *   changes height (the library's `shouldAdjustScrollPositionOnItemSizeChange`,
 *   set as its docs show)
 * - Opens where the reader left it when given a kept place (`restoreFrom`,
 *   kept when a reply's question box was tapped): at the width it was kept at,
 *   the library's own `takeSnapshot` and scroll offset handed back as
 *   `initialMeasurementsCache` and `initialOffset`; at another width, where
 *   rows rewrap, `scrollToIndex` with the tapped note at the top, so its box is
 *   in view. Never an offset of ours
 * - Scroll position preservation during pagination (`anchorTo: 'end'`, rows
 *   keyed by `getItemKey`)
 * - Keeps the note being edited in view (epic 18, story 3): when its field
 *   opens, and whenever the list's height changes while it is open (the
 *   on-screen keyboard), the library's `scrollToIndex` with `align: 'auto'`,
 *   which moves the list only when the note is not wholly in view; a note that
 *   arrives meanwhile is not followed, and the "New message" button shows
 * - "New message" indicator when scrolled up
 * - "Beginning of conversation" indicator
 * - Automatic reconnect for realtime (handled by useRealtimeMessages)
 * - Loading indicators
 * - Empty state
 *
 * Story 2.4: Message history with scroll performance
 */

import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, Heart, LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useAppStore } from '../../stores/useAppStore';
import type { NoteThreadPlace } from '../../stores/slices/notesSlice';
import type { LoveNote } from '../../types/models';
import type { WidthStart } from './bubbleMotion';
import { LoveNoteMessage } from './LoveNoteMessage';
import { KeepThreadPlaceContext } from './threadPlace';

export interface MessageListProps {
  /** Array of love notes to display */
  notes: LoveNote[];
  /** Current user's ID for determining message ownership */
  currentUserId: string;
  /** Partner's display name */
  partnerName: string;
  /**
   * The partner's name on a question box's pick chips; `partnerName` when absent.
   * Love Notes passes the same name as `partnerName`.
   */
  replyPartnerName?: string;
  /** Current user's display name */
  userName: string;
  /** Whether notes are currently loading */
  isLoading: boolean;
  /** Callback when user scrolls to top (for loading older messages) */
  onLoadMore?: () => void;
  /** Whether there are more messages to load */
  hasMore?: boolean;
  /**
   * Whether older notes saved on the device wait to join the thread. They join
   * with no connection, so a scroll to the top asks for them even offline.
   */
  olderSaved?: boolean;
  /** Callback when user clicks retry on a failed message (Story 2.2) */
  onRetry?: (tempId: string) => void;
  /** Callback when the user asks to remove a message from their own history */
  onRequestRemove?: (note: LoveNote) => void;
  /**
   * The thread's place when a reply's question box was tapped: the list's
   * scroll offset and measured rows (`takeSnapshot`), the tapped note and the
   * list's width. With it the list opens there instead of at the newest note;
   * read at mount only.
   */
  restoreFrom?: NoteThreadPlace | null;
  /** The note whose words are being edited (its bubble is the edit field), or null */
  editingNoteId?: string | null;
  /**
   * Press and hold on an own stored note with words (`LoveNoteMessage`), with
   * the bubble's box and the bubble itself, which the Copy/Edit menu follows
   * (DW-725); answers whether the menu opened
   */
  onRequestEdit?: (note: LoveNote, rect: DOMRect, anchor?: HTMLElement) => boolean;
  /**
   * Close the edit field of the note `noteId`, with the field's width as it
   * closes; ignored when that note's field is no longer the open one
   */
  onCloseEdit?: (noteId: string, fromWidth?: number) => void;
  /** Where the open field widens from (the held bubble's width), until it starts */
  editFrom?: WidthStart | null;
  /** Where a bubble whose field just closed narrows from, until it starts */
  shrinkFrom?: WidthStart | null;
  /** Told, with the note's id, once its widening or narrowing has started */
  onWidened?: (noteId: string) => void;
}

/**
 * Beginning of Conversation Component
 * Shows when all message history has been loaded
 */
function BeginningOfConversation() {
  return (
    <div
      className="flex flex-col items-center py-8 text-center"
      data-testid="beginning-of-conversation"
    >
      <Heart className="mb-2 h-8 w-8 text-accent" aria-hidden="true" />
      <p className="text-sm text-muted">This is the beginning of your love story</p>
    </div>
  );
}

/**
 * Loading spinner component
 */
function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-4" data-testid="loading-spinner">
      <LoaderCircle className="h-6 w-6 animate-spin text-accent" />
    </div>
  );
}

/** The key a note was composed with: its tempId, or a committed row's idempotency_key */
function composedKey(note: LoveNote): string | undefined {
  return note.tempId ?? (note as LoveNote & { idempotency_key?: string }).idempotency_key;
}

/**
 * A note's row key: the key it was composed with, which its committed row
 * keeps, else its id. The list keys rows by index unless given one, and an
 * older page moves every note to a new index.
 */
function rowKeyOf(note: LoveNote): string {
  return composedKey(note) ?? note.id;
}

/**
 * A note's key for its measured size and place in the list (the library's
 * `getItemKey`): its id. A saved copy of a note and the server's row share it
 * (the copy keeps no `idempotency_key`, so `rowKeyOf` differs between them),
 * so the server's page replacing the saved notes on opening keeps every
 * measured size and the reader's place; an unsent note's id is its tempId
 * until the server confirms it, and its row is measured again then.
 */
function sizeKeyOf(note: LoveNote): string {
  return note.id;
}

/**
 * What a change to the thread brought: how many notes an older page put
 * above the previous first note, and the notes that arrived below them as new
 * messages (sent or received).
 */
function compareNotes(
  before: LoveNote[],
  notes: LoveNote[]
): { olderAdded: number; arrived: LoveNote[] } {
  const prevFirstId = before[0]?.id;
  // An older page puts notes above the previous first note. A refresh that
  // replaced the thread leaves no previous first note to find.
  const olderAdded =
    prevFirstId === undefined || notes[0]?.id === prevFirstId
      ? 0
      : Math.max(
          0,
          notes.findIndex((note) => note.id === prevFirstId)
        );

  // A new message is a note that was not there before, below any older
  // page. Not only at the end: a refresh puts the server's page ahead of an
  // unsent note. A confirmed send keeps its key (the committed row carries
  // the tempId as idempotency_key) and a removal adds nothing.
  const known = new Set<string>();
  for (const note of before) {
    known.add(note.id);
    const key = composedKey(note);
    if (key) known.add(key);
  }
  const arrived = notes.filter((note, index) => {
    if (index < olderAdded || known.has(note.id)) return false;
    const key = composedKey(note);
    return !key || !known.has(key);
  });

  return { olderAdded, arrived };
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** Rows from the top of the thread within which the reader's scroll asks for the older page */
const LOAD_THRESHOLD = 10;

/**
 * How near the end, in px, the list still counts as at the end (the library's
 * `scrollEndThreshold`, read by its `isAtEnd` and `followOnAppend`): sub-pixel
 * scroll positions, as the thread's earlier list allowed 4 px.
 */
const AT_END_THRESHOLD = 4;

/**
 * Rows drawn beyond the view on each side. Three: the rows an opening at the
 * newest note draws before they are measured are placed by the estimate, and
 * rows taller than it (a reply's question box, a picture) push the newest note
 * down; three more rows keep it drawn in the first frame
 * (`love-notes-first-frame.spec.ts`). Few enough that a row a screen above the
 * reader is not drawn (`love-notes-partner-edit-place.spec.ts` measures a note
 * both drawn and not).
 */
const OVERSCAN = 3;

/** How far the newest bubble ends above the composer's text field, as in iOS Messages. */
const LAST_BUBBLE_TO_FIELD = 40;
/** A note's own bottom margin, `mb-3` in LoveNoteMessage, which its row includes. */
const NOTE_BOTTOM_MARGIN = 12;
/** The composer's top pad above its text field, `pt-2` in MessageInput. */
const COMPOSER_TOP_PAD = 8;
/** Space under the newest note, so its bubble ends LAST_BUBBLE_TO_FIELD above the field. */
export const THREAD_END_INSET = LAST_BUBBLE_TO_FIELD - NOTE_BOTTOM_MARGIN - COMPOSER_TOP_PAD;

/**
 * The header box's height, whether it shows the spinner, nothing or the
 * beginning of the conversation: the list's `paddingStart`, a box that never
 * changes size, so none of the three moves the notes below (DW-624).
 */
const HEADER_HEIGHT = 120;

/**
 * A row's height before it is measured (the library's `estimateSize`). Every
 * row the list draws is measured at once (its `measureElement`), so this only
 * places rows not yet drawn. Taller than the header box: an older page that
 * lands while the reader is at the very top fills the header's place above
 * the reader's note, and so the last row of that page always starts above the
 * view, where the library's size-change callback keeps the reader still when
 * it is measured (DW-577); rows shorter than the estimate leave a row in view
 * between the top and the reader's note that grows with nothing to keep it.
 */
const ESTIMATED_ROW_HEIGHT = HEADER_HEIGHT + 8;

/** What the list's header and rows read */
interface ThreadContext {
  showBeginning: boolean;
  isLoading: boolean;
  currentUserId: string;
  userName: string;
  partnerName: string;
  /** The partner's name on a question box's pick chips (see `MessageListProps`). */
  replyPartnerName: string;
  onRetry?: (tempId: string) => void;
  onRequestRemove?: (note: LoveNote) => void;
  /** Row keys of the notes whose bubbles play their entrance when they mount */
  enteringKeys: ReadonlySet<string>;
  /** The note whose words are being edited, or null */
  editingNoteId: string | null;
  onRequestEdit?: (note: LoveNote, rect: DOMRect, anchor?: HTMLElement) => boolean;
  onCloseEdit?: (noteId: string, fromWidth?: number) => void;
  editFrom: WidthStart | null;
  shrinkFrom: WidthStart | null;
  onWidened?: (noteId: string) => void;
}

/**
 * Above the oldest note, in the list's `paddingStart`: the beginning of the
 * conversation once all history is loaded, the spinner while an older page
 * loads, else empty. One height for all three, so none of them moves the notes
 * below.
 */
function ThreadHeader({ context }: { context: ThreadContext }) {
  return (
    <div style={{ height: HEADER_HEIGHT }}>
      {context.showBeginning ? (
        <BeginningOfConversation />
      ) : context.isLoading ? (
        <LoadingSpinner />
      ) : null}
    </div>
  );
}

/**
 * How a restored list opens: at the kept place (its offset and measured rows),
 * or with the tapped note (`index`, its place in `notes` from 0) at the top of
 * the view.
 */
type ThreadOpening = { place: NoteThreadPlace } | { index: number };

/** One note's row. `flow-root` keeps the note's bottom margin inside the row. */
function renderNote(note: LoveNote, context: ThreadContext): ReactNode {
  const isOwnMessage = note.from_user_id === context.currentUserId;
  const senderName = isOwnMessage ? context.userName : context.partnerName;
  const key = rowKeyOf(note);

  return (
    <div className="flow-root" data-row-key={key}>
      <LoveNoteMessage
        message={note}
        isOwnMessage={isOwnMessage}
        senderName={senderName}
        partnerName={context.replyPartnerName}
        onRetry={context.onRetry}
        onRequestRemove={context.onRequestRemove}
        animateEntrance={context.enteringKeys.has(key)}
        onRequestEdit={context.onRequestEdit}
        isEditing={context.editingNoteId === note.id}
        onCloseEdit={context.onCloseEdit}
        editFromWidth={context.editFrom?.noteId === note.id ? context.editFrom.width : undefined}
        shrinkFrom={context.shrinkFrom?.noteId === note.id ? context.shrinkFrom.width : undefined}
        onWidened={context.onWidened}
      />
    </div>
  );
}

/**
 * MessageList - Virtualized scrollable message container
 *
 * Renders love notes in a performant virtualized list.
 * Story 2.4: AC-2.4.1, AC-2.4.2, AC-2.4.3, AC-2.4.4, AC-2.4.5
 */
export function MessageList({
  notes,
  currentUserId,
  partnerName,
  replyPartnerName,
  userName,
  isLoading,
  onLoadMore,
  hasMore = false,
  olderSaved = false,
  onRetry,
  onRequestRemove,
  restoreFrom,
  editingNoteId = null,
  onRequestEdit,
  onCloseEdit,
  editFrom = null,
  shrinkFrom = null,
  onWidened,
}: MessageListProps): ReactNode {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  // The place the list opens at, when it opens restored. Fixed at mount: a
  // thread emptied and filled again opens at its newest note (effect below).
  const [restoreState, setRestoreState] = useState<NoteThreadPlace | null>(restoreFrom ?? null);
  const restoring = restoreState !== null;
  // How a restored list opens, decided from the list's width before the
  // virtualizer starts (the layout effect below): at the width the place was
  // kept at, the kept offset and measured rows, which put the reader back
  // exactly; at another width the rows have rewrapped and the kept sizes and
  // offset no longer hold (the Duo folded or unfolded, the side column
  // appearing), so the tapped note opens at the top of the view, where its
  // box, under the caption at the top of its row, is wholly in view. A tapped
  // note no longer in the thread falls back to the kept place.
  const [opening, setOpening] = useState<ThreadOpening | null>(null);
  // Whether the list has shown its last note since the thread appeared. It
  // opens scrolled to the newest note; older pages wait until the end has
  // been seen, so a report of the top before that asks for nothing. A
  // restored list is not at the newest note, but its end has been seen.
  const hasShownEnd = useRef(restoring);
  // After a restore, the range is reported before or while the Back refresh
  // holds `isLoading`, and nothing reports it again without a scroll: the one
  // ask is made when that load settles (see the effect below), and no report
  // asks before it.
  const askWhenLoaded = useRef(restoring);
  const sawLoad = useRef(false);
  const rangeSeen = useRef(false);
  // How many rows the reader's view starts below the top of the thread, as
  // last reported
  const rowsFromTop = useRef(0);

  // Story 2.3: Track if user is at the end and show new message indicator.
  // The library's own `isAtEnd`, as last reported (`onThreadChange`). A
  // restored list is not at the end: a note the Back refresh brings in shows
  // the button instead of moving the list. The library's report still applies
  // if the restored place is the end.
  const [isAtEnd, setIsAtEnd] = useState(!restoring);
  const [showNewMessageIndicator, setShowNewMessageIndicator] = useState(false);

  // A restored list keeps its place until the library reports it at the end:
  // before that, a list that grew or gained a note must not follow its end
  const holdPlace = restoring && !isAtEnd;
  // Whether a note appended at the end is followed (the library's
  // `followOnAppend`, which follows only a list at its end). Not while an edit
  // field is open: following would push the field up and out of view
  // (E19-REQ-22), and the library cannot follow a note only when the whole
  // field stays in view, so the button shows for every note that arrives
  // meanwhile (E19-REQ-30).
  const followOnAppend = !holdPlace && editingNoteId === null;

  // What the thread brought since the last render, worked out in the render
  // the notes change in: `keys` are the notes whose bubbles play their
  // entrance (fade and rise) when their rows mount: none when the thread
  // appears, so the notes it opens with show at once, as in other messaging
  // apps (on the dock, Back and a reload alike), then the notes each change
  // brings in as new messages: one received or sent while the list is on
  // screen, or one the opening's refresh brings (a note that arrived while the
  // reader was on Daily or Past questions). Rows also mount when scrolled into
  // range, so going by the mount alone, notes scrolled into view faded in. A
  // change that brings no new note and no older page (a send being confirmed)
  // keeps the set, and an older page empties it. A thread that was empty
  // appears with the notes it gets (the first load on a device with nothing
  // saved, the first note sent or received), so none of them plays an
  // entrance either: the list is new, as on any opening.
  // Arrivals the library's `followOnAppend` does not follow, followed by the
  // list itself (`scrollToEnd` after the render that saw them, below)
  const [arrivalsToFollow, setArrivalsToFollow] = useState(0);
  const [thread, setThread] = useState<{ notes: LoveNote[]; keys: ReadonlySet<string> }>(() => ({
    notes,
    keys: NO_KEYS,
  }));
  if (thread.notes !== notes) {
    const { olderAdded, arrived } = compareNotes(thread.notes, notes);
    let keys = thread.keys;
    if (thread.notes.length === 0) keys = NO_KEYS;
    else if (arrived.length > 0) keys = new Set(arrived.map(rowKeyOf));
    else if (olderAdded > 0) keys = NO_KEYS;
    setThread({ notes, keys });
    // A note the list does not follow (the reader is above the end, or an
    // edit field is open) is shown by the button, and the reader is no longer
    // at the end
    if (arrived.length > 0 && thread.notes.length > 0 && !(isAtEnd && followOnAppend)) {
      setShowNewMessageIndicator(true);
      setIsAtEnd(false);
    } else if (
      arrived.length > 0 &&
      thread.notes.length > 0 &&
      !(
        notes.length > thread.notes.length &&
        sizeKeyOf(notes[notes.length - 1]!) !== sizeKeyOf(thread.notes[thread.notes.length - 1]!)
      )
    ) {
      // An arrival the library's `followOnAppend` does not follow, as it
      // follows only a list that gained a new last note: a note put ahead of
      // the last one (a refresh or a partner's note ahead of my unsent note),
      // or one that came in the same change as a note leaving the thread. The
      // list follows it itself.
      setArrivalsToFollow((count) => count + 1);
    }
  }

  // An emptied thread unmounts the list; a new one opens at its newest note again
  useEffect(() => {
    if (notes.length === 0) {
      hasShownEnd.current = false;
      askWhenLoaded.current = false;
    }
  }, [notes.length]);
  if (notes.length === 0 && restoreState !== null) setRestoreState(null);

  // A restored list's opening, decided before the virtualizer starts: the
  // render before draws the wrapper and an empty scroller, and this layout
  // effect's update renders again before the frame is painted, so the first
  // painted frame already has the rows. The wrapper's width is the only thing
  // read.
  useLayoutEffect(() => {
    if (!restoreState || opening) return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const index = notes.findIndex((note) => note.id === restoreState.noteId);
    setOpening(
      wrapper.clientWidth === restoreState.width || index < 0 ? { place: restoreState } : { index }
    );
  }, [restoreState, opening, notes]);
  // At the width of the tap, the kept place itself
  const keptPlace = restoreState && opening && 'place' in opening ? opening.place : null;

  // Calculate whether to show "Beginning of conversation"
  const showBeginning = !hasMore && notes.length > 0;

  // Offline, an older page cannot load from the server and nothing is asked
  // for, unless older notes saved on the device wait to join (`olderSaved`),
  // which need no connection. Back online, one ask is made with no scroll (the
  // effect below `askForOlderNotes`), and after it the next report of the
  // visible range asks as before.
  const { isOnline } = useNetworkStatus();
  // The first note the last older page was asked from. Asked again from the
  // same note, not loading and with more to come, that request came back
  // without a page (a failed read clears the loading flag and sets no error
  // over notes on screen): asking again at once would repeat it for as long as
  // the top stays in range. It is cleared once the reader scrolls away from
  // the top, so scrolling back retries.
  const [olderAskedFrom, setOlderAskedFrom] = useState<string | undefined>();
  const firstNoteId = notes[0]?.id;

  const askForOlderNotes = () => {
    if (rowsFromTop.current > LOAD_THRESHOLD) {
      setOlderAskedFrom(undefined);
      return;
    }
    // A restored list waits for its refresh to settle before asking (the
    // effect below), however early its range was reported
    if (askWhenLoaded.current) return;
    if (
      hasShownEnd.current &&
      (isOnline || olderSaved) &&
      !isLoading &&
      hasMore &&
      onLoadMore &&
      olderAskedFrom !== firstNoteId
    ) {
      setOlderAskedFrom(firstNoteId);
      onLoadMore();
    }
  };

  const onAtEndChange = (atEnd: boolean) => {
    setIsAtEnd(atEnd);
    if (!atEnd) return;
    // Hide new message indicator when user scrolls to the end
    setShowNewMessageIndicator(false);
    // The range may have been reported before the end was seen: ask now
    if (!hasShownEnd.current) {
      hasShownEnd.current = true;
      askForOlderNotes();
    }
  };

  // The library's report of a change: the rows in view (`range`, from 0 at
  // the oldest note) and whether the view is at the end (`isAtEnd`). It
  // reports when the range or its scrolling state changes, and when rows or
  // the view change size.
  const onThreadChange = (instance: Virtualizer<HTMLDivElement, Element>) => {
    const range = instance.range;
    if (range) {
      rowsFromTop.current = range.startIndex;
      rangeSeen.current = true;
      // The refresh settled before this first report: the one ask is made here,
      // as the effect below would have made it
      if (askWhenLoaded.current && sawLoad.current && !isLoading) askWhenLoaded.current = false;
      askForOlderNotes();
    }
    onAtEndChange(instance.isAtEnd());
  };

  // Rows keep their measured size across an older page and the opening's
  // refresh (`sizeKeyOf`)
  const getItemKey = useCallback((index: number) => sizeKeyOf(notes[index]!), [notes]);

  // The app is not built with the React Compiler, so nothing memoizes this
  // component's values from the virtualizer.
  // eslint-disable-next-line react-hooks/incompatible-library -- the library's instance is mutable by design; no compiled memoization relies on it
  const virtualizer = useVirtualizer({
    count: notes.length,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    getItemKey,
    // The header box above the oldest note, and the space under the newest
    paddingStart: HEADER_HEIGHT,
    paddingEnd: THREAD_END_INSET,
    // The library's chat setup: an older page keeps the reader's row where it
    // is, and a row growing at the end (a picture, a question box filling in)
    // keeps a list at the end there
    anchorTo: 'end',
    followOnAppend,
    scrollEndThreshold: AT_END_THRESHOLD,
    overscan: OVERSCAN,
    // The rows' index attribute, which the specs read rows by
    indexAttribute: 'data-item-index',
    // A restored list starts once its opening is decided (the layout effect
    // above); at the width of the tap, from the kept place
    enabled: !restoreState || opening !== null,
    initialOffset: keptPlace?.offset,
    initialMeasurementsCache: keptPlace?.measurements,
    onChange: onThreadChange,
  });

  // The library's `isAtEnd`, read again after each scroll event it has taken
  // in (this listener is added after the library's own, in the same commit),
  // since its `onChange` reports only a change of the rows in view or of its
  // scrolling state: a list scrolled the last few pixels to its end, or
  // corrected there, is at the end at once, as the keyboard rising next needs.
  const onScrolled = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    onScrolled.current = () => onAtEndChange(virtualizer.isAtEnd());
  });

  // A note above the reader's view that changes height (the partner's edit,
  // a picture filling in) moves the list by as much, so the reader's note
  // stays where it was, also when the note straddles the top of the view
  // (DW-727). The library's documented callback, as its docs show it.
  useLayoutEffect(() => {
    virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item, _delta, instance) =>
      item.start < (instance.scrollOffset ?? 0);
  }, [virtualizer]);

  // Where the list opens, each time it appears (the first notes, or a thread
  // emptied and filled again): at the newest note; restored at another width,
  // with the tapped note at the top. Restored at the width of the tap, the
  // kept place is the virtualizer's initial offset.
  const listShown = notes.length > 0 && (!restoreState || opening !== null);
  const openAtIndex = restoreState && opening && 'index' in opening ? opening.index : null;
  const openAtKeptPlace = keptPlace !== null;
  useLayoutEffect(() => {
    if (!listShown || openAtKeptPlace) return;
    if (openAtIndex !== null) virtualizer.scrollToIndex(openAtIndex, { align: 'start' });
    else virtualizer.scrollToEnd();
    // The opening's inputs change only in the render the list appears in
  }, [listShown, openAtIndex, openAtKeptPlace, virtualizer]);

  // A followed arrival the library does not follow itself (see the render
  // that saw it)
  useLayoutEffect(() => {
    if (arrivalsToFollow > 0) virtualizer.scrollToEnd();
  }, [arrivalsToFollow, virtualizer]);

  // Tapping a reply's question box keeps the list's place for the Back that
  // returns here: the library's scroll offset and measured rows
  // (`takeSnapshot`), with the tapped note and the list's width beside them
  // (see `opening`).
  const keepNoteThreadPlace = useAppStore((state) => state.keepNoteThreadPlace);
  const keepThreadPlace = useCallback(
    (noteId: string) => {
      keepNoteThreadPlace({
        offset: virtualizer.scrollOffset ?? 0,
        measurements: virtualizer.takeSnapshot(),
        noteId,
        width: wrapperRef.current?.clientWidth ?? 0,
      });
    },
    [keepNoteThreadPlace, virtualizer]
  );

  // A restore's one ask for older notes, once the Back refresh has settled
  // (see `askWhenLoaded`). Runs after every render; child effects run before
  // the parent's fetch effect, so the first run sees no load yet and waits for
  // the one it has not started.
  useEffect(() => {
    if (!askWhenLoaded.current) return;
    if (isLoading) {
      sawLoad.current = true;
      return;
    }
    if (!sawLoad.current || !rangeSeen.current) return;
    askWhenLoaded.current = false;
    askForOlderNotes();
  });

  // Back online, the ask a scroll would make: the top the reader reached
  // offline is reported again only by a scroll, so without this no older page
  // loads until one. Made once, under the usual conditions, at once or when a
  // load in flight (the reconnect's refresh) settles. Runs after every render.
  // The flag stops no ask a scroll makes, and with no range reported yet the
  // first report asks instead.
  const wasOnline = useRef(isOnline);
  const askBackOnline = useRef(false);
  useEffect(() => {
    if (isOnline !== wasOnline.current) {
      wasOnline.current = isOnline;
      askBackOnline.current = isOnline;
    }
    if (!askBackOnline.current || isLoading) return;
    askBackOnline.current = false;
    if (rangeSeen.current) askForOlderNotes();
  });

  // Scroll to the end for the new message indicator
  const scrollToNewest = () => {
    virtualizer.scrollToEnd();
    setShowNewMessageIndicator(false);
    setIsAtEnd(true);
  };

  // The notes as last rendered, for the edited note's index read in a frame
  // after the render
  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  // The note being edited stays in view: the library's `scrollToIndex` with
  // `align: 'auto'` moves the list only if the note is not wholly in view.
  // Asked when its field opens and again on the next frame, once its grown
  // row has been measured, and on the frame after any change of the list's
  // height while it is open (`onListResize` below). One frame is queued at a
  // time, and dropped when the field changes or the list goes.
  const revealFrame = useRef(0);
  const revealEditedNote = useCallback(() => {
    if (editingNoteId === null) return;
    const index = notesRef.current.findIndex((note) => note.id === editingNoteId);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: 'auto' });
  }, [editingNoteId, virtualizer]);
  useEffect(() => {
    if (editingNoteId === null) return;
    revealEditedNote();
    revealFrame.current = requestAnimationFrame(revealEditedNote);
    return () => cancelAnimationFrame(revealFrame.current);
  }, [editingNoteId, revealEditedNote]);

  // When the list's height changes (the on-screen keyboard rising pads the
  // screen from below, the partner row's "Connected" line), a list that was at
  // the end stays there (`scrollToEnd`): the library keeps the end for a row
  // that grows there, not for a view that shrinks. The field being edited is
  // then kept in view on the next frame, once the library has the new height;
  // at the end, the newest note's field is in view already, and a reveal read
  // before the end's scroll lands would stop short of it.
  // The observer measures nothing: it is the event. It is made in the first
  // render, before the virtualizer's own observer of the scroller, so on a
  // resize it is told first and reads whether the list was at the end before
  // the library reports the new view.
  const onListResize = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    onListResize.current = () => {
      const keepEnd = isAtEnd && !holdPlace;
      if (keepEnd) virtualizer.scrollToEnd();
      if (editingNoteId === null) return;
      if (keepEnd && notes[notes.length - 1]?.id === editingNoteId) return;
      cancelAnimationFrame(revealFrame.current);
      revealFrame.current = requestAnimationFrame(revealEditedNote);
    };
  });
  const [listResizes] = useState(() =>
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => onListResize.current())
  );
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !listShown) return;
    const onScroll = () => onScrolled.current();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [listShown]);
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || !listResizes || !listShown) return;
    listResizes.observe(wrapper);
    return () => listResizes.disconnect();
  }, [listResizes, listShown]);

  // Empty state
  if (!isLoading && notes.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-tint text-accent"
        >
          <Heart className="h-7 w-7" aria-hidden="true" />
        </motion.div>
        {/*
          Deliberately neutral: this state is also what a user sees after removing
          every message they could see, and "no love notes yet" would be a lie
          about a conversation that did happen.
        */}
        <h3 className="mb-1 text-lg font-semibold text-ink">No messages to show</h3>
        <p className="max-w-xs text-[15px] text-muted">Send your partner a note whenever you like</p>
      </div>
    );
  }

  // Initial loading state
  if (isLoading && notes.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  const context: ThreadContext = {
    showBeginning,
    isLoading,
    currentUserId,
    userName,
    partnerName,
    replyPartnerName: replyPartnerName ?? partnerName,
    onRetry,
    onRequestRemove,
    enteringKeys: thread.keys,
    editingNoteId,
    onRequestEdit,
    onCloseEdit,
    editFrom,
    shrinkFrom,
    onWidened,
  };

  return (
    <KeepThreadPlaceContext.Provider value={keepThreadPlace}>
      <div
        ref={wrapperRef}
        className="relative flex-1 overflow-hidden"
        data-testid="virtualized-list"
      >
        {/* Story 2.3: AC-2.3.4 - New message indicator */}
        <AnimatePresence>
          {showNewMessageIndicator && (
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={scrollToNewest}
              className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-fill px-4 py-2 text-white shadow-float transition-opacity hover:opacity-90"
              aria-label="Scroll to new message"
              data-testid="new-message-indicator"
            >
              <span className="text-sm font-medium">New message</span>
              <ArrowDown className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>

        {/* Story 2.4 - Task 1.2: Virtualized List. The browser's own scroll
            anchoring is off, so only the library moves the list. */}
        <div
          ref={scrollerRef}
          data-testid="thread-scroller"
          style={{ height: '100%', overflowY: 'auto', overflowAnchor: 'none' }}
        >
          <div role="list" style={{ position: 'relative', height: virtualizer.getTotalSize() }}>
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%' }}>
              <ThreadHeader context={context} />
            </div>
            {virtualizer.getVirtualItems().map((item) => (
              // A sent note keeps its row once the server confirms it
              // (`rowKeyOf`), while its size key changes (`sizeKeyOf`): the ref
              // is a new function on each render so the library measures the
              // row again under its key.
              <div
                key={rowKeyOf(notes[item.index]!)}
                ref={(row) => virtualizer.measureElement(row)}
                data-item-index={item.index}
                role="listitem"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${item.start}px)`,
                }}
              >
                {renderNote(notes[item.index]!, context)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </KeepThreadPlaceContext.Provider>
  );
}
