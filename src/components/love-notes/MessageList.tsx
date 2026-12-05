/**
 * MessageList Component
 *
 * Virtualized scrollable list for Love Notes messages with infinite scroll.
 * Runs on react-virtuoso's `Virtuoso`, which measures each row itself, so this
 * file holds no row heights and no scroll code: every move of the list goes
 * through Virtuoso's props and handle.
 *
 * Features:
 * - Virtualized rendering (60fps with 1000+ messages)
 * - Infinite scroll pagination (loads older messages when scrolling up)
 * - Opens at the newest note and follows new messages while at the bottom
 * - Opens where the reader left it when given a kept place (`restoreFrom`,
 *   kept when a reply's question box was tapped): at the width it was kept at,
 *   Virtuoso's own `getState` and `restoreStateFrom`; at another width, where
 *   rows rewrap, Virtuoso's `initialTopMostItemIndex` with the tapped note at
 *   the top, so its box is in view. Never an offset of ours
 * - Scroll position preservation during pagination (`firstItemIndex`)
 * - Keeps the note being edited in view (epic 18, story 3): when its field
 *   opens, and whenever the list's height changes while it is open (the
 *   on-screen keyboard), Virtuoso's own `scrollIntoView`, which moves the list
 *   only when the note is not wholly in view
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
import {
  Children,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  Virtuoso,
  type Components,
  type ListRange,
  type StateSnapshot,
  type VirtuosoHandle,
} from 'react-virtuoso';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useAppStore } from '../../stores/useAppStore';
import type { NoteThreadPlace } from '../../stores/slices/notesSlice';
import type { LoveNote } from '../../types/models';
import type { WidthStart } from './bubbleMotion';
import { LoveNoteMessage } from './LoveNoteMessage';
import { ThreadStandIn } from './ThreadStandIn';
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
   * The thread's place when a reply's question box was tapped: Virtuoso's
   * snapshot (`getState`), the tapped note and the list's width. With it the
   * list opens there instead of at the newest note; read at mount only.
   */
  restoreFrom?: NoteThreadPlace | null;
  /** The note whose words are being edited (its bubble is the edit field), or null */
  editingNoteId?: string | null;
  /**
   * Press and hold on an own stored note with words (`LoveNoteMessage`);
   * answers whether the menu opened
   */
  onRequestEdit?: (note: LoveNote, rect: DOMRect) => boolean;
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
 * keeps, else its id. Virtuoso keys rows by index unless given one, and an
 * older page moves every note to a new index.
 */
function rowKeyOf(note: LoveNote): string {
  return composedKey(note) ?? note.id;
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
 * The index Virtuoso gives the first note. An older page lowers it by the
 * number of notes it adds above, so every note keeps its index and Virtuoso
 * keeps the reader where they are. Large, so it never reaches 0.
 */
const FIRST_ITEM_INDEX = 1_000_000;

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
 * beginning of the conversation: Virtuoso does not keep the reader's place
 * through a header that changes size, so the header never does.
 */
const HEADER_HEIGHT = 120;

/** What the list's parts and rows read, passed through Virtuoso's `context` */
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
  /** Told, after each render of the list, whether Virtuoso still hides it while placing it */
  onPlacing: (placing: boolean) => void;
  /** The rows are the stand-in's: drawn only, with no side effects (`LoveNoteMessage`) */
  drawOnly?: boolean;
  /** The note whose words are being edited, or null */
  editingNoteId: string | null;
  onRequestEdit?: (note: LoveNote, rect: DOMRect) => boolean;
  onCloseEdit?: (noteId: string, fromWidth?: number) => void;
  editFrom: WidthStart | null;
  shrinkFrom: WidthStart | null;
  onWidened?: (noteId: string) => void;
}

/**
 * Above the oldest note: the beginning of the conversation once all history is
 * loaded, the spinner while an older page loads, else empty. One height for all
 * three, so none of them moves the notes below.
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
 * The list Virtuoso renders the rows into. Virtuoso's `style` carries
 * `visibility: hidden` while it places the list at the opening note (see
 * `ThreadStandIn`); each render reports whether it still does, so the stand-in
 * is drawn until Virtuoso shows the list with its rows in it and removed in
 * that same commit. Virtuoso can show the list a render before it puts in the
 * rows for the place it moved to (on a slow device, a frame or two painted
 * with no note), so the stand-in stays until the shown list has had rows once.
 */
function ThreadList({ context, ...props }: ComponentProps<'div'> & { context?: ThreadContext }) {
  const hidden = props.style?.visibility === 'hidden';
  const hasRows = Children.count(props.children) > 0;
  const onPlacing = context?.onPlacing;
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (!hidden && hasRows) placed.current = true;
    onPlacing?.(hidden || !placed.current);
  });
  return <div {...props} role="list" />;
}

/**
 * The parts of the list, defined once outside the component: Virtuoso treats
 * a new component identity as a new part and remounts every row under it.
 */
const THREAD_COMPONENTS: Components<LoveNote, ThreadContext> = {
  Header: ThreadHeader,
  // Space under the newest note
  Footer: () => <div aria-hidden="true" style={{ height: THREAD_END_INSET }} />,
  List: ThreadList,
  Item: ({ context: _context, item: _item, ...props }) => <div {...props} role="listitem" />,
};

/**
 * How a restored list opens: from Virtuoso's snapshot, or with the tapped note
 * (`index`, its place in `notes` from 0) at the top of the view.
 */
type ThreadOpening = { snapshot: StateSnapshot } | { noteId: string; index: number };

/** One note's row. `flow-root` keeps the note's bottom margin inside the row. */
function renderNote(_index: number, note: LoveNote, context: ThreadContext): ReactNode {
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
        drawOnly={context.drawOnly}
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
  const listRef = useRef<VirtuosoHandle>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // The place the list opens at, when it opens restored. Fixed at mount: a
  // thread emptied and filled again opens at its newest note (effect below).
  const [restoreState, setRestoreState] = useState<NoteThreadPlace | null>(restoreFrom ?? null);
  const restoring = restoreState !== null;
  // How a restored list opens, decided from the list's width before Virtuoso
  // mounts (the layout effect below): at the width the place was kept at, the
  // snapshot, which puts the reader back exactly; at another width the rows
  // have rewrapped and the snapshot's sizes and scroll distance no longer hold
  // (the Duo folded or unfolded, the side column appearing), so the tapped note
  // opens at the top of the view, where its box, under the caption at the top
  // of its row, is wholly in view. A tapped note no longer in the thread falls
  // back to the snapshot.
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

  // Whether Virtuoso still hides its list while placing it at the opening
  // note; the stand-in shows the rows meanwhile (`ThreadStandIn`)
  const [placing, setPlacing] = useState(false);
  const onPlacing = useCallback((next: boolean) => setPlacing(next), []);

  // Story 2.3: Track if user is at bottom and show new message indicator
  // (A restored list is not at the bottom: a note the Back refresh brings in
  // shows the button instead of moving the list. Virtuoso's own report still
  // applies if the restored place is the bottom.)
  const [isAtBottom, setIsAtBottom] = useState(!restoring);
  const [showNewMessageIndicator, setShowNewMessageIndicator] = useState(false);

  // What the thread brought since the last render, worked out in the render
  // the notes change in (the first note's `firstItemIndex` must change with
  // them, in the same render, for Virtuoso to keep the reader's place):
  //  - `firstItemIndex` drops by the notes an older page put above the rest;
  //  - `keys` are the notes whose bubbles play their entrance (fade and rise)
  //    when their rows mount: none when the thread appears, so the notes it
  //    opens with show at once, as in other messaging apps (on the dock, Back
  //    and a reload alike), then the notes each change brings in as new
  //    messages: one received or sent while the list is on screen, or one the
  //    opening's refresh brings (a note that arrived while the reader was on
  //    Daily or Past questions). Rows also mount when scrolled into range, so
  //    going by the mount alone, notes scrolled into view faded in. A change
  //    that brings no new note and no older page (a send being confirmed)
  //    keeps the set. A thread that was empty appears with the notes it gets
  //    (the first load on a device with nothing saved, the first note sent or
  //    received), so none of them plays an entrance either: the list is new
  //    and hidden while Virtuoso places it, the stand-in draws the notes
  //    fully visible meanwhile, and a row fading under it was less visible
  //    than the stand-in's when the list took over, so the notes dimmed.
  const [thread, setThread] = useState<{
    notes: LoveNote[];
    keys: ReadonlySet<string>;
    firstItemIndex: number;
  }>(() => ({
    notes,
    keys: NO_KEYS,
    firstItemIndex: FIRST_ITEM_INDEX,
  }));
  if (thread.notes !== notes) {
    const { olderAdded, arrived } = compareNotes(thread.notes, notes);
    let keys = thread.keys;
    if (thread.notes.length === 0) keys = NO_KEYS;
    else if (arrived.length > 0) keys = new Set(arrived.map(rowKeyOf));
    else if (olderAdded > 0) keys = NO_KEYS;
    setThread({ notes, keys, firstItemIndex: thread.firstItemIndex - olderAdded });
    // A note arriving while the reader is scrolled up is shown by the button
    if (arrived.length > 0 && !isAtBottom) setShowNewMessageIndicator(true);
  }

  // An emptied thread unmounts the list; a new one opens at its newest note again
  useEffect(() => {
    if (notes.length === 0) {
      hasShownEnd.current = false;
      askWhenLoaded.current = false;
    }
  }, [notes.length]);
  if (notes.length === 0 && restoreState !== null) setRestoreState(null);

  // Tapping a reply's question box keeps the list's place, as Virtuoso gives
  // it, for the Back that returns here. One place is kept a pixel off: Virtuoso
  // gives the position less the header's height, so a reader exactly the
  // header's height down (the first note touching the top of the view) is 0,
  // and its restore turns the snapshot into the initial place `{ index: 0,
  // align: 'start', offset: 0 }`, which it reads as no place at all and so
  // opens at the very top, the header's height too high (react-virtuoso
  // 4.18.24 `dist/index.mjs`: `getState` at 2119, `ir` at 2137, the check
  // `$e` at 1232). 1 is not that place, and a pixel is not seen.
  // The tapped note and the list's width are kept beside it (see `opening`).
  const keepNoteThreadPlace = useAppStore((state) => state.keepNoteThreadPlace);
  const keepThreadPlace = useCallback(
    (noteId: string) => {
      const width = wrapperRef.current?.clientWidth ?? 0;
      listRef.current?.getState((snapshot) =>
        keepNoteThreadPlace({
          snapshot: snapshot.scrollTop === 0 ? { ...snapshot, scrollTop: 1 } : snapshot,
          noteId,
          width,
        })
      );
    },
    [keepNoteThreadPlace]
  );

  // A restored list's opening, decided before Virtuoso mounts: the render
  // before draws the wrapper alone, and this layout effect's update renders
  // again before the frame is painted, so the first painted frame already has
  // the stand-in or the list. The wrapper's width is the only thing read.
  useLayoutEffect(() => {
    if (!restoreState || opening) return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const index = notes.findIndex((note) => note.id === restoreState.noteId);
    setOpening(
      wrapper.clientWidth === restoreState.width || index < 0
        ? { snapshot: restoreState.snapshot }
        : { noteId: restoreState.noteId, index }
    );
  }, [restoreState, opening, notes]);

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

  const onRangeChanged = (range: ListRange) => {
    rowsFromTop.current = range.startIndex - thread.firstItemIndex;
    rangeSeen.current = true;
    // The refresh settled before this first report: the one ask is made here,
    // as the effect below would have made it
    if (askWhenLoaded.current && sawLoad.current && !isLoading) askWhenLoaded.current = false;
    askForOlderNotes();
  };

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

  const onAtBottomChange = (atBottom: boolean) => {
    setIsAtBottom(atBottom);
    if (!atBottom) return;
    // Hide new message indicator when user scrolls to bottom
    setShowNewMessageIndicator(false);
    // The range may have been reported before the end was seen: ask now
    if (!hasShownEnd.current) {
      hasShownEnd.current = true;
      askForOlderNotes();
    }
  };

  // Scroll to bottom handler for new message indicator
  const scrollToBottom = () => {
    listRef.current?.scrollToIndex({ index: 'LAST', align: 'end' });
    setShowNewMessageIndicator(false);
    setIsAtBottom(true);
  };

  // The notes as last rendered, for the edited note's index read in a frame
  // after the render
  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  // The note being edited stays in view: when its field opens, and on the
  // frame after any change of the list's height while it is open (the
  // on-screen keyboard rising pads the screen from below), Virtuoso's own
  // `scrollIntoView` moves the list only if the note is not wholly in view.
  // Its `index` is the note's place in `notes` from 0 (react-virtuoso 4.18.24
  // `dist/index.mjs`, `Qn`: not offset by `firstItemIndex`). The observer
  // measures nothing; its first report, as it starts, asks again on the next
  // frame, once Virtuoso has measured the field's row.
  useEffect(() => {
    if (editingNoteId === null) return;
    const reveal = () => {
      const index = notesRef.current.findIndex((note) => note.id === editingNoteId);
      if (index >= 0) listRef.current?.scrollIntoView({ index, behavior: 'auto' });
    };
    reveal();
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    });
    observer.observe(wrapper);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [editingNoteId]);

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

  // A restored list keeps its place until Virtuoso reports it at the bottom:
  // before that, a list that grew or gained a note must not follow its end
  const holdPlace = restoring && !isAtBottom;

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
    onPlacing,
    editingNoteId,
    onRequestEdit,
    onCloseEdit,
    editFrom,
    shrinkFrom,
    onWidened,
  };
  const standInContext: ThreadContext = { ...context, enteringKeys: NO_KEYS, drawOnly: true };
  // The stand-in draws the notes the thread opened with. A note that arrives
  // while it is up (the opening's refresh can answer that fast) is left to
  // Virtuoso's list, where its row is already playing its entrance out of
  // sight: drawn here too, the note showed fully and then, as the list took
  // over mid-fade, dimmed. Left out, it first shows in the list, fading up
  // from wherever its entrance has reached. A thread that is new as a whole
  // (a refresh that replaced every note) is still drawn, so the stand-in is
  // never empty; a thread that was empty has no entering notes to leave out.
  const openedWith = notes.filter((note) => !thread.keys.has(rowKeyOf(note)));
  const standInNotes = openedWith.length > 0 ? openedWith : notes;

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
              onClick={scrollToBottom}
              className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-fill px-4 py-2 text-white shadow-float transition-opacity hover:opacity-90"
              aria-label="Scroll to new message"
              data-testid="new-message-indicator"
            >
              <span className="text-sm font-medium">New message</span>
              <ArrowDown className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>

        {placing && (
          <ThreadStandIn
            notes={standInNotes}
            place={restoreState ? opening : null}
            header={<ThreadHeader context={standInContext} />}
            headerHeight={HEADER_HEIGHT}
            footerHeight={THREAD_END_INSET}
            renderRow={(note, index) => (
              <div key={rowKeyOf(note)}>{renderNote(index, note, standInContext)}</div>
            )}
          />
        )}

        {/* Story 2.4 - Task 1.2: Virtualized List. A restored list mounts once
            its opening is decided (the layout effect above, before paint). */}
        {(!restoreState || opening) && (
          <Virtuoso
            // Row sizes reach Virtuoso in the frame they change, not the next one: a
            // picture or question box growing the newest note then reports its height
            // before the list's at-bottom state turns, which is the order
            // `autoscrollToBottom` below needs to catch it
            skipAnimationFrameInResizeObserver
            ref={listRef}
            style={{ height: '100%' }}
            data={notes}
            context={context}
            components={THREAD_COMPONENTS}
            firstItemIndex={thread.firstItemIndex}
            // Rows keep their note across an older page, and a sent note its row
            // once the server confirms it
            computeItemKey={(_index, note) => rowKeyOf(note)}
            itemContent={renderNote}
            // Opens where the reader left it: at the same width from the snapshot
            // (it carries the scroll position and the measured sizes; Virtuoso
            // takes the position as its initial top item, so
            // `initialTopMostItemIndex` is not passed beside it), at another width
            // with the tapped note at the top (`index` is its place in `notes`
            // from 0, not offset by `firstItemIndex`: react-virtuoso 4.18.24
            // `dist/index.mjs` `Qe`). Else at the newest note.
            {...(restoreState && opening
              ? 'snapshot' in opening
                ? { restoreStateFrom: opening.snapshot }
                : {
                    initialTopMostItemIndex: { index: opening.index, align: 'start' } as const,
                  }
              : { initialTopMostItemIndex: { index: 'LAST', align: 'end' } as const })}
            // A reader at the bottom stays there when a note arrives or the list
            // loses height (the keyboard, the partner row's "Connected" line); a
            // reader scrolled up stays where they are
            followOutput={(atBottom) => (atBottom && !holdPlace ? 'auto' : false)}
            // A picture or a question box filling in grows the newest note after
            // it shows: a reader at the bottom keeps it in view
            totalListHeightChanged={() => {
              if (!holdPlace) listRef.current?.autoscrollToBottom();
            }}
            atBottomStateChange={onAtBottomChange}
            rangeChanged={onRangeChanged}
          />
        )}
      </div>
    </KeepThreadPlaceContext.Provider>
  );
}
