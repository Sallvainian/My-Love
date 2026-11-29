/**
 * MessageList Component
 *
 * Virtualized scrollable list for Love Notes messages with infinite scroll.
 * Uses react-window for memory-efficient rendering of large datasets.
 *
 * Features:
 * - Virtualized rendering with List component (60fps with 1000+ messages)
 * - Infinite scroll pagination (loads older messages when scrolling up)
 * - Automatic scroll to bottom on initial load and new messages
 * - Scroll position preservation during pagination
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
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { List, useListRef } from 'react-window';
import { useInfiniteLoader } from 'react-window-infinite-loader';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import type { LoveNote } from '../../types/models';
import { LoveNoteMessage } from './LoveNoteMessage';

/**
 * Props passed to MessageRow via rowProps
 * Performance fix: Extracted outside component to prevent recreation on every render
 */
interface MessageRowCustomProps {
  notes: LoveNote[];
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
}

/**
 * MessageRow Component - Extracted outside MessageList for performance
 * This prevents function recreation on every render, which is critical
 * for react-window virtualization performance.
 *
 * Note: We use a regular function (not memo) because react-window v2
 * expects a specific function signature and handles its own optimization.
 */
function MessageRow({
  index,
  style,
  ariaAttributes,
  notes,
  showBeginning,
  isLoading,
  currentUserId,
  userName,
  partnerName,
  replyPartnerName,
  onRetry,
  onRequestRemove,
  enteringKeys,
}: {
  index: number;
  style: React.CSSProperties;
  ariaAttributes: { 'aria-posinset': number; 'aria-setsize': number; role: 'listitem' };
} & MessageRowCustomProps): React.ReactElement {
  // Row 0 sits above the oldest note: the beginning of the conversation once
  // all history is loaded, otherwise the row whose coming into view asks for
  // the older page.
  if (index === 0) {
    if (showBeginning) {
      return (
        <div style={style} {...ariaAttributes}>
          <BeginningOfConversation />
        </div>
      );
    }

    // Story 2.4 - Task 2.3: Show loading at top when fetching older messages
    if (isLoading) {
      return <LoadingSpinner style={style} />;
    }

    return <div style={style} />;
  }

  const note = notes[index - 1];

  if (!note) {
    return <div style={style} />;
  }

  const isOwnMessage = note.from_user_id === currentUserId;
  const senderName = isOwnMessage ? userName : partnerName;

  return (
    <div style={style} {...ariaAttributes}>
      <LoveNoteMessage
        message={note}
        isOwnMessage={isOwnMessage}
        senderName={senderName}
        partnerName={replyPartnerName}
        onRetry={onRetry}
        onRequestRemove={onRequestRemove}
        animateEntrance={enteringKeys.has(rowKeyOf(note))}
      />
    </div>
  );
}

export interface MessageListProps {
  /** Array of love notes to display */
  notes: LoveNote[];
  /** Current user's ID for determining message ownership */
  currentUserId: string;
  /** Partner's display name */
  partnerName: string;
  /**
   * The partner's name on a question box's pick chips; `partnerName` when absent.
   * Differs when the thread shows the generic fallback offline but the store
   * still knows the partner's name.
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
  /** Callback when user clicks retry on a failed message (Story 2.2) */
  onRetry?: (tempId: string) => void;
  /** Callback when the user asks to remove a message from their own history */
  onRequestRemove?: (note: LoveNote) => void;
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
function LoadingSpinner({ style }: { style?: React.CSSProperties }) {
  return (
    <div
      className="flex items-center justify-center py-4"
      style={style}
      data-testid="loading-spinner"
    >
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
 * keeps, else its id. react-window keys rows by index unless given one, and
 * an older page moves every note to a new index.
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

/** Whether a note already in the thread has just had its question box filled in. */
function gainedReplyBox(before: LoveNote[], notes: LoveNote[]): boolean {
  const hadBox = new Map(before.map((note) => [note.id, Boolean(note.replyDay)]));
  return notes.some((note) => note.replyDay && hadBox.get(note.id) === false);
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** Rows beyond the visible range within which the loader asks for more */
const LOAD_THRESHOLD = 10;

/** NoteReplyBox at its two-line maximum: 24 padding + 16 date + 4 + 40 question + 4 + 28 chips = 116, plus 6 under it, rounded up. */
const REPLY_BOX_HEIGHT = 128;

/**
 * Calculate row height based on message content length and image presence
 * Story 2.4 - Task 1.3: Variable row height calculation
 */
function calculateRowHeight(note: LoveNote | null, index: number): number {
  if (!note || index < 0) {
    return 80; // Default/loading height
  }

  const contentLength = note.content?.length || 0;
  const hasImage = !!(note.image_url || note.imagePreviewUrl);

  // Base height: sender name (20px) + timestamp (20px) + padding (24px) + margin (12px) = 76px
  const baseHeight = 76;

  // Image height: max-h-64 = 256px for images
  const imageHeight = hasImage ? 256 : 0;

  // Content height varies by length (only if there's text content)
  let textHeight = 0;
  if (contentLength > 0) {
    if (contentLength < 50) {
      textHeight = 48; // Short text with padding
    } else if (contentLength < 200) {
      textHeight = 64; // Medium text
    } else {
      textHeight = 100; // Long text
    }
  }

  // The question box of a reply (NoteReplyBox): date, question and the pick
  // chips, plus the gap under it. The question is clamped to two lines, which
  // it can need at any length on a narrow row, so every box is budgeted at that.
  const replyHeight = note.replyDay ? REPLY_BOX_HEIGHT : 0;
  return baseHeight + imageHeight + textHeight + replyHeight;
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
  onRetry,
  onRequestRemove,
}: MessageListProps): ReactNode {
  // Use react-window v2's typed ref hook for proper API access
  const listRef = useListRef(null);
  const scrollToBottomOnNextRender = useRef(false);
  // The notes at either end as of the last commit: an older page moves the
  // first, a new message the last. Length alone cannot tell the two apart.
  const prevFirstNoteId = useRef(notes[0]?.id);
  const prevNotes = useRef(notes);
  // First visible row as last reported, to keep the reader's place when an
  // older page lands above it
  const firstVisibleRow = useRef(0);
  // The row the reader is being scrolled back to after an older page landed,
  // until a report shows the scroll has landed or left the top
  const anchorRow = useRef<number | null>(null);
  // Whether the list has shown its last row since the thread appeared. It
  // opens scrolled to the newest note; older pages wait until the end has
  // been seen, so a report of the top before that asks for nothing.
  const hasShownEnd = useRef(false);

  // Story 2.3: Track if user is at bottom and show new message indicator
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showNewMessageIndicator, setShowNewMessageIndicator] = useState(false);

  // The notes whose bubbles play their entrance (fade and rise) when their
  // rows mount: every note when the thread appears, then the notes each change
  // brings in as new messages. Rows also mount when scrolled into range, and
  // an older page first renders the rows at the old offset, dropping the ones
  // on screen, and mounts them again once the keep-place scroll lands; going
  // by the mount alone, every note on screen faded in again. A change that
  // brings no new note and no older page (a send being confirmed) keeps the
  // set, so a note sent or received still animates when its row mounts after
  // the scroll to the bottom.
  const [entrance, setEntrance] = useState<{ notes: LoveNote[]; keys: ReadonlySet<string> }>(
    () => ({ notes, keys: new Set(notes.map(rowKeyOf)) })
  );
  if (entrance.notes !== notes) {
    const { olderAdded, arrived } = compareNotes(entrance.notes, notes);
    let keys = entrance.keys;
    if (arrived.length > 0) keys = new Set(arrived.map(rowKeyOf));
    else if (olderAdded > 0) keys = NO_KEYS;
    setEntrance({ notes, keys });
  }

  // Calculate whether to show "Beginning of conversation"
  const showBeginning = !hasMore && notes.length > 0;

  // Row 0 is the header above the oldest note (beginning of conversation, or
  // the older-page row); note i is row i + 1
  const totalRowCount = notes.length + 1;

  // Story 2.4 - Task 2.1: Configure infinite loader
  // Notes run oldest first, so the one row left to load is the header row,
  // and only while older pages remain.
  const isRowLoaded = useCallback((index: number) => !(hasMore && index === 0), [hasMore]);

  // Offline, an older page cannot load and nothing is asked for. The loader
  // keeps the rows it asked about in a Set it rebuilds only when this callback
  // changes identity, so `isOnline` is a dependency: back online, those rows
  // are forgotten and the next scroll up asks again.
  const { isOnline } = useNetworkStatus();
  // The first note the last older page was asked from. Asked again from the
  // same note, not loading and with more to come, that request came back
  // without a page (a failed read clears the loading flag and sets no error
  // over notes on screen): asking again at once would repeat it for as long as
  // the header stays in range. It is cleared once the reader scrolls away from
  // the top, so scrolling back retries.
  const [olderAskedFrom, setOlderAskedFrom] = useState<string | undefined>();
  const firstNoteId = notes[0]?.id;
  const loadMoreRows = useCallback(
    async (_startIndex: number, _stopIndex: number) => {
      if (isOnline && !isLoading && hasMore && onLoadMore && olderAskedFrom !== firstNoteId) {
        setOlderAskedFrom(firstNoteId);
        await onLoadMore();
      }
    },
    [isOnline, isLoading, hasMore, onLoadMore, olderAskedFrom, firstNoteId]
  );

  // Setup infinite loading hook - must be called before conditional returns
  const infiniteLoaderCallback = useInfiniteLoader({
    isRowLoaded,
    loadMoreRows,
    rowCount: totalRowCount,
    threshold: LOAD_THRESHOLD,
    minimumBatchSize: 50,
  });

  // Wrapper for onRowsRendered that also tracks scroll position (v2 API)
  // In react-window v2, onRowsRendered receives { startIndex, stopIndex } for visible rows
  const onRowsRendered = useCallback(
    (visibleRows: { startIndex: number; stopIndex: number }) => {
      // The List reports before this component's effects run. When an older
      // page has just landed, the rows it reports are the old top of the
      // thread, not yet moved down to the note the reader was on: the header
      // there would ask for the next page at once.
      const prevFirstId = prevFirstNoteId.current;
      if (
        notes[0]?.id !== prevFirstId &&
        notes.some((note, index) => index > 0 && note.id === prevFirstId)
      ) {
        return;
      }
      // The List can render again from the old scroll offset before that
      // scroll lands (a row count change re-measures synchronously), and
      // report the top once more, now with the first note already moved on.
      if (anchorRow.current !== null) {
        const { startIndex } = visibleRows;
        if (startIndex < anchorRow.current && startIndex <= LOAD_THRESHOLD) return;
        anchorRow.current = null;
      }
      firstVisibleRow.current = visibleRows.startIndex;
      // The header is out of the loader's range: back at the top, ask again
      if (visibleRows.startIndex > LOAD_THRESHOLD) setOlderAskedFrom(undefined);

      // Track if user is at bottom (within last few rows)
      // stopIndex is the last visible row index
      const atBottom = visibleRows.stopIndex >= totalRowCount - 2;
      if (atBottom) hasShownEnd.current = true;

      // Call the infinite loader callback first
      if (hasShownEnd.current) infiniteLoaderCallback(visibleRows);

      setIsAtBottom(atBottom);

      // Hide new message indicator when user scrolls to bottom
      if (atBottom && showNewMessageIndicator) {
        setShowNewMessageIndicator(false);
      }
    },
    [notes, infiniteLoaderCallback, totalRowCount, showNewMessageIndicator]
  );

  // Variable row height function
  const getRowHeight = useCallback(
    (index: number): number => {
      if (index === 0) {
        // BeginningOfConversation height, or the older-page row's: the same
        // whether or not its spinner shows, so the notes below do not move
        return hasMore ? 80 : 120;
      }

      return calculateRowHeight(notes[index - 1], index - 1);
    },
    [notes, hasMore]
  );

  // react-window sizes the thread from the rows it has worked out and an
  // average for the rest, and starts over whenever the notes change. After an
  // older page that average can come up short of the real end: a jump to it
  // (the new-message button, End, one long scroll) stops there, then the rows
  // at the end are worked out and the thread grows past the reader. Every
  // row's height is known, so a spacer gives the thread its full height.
  const threadHeight = useMemo(() => {
    let height = 0;
    for (let index = 0; index < totalRowCount; index++) height += getRowHeight(index);
    return height;
  }, [getRowHeight, totalRowCount]);

  // A list that shrinks keeps its scroll offset, so a reader at the end loses
  // the bottom of the newest note -- the partner row gains its "Connected"
  // line once the feed joins, just after the thread opens. Keep them there.
  const keepEndInView = useCallback(
    (_size: { height: number }, prevSize: { height: number }) => {
      const element = listRef.current?.element;
      if (element && element.scrollHeight - element.scrollTop - prevSize.height <= 1) {
        element.scrollTo({ top: element.scrollHeight });
      }
    },
    [listRef]
  );

  // The header row's height as of the last commit: the last older page turns
  // the older-page row into the beginning of the conversation
  const prevHeaderRowHeight = useRef(getRowHeight(0));

  // Story 2.3: AC-2.3.4 - Handle new messages with conditional automatic scroll
  useEffect(() => {
    const before = prevNotes.current;
    const prevHeaderHeight = prevHeaderRowHeight.current;
    prevFirstNoteId.current = notes[0]?.id;
    prevNotes.current = notes;
    prevHeaderRowHeight.current = getRowHeight(0);
    // An emptied thread unmounts the list; a new one opens at its top again
    if (notes.length === 0) hasShownEnd.current = false;
    if (!listRef.current) return;

    const { olderAdded, arrived } = compareNotes(before, notes);
    const newMessage = arrived.length > 0;

    if (!newMessage && olderAdded === 0) {
      // A note's question box is read after the note shows, and its row grows
      // by the box: a reader at the end stays there rather than lose the note
      if (isAtBottom && gainedReplyBox(before, notes)) scrollToBottomOnNextRender.current = true;
      return;
    }

    if (isAtBottom) {
      // Automatic scroll to new message if user was at bottom
      scrollToBottomOnNextRender.current = true;
      queueMicrotask(() => {
        setIsAtBottom(true);
        setShowNewMessageIndicator(false);
      });
      return;
    }

    if (olderAdded > 0) {
      // Keep what the reader sees where it was, to the pixel; without this the
      // list stays at the top and asks again. The scroll offset has not moved,
      // and everything from the old first note down has moved down by the rows
      // put above it and any change in the header's height.
      let shift = -prevHeaderHeight;
      for (let index = 0; index <= olderAdded; index++) shift += getRowHeight(index);
      anchorRow.current = Math.min(firstVisibleRow.current + olderAdded, totalRowCount - 1);
      const element = listRef.current.element;
      element?.scrollTo({ top: element.scrollTop + shift, behavior: 'instant' });
    }

    if (newMessage) {
      // Show "new message" indicator if user scrolled up
      queueMicrotask(() => setShowNewMessageIndicator(true));
    }
  }, [listRef, notes, isAtBottom, totalRowCount, getRowHeight]);

  // Rows keep their note across an older page, and a sent note its row once
  // the server confirms it
  const rowKey = useCallback(
    (index: number, { notes: rowNotes }: MessageRowCustomProps) => {
      const note = index > 0 ? rowNotes[index - 1] : undefined;
      return note ? `note:${rowKeyOf(note)}` : `row:${index}`;
    },
    []
  );

  // Execute scroll to bottom after render (when new message arrives)
  useEffect(() => {
    if (scrollToBottomOnNextRender.current && listRef.current) {
      // Use react-window v2 API
      listRef.current.scrollToRow({ align: 'end', index: totalRowCount - 1 });
      scrollToBottomOnNextRender.current = false;
    }
  });

  // Scroll to bottom handler for new message indicator
  // Note: React Compiler handles memoization automatically
  const scrollToBottom = () => {
    if (listRef.current) {
      // Use react-window v2 API
      listRef.current.scrollToRow({ align: 'end', index: totalRowCount - 1 });
      setShowNewMessageIndicator(false);
      setIsAtBottom(true);
    }
  };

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

  // Memoize rowProps to prevent unnecessary re-renders
  // Only recreate when the actual data changes
  const rowProps: MessageRowCustomProps = {
    notes,
    showBeginning,
    isLoading,
    currentUserId,
    userName,
    partnerName,
    replyPartnerName: replyPartnerName ?? partnerName,
    onRetry,
    onRequestRemove,
    enteringKeys: entrance.keys,
  };

  return (
    <div className="relative flex-1 overflow-hidden" data-testid="virtualized-list">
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

      {/* Story 2.4 - Task 1.2: Virtualized List */}
      <List
        listRef={listRef}
        rowCount={totalRowCount}
        rowHeight={getRowHeight}
        onRowsRendered={onRowsRendered}
        onResize={keepEndInView}
        defaultHeight={600}
        // Opens at the newest note: an offset past the end is clamped to it.
        // react-window sizes the thread from the rows it has measured, and
        // works out the rows for this offset before its first paint, so every
        // row is measured and the clamp lands on the real end. The one-off
        // scrollToRow this replaces ran a frame later, against the estimate
        // from the top rows alone and the 600px guess at the list's height,
        // and opened the thread a note or two short of the bottom.
        defaultScrollOffset={Number.MAX_SAFE_INTEGER}
        rowComponent={MessageRow}
        rowKey={rowKey}
        rowProps={rowProps}
      >
        <div
          aria-hidden="true"
          data-testid="thread-height"
          style={{
            position: 'absolute',
            top: 0,
            width: 1,
            height: threadHeight,
            visibility: 'hidden',
          }}
        />
      </List>
    </div>
  );
}
