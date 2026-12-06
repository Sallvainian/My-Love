/**
 * LoveNotes Component
 *
 * Main page container for the Love Notes chat feature.
 * Composes the partner row, MessageList and MessageInput into a full chat view.
 *
 * Features:
 * - Full-screen chat layout
 * - Partner row (avatar, name, feed status) under a visually hidden h1
 * - Scrollable message list
 * - Message input with send functionality
 * - Safe area handling for mobile
 * - Error state display with retry
 *
 * Story 2.1: AC-2.1.1 (message display), AC-2.1.3 (message list)
 * Story 2.2: AC-2.2.1 (message input), AC-2.2.2 (send functionality)
 * Epic 18, story 1: the edit of a note's words (press and hold, the Edit
 * menu, one edit field at a time)
 * Epic 18, story 3: where the field's widening and the bubble's narrowing
 * start, kept here so a row that remounts before they start still plays them
 * DW-724: the open field's typed words, saving flag and error, kept above the
 * rows (`NoteEditDraftProvider`) for the same reason
 * DW-725: the Edit menu follows the held bubble while it is open
 */

import { motion } from 'motion/react';
import { CircleAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { authService } from '../../api/authService';
import { getOwnDisplayName, getPartnerDisplayName } from '../../api/supabaseClient';
import { useLoveNotes } from '../../hooks/useLoveNotes';
import { useLoveNotesReadMarker } from '../../hooks/useLoveNotesReadMarker';
import type { LoveNote } from '../../types/models';
import { useAppStore } from '../../stores/useAppStore';
import type { WidthStart } from './bubbleMotion';
import { editWindowOpen } from './editWindow';
import { MessageInput } from './MessageInput';
import { MessageList } from './MessageList';
import { NoteEditDraftProvider } from './NoteEditDraftProvider';
import { NoteEditMenu } from './NoteEditMenu';
import { NoteRemoveConfirmation } from './NoteRemoveConfirmation';

/** The partner's name until the server gives one. */
const DEFAULT_PARTNER_NAME = 'Partner';

/**
 * LoveNotes - Full chat page component
 *
 * Assembles the Love Notes UI: partner row, message list and message input,
 * on the style-kit tokens from index.css (no dark-mode variants; the kit
 * variables switch with the OS theme).
 */
export function LoveNotes(): ReactElement {
  // Where the thread was when a reply's question box was tapped, if this mount
  // is the Back from it. Taken once: read at mount, cleared right after, so a
  // later mount (or a second run of this effect under StrictMode) opens at the
  // newest note.
  const keptThreadPlace = useAppStore((state) => state.noteThreadPlace);
  const [restoreFrom] = useState(keptThreadPlace);
  const dropNoteThreadPlace = useAppStore((state) => state.dropNoteThreadPlace);
  useEffect(() => {
    dropNoteThreadPlace();
  }, [dropNoteThreadPlace]);

  const {
    notes,
    isLoading,
    error,
    hasMore,
    olderSaved,
    fetchOlderNotes,
    clearError,
    retryFailedMessage,
    removeFailedMessage,
    realtimeStatus,
  } = useLoveNotes(true, restoreFrom !== null);

  /**
   * What to announce about the live feed, if anything.
   *
   * Only the two states worth interrupting the chat for get an announced
   * notice. `connected` shows a quiet "Connected" line in the partner row that
   * is not a live region, and `connecting`/`idle` show nothing: a working feed
   * should not narrate itself, and an announcement that always fires is the
   * one nobody listens to on the day it matters.
   *
   * `disconnected` means the subscription gave up after five failed re-joins
   * and waits for the network to come back or the sign-in to renew, so the
   * wording says what is true of the feed rather than promising a recovery on
   * a schedule. Reopening the screen also starts a new subscription.
   */
  const realtimeNotice =
    realtimeStatus === 'reconnecting'
      ? 'Reconnecting…'
      : realtimeStatus === 'disconnected'
        ? 'Not receiving new notes'
        : null;

  // userId and the removal action from the store
  const currentUserId = useAppStore((state) => state.userId) ?? '';
  const removeNote = useAppStore((state) => state.removeNote);

  // Story 3.8: while this screen is in front, keep the server's read marker
  // (and so the push badge) current. Renders nothing.
  useLoveNotesReadMarker(notes, currentUserId);

  // The confirmation lives here rather than inside a message row: rows sit in
  // MessageList's overflow-hidden virtualized container and Motion puts a
  // transform on the message wrapper, either of which would trap a
  // fixed-position dialog inside the row.
  const [notePendingRemoval, setNotePendingRemoval] = useState<LoveNote | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  // Stable identity: useFocusTrap depends on the dialog's onEscape, so an inline
  // arrow here re-armed the trap and pulled focus back to Cancel on every render
  // of this screen -- one arriving realtime note was enough.
  const closeRemovalDialog = useCallback(() => setNotePendingRemoval(null), []);

  // The edit of a note's words: the menu a press and hold opens, and the one
  // note whose bubble is the edit field. Here for the same reason as the
  // removal dialog: the menu is a fixed overlay a row would trap.
  const [editMenu, setEditMenu] = useState<{
    noteId: string;
    rect: DOMRect;
    words: string;
    /** The held bubble, which the menu follows while it is open */
    anchor?: HTMLElement;
  } | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  // Where the open field widens from (the held bubble's width), and where the
  // bubble narrows from once the field closes (the field's width then). Each
  // is cleared once its animation has started (`widened`), so a row drawn
  // again later shows at its width at once; until then a row that remounts
  // still plays it. Here, not in the row, for that reason.
  const [editFrom, setEditFrom] = useState<WidthStart | null>(null);
  const [shrinkFrom, setShrinkFrom] = useState<WidthStart | null>(null);
  // Read inside the hold's callback, which stays the same across renders so
  // that every row's memo holds
  const editingNoteIdRef = useRef(editingNoteId);
  useEffect(() => {
    editingNoteIdRef.current = editingNoteId;
  }, [editingNoteId]);
  // Answers whether the menu opened, so a hold that offered nothing keeps the
  // browser's own click and context menu (`usePressAndHold`)
  const requestEdit = useCallback((note: LoveNote, rect: DOMRect, anchor?: HTMLElement) => {
    // One field at a time: while one is open, a hold offers nothing
    if (editingNoteIdRef.current !== null) return false;
    // Its 15 minutes, at the hold
    if (!editWindowOpen(note.created_at, Date.now())) return false;
    setEditMenu({ noteId: note.id, rect, words: note.content, anchor });
    return true;
  }, []);
  const closeEditMenu = useCallback(() => setEditMenu(null), []);
  const chooseEdit = useCallback(() => {
    if (editMenu) {
      setEditingNoteId(editMenu.noteId);
      setEditFrom({ noteId: editMenu.noteId, width: editMenu.rect.width });
      setShrinkFrom(null);
    }
    setEditMenu(null);
  }, [editMenu]);
  // Closes the field of `noteId` only while it is the open one: a save that
  // answers after its note left the thread and another field opened must not
  // close that field and drop its words
  const closeEdit = useCallback((noteId: string, fromWidth?: number) => {
    if (editingNoteIdRef.current !== noteId) return;
    setEditingNoteId(null);
    setEditFrom(null);
    setShrinkFrom(fromWidth !== undefined ? { noteId, width: fromWidth } : null);
  }, []);
  const widened = useCallback((noteId: string) => {
    setEditFrom((start) => (start?.noteId === noteId ? null : start));
    setShrinkFrom((start) => (start?.noteId === noteId ? null : start));
  }, []);
  // A note that left the thread (removed with its trash button, or a refresh
  // that no longer holds it) takes its open field and menu with it, or every
  // later hold would offer nothing
  if (editingNoteId !== null && !notes.some((note) => note.id === editingNoteId)) {
    setEditingNoteId(null);
  }
  if (editMenu !== null && !notes.some((note) => note.id === editMenu.noteId)) {
    setEditMenu(null);
  }
  if (editFrom !== null && !notes.some((note) => note.id === editFrom.noteId)) {
    setEditFrom(null);
  }
  if (shrinkFrom !== null && !notes.some((note) => note.id === shrinkFrom.noteId)) {
    setShrinkFrom(null);
  }

  // A failed note has no server row -- removeNote refuses its tempId -- so the
  // same confirmation deletes it from this device instead, queue row and all.
  const pendingTempId = notePendingRemoval?.tempId;
  const confirmRemoval = useCallback(
    async (noteId: string) => {
      if (pendingTempId) {
        removeFailedMessage(pendingTempId);
        return;
      }
      await removeNote(noteId);
    },
    [pendingTempId, removeFailedMessage, removeNote]
  );
  // The names read from the server on mount; until they answer (and offline,
  // where they never do) the names the store already holds from the saved
  // profile and partner copies show, so the first frame carries the real names
  // rather than "You" and "Partner".
  const [fetchedUserName, setUserName] = useState<string | null>(null);
  const [fetchedPartnerName, setPartnerName] = useState<string | null>(null);
  const savedOwnName = useAppStore((state) => state.ownProfile?.displayName?.trim());
  const userEmail = useAppStore((state) => state.userEmail);
  const savedPartnerName = useAppStore((state) => state.partner?.displayName?.trim());
  const userName = fetchedUserName ?? (savedOwnName || userEmail?.split('@')[0] || 'You');
  const partnerName = fetchedPartnerName ?? (savedPartnerName || DEFAULT_PARTNER_NAME);

  // The saved own name as the store holds it now, for the lookup below to read
  // once its reads answer
  const savedOwnNameRef = useRef(savedOwnName);
  useEffect(() => {
    savedOwnNameRef.current = savedOwnName;
  }, [savedOwnName]);

  // Fetch display names on mount
  useEffect(() => {
    const fetchUserInfo = async () => {
      try {
        // Own name from the profile row, the same place the partner's comes
        // from. It used to be read off auth user_metadata, which the setup
        // modal wrote — but `sync_user_profile()` copied that metadata over
        // `public.users.display_name` on every auth update, so the two could
        // disagree and the chat showed whichever one the caller happened to
        // ask. 20260912030000 made the profile row the single home.
        const [ownDisplayName, user] = await Promise.all([
          getOwnDisplayName(),
          authService.getUser(),
        ]);
        if (ownDisplayName) {
          setUserName(ownDisplayName);
        } else if (user?.email && !savedOwnNameRef.current) {
          // Fallback to email prefix, for a profile still carrying only the
          // trigger's seed. A failed read answers null too, so a saved name,
          // as the store holds it now (it can land after mount), is kept
          // rather than replaced by the prefix.
          setUserName(user.email.split('@')[0]);
        }

        // Fetch partner's display name from database (not local config)
        const partnerDisplayName = await getPartnerDisplayName();
        if (partnerDisplayName) {
          setPartnerName(partnerDisplayName);
        }
      } catch (err) {
        console.error('[LoveNotes] Failed to fetch user info:', err);
      }
    };

    fetchUserInfo();
  }, []);

  // A partner linked while this chat is open: the mount read above answered
  // no partner, so the row would say "Partner" until a remount.
  const storePartnerId = useAppStore((state) => state.partner?.id ?? null);
  const seenStorePartnerRef = useRef(storePartnerId);
  useEffect(() => {
    if (seenStorePartnerRef.current === storePartnerId) return;
    seenStorePartnerRef.current = storePartnerId;
    if (!storePartnerId) return;
    let current = true;
    void getPartnerDisplayName()
      .then((name) => {
        if (current && name) setPartnerName(name);
      })
      .catch((err: unknown) => {
        console.error('[LoveNotes] Failed to fetch the partner name:', err);
      });
    return () => {
      current = false;
    };
  }, [storePartnerId]);

  // The name on the reply bar and the question boxes: the row's name, which
  // already falls back to the store's saved name before (or without) the server.
  const replyPartnerName = partnerName;

  // The avatar's initial: the partner's name, or "P" while it is unknown
  // (getPartnerDisplayName answered null, or has not answered yet). The first
  // code point, not UTF-16 unit, so a name opening with an emoji is not split.
  const partnerInitial = Array.from(partnerName.trim())[0]?.toUpperCase() || 'P';

  return (
    // Fills <main>, which App pins between the top bar and the dock for this
    // view, so the page itself has nothing to scroll.
    <div className="flex min-h-0 flex-1 flex-col bg-page" data-testid="love-notes-view">
      {/* The app top bar already names the app; the view title stays for
          assistive tech and the heading outline, but is not drawn. */}
      <h1 className="sr-only">Love Notes</h1>

      {/* Partner row: who this conversation is with, and the feed status. */}
      <div className="flex shrink-0 items-center gap-3 px-5 pt-3 pb-3" data-testid="notes-partner-row">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-partner text-base font-semibold text-card"
          aria-hidden="true"
          data-testid="notes-partner-avatar"
        >
          {partnerInitial}
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-base font-semibold text-ink" data-testid="notes-partner-name">
            {partnerName}
          </p>
          {realtimeStatus === 'connected' && (
            // The feed status, not partner presence -- there is no presence
            // feature, so this must never read "Online". Not a live region: a
            // healthy feed should not announce itself.
            <p
              className="flex items-center gap-1.5 text-[13px] text-muted"
              data-testid="notes-partner-connected"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-good"
                aria-hidden="true"
                data-testid="realtime-connection-status-dot"
              />
              Connected
            </p>
          )}
          {realtimeStatus !== 'connected' && !realtimeNotice && (
            // The feed line's space, kept while it shows nothing (connecting,
            // idle), so the line appearing moves nothing below it
            <p
              className="invisible flex items-center gap-1.5 text-[13px] before:content-['\00a0']"
              aria-hidden="true"
              data-testid="notes-partner-line-space"
            >
              <span className="h-2 w-2 shrink-0 rounded-full" />
            </p>
          )}
          {realtimeNotice && (
            // `role="status"` with a polite live region: this appears without
            // the person having done anything, so it has to be announced rather
            // than only seen. The error banner below is `role="alert"` instead.
            <p
              // Suffixed, not bare. `PartnerMoodView.tsx:548` already uses
              // `realtime-connection-status` for a different feed with a
              // different vocabulary; the two are never on screen together
              // today, but a spec written against the bare id would read as
              // feed-agnostic and bind to whichever view happened to be
              // mounted.
              data-testid="realtime-connection-status-notes"
              role="status"
              aria-live="polite"
              className={`flex items-center gap-1.5 text-[13px] ${
                realtimeStatus === 'disconnected' ? 'text-danger' : 'text-muted'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  realtimeStatus === 'disconnected' ? 'bg-danger' : 'bg-muted'
                }`}
                aria-hidden="true"
                data-testid="realtime-connection-status-dot"
              />
              {realtimeNotice}
            </p>
          )}
        </div>
      </div>
      <div className="h-px shrink-0 bg-line" />

      {/* Error banner */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-4 mt-3 flex shrink-0 items-center gap-3 rounded-[14px] bg-dtint p-3"
        >
          <CircleAlert className="h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <p
            className="flex-1 text-sm text-danger"
            role="alert"
            data-testid="notes-error-banner"
          >
            {error}
          </p>
          <button onClick={clearError} className="text-sm font-semibold text-danger hover:underline">
            Dismiss
          </button>
        </motion.div>
      )}

      {/*
        The thread wrapper, and the focus destination for a removal that unmounts
        the control that requested it. It lives here rather than inside
        MessageList because MessageList has three roots -- the virtualized list,
        the empty state and the initial spinner -- and removing your last visible
        note swaps one for another in the same commit that closes the dialog. A
        destination inside MessageList is therefore gone exactly when it is
        needed. This element outlives all three.

        tabIndex -1 makes it a programmatic focus target without adding a tab
        stop. The outline is left to the browser: this is only ever focused by
        script, immediately after a keyboard-driven confirmation, so a keyboard
        user needs to see where they landed.
      */}
      <div ref={threadRef} tabIndex={-1} className="flex min-h-0 flex-1 flex-col">
        <NoteEditDraftProvider noteId={editingNoteId}>
          <MessageList
            notes={notes}
            currentUserId={currentUserId}
            partnerName={partnerName}
            replyPartnerName={replyPartnerName}
            userName={userName}
            isLoading={isLoading}
            onLoadMore={fetchOlderNotes}
            hasMore={hasMore}
            olderSaved={olderSaved}
            onRetry={retryFailedMessage}
            onRequestRemove={setNotePendingRemoval}
            restoreFrom={restoreFrom}
            editingNoteId={editingNoteId}
            onRequestEdit={requestEdit}
            onCloseEdit={closeEdit}
            editFrom={editFrom}
            shrinkFrom={shrinkFrom}
            onWidened={widened}
          />
        </NoteEditDraftProvider>
      </div>

      {/* Message input - Story 2.2. Carries the reply bar, so the bar is part of
          the composer the update toast clears. */}
      <MessageInput replyPartnerName={replyPartnerName} />

      {editMenu && (
        <NoteEditMenu
          rect={editMenu.rect}
          anchor={editMenu.anchor}
          words={editMenu.words}
          onEdit={chooseEdit}
          onClose={closeEditMenu}
        />
      )}

      {notePendingRemoval && (
        <NoteRemoveConfirmation
          note={notePendingRemoval}
          onClose={closeRemovalDialog}
          onConfirmRemove={confirmRemoval}
          fallbackFocusRef={threadRef}
        />
      )}
    </div>
  );
}
