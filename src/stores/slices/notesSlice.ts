/**
 * Notes Slice
 *
 * Manages all Love Notes state and actions including:
 * - Notes array (chat messages)
 * - Loading and error states
 * - Pagination support (hasMore)
 *
 * Cross-slice dependencies:
 * - authSlice: every async action captures `userId` + `authSessionVersion`
 *   before its first await and re-checks the pair before every post-await
 *   write. `userId` alone cannot tell a same-account re-sign-in from an
 *   uninterrupted session; `clearAuth` bumps the version on every sign-out.
 *
 * Persistence:
 * - Supabase holds the truth. The device keeps one per-account local copy,
 *   kind `love-notes` (`services/localCopy.ts`): the confirmed server rows the
 *   thread last showed, saved as plain data and read back through a shape
 *   guard; a copy that fails the guard is ignored whole. Pending, failed and
 *   optimistic notes, `imageBlob` and blob `imagePreviewUrl` never go in it.
 * - `fetchNotes` applies the saved copy first — before the partner lookup, and
 *   only into an empty list, until this session has a server answer or a
 *   confirmed change — then replaces state and copy with the server's list. A
 *   confirmed note that reached the thread after the read was sent (a send
 *   confirmed, the partner's broadcast) and that the answer does not hold
 *   stays: the answer was written before the note existed (`readsOut`). A
 *   queued note the drain confirmed meanwhile, before the thread showed it,
 *   is added from its confirmed row for the same reason. A failed read
 *   changes nothing; an empty answer is saved as `[]`. A failed read (in
 *   `fetchNotes` or `fetchOlderNotes`) leaves `notesError` null
 *   whenever any notes are on screen — from the copy or from an earlier
 *   server answer — so no banner covers the thread; an empty thread, an
 *   unlinked account or a signed-out call still shows the error. A load that
 *   starts known offline leaves a banner already showing in place, except a
 *   stale load error.
 * - `showSavedNotes` applies the saved copy and the queued notes alone, with
 *   the same rules; the app's start-up (`initializeApp`) awaits it, so the
 *   thread is in the store before the start-up screen ends and Love Notes opens
 *   on its saved and unsent notes.
 * - Applying the copy puts only its newest page (`NOTES_CONFIG.PAGE_SIZE`
 *   notes) in the thread. The older saved notes wait outside it, for this
 *   session only (`savedOlder`, mirrored for the list as `notesOlderSaved`),
 *   and join it a page at a time when the list asks for older notes, online
 *   or offline, with no server read (`joinSavedPage`). A server page that
 *   joins onto the thread keeps them waiting; one that does not (a short page,
 *   a full page overlapping nothing, the mount fetch without `keepOlder`)
 *   drops them, as it drops the thread's older pages.
 * - `fetchNotes` is also the kind's refresher, so the thread refreshes on
 *   signed-in start and on reconnect, not only when the Notes screen mounts.
 *   The refresher keeps the older pages its page joins onto; the mount
 *   fetch replaces the thread with the newest page.
 * - Every confirmed change to the thread — an accepted Realtime note, a
 *   confirmed send or resend, a confirmed removal, an accepted edit, an older
 *   page — rewrites the copy from the whole confirmed list, with the saved
 *   older notes still waiting below it, so the copy keeps every confirmed note.
 *
 * Editing:
 * - `editNote` changes the words of a confirmed note the account sent, only
 *   through the `edit_love_note` RPC and only once it answers (server first;
 *   the server decides the sender and the 15 minutes from `created_at`). The
 *   note keeps its id, `created_at` and place and gains `edited_at`, which the
 *   copy keeps. Known offline it is refused before any request and never
 *   queued; the server's too-late refusal (`LN001`) goes to `notesError`.
 *   Once accepted it is broadcast to the note's receiver as `note_edited`
 *   (`{ edit: { id, content, edited_at } }`) on their `love-notes:<id>`
 *   topic, best effort and never holding the save; no push, no bell poke.
 * - `applyPartnerEdit` takes the partner's broadcast edit: it changes only the
 *   words and `edited_at` of a confirmed note the thread shows whose stored
 *   sender is the partner and receiver the signed-in user, only for a later
 *   `edited_at`, and rewrites the copy. An edit of a note the thread does not
 *   show is handed to every `fetchNotes` and `fetchOlderNotes` read that is
 *   out (`editsOut`), so a read answered with the row as it was before the
 *   edit shows it edited, and applied by the same rule to a saved older note
 *   waiting to join the thread (`savedOlder`), which the copy then keeps;
 *   otherwise it is dropped (its page brings it edited). A thread read sent
 *   before an edit never moves the note's `edited_at` back: a row
 *   older than the note on screen (null or an earlier `edited_at`) keeps the
 *   screen's words (DW-723); a read sent after it has the last word.
 *
 * Sending:
 * - Every text-only note goes into the per-account send queue
 *   (`services/noteQueue.ts`) before it is sent, online or offline, and shows
 *   at once as a `queued` note. `drainQueuedNotes` sends the queue in order,
 *   one note at a time, under `withSyncLock(NOTE_QUEUE_LOCK)`, reusing each
 *   note's `tempId` as `idempotency_key`. It runs after each enqueue, and from
 *   `App.tsx` on start, on the `online` event and on the 5-minute interval.
 *   A pass that stops on a transient failure while online is retried after
 *   5 s, 10 s, 20 s, 40 s, then every 60 s, one timer at a time, until a pass
 *   completes; a change of account or session cancels the timer.
 *   A drain that finds the lock held waits for its holder, then passes again.
 *   After each pass, a queued note on screen whose row has left the queue
 *   (another tab of the account sent it) is confirmed from its stored row, and
 *   one whose row another tab marked rejected is shown failed, with Retry.
 * - Each queued note is sent with its row's `createdAt` as `written_at`, so a
 *   note delivered late still shows when it was written. `created_at` stays
 *   the server's delivery time and alone orders and pages the thread.
 * - The recipient is fixed at enqueue: the loaded `partner`, else a
 *   `lookupPartnerId()` that must answer `linked`. A queued note is never sent
 *   after a fresh partner lookup.
 * - A server rejection (a SQLSTATE code) marks the queued note failed and the
 *   drain moves on; any other failure leaves it pending and ends the run.
 *   Retry clears the mark and drains; removing a failed note deletes its row.
 * - `fetchNotes` shows the account's queued notes before its server read, so
 *   they survive a reload offline. They never go in the local copy.
 * - A note with a picture keeps the direct send path and needs a connection;
 *   offline it is refused before anything is shown or uploaded. A confirmed
 *   send or resend of any note is broadcast to the partner.
 * - A send that fails before its note is in the thread (nobody signed in, no
 *   partner, a partner lookup that failed, a picture the check refuses) puts
 *   the reason in `notesError` and rejects with `NoteRefusedError`, so the
 *   composer keeps the words and picture. A picture still over the upload
 *   function's size limit after the shrink (a failed shrink keeps the
 *   original) is refused the same way, and its note leaves the thread. A
 *   picture send and a picture retry read the partner with `lookupPartnerId`,
 *   as a text send does: only a conclusive `unlinked` answer says "Partner
 *   not configured".
 * - The 10-per-minute limit applies to online sends and resends only. The
 *   offline refusals come before it, and a note queued offline is neither
 *   checked nor counted. `retryFailedMessage` never throws; its errors show
 *   as `notesError`.
 * - `notesError` only ever holds a sentence written for a person: one of the
 *   named sentences below, or a picture check's own message. A thread load, a
 *   send and a Retry choose it through `bannerSentence`; an error's own text
 *   (the browser's, the sign-in library's, the database's) goes to the
 *   console log only.
 * - A banner a send or a Retry raised goes when a note whose Send or Retry was
 *   tapped after it went up is confirmed sent (a queued text note, a picture
 *   note or a Retry). A note already on its way when the banner went up leaves
 *   it: the reason is for a later note, still in the box or showing Retry. An
 *   offline refusal is the exception: any note confirmed sent takes it down,
 *   since a note that reached the server shows the device is online again. A
 *   banner a thread load raised stays: a note that sends does not say the
 *   thread loaded. In one pass of the queue, a note the database refused keeps
 *   its banner while the notes after it send.
 * - Note images are cached separately, per account and storage path, by
 *   `LoveNoteMessage` through `services/imageCache.ts`, and held loaded in
 *   memory by `services/heldImages.ts`. A note's saved picture is held before
 *   the note enters the thread (`applySavedNotes`, a server page, an older
 *   page, a saved older page), so its row draws the picture at its final size
 *   in its first frame. Start-up holds only the newest page's pictures, so its
 *   wait does not grow with the saved thread; a saved older page's pictures
 *   are held as that page joins.
 *   A confirmed `removeNote` deletes that note's cached image and releases the
 *   held one, and no page holds it again (`holdPicturesOf`); sign-out releases
 *   them all (`discardAccountState`).
 * - A reply to a daily question: the reveal on Daily starts a draft
 *   (`noteReplyDraft`, `startNoteReply`) that Love Notes shows as a bar above
 *   the composer until a note is sent (text or picture), X stops it, or the
 *   account signs out. It is not persisted. The note sent with it stores only
 *   the day's id (`couple_day_id`, AD-14); the queue row also keeps the day's
 *   content (`replyDay`) so the box shows while the note waits. A note naming a
 *   day shows a question box read through `get_daily_day_by_id` (AD-16), from
 *   the reader's side, kept in the `love-notes` copy for offline. A day the
 *   server no longer gives the reader makes the note an ordinary one; a failed
 *   read leaves it unresolved until the next successful load. A note with a
 *   picture takes the day too (it needs a connection, so it is never queued):
 *   the failed note keeps `couple_day_id` and `replyDay` for Retry.
 * - The composer's half-written note (`noteComposerText`, `noteComposerImage`,
 *   `noteComposerSending`) lives here, not in `MessageInput`, so it outlives
 *   the Love Notes view: a reply's question box opens Daily or Past questions
 *   and Back finds the note as left. In memory only; a reload drops it.
 * - The thread's place (`noteThreadPlace`) is the list's own scroll offset and
 *   measured rows (TanStack Virtual's `scrollOffset` and `takeSnapshot`), kept
 *   when a reply's question box is tapped, with the tapped note's id and the
 *   list's width at the tap. Love Notes takes it on its next mount: at the same
 *   width the list hands them back as its `initialOffset` and
 *   `initialMeasurementsCache`, and at another width (rows rewrap) it opens
 *   with the tapped note at the top, so Back from Daily or Past questions finds
 *   the tapped reply in view (`MessageList`). An older
 *   page asked for before the tap never lands (`fetchOlderNotes`), so the
 *   thread Back restores is the one the place was taken over; the restored
 *   list asks for that page again near the top. A view the person picks
 *   (`setView` without `skipHistory`) and sign-out drop it. In memory only; a
 *   reload opens at the newest notes.
 * - NOT persisted to localStorage. Sign-out deletes the outgoing account's
 *   copies and cached images, and `signedOutState()` resets the state. Its
 *   queued notes stay, and send when that account signs back in.
 */

import type { VirtualItem } from '@tanstack/react-virtual';
import {
  CONNECTION_FAILED_MESSAGE,
  isPostgrestError,
  isTransportFailure,
} from '../../api/errorHandlers';
import { sendEphemeralBroadcast } from '../../api/ephemeralBroadcast';
import { moodSyncService } from '../../api/moodSyncService';
import { lookupPartnerId, supabase } from '../../api/supabaseClient';
import type { PartnerLookup } from '../../api/supabaseClient';
import { LOVE_NOTE_EDITED_EVENT } from '../../api/validation/broadcastSchemas';
import { fetchDailyDayById } from '../../api/dailyQuestionApi';
import { IMAGE_UPLOAD_LIMITS, NOTES_CONFIG } from '../../config/images';
import {
  AccountDataError,
  offlineMessage,
  requestTimeout,
} from '../../services/accountDataError';
import { holdSavedImages, releaseImages, unheldImagePaths } from '../../services/heldImages';
import { deleteCachedImages } from '../../services/imageCache';
import { imageCompressionService } from '../../services/imageCompressionService';
import { readLocalCopy, registerLocalCopy, writeLocalCopy } from '../../services/localCopy';
import { deleteLoveNoteImage, uploadCompressedBlob } from '../../services/loveNoteImageService';
import {
  enqueueNote,
  listQueuedNotes,
  removeQueuedNote,
  setQueuedNoteFailed,
  type QueuedNote,
} from '../../services/noteQueue';
import { replyDayFromDraft, replyDayFromSnapshot } from '../../services/noteReply';
import { NOTE_QUEUE_LOCK, waitForSyncLock, withSyncLock } from '../../services/syncLock';
import type { LoveNote, NoteReplyDay, NoteReplyDraft } from '../../types/models';
import { logger } from '../../utils/logger';
import type { AppStateCreator } from '../types';

/** The session a composer send began in; `endNoteComposerSend` checks it still holds. */
export interface NoteComposerSendToken {
  userId: string | null;
  authSessionVersion: number;
}

/** An accepted edit of a note: its id, new words and the server's time of the edit. */
export interface NoteEdit {
  id: string;
  content: string;
  edited_at: string;
}

/**
 * Where the thread was when a reply's question box was tapped: the list's
 * scroll offset (TanStack Virtual's `scrollOffset`) and its measured rows
 * (`takeSnapshot`), the tapped note's id, and the list's width at the tap (its
 * wrapper's `clientWidth`), which tells the Back whether rows have rewrapped.
 */
export interface NoteThreadPlace {
  offset: number;
  measurements: VirtualItem[];
  noteId: string;
  width: number;
}

export interface NotesSlice {
  // State
  notes: LoveNote[];
  notesIsLoading: boolean;
  notesError: string | null;
  notesHasMore: boolean;
  sentMessageTimestamps: number[]; // For rate limiting
  /** Note ids whose removal has been applied locally but not yet committed */
  notesPendingRemoval: string[];
  /** The daily-question day the next note, text or picture, replies to; null shows no reply bar. Never persisted. */
  noteReplyDraft: NoteReplyDraft | null;
  /** The composer's half-written text; outlives the Love Notes view. Never persisted. */
  noteComposerText: string;
  /** The composer's attached picture; outlives the Love Notes view. Never persisted. */
  noteComposerImage: File | null;
  /** True while the composer's send is in flight, so a remounted composer cannot send twice. */
  noteComposerSending: boolean;
  /** The thread's place, kept when a reply's box is tapped; null opens at the newest note. Never persisted. */
  noteThreadPlace: NoteThreadPlace | null;
  /**
   * True while saved notes older than the thread's oldest note wait on the
   * device to join it (start-up shows only the copy's newest page), so the list
   * asks for them even offline. Never persisted.
   */
  notesOlderSaved: boolean;

  // Actions
  /** Start replying to a day: the bar shows above the composer until a note (text or picture) is sent, X, or sign-out. */
  startNoteReply: (draft: NoteReplyDraft) => void;
  /** Stop replying (the bar's X): the next note is an ordinary one. */
  stopNoteReply: () => void;
  setNoteComposerText: (text: string) => void;
  setNoteComposerImage: (image: File | null) => void;
  setNoteComposerSending: (sending: boolean) => void;
  /** Empty the composer: text '' and no picture. */
  clearNoteComposer: () => void;
  /**
   * Keep the thread's place (the list's scroll offset and measured rows, the
   * tapped note, the list's width) for the Back that returns to Love Notes.
   */
  keepNoteThreadPlace: (place: NoteThreadPlace) => void;
  /** Forget the kept place: Love Notes takes it at mount, a picked view and sign-out drop it. */
  dropNoteThreadPlace: () => void;
  /**
   * Mark the composer's send as started. Returns the session it began in, or
   * null (and changes nothing) when a send is already in flight, which is how a
   * remounted composer is kept from sending the kept note twice.
   */
  beginNoteComposerSend: () => NoteComposerSendToken | null;
  /**
   * Mark the composer's send as settled: `sent` also empties it. Writes nothing
   * and returns false when the session changed since `beginNoteComposerSend`
   * (sign-out, or another account), so the new session's draft is never touched.
   */
  endNoteComposerSend: (token: NoteComposerSendToken, sent: boolean) => boolean;
  /**
   * Put the signed-in account's saved thread in the store, if the thread is
   * empty and this session has no server answer yet, then its queued (unsent)
   * notes, as `fetchNotes` does before the server answers. Local reads only, no
   * network; the app's start-up awaits it, so Love Notes opens on its saved
   * and unsent notes. Never throws.
   */
  showSavedNotes: () => Promise<void>;
  fetchNotes: (limit?: number, options?: { keepOlder?: boolean }) => Promise<void>;
  fetchOlderNotes: (limit?: number) => Promise<void>;
  addNote: (note: LoveNote) => void;
  setNotes: (notes: LoveNote[]) => void;
  setNotesError: (error: string | null) => void;
  clearNotesError: () => void;
  checkRateLimit: () => { recentTimestamps: number[]; now: number };
  sendNote: (content: string, imageFile?: File) => Promise<void>;
  retryFailedMessage: (tempId: string) => Promise<void>;
  removeNote: (noteId: string) => Promise<void>;
  /**
   * Edit the words of a confirmed note the signed-in account sent, through
   * `edit_love_note`, server first. Resolves once the thread and the copy hold
   * the new words; rejects with `NotesEditError` otherwise (see its `kind`).
   */
  editNote: (noteId: string, content: string) => Promise<void>;
  /**
   * Apply the partner's live edit (`note_edited`): the words and `edited_at`
   * of a confirmed note the thread shows, sent by `partnerId` (the channel's
   * snapshot) to the signed-in user, when `edited_at` is later than the
   * note's; then rewrite the copy. Returns whether the thread changed. An
   * edit of a note not shown is handed to the thread reads that are out and
   * applied to a saved older note waiting to join the thread, whose copy is
   * rewritten; the thread does not change. Never throws, never alerts.
   */
  applyPartnerEdit: (edit: NoteEdit, partnerId: string) => boolean;
  cleanupPreviewUrls: () => void;
  /** Throws unless the note is still failed and no Retry is in flight. */
  removeFailedMessage: (tempId: string) => void;
  /** Send the signed-in account's queued notes, oldest first. Never throws. */
  drainQueuedNotes: () => Promise<void>;
}

const { PAGE_SIZE: NOTES_PAGE_SIZE, RATE_LIMIT_MAX_MESSAGES, RATE_LIMIT_WINDOW_MS } = NOTES_CONFIG;

/** The error an unlinked account sees; a conclusive answer, not a failed read. */
export const PARTNER_NOT_CONFIGURED = 'Partner not configured';

/** The refusal for a note with a picture while the device is offline. */
export const IMAGE_NOTE_NEEDS_CONNECTION = offlineMessage('Notes with a picture', 'send');

/** The refusal for a thread load while the device is offline. */
const NOTES_LOAD_NEEDS_CONNECTION = offlineMessage('Love notes', 'load');

/** The refusal for a text note that has no loaded partner while offline. */
const NOTES_SEND_NEEDS_CONNECTION = offlineMessage('Love notes', 'send');

/**
 * The banner for a note the database refused. Every refusal the app can meet
 * here (the text rule, a partner account that no longer exists, a refused
 * permission) gets this one plain sentence rather than the shared
 * `handleSupabaseError` wording, which names database internals.
 */
export const NOTE_REFUSED_MESSAGE = "Something went wrong and this note couldn't be sent.";

/**
 * The banner for a note whose picture is over the size the upload function
 * stores. Only an original kept because the shrink failed can be that large.
 */
const NOTE_PICTURE_TOO_LARGE = 'This picture is too large to send. Choose a smaller one.';

/** The refusal for removing a note while the device is offline. */
const NOTES_REMOVE_NEEDS_CONNECTION = offlineMessage('Love notes', 'remove');

/**
 * The banner for a send or a Retry that failed for a reason with no sentence
 * of its own. Not `NOTE_REFUSED_MESSAGE`: that one says the database refused
 * the note for good.
 */
const NOTE_SEND_FAILED_MESSAGE = "Couldn't send your note. Try again.";

/** The same for a thread load: opening Love Notes, or loading older notes. */
const NOTES_LOAD_FAILED_MESSAGE = "Couldn't load your notes. Try again.";

/**
 * The banner for a send or a Retry while the store holds no signed-in account.
 * Never for a request the server could not be reached for, or one it answered
 * with an expired token: neither says the sign-in has ended.
 */
const SIGNED_OUT_SEND_MESSAGE = 'Your sign-in has ended. Sign in again to send notes.';

/** The same for a thread load. */
const SIGNED_OUT_LOAD_MESSAGE = 'Your sign-in has ended. Sign in again to see your notes.';

/** The banner for a Retry over the limit of notes a minute. */
const NOTE_RATE_LIMIT_MESSAGE = "You're sending notes too quickly. Wait a minute and try again.";

/** A Retry or a removal names a note the thread no longer holds. */
const NOTE_NOT_LOADED_MESSAGE = 'That message is no longer loaded';

/** The refusal for an edit saved while the device is offline: the field stays open. */
export const NOTE_EDIT_NEEDS_CONNECTION = offlineMessage('Edits', 'save');

/** The banner for an edit the server refused as too late (`LN001`): the field closes. */
export const NOTE_EDIT_TOO_LATE_MESSAGE = 'This note can no longer be edited.';

/** The field's error for an edit that failed for any other reason: the field stays open. */
export const NOTE_EDIT_FAILED_MESSAGE = "Couldn't save your edit. Try again.";

/** The SQLSTATE `edit_love_note` refuses with more than 15 minutes after the note was stored. */
const NOTE_EDIT_TOO_LATE_CODE = 'LN001';

/**
 * Why `editNote` did not save: `offline` (refused before any request),
 * `too-late` (the server's `LN001`; the slice has put the reason in
 * `notesError`, so the field closes and shows nothing of its own) or `failed`
 * (anything else). The message is written for a person.
 */
export class NotesEditError extends Error {
  constructor(
    public readonly kind: 'offline' | 'too-late' | 'failed',
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'NotesEditError';
  }
}

/**
 * Thrown out of `sendNote` rather than shown as `notesError`: the composer
 * catches it, keeps what was typed and shows its own error.
 */
class NoteNotAcceptedError extends Error {}

/**
 * The note was refused, and the slice has already put the reason in
 * `notesError`, so the composer keeps what was typed (and the picture) and
 * shows nothing of its own — one message per failure.
 */
export class NoteRefusedError extends NoteNotAcceptedError {}

/** The note was refused up front because the device is offline. */
export class NoteRefusedOfflineError extends NoteRefusedError {}

/**
 * An error whose message is one of the banner's fixed sentences, written for a
 * person. Anything else caught in a thread load, a send or a Retry is shown
 * as that action's own sentence (see `bannerSentence`), never as the error's
 * own text, which goes to the console log only. `cause` holds the technical
 * reason, for the log.
 */
class NotesBannerError extends Error {}

/** Thrown by `checkRateLimit`: as many notes in the last minute as the limit allows. */
class NoteRateLimitError extends NotesBannerError {
  constructor() {
    super(NOTE_RATE_LIMIT_MESSAGE);
  }
}

/** What one drain pass ended on (see `drainOnce`). */
type DrainPassOutcome = 'done' | 'transient' | 'stale';

/**
 * After a pass stops on a transient failure while online, the drain runs
 * again after 5 s, 10 s, 20 s and 40 s, then every 60 s, until a pass
 * completes. Offline, the `online` event triggers it instead.
 */
const NOTE_RETRY_DELAYS_MS = [5_000, 10_000, 20_000, 40_000];
const NOTE_RETRY_MAX_DELAY_MS = 60_000;

/** `navigator.onLine` says the device is offline for certain. */
function knownOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * The error for a partner lookup that failed, on a thread load, a send or a
 * Retry. One that found the device offline says so in the screen's own
 * sentence, one that got no answer from the server in the app's sentence for
 * that, and any other in `generic`, the action's own sentence. The lookup's
 * reason is never shown: it is the error's `cause`, for the log.
 */
function lookupFailure(
  lookup: Extract<PartnerLookup, { status: 'error' }>,
  offlineText: string,
  generic: string
): NotesBannerError {
  let sentence = generic;
  if (lookup.offline) sentence = offlineText;
  else if (lookup.unreachable) sentence = CONNECTION_FAILED_MESSAGE;
  return new NotesBannerError(sentence, { cause: lookup.reason });
}

/**
 * The partner a thread load, a send or a Retry is for, read with
 * `lookupPartnerId`, which keeps "no partner" apart from "the read failed".
 * Throws the banner's error for either: "Partner not configured" only for a
 * conclusive `unlinked` answer (`onUnlinked` is called first, for a caller
 * that treats that answer apart), and `lookupFailure` with the action's two
 * sentences for a read that failed. The session re-check after it stays with
 * the caller, which returns on a session that ended.
 */
async function requirePartnerId(
  offlineText: string,
  generic: string,
  onUnlinked?: () => void
): Promise<string> {
  const lookup = await lookupPartnerId();
  if (lookup.status === 'unlinked') {
    onUnlinked?.();
    throw new NotesBannerError(PARTNER_NOT_CONFIGURED);
  }
  if (lookup.status === 'error') throw lookupFailure(lookup, offlineText, generic);
  return lookup.partnerId;
}

/**
 * What the banner says for a failure caught in a thread load, a send or a
 * Retry: the error's sentence when it was written for a person, the app's
 * connection sentence for a request that got no answer from the server, and
 * otherwise `generic`, the action's own sentence. Never an error's own text.
 */
function bannerSentence(error: unknown, generic: string): string {
  if (error instanceof NotesBannerError) return error.message;
  if (isPostgrestError(error) && isTransportFailure(error)) return CONNECTION_FAILED_MESSAGE;
  return generic;
}

/**
 * SQLSTATEs that say "try again later", not "never": connection exceptions
 * (08), transaction rollbacks such as serialization failure or deadlock (40),
 * insufficient resources (53), operator intervention including statement
 * timeout 57014 (57), and lock not available (55P03).
 */
const TRANSIENT_SQLSTATE_CLASSES = ['08', '40', '53', '57'];
const TRANSIENT_SQLSTATES = ['55P03'];

/**
 * The server looked at the insert and refused it for good: a Postgrest error
 * whose code is a SQLSTATE (CHECK, RLS, …) outside the transient classes. A
 * `PGRST…` code, an empty code (a fetch that never reached the server), a
 * transient SQLSTATE or anything else is not a rejection.
 */
function isServerRejection(error: unknown): boolean {
  if (!isPostgrestError(error)) return false;
  const code: unknown = error.code;
  if (typeof code !== 'string' || code.startsWith('PGRST') || !/^[0-9A-Z]{5}$/.test(code)) {
    return false;
  }
  return !TRANSIENT_SQLSTATE_CLASSES.includes(code.slice(0, 2)) && !TRANSIENT_SQLSTATES.includes(code);
}

/** A queued row as an unconfirmed note in the thread. */
function queuedToNote(row: QueuedNote): LoveNote {
  return {
    id: row.id,
    tempId: row.id,
    from_user_id: row.userId,
    to_user_id: row.toUserId,
    content: row.content,
    created_at: row.createdAt,
    sending: false,
    error: row.failed,
    queued: true,
    ...(row.coupleDayId
      ? { couple_day_id: row.coupleDayId, ...(row.replyDay ? { replyDay: row.replyDay } : null) }
      : null),
  };
}

/** The key a note was composed with: its tempId, or a committed row's idempotency_key. */
function composedKey(note: LoveNote): string | undefined {
  return note.tempId ?? (note as LoveNote & { idempotency_key?: string }).idempotency_key;
}

/** Local-copy kind for the love-notes thread the screen last showed. */
export const LOVE_NOTES_COPY_KIND = 'love-notes';

/** One saved note: a confirmed server row as plain, structured-cloneable data. */
interface SavedLoveNote {
  id: string;
  from_user_id: string;
  to_user_id: string;
  content: string;
  created_at: string;
  /** Storage path, or null for a text-only note. */
  image_url: string | null;
  /**
   * When the sender wrote it, or null. Absent from a copy saved before the
   * column existed, which still parses.
   */
  written_at?: string | null;
  /** The daily-question day the note replies to; absent on an ordinary note and on an older copy. */
  couple_day_id?: string | null;
  /**
   * Server time of the last accepted edit, or null. Absent from a copy saved
   * before the column existed, which still parses.
   */
  edited_at?: string | null;
  /** The question box read for it; absent while unread, null once the server gave no such day. */
  reply_day?: NoteReplyDay | null;
}

/** A confirmed server row: not optimistic, not sending, not failed. */
function isConfirmedNote(note: LoveNote): boolean {
  return !note.tempId && !note.sending && !note.error;
}

/**
 * `edited` is a later edit than `than` holds: `than` has no edited time, or an
 * earlier one. Every edited time the device holds came from a server answer
 * (the RPC's row, a read, or the partner's broadcast of the RPC's row), so the
 * later one is the newer words.
 */
function isLaterEdit(edited: string | null | undefined, than: string | null | undefined): boolean {
  if (!edited) return false;
  const at = Date.parse(edited);
  if (Number.isNaN(at)) return false;
  return !than || at > Date.parse(than);
}

/** The partner's edit of a note, with the partner the channel held when it came. */
type PartnerEdit = NoteEdit & { partnerId: string };

/**
 * The words and time the partner's edit gives `note`, or null: only for a
 * note that partner sent to `userId`, and only when the edit is later than
 * `than` (the note's own `edited_at`, or newer words already chosen for it).
 * Used for an edit held for a read that is out (`editsOut`) and for a saved
 * older note waiting to join the thread (`savedOlder`).
 */
function partnerEditWords(
  note: LoveNote,
  edit: PartnerEdit | undefined,
  userId: string,
  than: string | null | undefined
): { content: string; edited_at: string } | null {
  if (!edit || note.from_user_id !== edit.partnerId || note.to_user_id !== userId) return null;
  return isLaterEdit(edit.edited_at, than)
    ? { content: edit.content, edited_at: edit.edited_at }
    : null;
}

function toSavedNote(note: LoveNote): SavedLoveNote {
  return {
    id: note.id,
    from_user_id: note.from_user_id,
    to_user_id: note.to_user_id,
    content: note.content,
    created_at: note.created_at,
    image_url: note.image_url ?? null,
    written_at: note.written_at ?? null,
    edited_at: note.edited_at ?? null,
    ...(note.couple_day_id
      ? {
          couple_day_id: note.couple_day_id,
          ...(note.replyDay !== undefined ? { reply_day: note.replyDay } : null),
        }
      : null),
  };
}

function isSavedChoice(value: unknown): value is 'this' | 'that' {
  return value === 'this' || value === 'that';
}

/** A saved question box in a shape the thread can show, or `undefined` when it is malformed. */
function parseSavedReplyDay(value: unknown): NoteReplyDay | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Record<string, unknown>;
  const question = v.question as Record<string, unknown> | null | undefined;
  if (
    typeof v.day !== 'string' ||
    !question ||
    typeof question !== 'object' ||
    typeof question.this !== 'string' ||
    typeof question.that !== 'string' ||
    !isSavedChoice(v.myChoice) ||
    !isSavedChoice(v.partnerChoice)
  ) {
    return undefined;
  }
  return {
    day: v.day,
    question: { this: question.this, that: question.that },
    myChoice: v.myChoice,
    partnerChoice: v.partnerChoice,
  };
}

function parseSavedNote(value: unknown): LoveNote | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.id !== 'string' ||
    typeof v.from_user_id !== 'string' ||
    typeof v.to_user_id !== 'string' ||
    typeof v.content !== 'string' ||
    typeof v.created_at !== 'string' ||
    (v.image_url !== null && typeof v.image_url !== 'string') ||
    (v.written_at !== undefined && v.written_at !== null && typeof v.written_at !== 'string') ||
    (v.edited_at !== undefined && v.edited_at !== null && typeof v.edited_at !== 'string') ||
    (v.couple_day_id !== undefined && v.couple_day_id !== null && typeof v.couple_day_id !== 'string') ||
    (v.reply_day !== undefined && v.reply_day !== null && !parseSavedReplyDay(v.reply_day))
  ) {
    return null;
  }
  return {
    id: v.id,
    from_user_id: v.from_user_id,
    to_user_id: v.to_user_id,
    content: v.content,
    created_at: v.created_at,
    image_url: v.image_url,
    ...(typeof v.written_at === 'string' ? { written_at: v.written_at } : null),
    ...(typeof v.edited_at === 'string' ? { edited_at: v.edited_at } : null),
    ...(typeof v.couple_day_id === 'string'
      ? {
          couple_day_id: v.couple_day_id,
          ...(v.reply_day === null
            ? { replyDay: null }
            : v.reply_day !== undefined
              ? { replyDay: parseSavedReplyDay(v.reply_day) }
              : null),
        }
      : null),
  };
}

/**
 * A saved copy in a shape the thread can use. The copy is written only by this
 * slice, so one unreadable entry means the whole copy is suspect: ignored.
 */
function parseSavedNotes(value: unknown): LoveNote[] | null {
  if (!Array.isArray(value)) return null;
  const notes: LoveNote[] = [];
  for (const item of value) {
    const parsed = parseSavedNote(item);
    if (!parsed) return null;
    notes.push(parsed);
  }
  return notes;
}

/**
 * Replace the optimistic note `tempId` with its confirmed row. A refresh that
 * landed while the insert was in flight may already hold that row; then the
 * optimistic note is dropped rather than doubled.
 */
function confirmOptimisticNote(notes: LoveNote[], tempId: string, confirmed: LoveNote): LoveNote[] {
  const optimistic = notes.find((note) => note.tempId === tempId);
  // The question box the sender already shows goes with the note: the server
  // row names only the day, and a box that vanished for a read would flicker.
  const box =
    optimistic?.replyDay !== undefined &&
    confirmed.couple_day_id &&
    confirmed.couple_day_id === optimistic.couple_day_id
      ? { replyDay: optimistic.replyDay }
      : null;
  const alreadyListed = notes.some((note) => note.id === confirmed.id && note.tempId !== tempId);
  if (alreadyListed) {
    return notes
      .filter((note) => note.tempId !== tempId)
      .map((note) =>
        box && note.id === confirmed.id && note.replyDay === undefined ? { ...note, ...box } : note
      );
  }
  return notes.map((note) =>
    note.tempId === tempId
      ? { ...confirmed, ...box, sending: false, imageUploading: false, error: false }
      : note
  );
}

/**
 * Helper: Revoke blob URLs from notes to prevent memory leaks
 * Only revokes URLs that start with 'blob:' (not server URLs)
 */
export function revokePreviewUrlsFromNotes(notes: LoveNote[]): void {
  notes.forEach((note) => {
    if (note.imagePreviewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(note.imagePreviewUrl);
    }
  });
}

/**
 * Helper: Best-effort delete of an image whose love_notes row insert failed.
 * Swallows delete errors — the note is already marked failed and the user-facing
 * error must not be masked by a storage cleanup failure.
 */
async function discardOrphanedImage(storagePath: string | null): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteLoveNoteImage(storagePath);
    logger.debug('[NotesSlice] Deleted orphaned image after failed insert:', storagePath);
  } catch (deleteError) {
    console.warn('[NotesSlice] Failed to delete orphaned image:', storagePath, deleteError);
  }
}

/**
 * Helper: discard an uploaded image only once nothing is known to reference it.
 *
 * A failed insert does not mean nothing was written. The defining vector here is
 * the lost response -- the row commits and the reply never arrives -- and in
 * that case the committed note already points at this object, so deleting it
 * leaves a note whose image is permanently broken. The idempotency key is what
 * makes the difference observable: it identifies the row this attempt would
 * have written, whether or not the client got to see it.
 *
 * A lookup that fails counts as "keep". The insert most likely failed because
 * the network did, which is exactly when this check fails too, and the
 * asymmetry matters: an orphaned object costs storage quota, a wrong delete
 * costs the picture. The lookup is bounded (`requestTimeout()`), so one that
 * gets no answer ends as a failed lookup and the send it follows settles.
 */
async function discardUnreferencedImage(
  storagePath: string | null,
  fromUserId: string,
  idempotencyKey: string
): Promise<void> {
  if (!storagePath) return;

  const { data, error } = await supabase
    .from('love_notes')
    .select('image_url')
    .eq('from_user_id', fromUserId)
    .eq('idempotency_key', idempotencyKey)
    .abortSignal(requestTimeout())
    .maybeSingle();

  if (error) {
    console.warn(
      '[NotesSlice] Keeping uploaded image: could not check whether a note references it',
      error
    );
    return;
  }

  if (data && (data as { image_url: string | null }).image_url === storagePath) {
    logger.debug('[NotesSlice] Keeping uploaded image: a stored note references it', storagePath);
    return;
  }

  await discardOrphanedImage(storagePath);
}

/**
 * Helper: send a note at most once, however many times this is called.
 *
 * A bare INSERT duplicated the note whenever the row committed but the response
 * was lost — the client saw a failure, offered Retry, and the retry inserted a
 * second identical row. `idempotency_key` is the composed message's `tempId`,
 * which survives retries, so the second attempt collides with the first.
 *
 * ON CONFLICT DO NOTHING (`ignoreDuplicates`), not merge-duplicates: a resend
 * must resolve to what is already stored rather than rewrite it, and
 * love_notes deliberately has no UPDATE policy — granting one to support a
 * merge would also let a user edit notes they had already sent.
 *
 * A conflict returns no row, so the stored one is read back; otherwise the
 * caller would leave its optimistic note stuck in the sending state.
 *
 * Both requests are bounded (`requestTimeout()`, as every account-data request
 * is): one a stalled socket leaves pending would otherwise never settle, which
 * kept a picture note "sending" with the composer locked, and held the queue's
 * drain, and every note behind it, until the app restarted. A request that
 * runs out of time answers as a fetch that failed does (an error with an empty
 * code), so each caller takes its "may land next time" path, and the key above
 * covers a save that had committed before the limit.
 */
async function insertNoteOnce(payload: {
  from_user_id: string;
  to_user_id: string;
  content: string;
  image_url: string | null;
  idempotency_key: string;
  /** Composition time of a queued note; the server NULLs an impossible one. */
  written_at?: string;
  /** The daily-question day a reply names; the policy refuses another couple's. */
  couple_day_id?: string;
}): Promise<{ data: LoveNote | null; error: unknown }> {
  const { data, error } = await supabase
    .from('love_notes')
    .upsert(payload, {
      onConflict: 'from_user_id,idempotency_key',
      ignoreDuplicates: true,
    })
    .select()
    .abortSignal(requestTimeout())
    .maybeSingle();

  if (error) return { data: null, error };
  if (data) return { data: data as LoveNote, error: null };

  const existing = await supabase
    .from('love_notes')
    .select()
    .eq('from_user_id', payload.from_user_id)
    .eq('idempotency_key', payload.idempotency_key)
    .abortSignal(requestTimeout())
    .single();

  return { data: (existing.data as LoveNote) ?? null, error: existing.error };
}

export const createNotesSlice: AppStateCreator<NotesSlice> = (set, get, api) => {
  /**
   * The auth lifetime whose thread already came from the server or a confirmed
   * change. The saved copy is applied only before that, so a copy read landing
   * late never replaces a newer answer. Per slice instance.
   */
  let notesFreshFor: { userId: string; authSessionVersion: number } | null = null;
  const isFresh = (userId: string, authSessionVersion: number) =>
    notesFreshFor?.userId === userId && notesFreshFor.authSessionVersion === authSessionVersion;
  const ownsSession = (userId: string, authSessionVersion: number) =>
    get().userId === userId && get().authSessionVersion === authSessionVersion;

  /**
   * The saved notes older than the thread's oldest note, in chat order: the
   * copy's notes start-up left out of the thread (`applySavedNotes`), waiting
   * to join it a page at a time (`joinSavedPage`). Belongs to one session and
   * is read only through `savedOlderOf`. Set only through `waitingOlder`,
   * whose answer goes into the caller's `set`, so `notesOlderSaved` always
   * says whether any wait. Per slice instance.
   */
  let savedOlder: { userId: string; authSessionVersion: number; notes: LoveNote[] } | null = null;
  const savedOlderOf = (userId: string, authSessionVersion: number) =>
    savedOlder?.userId === userId && savedOlder.authSessionVersion === authSessionVersion
      ? savedOlder
      : null;
  /** Let `notes` wait for the session, or none; returns the state to `set` with it. */
  const waitingOlder = (
    userId: string | null,
    authSessionVersion: number,
    notes: LoveNote[]
  ): Pick<NotesSlice, 'notesOlderSaved'> => {
    savedOlder = userId && notes.length > 0 ? { userId, authSessionVersion, notes } : null;
    return { notesOlderSaved: savedOlder !== null };
  };
  const noneWaiting = () => waitingOlder(null, 0, []);

  /**
   * After a server answer or confirmed change for `userId` in
   * `authSessionVersion` has been set into state: mark the session fresh and
   * save the thread's confirmed rows as the copy, under the captured `userId`,
   * below the saved older notes still waiting to join the thread
   * (`savedOlder`), so the copy keeps them. Re-checks the identity first; a
   * failed save is logged and changes nothing.
   */
  const saveNotesCopy = async (userId: string, authSessionVersion: number) => {
    if (!ownsSession(userId, authSessionVersion)) return;
    notesFreshFor = { userId, authSessionVersion };
    const removed = get().notesPendingRemoval;
    const waiting = (savedOlderOf(userId, authSessionVersion)?.notes ?? []).filter(
      (note) => !removed.includes(note.id)
    );
    try {
      await writeLocalCopy(
        userId,
        LOVE_NOTES_COPY_KIND,
        [...waiting, ...get().notes.filter(isConfirmedNote)].map(toSavedNote)
      );
    } catch (error) {
      console.error('[NotesSlice] Failed to save the love-notes copy:', error);
    }
  };

  /**
   * Day reads in flight, by session and day id: one read per distinct day however
   * many notes name it, never shared across sessions (the snapshot is the reader's
   * own side). Per slice instance.
   */
  const replyDayReads = new Map<string, Promise<NoteReplyDay | null | undefined>>();

  /**
   * One day's box: the reader's snapshot as a `NoteReplyDay`; `null` when the
   * server does not give the reader that day (deleted, or another pairing's);
   * `undefined` when the read failed, so the note stays unresolved.
   */
  const readReplyDay = (userId: string, authSessionVersion: number, dayId: string) => {
    const key = `${userId}:${authSessionVersion}:${dayId}`;
    let read = replyDayReads.get(key);
    if (!read) {
      read = (async (): Promise<NoteReplyDay | null | undefined> => {
        try {
          return replyDayFromSnapshot(await fetchDailyDayById(dayId)) ?? undefined;
        } catch (error) {
          if (error instanceof AccountDataError && error.code === 'not-found') {
            logger.debug('[NotesSlice] A replied-to day is not available; showing an ordinary note:', dayId);
            return null;
          }
          logger.debug('[NotesSlice] Could not read a replied-to day:', dayId, error);
          return undefined;
        }
      })().finally(() => {
        replyDayReads.delete(key);
      });
      replyDayReads.set(key, read);
    }
    return read;
  };

  /**
   * The answers for the days `notes` name, for notes with no box yet: one read
   * per distinct day. Answers that are not `undefined` only (a failed read
   * leaves its notes plain). Empty, and no read made, when the notes name no
   * day or the device is known offline. Never throws.
   */
  const readReplyDaysOf = async (notes: LoveNote[], userId: string, authSessionVersion: number) => {
    const answers = new Map<string, NoteReplyDay | null>();
    if (knownOffline()) return answers;
    const dayIds = [
      ...new Set(
        notes
          .filter((note) => note.couple_day_id && note.replyDay === undefined)
          .map((note) => note.couple_day_id as string)
      ),
    ];
    const read = await Promise.all(
      dayIds.map(async (dayId) => [dayId, await readReplyDay(userId, authSessionVersion, dayId)] as const)
    );
    for (const [dayId, answer] of read) if (answer !== undefined) answers.set(dayId, answer);
    return answers;
  };

  /**
   * Read the question box of every note in the thread that names a day and has
   * none yet (`readReplyDaysOf`), then put the answers on those notes and save
   * the copy. A failed read leaves its notes as they are for the next load; a
   * session that ended meanwhile writes nothing. Never throws.
   */
  const resolveReplyDays = async (userId: string, authSessionVersion: number) => {
    if (!ownsSession(userId, authSessionVersion)) return;
    const resolved = await readReplyDaysOf(get().notes, userId, authSessionVersion);
    if (!ownsSession(userId, authSessionVersion)) return;
    if (resolved.size === 0) return;
    let changedConfirmed = false;
    set((state) => ({
      notes: state.notes.map((note) => {
        const dayId = note.couple_day_id;
        if (!dayId || note.replyDay !== undefined || !resolved.has(dayId)) return note;
        if (isConfirmedNote(note)) changedConfirmed = true;
        return { ...note, replyDay: resolved.get(dayId) };
      }),
    }));
    if (changedConfirmed) await saveNotesCopy(userId, authSessionVersion);
  };

  /**
   * Hold the saved pictures of `notes` (`heldImages.ts`) before those notes
   * enter the thread, so their rows draw the picture at its final size in
   * their first frame. Null when every picture is held already or there is
   * none, so a caller skips the await. Bounded by the hold's own timeout;
   * never rejects.
   *
   * The picture of a note being removed, or removed in this session
   * (`notesPendingRemoval` lists both), is left out, and refused again right
   * before each hold: a page read sent before the removal committed still
   * carries the note, and its cache read may have begun before `removeNote`
   * released the picture and deleted it. Held then, it would stay in memory,
   * unshown, until sign-out.
   */
  const holdPicturesOf = (
    notes: LoveNote[],
    userId: string,
    authSessionVersion: number
  ): Promise<void> | null => {
    const wanted = (path: string) => {
      const removed = get().notesPendingRemoval;
      return notes.some((note) => note.image_url === path && !removed.includes(note.id));
    };
    const unheld = unheldImagePaths(
      userId,
      notes.map((note) => note.image_url)
    ).filter(wanted);
    if (unheld.length === 0) return null;
    return holdSavedImages(
      userId,
      unheld,
      (path) => ownsSession(userId, authSessionVersion) && wanted(path)
    );
  };

  /**
   * Which load last raised `notesIsLoading`. An older page lowers the flag
   * only while it still holds it, whether its page lands, is dropped or its
   * read fails, so it never hides the spinner of a load started after it (a
   * refresh on reconnect, a removal's refill). Per slice instance.
   */
  let notesLoadTicket = 0;
  // The last banner a failed load raised, so a later offline load can tell it
  // apart from a send's banner and clear it rather than keep it over notes.
  let lastLoadError: string | null = null;

  /**
   * The sentence a send or a Retry last put in the banner; null once a failed
   * load has put its own there or Dismiss has closed it. A note confirmed sent
   * clears the banner only while it still reads this sentence, so a load's
   * banner stays, even one that reads the same. Per slice instance.
   */
  let sendBanner: string | null = null;
  /**
   * Every Send and Retry tapped takes the next number, and `sendBannerTap` is
   * the last number taken when the banner went up. Only a note tapped after
   * that clears the banner: one already on its way (a text note on a slow
   * connection) must not take down the reason a later note was refused with,
   * while that note is still in the box or showing Retry. Per slice instance.
   */
  let sendTaps = 0;
  let sendBannerTap = 0;
  /**
   * The tap that last put each queued note on its way (its Send, or its latest
   * Retry), by tempId, for the drain that confirms it. A row left from an
   * earlier session has none: it was not tapped after any banner here went
   * up, so it takes down an offline refusal only.
   */
  const queuedNoteTaps = new Map<string, number>();
  /** The banner about to be set to `sentence` is a send's or a Retry's. */
  const ownSendBanner = (sentence: string) => {
    sendBanner = sentence;
    sendBannerTap = sendTaps;
  };
  /** Show `sentence` as the reason a send or a Retry failed. */
  const raiseSendBanner = (sentence: string) => {
    ownSendBanner(sentence);
    set({ notesError: sentence });
  };
  /**
   * A note is confirmed sent: the reason an earlier send or Retry failed goes,
   * when this note's Send or Retry (`tap`) came after the banner went up. An
   * offline refusal goes whichever note lands: a note that reached the server
   * shows the device is online again.
   */
  const clearSendBanner = (tap: number) => {
    const offlineRefusal =
      sendBanner === IMAGE_NOTE_NEEDS_CONNECTION || sendBanner === NOTES_SEND_NEEDS_CONNECTION;
    if (!offlineRefusal && tap <= sendBannerTap) return;
    if (sendBanner !== null && get().notesError === sendBanner) set({ notesError: null });
    sendBanner = null;
  };

  /**
   * Retries in flight, by tempId. A retry keeps its note marked failed until
   * its first await returns (the queue row's reset, or the partner lookup), so
   * the note's own flags cannot tell `removeFailedMessage` that a resend is
   * already under way. Counted, so two taps of Retry release it only when
   * both are done. Per slice instance.
   */
  const retriesInFlight = new Map<string, number>();

  /**
   * Bumped whenever the thread's oldest note changes by anything but a removal:
   * a fetch or copy that replaces the thread, or an older page prepended. An
   * older page requested below one oldest note lands only while that is still
   * the generation, so it never leaves a hole or doubles a page. A removal
   * keeps it, because the page still joins onto the notes after the one
   * removed. Per slice instance.
   */
  let notesThreadGen = 0;

  /**
   * Counts the places kept (`keepNoteThreadPlace`, a reply's box tapped). An
   * older page asked for before the latest one never lands: the kept place is
   * the list's scroll distance from the top of the thread at the tap, and a
   * page joining above it, while Love Notes is closed or as Back restores it,
   * would put the reader about a page too high. Per slice instance.
   */
  let notesPlaceGen = 0;

  /**
   * The saved older page joining the thread, if one is, and the session it
   * joins for: one at a time per session. Per slice instance.
   */
  let savedJoin: { userId: string; authSessionVersion: number; join: Promise<void> } | null =
    null;
  /** The join in flight for this session, if any. */
  const savedJoinFor = (userId: string, authSessionVersion: number) =>
    savedJoin?.userId === userId && savedJoin.authSessionVersion === authSessionVersion
      ? savedJoin.join
      : null;

  /**
   * Join the newest `limit` of the saved older notes (`savedOlder`) onto the
   * top of the thread, from the device: no server read, and the loading flag
   * stays down, so no spinner shows over saved notes. As for a server page,
   * the page's question boxes are read (none offline) and its saved pictures
   * held first, so each row draws at its final size in its first frame. The
   * page lands only while the session, the thread's oldest note
   * (`notesThreadGen`) and the kept place (`notesPlaceGen`) are as they were
   * when it was taken, and the session's waiting notes still end with the
   * page's notes (a refresh that kept them unchanged meanwhile does not drop
   * it); otherwise it is dropped and nothing is set. A call while a page is
   * joining for the same session waits for that one. Used by
   * `fetchOlderNotes` and a removal's refill. Never rejects.
   */
  const joinSavedPage = (userId: string, authSessionVersion: number, limit: number) => {
    const pending = savedJoinFor(userId, authSessionVersion);
    if (pending) return pending;
    const waiting = savedOlderOf(userId, authSessionVersion);
    if (!waiting) return Promise.resolve();
    // Taken before any await: the page joins onto the thread as it is now.
    const threadGen = notesThreadGen;
    const placeGen = notesPlaceGen;
    const page = waiting.notes.slice(-limit);
    // Made before the page starts, so its `finally` can tell whether it is still the pending join.
    const entry = { userId, authSessionVersion, join: Promise.resolve() };
    entry.join = (async () => {
      try {
        const [replyDays] = await Promise.all([
          readReplyDaysOf(page, userId, authSessionVersion),
          holdPicturesOf(page, userId, authSessionVersion),
        ]);
        // The waiting notes now: a refresh may have rebuilt the list meanwhile.
        const now = savedOlderOf(userId, authSessionVersion)?.notes ?? [];
        const tail = now.slice(now.length - page.length);
        const stillEndsWithPage =
          now.length >= page.length && tail.every((note, index) => note.id === page[index].id);
        if (
          !ownsSession(userId, authSessionVersion) ||
          notesThreadGen !== threadGen ||
          notesPlaceGen !== placeGen ||
          !stillEndsWithPage
        ) {
          return;
        }
        // Re-read after the awaits: a removal may have started meanwhile.
        const removed = get().notesPendingRemoval;
        let filledBox = false;
        // The waiting notes as they are now, not as taken: a partner's edit of
        // one may have landed meanwhile (DW-728). Same ids, in the same order.
        const joining = tail
          .filter((note) => !removed.includes(note.id))
          .map((note) => {
            const dayId = note.couple_day_id;
            if (!dayId || note.replyDay !== undefined || !replyDays.has(dayId)) return note;
            filledBox = true;
            return { ...note, replyDay: replyDays.get(dayId) };
          });
        set({
          notes: [...joining, ...get().notes],
          ...waitingOlder(userId, authSessionVersion, now.slice(0, now.length - page.length)),
        });
        if (joining.length > 0) notesThreadGen += 1;
        // The copy holds these notes already; only a box filled in is new.
        if (filledBox) await saveNotesCopy(userId, authSessionVersion);
      } catch (error) {
        console.error('[NotesSlice] Failed to show older saved love notes:', error);
      } finally {
        if (savedJoin === entry) savedJoin = null;
      }
    })();
    savedJoin = entry;
    return entry.join;
  };

  /**
   * The auth lifetime whose `notesHasMore` was last set by a server read, not
   * guessed from the saved copy's length. Only a server answer is kept when a
   * refresh keeps older pages. Per slice instance.
   */
  let hasMoreFromServerFor: { userId: string; authSessionVersion: number } | null = null;
  const hasMoreFromServer = (userId: string, authSessionVersion: number) =>
    hasMoreFromServerFor?.userId === userId &&
    hasMoreFromServerFor.authSessionVersion === authSessionVersion;

  /**
   * Show the account's saved thread (the `love-notes` copy): applied only
   * into an empty thread, and only until this session has a server answer or
   * a confirmed change (`isFresh`), so it is never laid over a thread on
   * screen or a newer answer. `notesHasMore` is guessed from its length.
   * Only its newest page goes in the thread, and only that page's pictures are
   * held, so the wait does not grow with the saved thread; the older saved
   * notes wait outside the thread (`savedOlder`) to join it a page at a time.
   * readLocalCopy answers null on failure; a malformed copy parses to null and
   * is ignored whole. Used by `fetchNotes` and `showSavedNotes`.
   */
  const applySavedNotes = async (userId: string, authSessionVersion: number) => {
    if (isFresh(userId, authSessionVersion)) return;
    const raw = await readLocalCopy<unknown>(userId, LOVE_NOTES_COPY_KIND);
    // Identity guard: Sign Out sits on the same screen that fires this.
    if (!ownsSession(userId, authSessionVersion)) return;
    const saved = parseSavedNotes(raw);
    if (raw !== null && raw !== undefined && !saved) {
      console.error('[NotesSlice] Ignoring a malformed love-notes copy');
    }
    const canApply = () => !isFresh(userId, authSessionVersion) && get().notes.length === 0;
    if (saved && canApply()) {
      const visible = saved.filter((note) => !get().notesPendingRemoval.includes(note.id));
      const shown = visible.slice(-NOTES_PAGE_SIZE);
      const older = visible.slice(0, visible.length - shown.length);
      // The newest page's pictures are held before its notes show, so no row
      // draws a loading box. Re-checked after the wait: a server answer, a
      // confirmed change or a sign-out may have come first.
      const holding = holdPicturesOf(shown, userId, authSessionVersion);
      if (holding) {
        await holding;
        if (!ownsSession(userId, authSessionVersion) || !canApply()) return;
      }
      const pendingRemoval = get().notesPendingRemoval;
      set({
        notes: shown.filter((note) => !pendingRemoval.includes(note.id)),
        notesHasMore: saved.length >= NOTES_PAGE_SIZE,
        ...waitingOlder(userId, authSessionVersion, older),
      });
      // A guess from the copy's length, not a server answer.
      hasMoreFromServerFor = null;
      notesThreadGen += 1;
    }
  };

  /**
   * Add the account's queued notes (the `note-queue`) to the thread, before
   * the server answers, so they show after a reload even offline.
   * listQueuedNotes answers [] on failure. A note already on screen, or
   * already confirmed there (a drain may have just sent it), is not added
   * twice. Used by `fetchNotes` and `showSavedNotes`.
   */
  const applyQueuedNotes = async (userId: string, authSessionVersion: number) => {
    const queuedRows = await listQueuedNotes(userId);
    if (queuedRows.length === 0 || !ownsSession(userId, authSessionVersion)) return;
    const onScreen = get().notes;
    const shownKeys = new Set(onScreen.map(composedKey).filter(Boolean));
    const additions = queuedRows.filter((row) => !shownKeys.has(row.id)).map(queuedToNote);
    if (additions.length > 0) {
      set({ notes: [...onScreen, ...additions] });
      if (onScreen.length === 0) notesThreadGen += 1;
    }
  };

  // The kind's refresher for signed-in start, reconnect and on-demand refreshes.
  // It keeps the older pages the user scrolled back through; a reconnect must
  // not cut the thread back to its newest page. Re-registering (a second store
  // in tests) replaces it.
  registerLocalCopy(LOVE_NOTES_COPY_KIND, async () => {
    if (!get().userId) return;
    await get().fetchNotes(NOTES_PAGE_SIZE, { keepOlder: true });
  });

  /** Patch the note composed as `tempId`, if it is in the thread. */
  const patchNote = (tempId: string, patch: Partial<LoveNote>) => {
    set((state) => ({
      notes: state.notes.map((note) => (note.tempId === tempId ? { ...note, ...patch } : note)),
    }));
  };

  /**
   * One map per `fetchNotes` read that is out, keyed by the ids of the
   * confirmed notes that arrived since it was sent (a send or resend confirmed,
   * the partner's broadcast). The server may have written the read's answer
   * before such a note existed, so an answer without it says nothing about it:
   * the note stays when the answer lands. A note confirmed while the thread
   * did not show it (a queued note the drain sent before the thread showed the
   * queue) is in no thread to stay in, so its entry holds the confirmed row
   * for the answer to add; the entry of a note the thread shows holds null,
   * and a held row is let go once a read sent after the confirmation has
   * answered. A map is dropped when its read settles, so a note that arrived
   * before a read was sent is never kept by it. Per slice instance.
   */
  const readsOut = new Set<Map<string, LoveNote | null>>();
  /**
   * A confirmed note has arrived: tell every read that is out. `unshown` is
   * its row when the thread does not show it.
   */
  const noteArrived = (noteId: string, unshown: LoveNote | null = null) => {
    for (const arrivedSince of readsOut) arrivedSince.set(noteId, unshown);
  };

  /**
   * One map per `fetchNotes` or `fetchOlderNotes` read that is out, keyed by
   * the id of a note the partner edited since it was sent while the thread
   * did not show that note (the mount read, a re-join catch-up, an older
   * page): the edit's words and time, and the partner the channel held. The
   * read may have been answered with the row as it was before the edit; when
   * it lands, a row with that id, sent by that partner to this account, whose
   * `edited_at` is older or null takes the held words (`partnerEditWords`).
   * Dropped when its read settles. Per slice instance.
   */
  const editsOut = new Set<Map<string, PartnerEdit>>();

  /**
   * One set per `fetchNotes` read that is out: the ids of the notes the thread
   * shows whose words changed since it was sent (this account's accepted
   * edit, the partner's applied edit). Only for those may the shown words win
   * over the read's row (DW-723); a read sent after the edit has the last
   * word, so a wrong live edit is corrected by the next read. Dropped when its
   * read settles. Per slice instance.
   */
  const editedWhileOut = new Set<Set<string>>();
  /** A shown note's words changed: tell every read that is out. */
  const noteEdited = (noteId: string) => {
    for (const edited of editedWhileOut) edited.add(noteId);
  };

  /**
   * Tell the note's receiver about an accepted edit, on their `love-notes:<id>`
   * topic (`note_edited`), through the queued one-shot sender. Never rejects:
   * a refused or failed send is logged and the edit stays saved; the
   * receiver's next thread read brings it.
   */
  const broadcastEdit = async (receiverId: string, edit: NoteEdit) => {
    try {
      await sendEphemeralBroadcast(`love-notes:${receiverId}`, LOVE_NOTE_EDITED_EVENT, { edit });
    } catch (broadcastError) {
      // Non-fatal: the edit is saved, only the live update failed
      console.warn('[NotesSlice] Edit broadcast failed (non-fatal):', broadcastError);
    }
  };

  /**
   * The confirmed rows a read's `arrivedSince` holds (see `readsOut`) that are
   * still to be added: not removed since, and not shown by the thread, by
   * their row (a later read brought it) or still queued under the key they
   * were composed with (the queue row could not be deleted, and the next pass
   * of the queue confirms that note).
   */
  const heldUnshownRows = (
    arrivedSince: Map<string, LoveNote | null>,
    current: LoveNote[],
    pendingRemoval: string[]
  ) =>
    [...arrivedSince.values()].filter(
      (row): row is LoveNote =>
        row !== null &&
        !pendingRemoval.includes(row.id) &&
        !current.some(
          (note) => note.id === row.id || (!!note.tempId && note.tempId === composedKey(row))
        )
    );

  /**
   * `kept` with each of `rows` in its place: after the confirmed notes the
   * server stored before it (both carry the server's time, so they compare),
   * and ahead of any note still sending, since the queue sends in the order
   * written.
   */
  const withConfirmedRows = (kept: LoveNote[], rows: LoveNote[]) => {
    const placed = [...kept];
    for (const row of rows) {
      const storedAt = Date.parse(row.created_at);
      const next = placed.findIndex(
        (note) => !!note.tempId || Date.parse(note.created_at) > storedAt
      );
      placed.splice(next === -1 ? placed.length : next, 0, row);
    }
    return placed;
  };

  /**
   * Swap the note composed as `tempId` for its confirmed row
   * (`confirmOptimisticNote`), with `also` in the same write. A note the
   * thread does not show changes nothing there: its row goes to the reads that
   * are out (see `readsOut`).
   */
  const confirmInThread = (tempId: string, confirmed: LoveNote, also?: Partial<NotesSlice>) => {
    const shown = get().notes.some((note) => note.tempId === tempId || note.id === confirmed.id);
    noteArrived(confirmed.id, shown ? null : confirmed);
    set((state) => ({
      notes: confirmOptimisticNote(state.notes, tempId, confirmed),
      ...also,
    }));
  };

  /**
   * No drain is sending from this tab (offline, a pass just ended, or another
   * context holds the queue): every queued note on screen is waiting, not
   * sending.
   */
  const settleWaitingNotes = () => {
    if (!get().notes.some((note) => note.queued && note.sending)) return;
    set((state) => ({
      notes: state.notes.map((note) =>
        note.queued && note.sending ? { ...note, sending: false } : note
      ),
    }));
  };

  /**
   * Another tab of the same account drains the same queue, so it may send a
   * queued note this tab shows and delete its row; nothing tells this tab (the
   * broadcast goes to the partner only). A queued note on screen whose row has
   * left the queue is looked up by its key and confirmed if stored. A row that
   * is gone but was never stored, an unreadable queue or a failed lookup
   * leaves the note as it is. Runs after this tab's own pass, so no drain here
   * is sending one of these notes meanwhile.
   *
   * The other tab may instead have had the note rejected: its row is still
   * queued, marked `failed`. The note is then marked failed here too, as
   * `drainOnce` marks its own rejections, so it offers Retry. No banner: the
   * row does not record why it was refused, and `drainOnce` raises one only
   * for a CHECK violation (in the tab that saw the code).
   */
  const confirmNotesSentElsewhere = async () => {
    const { userId, authSessionVersion } = get();
    if (!userId) return;
    const onScreen = get().notes.filter(
      (note) => note.queued && note.tempId && note.from_user_id === userId
    );
    if (onScreen.length === 0) return;
    // Read after the notes: a row is enqueued before its note is shown.
    const queuedRows = await listQueuedNotes(userId);
    const queuedKeys = new Set(queuedRows.map((row) => row.id));

    // Before any lookup below awaits, so a Retry pressed meanwhile (which
    // clears the row's mark first) is not overwritten by this older read.
    const rejectedKeys = new Set(queuedRows.filter((row) => row.failed).map((row) => row.id));
    const rejectedOnScreen = (note: LoveNote) =>
      note.queued === true && !note.error && !!note.tempId && rejectedKeys.has(note.tempId);
    if (rejectedKeys.size > 0 && ownsSession(userId, authSessionVersion)) {
      if (get().notes.some(rejectedOnScreen)) {
        set((state) => ({
          notes: state.notes.map((note) =>
            rejectedOnScreen(note) ? { ...note, sending: false, error: true } : note
          ),
        }));
        logger.debug('[NotesSlice] Queued note was rejected in another tab');
      }
    }

    for (const note of onScreen) {
      const tempId = note.tempId!;
      if (queuedKeys.has(tempId)) continue;
      if (!ownsSession(userId, authSessionVersion)) return;
      try {
        const { data, error } = await supabase
          .from('love_notes')
          .select()
          .eq('from_user_id', userId)
          .eq('idempotency_key', tempId)
          .maybeSingle();
        if (error || !data) continue;
        if (!ownsSession(userId, authSessionVersion)) return;
        queuedNoteTaps.delete(tempId);
        confirmInThread(tempId, data as LoveNote);
        void saveNotesCopy(userId, authSessionVersion);
        logger.debug('[NotesSlice] Queued note was sent by another tab:', (data as LoveNote).id);
      } catch (error) {
        logger.debug('[NotesSlice] Could not look up a queued note:', error);
      }
    }
  };

  /**
   * One pass over the signed-in account's queue, holding NOTE_QUEUE_LOCK.
   * Sends the oldest pending row, then re-reads the queue, so a note enqueued
   * during the run is still sent. Each row is tried at most once per pass.
   * Answers `done` when every pending row was tried and none failed
   * transiently, `transient` when it stopped on a transient failure, and
   * `stale` when there is no session or it ended during the pass.
   */
  const drainOnce = async (): Promise<DrainPassOutcome> => {
    const { userId, authSessionVersion } = get();
    if (!userId) return 'stale';
    const owns = () => ownsSession(userId, authSessionVersion);
    const tried = new Set<string>();
    // A CHECK banner this pass raised stays up while later notes send: it
    // belongs to a note still showing Retry.
    let raisedCheckBanner = false;

    for (;;) {
      const next = (await listQueuedNotes(userId)).find(
        (row) => !row.failed && !tried.has(row.id)
      );
      if (!next) return 'done';
      // Re-checked before the insert: a stale session sends nothing.
      if (!owns()) return 'stale';
      tried.add(next.id);
      patchNote(next.id, { sending: true, error: false });

      let result: { data: LoveNote | null; error: unknown };
      try {
        result = await insertNoteOnce({
          from_user_id: userId,
          to_user_id: next.toUserId,
          content: next.content,
          image_url: null,
          idempotency_key: next.id,
          // When it was written, so a note sent late still shows that time.
          written_at: next.createdAt,
          ...(next.coupleDayId ? { couple_day_id: next.coupleDayId } : null),
        });
      } catch (error) {
        result = { data: null, error };
      }
      const { data, error } = result;

      if (data) {
        // The note is committed whatever happened to the session meanwhile.
        try {
          await removeQueuedNote(next.id);
        } catch (removeError) {
          // The next drain resolves the same key to the stored row.
          console.error('[NotesSlice] Failed to remove a sent note from the queue:', removeError);
        }
        const tap = queuedNoteTaps.get(next.id) ?? 0;
        queuedNoteTaps.delete(next.id);
        if (owns()) {
          // Only a note the thread showed goes into the copy: a drain before
          // the thread is loaded must not write [] over the saved copy.
          const wasShown = get().notes.some((note) => note.tempId === next.id);
          if (!raisedCheckBanner) clearSendBanner(tap);
          confirmInThread(next.id, data);
          if (wasShown) void saveNotesCopy(userId, authSessionVersion);
        }
        logger.debug('[NotesSlice] Queued note sent:', data.id);

        // Same rule as sendNote: only the same account may broadcast it.
        if (get().userId === userId) {
          try {
            await sendEphemeralBroadcast(`love-notes:${next.toUserId}`, 'new_message', {
              message: data,
            });
          } catch (broadcastError) {
            console.warn('[NotesSlice] Broadcast failed (non-fatal):', broadcastError);
          }
          // The server added the partner's bell line in the note's own insert;
          // this prompts their open app to read it (best effort, never throws).
          void moodSyncService.announceNotificationsChanged(next.toUserId);
        }
        continue;
      }

      if (isServerRejection(error)) {
        // Only a Retry sends it again; the rows after it still go.
        try {
          await setQueuedNoteFailed(next.id, true);
        } catch (markError) {
          console.error('[NotesSlice] Failed to mark a queued note failed:', markError);
        }
        if (!owns()) return 'stale';
        if (isPostgrestError(error) && error.code === '23514') {
          raiseSendBanner(NOTE_REFUSED_MESSAGE);
          raisedCheckBanner = true;
        }
        patchNote(next.id, { sending: false, error: true });
        logger.debug('[NotesSlice] Queued note rejected:', error);
        continue;
      }

      // Anything else (offline, timeout, expired token): keep the row pending
      // and stop; order is kept, and the next trigger retries it.
      if (!owns()) return 'stale';
      patchNote(next.id, { sending: false });
      logger.debug('[NotesSlice] Queued note not sent; retrying later:', error);
      return 'transient';
    }
  };

  /**
   * The retry after a pass stops on a transient failure while online, so a
   * note does not wait for the `online` event or the 5-minute interval. One
   * timer at a time; `retryAttempt` picks its delay from NOTE_RETRY_DELAYS_MS
   * and resets on a completed pass. `retryFor` is the session it was set for:
   * any change of account or session cancels it (the subscription below), and
   * a timer that fires anyway re-checks the session before draining.
   */
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryAttempt = 0;
  let retryFor: { userId: string; authSessionVersion: number } | null = null;

  const cancelDrainRetry = () => {
    if (retryTimer !== null) clearTimeout(retryTimer);
    retryTimer = null;
    retryFor = null;
    retryAttempt = 0;
  };

  const scheduleDrainRetry = (userId: string, authSessionVersion: number) => {
    if (retryTimer !== null) return;
    const delay = NOTE_RETRY_DELAYS_MS[retryAttempt] ?? NOTE_RETRY_MAX_DELAY_MS;
    retryAttempt += 1;
    retryFor = { userId, authSessionVersion };
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!ownsSession(userId, authSessionVersion)) return;
      void get().drainQueuedNotes();
    }, delay);
    logger.debug('[NotesSlice] Queued notes retry in', delay, 'ms');
  };

  // Sign-out (`discardAccountState`) and an account switch both change the
  // identity in one set(); the pending retry belongs to the old one.
  api.subscribe((state) => {
    if (
      retryFor &&
      (state.userId !== retryFor.userId || state.authSessionVersion !== retryFor.authSessionVersion)
    ) {
      cancelDrainRetry();
    }
  });

  /**
   * The drain running in this tab, if any. A drain asked for while one runs
   * joins it and makes it pass over the queue once more, so a note enqueued
   * just as the run was finishing is not left for the next trigger.
   */
  let drainInFlight: Promise<void> | null = null;
  let drainRequested = false;
  /** True while the drain waits for another tab to let go of the queue. */
  let waitingForLock = false;

  /**
   * The queue is sent in `createdAt` order, and two notes composed within one
   * millisecond would tie (then sort by their random tempId). Each queued note
   * gets a time strictly after the previous one's. Per slice instance.
   */
  let lastQueuedAt = 0;
  const nextQueuedAt = () => {
    lastQueuedAt = Math.max(Date.now(), lastQueuedAt + 1);
    return new Date(lastQueuedAt).toISOString();
  };

  return {
    // Initial state
    notes: [],
    notesIsLoading: false,
    notesError: null,
    notesHasMore: true,
    sentMessageTimestamps: [],
    notesPendingRemoval: [],
    noteReplyDraft: null,
    noteComposerText: '',
    noteComposerImage: null,
    noteComposerSending: false,
    noteThreadPlace: null,
    notesOlderSaved: false,

    // Actions

    startNoteReply: (draft) => {
      set({ noteReplyDraft: draft });
    },

    stopNoteReply: () => {
      set({ noteReplyDraft: null });
    },

    setNoteComposerText: (text) => {
      set({ noteComposerText: text });
    },

    setNoteComposerImage: (image) => {
      set({ noteComposerImage: image });
    },

    setNoteComposerSending: (sending) => {
      set({ noteComposerSending: sending });
    },

    clearNoteComposer: () => {
      set({ noteComposerText: '', noteComposerImage: null });
    },

    keepNoteThreadPlace: (place) => {
      notesPlaceGen += 1;
      set({ noteThreadPlace: place });
    },

    dropNoteThreadPlace: () => {
      if (get().noteThreadPlace !== null) set({ noteThreadPlace: null });
    },

    beginNoteComposerSend: () => {
      const { noteComposerSending, userId, authSessionVersion } = get();
      if (noteComposerSending) return null;
      set({ noteComposerSending: true });
      return { userId, authSessionVersion };
    },

    endNoteComposerSend: (token, sent) => {
      const { userId, authSessionVersion } = get();
      if (userId !== token.userId || authSessionVersion !== token.authSessionVersion) {
        return false;
      }
      set({
        noteComposerSending: false,
        ...(sent && { noteComposerText: '', noteComposerImage: null }),
      });
      return true;
    },

    /**
     * Fetch notes for the conversation between current user and partner
     *
     * Copy-first: the account's saved thread is shown at once (before the
     * partner lookup), then the server's newest page replaces state and copy.
     * Also the `love-notes` refresher (signed-in start, reconnect), which
     * passes `keepOlder`: when the page joins onto the thread on screen, the
     * older pages before it are kept rather than replaced.
     *
     * Query: Messages where user is sender OR recipient with partner
     * Order: By created_at DESC (newest first)
     * Pagination: LIMIT (default 50)
     */
    showSavedNotes: async () => {
      const { userId, authSessionVersion } = get();
      if (!userId) return;
      try {
        await applySavedNotes(userId, authSessionVersion);
        await applyQueuedNotes(userId, authSessionVersion);
      } catch (error) {
        console.error('[NotesSlice] Failed to show the saved love notes:', error);
      }
    },

    fetchNotes: async (limit = NOTES_PAGE_SIZE, options) => {
      const { userId, authSessionVersion: requestedInSession } = get();
      const ownsRequest = () =>
        get().userId === userId && get().authSessionVersion === requestedInSession;
      // Answers that are not a failed read: today's error stands whatever is shown.
      let conclusiveError = false;
      // Known offline, the load changes no banner already showing (an offline
      // picture refusal, a drain rejection): nothing replaces it over a thread.
      // Only a stale load banner is cleared, so it does not sit over notes; a
      // send's banner is never one, even one that reads the same (DW-710).
      const startedOffline = knownOffline();
      const keptError = () => {
        const current = get().notesError;
        const staleLoad =
          current !== sendBanner &&
          (current === NOTES_LOAD_NEEDS_CONNECTION || current === lastLoadError);
        return startedOffline && !staleLoad ? current : null;
      };
      // Opened before the read goes out: see `readsOut` and `editsOut`.
      const arrivedSince = new Map<string, LoveNote | null>();
      readsOut.add(arrivedSince);
      const editedSince = new Map<string, PartnerEdit>();
      editsOut.add(editedSince);
      const shownEditedSince = new Set<string>();
      editedWhileOut.add(shownEditedSince);

      try {
        set({ notesIsLoading: true, notesError: keptError() });
        notesLoadTicket += 1;

        if (!userId) {
          conclusiveError = true;
          throw new NotesBannerError(SIGNED_OUT_LOAD_MESSAGE);
        }

        // The server read goes out at once, alongside the copy read below, so
        // the copy adds no latency. It is marked handled now: it may reject
        // while the copy read is in flight, and is awaited below.
        const serverRequest = (async () => {
          // Known offline: no request goes out. The saved thread still shows,
          // and the reason shows only over an empty thread (keepThreadClear).
          if (startedOffline) throw new NotesBannerError(NOTES_LOAD_NEEDS_CONNECTION);
          // The lookup keeps "unlinked" apart from "the read failed": offline
          // the lookup fails, and that must keep the saved thread.
          const partnerId = await requirePartnerId(
            NOTES_LOAD_NEEDS_CONNECTION,
            NOTES_LOAD_FAILED_MESSAGE,
            () => {
              conclusiveError = true;
            }
          );

          logger.debug('[NotesSlice] Fetching notes for conversation:', { userId, partnerId, limit });

          // Fetch messages for conversation between user and partner
          const { data, error } = await supabase
            .from('love_notes_visible')
            .select('*')
            .or(
              `and(from_user_id.eq.${userId},to_user_id.eq.${partnerId}),and(from_user_id.eq.${partnerId},to_user_id.eq.${userId})`
            )
            .order('created_at', { ascending: false })
            .limit(limit);

          if (error) {
            throw error;
          }
          return (data || []) as LoveNote[];
        })();
        serverRequest.catch(() => {});

        // 1. The saved copy, at once — online or offline.
        await applySavedNotes(userId, requestedInSession);

        // 1b. The account's queued notes, before the server answers.
        await applyQueuedNotes(userId, requestedInSession);

        // 2. The server's page replaces state and copy.
        const rows = await serverRequest;

        // Identity guard: Sign Out sits on the same screen that fires this, and the
        // request goes out with a still-valid token — so it succeeds and its write
        // lands after clearAuth, putting the previous account's data back.
        if (!ownsRequest()) {
          set({ notesIsLoading: false });
          return;
        }

        // The page's saved pictures are held before it joins the thread, so no
        // row draws a loading box. The state is read after this wait, below.
        const holdingPage = holdPicturesOf(rows, userId, requestedInSession);
        if (holdingPage) {
          await holdingPage;
          if (!ownsRequest()) {
            set({ notesIsLoading: false });
            return;
          }
        }

        // Reverse to show oldest first in UI (chat order)
        const pendingRemoval = get().notesPendingRemoval;
        const current = get().notes;
        // A day's box for a note already on screen carries over: a both-picked
        // day's question and picks never change, and a refresh must not flash
        // the box away (or read the same day again). Matched by day, and by id
        // or, for a note still sending whose row this refresh brings, its key.
        const knownBoxes = new Map(
          current
            .filter((note) => note.couple_day_id && note.replyDay !== undefined)
            .map((note) => [note.id, note] as const)
        );
        // A read sent before an edit never moves the note's words back
        // (DW-723): for a note edited while this read was out
        // (`editedWhileOut`), a row whose `edited_at` is older than the note
        // on screen, or null, was written before that edit, so the newer
        // words and time stay; likewise against a partner's edit held for
        // this read (`editsOut`). Any other row has the last word.
        const shownById = new Map(
          current.filter(isConfirmedNote).map((note) => [note.id, note] as const)
        );
        const withNewestWords = (row: LoveNote): LoveNote => {
          let newest: { content: string; edited_at: string } | null = null;
          const shown = shownById.get(row.id);
          if (
            shown?.edited_at &&
            shownEditedSince.has(row.id) &&
            isLaterEdit(shown.edited_at, row.edited_at)
          ) {
            newest = { content: shown.content, edited_at: shown.edited_at };
          }
          const held = partnerEditWords(
            row,
            editedSince.get(row.id),
            userId,
            newest?.edited_at ?? row.edited_at
          );
          if (held) newest = held;
          return newest ? { ...row, ...newest } : row;
        };
        const notesInChatOrder = rows
          .filter((note) => !pendingRemoval.includes(note.id))
          .reverse()
          .map((row) => {
            const key = (row as LoveNote & { idempotency_key?: string }).idempotency_key;
            const known = row.couple_day_id
              ? (knownBoxes.get(row.id) ?? (key ? knownBoxes.get(key) : undefined))
              : undefined;
            return known && known.couple_day_id === row.couple_day_id
              ? { ...row, replyDay: known.replyDay }
              : row;
          })
          .map(withNewestWords);

        // A note still sending, or failed and offered for retry, has no server
        // row yet: a refresh (reconnect, signed-in start) must not drop it.
        // Matched on the idempotency key: an optimistic note's id is its tempId,
        // while its committed row has a uuid id and carries the tempId as
        // `idempotency_key` (the view is `select *`).
        const unconfirmed = current.filter(
          (note) =>
            note.tempId &&
            !notesInChatOrder.some(
              (row) => (row as LoveNote & { idempotency_key?: string }).idempotency_key === note.tempId
            )
        );

        // A refresh keeps the older pages on screen when its page joins onto
        // them. Matched by id, not created_at: an optimistic note carries
        // toISOString ('...Z') and a server row '+00:00', which do not collate.
        // A short page is the whole thread; a full page that overlaps nothing
        // means more than a page arrived, so the thread is replaced.
        // The saved older notes waiting below the thread (`savedOlder`) count
        // as its oldest part: those older than the page stay waiting, those the
        // page holds (a note above them removed elsewhere) leave the list, and
        // an answer that does not join drops them with the thread's older pages.
        const pageIds = new Set(rows.map((note) => note.id));
        const waiting = savedOlderOf(userId, requestedInSession)?.notes ?? [];
        let olderKept: LoveNote[] = [];
        let stillWaiting: LoveNote[] = [];
        if (options?.keepOlder && rows.length === limit) {
          const joined = [...waiting, ...current];
          const firstOverlap = joined.findIndex((note) => pageIds.has(note.id));
          if (firstOverlap > 0) {
            const kept = (note: LoveNote) =>
              isConfirmedNote(note) && !pendingRemoval.includes(note.id);
            stillWaiting = waiting.slice(0, firstOverlap).filter(kept);
            olderKept = current.slice(0, Math.max(0, firstOverlap - waiting.length)).filter(kept);
          }
        }

        // A confirmed note that reached the thread after this read was sent
        // and that the page does not hold: the server wrote its answer before
        // the note existed, so the note stays (see `readsOut`). It has no
        // tempId, so nothing above keeps it. Kept with the unconfirmed notes,
        // after the page, in the order the thread shows them.
        const newerThanAnswer = (note: LoveNote) =>
          !note.tempId &&
          arrivedSince.has(note.id) &&
          !pageIds.has(note.id) &&
          !pendingRemoval.includes(note.id);
        const keptAfterPage = current.filter(
          (note) =>
            !olderKept.includes(note) && (unconfirmed.includes(note) || newerThanAnswer(note))
        );
        // A note confirmed since this read was sent, while the thread did not
        // show it: no thread held it to keep, so its confirmed row is added,
        // in its place among the notes kept (`withConfirmedRows`), unless the
        // page holds it or `heldUnshownRows` leaves it out.
        const confirmedUnshown = heldUnshownRows(arrivedSince, current, pendingRemoval).filter(
          (row) => !pageIds.has(row.id)
        );
        revokePreviewUrlsFromNotes(
          current.filter((note) => !keptAfterPage.includes(note) && !olderKept.includes(note))
        );

        // With older rows kept, the page says nothing about what lies below
        // them: a server answer from an earlier read stands, but the copy's
        // guess does not, so the list may ask once more. One empty page ends it.
        let hasMore = rows.length === limit;
        if (olderKept.length > 0 || stillWaiting.length > 0) {
          hasMore = hasMoreFromServer(userId, requestedInSession) ? get().notesHasMore : true;
        }
        const keptWithUnshown = withConfirmedRows(keptAfterPage, confirmedUnshown);
        const notes = [...olderKept, ...notesInChatOrder, ...keptWithUnshown];
        if (notes[0]?.id !== current[0]?.id) notesThreadGen += 1;

        set({
          notes,
          notesIsLoading: false,
          notesHasMore: hasMore,
          ...waitingOlder(userId, requestedInSession, stillWaiting),
        });
        // A row another read still holds for a note confirmed before this read
        // was sent is let go: this answer has had its say about that note,
        // whether it brought it or not (removed on the account's other device),
        // so the older answer must not add it back.
        for (const heldByOther of readsOut) {
          if (heldByOther === arrivedSince) continue;
          for (const [noteId, row] of heldByOther) {
            if (row && !arrivedSince.has(noteId)) heldByOther.set(noteId, null);
          }
        }
        hasMoreFromServerFor = { userId, authSessionVersion: requestedInSession };
        await saveNotesCopy(userId, requestedInSession);
        void resolveReplyDays(userId, requestedInSession);

        logger.debug('[NotesSlice] Fetched notes:', notesInChatOrder.length);
      } catch (error) {
        const errorMessage = bannerSentence(error, NOTES_LOAD_FAILED_MESSAGE);
        console.error('[NotesSlice] Error fetching notes:', error);
        if (!ownsRequest()) {
          set({ notesIsLoading: false });
          return;
        }
        // A note confirmed while this read was out and while the thread did not
        // show it is in no thread and no queue now: its held row is added, as an
        // answer adds it, so the thread and the saved copy show it (DW-718).
        const current = get().notes;
        const heldRows = conclusiveError
          ? []
          : heldUnshownRows(arrivedSince, current, get().notesPendingRemoval);
        if (heldRows.length > 0) {
          const notes = withConfirmedRows(current, heldRows);
          if (notes[0]?.id !== current[0]?.id) notesThreadGen += 1;
          set({ notes });
        }
        // A failed read changes nothing else, and while any notes are on screen
        // (from the copy or an earlier server answer) no banner covers them. An
        // empty thread, an unlinked account or a signed-out call still shows the
        // error. Offline, a banner already showing stays (see keptError).
        const keepThreadClear = !conclusiveError && get().notes.length > 0;
        if (!keepThreadClear) {
          lastLoadError = errorMessage;
          // The banner is the load's now, whatever a send had put there.
          sendBanner = null;
        }
        set({
          notesIsLoading: false,
          notesError: keepThreadClear ? keptError() : errorMessage,
        });
        if (heldRows.length > 0 && userId) await saveNotesCopy(userId, requestedInSession);
      } finally {
        readsOut.delete(arrivedSince);
        editsOut.delete(editedSince);
        editedWhileOut.delete(shownEditedSince);
      }
    },

    /**
     * Fetch older notes for infinite scroll / pagination
     * Appends to beginning of notes array (older messages)
     *
     * Saved older notes waiting on the device (`savedOlder`) join first, a page
     * at a time, online or offline, with no server read (`joinSavedPage`); the
     * server is asked only once none wait.
     */
    fetchOlderNotes: async (limit = NOTES_PAGE_SIZE) => {
      const { userId: savedFor, authSessionVersion: savedIn } = get();
      const pendingJoin = savedFor ? savedJoinFor(savedFor, savedIn) : null;
      if (pendingJoin) return pendingJoin;
      if (savedFor && savedOlderOf(savedFor, savedIn)) {
        return joinSavedPage(savedFor, savedIn, limit);
      }

      const { notes, notesIsLoading, notesHasMore } = get();

      // Don't fetch if already loading or no more to load
      if (notesIsLoading || !notesHasMore) {
        return;
      }

      // Known offline: no lookup, no query and no per-scroll error — the
      // app-wide offline indicator says why. `notesHasMore` stands, so the
      // next scroll once back online loads the older page.
      if (knownOffline()) return;

      const { userId, authSessionVersion: requestedInSession } = get();
      const ownsRequest = () =>
        get().userId === userId && get().authSessionVersion === requestedInSession;
      // Answers that are not a failed read: the error stands whatever is shown.
      let conclusiveError = false;

      // This page owns the loading flag until another load raises it: see
      // `notesLoadTicket`.
      const loadTicket = ++notesLoadTicket;
      const holdsFlag = () => notesLoadTicket === loadTicket;
      // Opened before the read goes out, as in fetchNotes: a partner's edit of
      // a note on this page that lands while it is out (`editsOut`, DW-728).
      const editedSince = new Map<string, PartnerEdit>();
      editsOut.add(editedSince);

      try {
        set({ notesIsLoading: true });
        // Taken with `notes` above, before any await: the page joins onto them.
        const threadGen = notesThreadGen;
        const placeGen = notesPlaceGen;

        if (!userId) {
          conclusiveError = true;
          throw new NotesBannerError(SIGNED_OUT_LOAD_MESSAGE);
        }

        // Same split as fetchNotes: offline the lookup fails, which is a failed
        // read, not an unlinked account.
        const partnerId = await requirePartnerId(
          NOTES_LOAD_NEEDS_CONNECTION,
          NOTES_LOAD_FAILED_MESSAGE,
          () => {
            conclusiveError = true;
          }
        );

        // Get the oldest message timestamp for pagination
        const oldestNote = notes[0];
        if (!oldestNote) {
          if (!ownsRequest()) return;
          set({ notesIsLoading: false, notesHasMore: false });
          return;
        }

        logger.debug('[NotesSlice] Fetching older notes before:', oldestNote.created_at);

        // Fetch messages older than the oldest we have
        const { data, error } = await supabase
          .from('love_notes_visible')
          .select('*')
          .or(
            `and(from_user_id.eq.${userId},to_user_id.eq.${partnerId}),and(from_user_id.eq.${partnerId},to_user_id.eq.${userId})`
          )
          .lt('created_at', oldestNote.created_at)
          .order('created_at', { ascending: false })
          .limit(limit)
          // Bounded, as the question-box reads beside it are: a read that gets
          // no answer ends as a failed one, so the spinner goes and a later
          // scroll asks again (DW-713).
          .abortSignal(requestTimeout());

        if (error) {
          throw error;
        }

        // Reverse to maintain chat order (oldest first) and prepend to existing notes.
        // Same in-flight guard as fetchNotes: this page may have been requested
        // before a removal committed and so still contain the removed note.
        const fetchedPage = ((data || []) as LoveNote[]).reverse();

        // Read the page's question boxes before it joins the thread, so nothing
        // above a reader grows once the page has landed (DW-577): a list keeps
        // a reader's place for a page arriving, not for a row above them
        // changing height afterwards. The spinner stays up meanwhile. A failed
        // read (`undefined`) does not hold the page back; that note lands plain
        // and its box fills on a later load. Never throws.
        // The page's saved pictures are held in parallel, for the same reason.
        const [replyDays] = await Promise.all([
          readReplyDaysOf(fetchedPage, userId, requestedInSession),
          holdPicturesOf(fetchedPage, userId, requestedInSession),
        ]);

        // Re-read after those awaits, as the guards below do: a removal may
        // have started while the boxes were read. A partner's edit held for
        // this read gives a pre-edit row its words, as in fetchNotes.
        const pendingOlderRemoval = get().notesPendingRemoval;
        const olderNotes = fetchedPage
          .filter((note) => !pendingOlderRemoval.includes(note.id))
          .map((note) => {
            const dayId = note.couple_day_id;
            return dayId && note.replyDay === undefined && replyDays.has(dayId)
              ? { ...note, replyDay: replyDays.get(dayId) }
              : note;
          })
          .map((note) => {
            const held = partnerEditWords(note, editedSince.get(note.id), userId, note.edited_at);
            return held ? { ...note, ...held } : note;
          });

        // Identity guard, as in fetchNotes above — but this one is worse than the
        // plain case. `notes` was destructured before both awaits, so writing it
        // back restores the messages that were on screen at sign-out as well as
        // the page just fetched: the whole conversation, not one page of it.
        if (!ownsRequest()) {
          set({ notesIsLoading: false });
          return;
        }

        // The page joins onto the note it was requested below. A refresh that
        // replaced the thread, or an earlier page from the same cursor, has
        // moved the oldest note since: prepending would leave a hole or a
        // doubled page, so drop it. A removal does not count; the page still
        // joins onto what is left. The flag goes down only if no load has
        // raised it since this one; that load owns it now.
        // A reply's box tapped since this page was asked for kept the place
        // above which it would land (see `notesPlaceGen`): drop it. Once Back's
        // refresh settles, the restored list asks again if its view is within
        // 10 rows of the top and the device is online; otherwise the next
        // scroll to the top asks.
        if (notesThreadGen !== threadGen || notesPlaceGen !== placeGen) {
          if (holdsFlag()) set({ notesIsLoading: false });
          return;
        }

        // Re-read rather than reusing the pre-await capture, so a note that
        // arrived over realtime while the page was in flight is not dropped.
        // The flag stays up for a refresh that started while this page was out.
        set({
          notes: [...olderNotes, ...get().notes],
          ...(holdsFlag() && { notesIsLoading: false }),
          notesHasMore: (data?.length || 0) === limit,
        });
        if (olderNotes.length > 0) notesThreadGen += 1;
        hasMoreFromServerFor = { userId, authSessionVersion: requestedInSession };
        // The copy keeps the whole confirmed thread, older pages included.
        await saveNotesCopy(userId, requestedInSession);

        logger.debug('[NotesSlice] Fetched older notes:', olderNotes.length);
      } catch (error) {
        const errorMessage = bannerSentence(error, NOTES_LOAD_FAILED_MESSAGE);
        console.error('[NotesSlice] Error fetching older notes:', error);
        if (!ownsRequest()) {
          set({ notesIsLoading: false });
          return;
        }
        // Same rule as fetchNotes: a failed read raises no banner over notes
        // already on screen.
        const keepThreadClear = !conclusiveError && get().notes.length > 0;
        if (!keepThreadClear) {
          lastLoadError = errorMessage;
          sendBanner = null;
        }
        // As on success: the flag is lowered only while this page still holds it.
        set({
          ...(holdsFlag() && { notesIsLoading: false }),
          notesError: keepThreadClear ? null : errorMessage,
        });
      } finally {
        editsOut.delete(editedSince);
      }
    },

    /**
     * Add a single note to the list (for optimistic updates / realtime)
     * Includes deduplication check (Story 2.3 Task 2.3.3)
     */
    addNote: (note) => {
      // Captured now, synchronously: the copy is written for this session only.
      const { userId, authSessionVersion } = get();
      let added = false;
      set((state) => {
        // Deduplication: check if message already exists by ID
        const exists = state.notes.some((n) => n.id === note.id);
        if (exists) {
          logger.debug('[NotesSlice] Duplicate message ignored:', note.id);
          return state; // No change
        }
        // A note removed this session stays out, as on the read paths: the
        // partner's broadcast can arrive after a read showed it and it was
        // removed (DW-717).
        if (state.notesPendingRemoval.includes(note.id)) {
          logger.debug('[NotesSlice] Removed message ignored:', note.id);
          return state;
        }

        added = true;
        return {
          notes: [...state.notes, note],
        };
      });
      if (added) noteArrived(note.id);

      // Rewrite the copy from the whole confirmed thread (an optimistic note is
      // filtered out there). Session guard as in every other copy write.
      if (added && userId) {
        void saveNotesCopy(userId, authSessionVersion);
        // A reply from the partner arrives naming only its day: read its box.
        if (note.couple_day_id && note.replyDay === undefined) {
          void resolveReplyDays(userId, authSessionVersion);
        }
      }
    },

    /**
     * Set the entire notes array (for bulk updates)
     * Cleans up preview URLs from replaced notes to prevent memory leaks
     */
    setNotes: (notes) => {
      // Cleanup preview URLs from existing notes before replacing
      const { notes: existingNotes } = get();
      revokePreviewUrlsFromNotes(existingNotes);
      // A replaced thread: an older page in flight, and the saved older notes,
      // no longer join onto it.
      set({ notes, ...noneWaiting() });
      notesThreadGen += 1;
    },

    /**
     * Set error state
     */
    setNotesError: (error) => {
      sendBanner = null;
      set({ notesError: error });
    },

    /**
     * Clear error state
     */
    clearNotesError: () => {
      sendBanner = null;
      set({ notesError: null });
    },

    /**
     * Helper: Check rate limiting and return filtered timestamps
     * Throws error if rate limit exceeded
     */
    checkRateLimit: () => {
      const { sentMessageTimestamps } = get();
      const now = Date.now();
      const recentTimestamps = sentMessageTimestamps.filter(
        (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS
      );

      if (recentTimestamps.length >= RATE_LIMIT_MAX_MESSAGES) {
        throw new NoteRateLimitError();
      }

      return { recentTimestamps, now };
    },

    /**
     * Send a new love note with optimistic updates
     * Story 2.2 - AC-2.2.2, AC-2.2.3
     * Love Notes Images - Support optional image attachment
     */
    sendNote: async (content: string, imageFile?: File) => {
      const { userId, authSessionVersion: requestedInSession } = get();
      const ownsRequest = () =>
        get().userId === userId && get().authSessionVersion === requestedInSession;
      // This Send's place among the taps: see `sendBannerTap`.
      const tap = ++sendTaps;
      // Set as the note enters the thread. A failure before that is a refusal:
      // the composer keeps the words and picture (see the catch).
      let inThread = false;
      // The reply bar's day goes with this note, text or picture: to the queue
      // row or the insert, and to the note shown. Read once, here, before the
      // first await, so what is sent is what was showing when Send was tapped,
      // whatever the bar does while the partner is looked up.
      const draft = get().noteReplyDraft;
      const reply = draft
        ? { couple_day_id: draft.dayId, replyDay: replyDayFromDraft(draft) }
        : null;
      // Sent: the bar is done, unless the person already closed or replaced it.
      const barDone = (shown: NoteReplyDraft | null) =>
        draft && shown === draft ? { noteReplyDraft: null } : null;

      try {
        if (!userId) {
          throw new NotesBannerError(SIGNED_OUT_SEND_MESSAGE);
        }

        // Offline refusals come before the rate limit, so the reason shown is
        // the connection, not the limit. Thrown so the composer keeps the text
        // (and picture).
        const offline = knownOffline();
        if (offline && imageFile) {
          // A picture needs a connection: refused before anything is shown or
          // uploaded.
          raiseSendBanner(IMAGE_NOTE_NEEDS_CONNECTION);
          throw new NoteRefusedOfflineError(IMAGE_NOTE_NEEDS_CONNECTION);
        }
        if (offline && !get().partner?.id) {
          // Offline the partner lookup can only fail: refused before it goes out.
          raiseSendBanner(NOTES_SEND_NEEDS_CONNECTION);
          throw new NoteRefusedOfflineError(NOTES_SEND_NEEDS_CONNECTION);
        }

        // A text note queued offline is not counted toward the limit, and not
        // checked against it. Online sends are checked and counted.
        const rateLimit = offline ? null : get().checkRateLimit();

        // Text goes through the queue, online or offline: one send path, one
        // order. An online note sent directly would overtake queued ones.
        if (!imageFile) {
          // The recipient is fixed now, so the drain never needs a network
          // lookup. The loaded partner works offline; failing that, only a
          // conclusive `linked` answer will do.
          let toUserId = get().partner?.id ?? null;
          if (!toUserId) {
            toUserId = await requirePartnerId(
              NOTES_SEND_NEEDS_CONNECTION,
              NOTE_SEND_FAILED_MESSAGE
            );
            if (!ownsRequest()) return;
          }

          const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
          const createdAt = nextQueuedAt();
          // Before the row exists: a drain already running may send it at once.
          queuedNoteTaps.set(tempId, tap);
          try {
            await enqueueNote({
              id: tempId,
              userId,
              toUserId,
              content,
              createdAt,
              failed: false,
              ...(reply && { coupleDayId: reply.couple_day_id, replyDay: reply.replyDay }),
            });
          } catch (queueError) {
            queuedNoteTaps.delete(tempId);
            console.error('[NotesSlice] Failed to queue note:', queueError);
            throw new NoteNotAcceptedError('Failed to save the note');
          }

          // The row stays queued for its owner, who sends it on signing back in.
          if (!ownsRequest()) return;

          inThread = true;
          set((state) => ({
            notes: [
              ...state.notes,
              {
                id: tempId,
                tempId,
                from_user_id: userId,
                to_user_id: toUserId,
                content,
                created_at: createdAt,
                // Online it looks as it always has; offline it is waiting.
                sending: !knownOffline(),
                queued: true,
                ...reply,
              },
            ],
            ...barDone(state.noteReplyDraft),
            ...(rateLimit && {
              sentMessageTimestamps: [...rateLimit.recentTimestamps, rateLimit.now],
            }),
          }));
          logger.debug('[NotesSlice] Note queued:', tempId);

          void get().drainQueuedNotes();
          return;
        }

        // An offline picture was refused above, so the limit was already
        // checked; the fallback only narrows the type.
        const { recentTimestamps, now } = rateLimit ?? get().checkRateLimit();

        // The lookup keeps "no partner" apart from "the read failed": only a
        // conclusive answer says the partner is not configured.
        const partnerId = await requirePartnerId(
          IMAGE_NOTE_NEEDS_CONNECTION,
          NOTE_SEND_FAILED_MESSAGE
        );

        // The session that composed this note has ended: sending now would post
        // a note the signed-in session never showed as sending. Re-checked after
        // every await up to the insert, so a stale send never posts.
        if (!ownsRequest()) return;

        // Generate temporary ID for optimistic update
        const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

        // Text notes returned above, so from here on the note carries a picture.
        const validation = imageCompressionService.validateImageFile(imageFile);
        if (!validation.valid) {
          throw new NotesBannerError(validation.error || 'Invalid image file');
        }
        // Create preview URL for optimistic display
        const imagePreviewUrl = URL.createObjectURL(imageFile);
        let imageBlob: Blob | undefined;

        // Create optimistic note
        const optimisticNote: LoveNote = {
          id: tempId,
          tempId,
          from_user_id: userId,
          to_user_id: partnerId,
          content,
          created_at: new Date().toISOString(),
          sending: true,
          imageUploading: true,
          imagePreviewUrl,
          ...reply,
        };

        // Optimistic update - add note immediately
        inThread = true;
        set((state) => ({
          notes: [...state.notes, optimisticNote],
          ...barDone(state.noteReplyDraft),
          sentMessageTimestamps: [...recentTimestamps, now],
        }));

        logger.debug('[NotesSlice] Sending note (optimistic):', {
          tempId,
          content,
          hasImage: true,
        });

        // Compress and upload the picture
        let storagePath: string | null = null;

        try {
          // Compress the image
          const compressionResult = await imageCompressionService.compressImage(imageFile);
          imageBlob = compressionResult.blob;

          // Stop before uploading: signedOutState() dropped the optimistic note.
          if (!ownsRequest()) return;

          // Over the upload function's limit, which only an original kept
          // because the shrink failed can be. The function would refuse it, and
          // a Retry re-sends the same blob, so it would be refused every time:
          // the note leaves the thread and goes back to the composer with the
          // reason in the banner, as a note the database refused does.
          if (imageBlob.size > IMAGE_UPLOAD_LIMITS.NOTE_IMAGE_MAX_BYTES) {
            URL.revokeObjectURL(imagePreviewUrl);
            ownSendBanner(NOTE_PICTURE_TOO_LARGE);
            set((state) => ({
              notes: state.notes.filter((note) => note.tempId !== tempId),
              notesError: NOTE_PICTURE_TOO_LARGE,
              ...(draft && !state.noteReplyDraft && { noteReplyDraft: draft }),
            }));
            throw new NoteRefusedError(NOTE_PICTURE_TOO_LARGE);
          }

          // Cache the compressed blob for retry flows
          set((state) => ({
            notes: state.notes.map((note) =>
              note.tempId === tempId ? { ...note, imageBlob } : note
            ),
          }));

          // Upload to storage
          const uploadResult = await uploadCompressedBlob(imageBlob, userId);
          storagePath = uploadResult.storagePath;

          logger.debug('[NotesSlice] Image uploaded:', storagePath);
        } catch (imageError) {
          // The picture was refused above and the note is back in the composer
          if (imageError instanceof NoteRefusedError) throw imageError;
          console.error('[NotesSlice] Image upload failed:', imageError);
          if (!ownsRequest()) return;
          // Mark message as failed with image error
          set((state) => ({
            notes: state.notes.map((note) =>
              note.tempId === tempId
                ? { ...note, sending: false, imageUploading: false, error: true, imageBlob }
                : note
            ),
          }));
          return;
        }

        // The session ended during the upload. No insert has run, so nothing
        // references the object just uploaded: remove it rather than post a
        // note the signed-in session never showed as sending.
        if (!ownsRequest()) {
          await discardOrphanedImage(storagePath);
          return;
        }

        // Background insert to Supabase, keyed so a retry cannot post twice
        const { data, error } = await insertNoteOnce({
          from_user_id: userId,
          to_user_id: partnerId,
          content,
          image_url: storagePath,
          idempotency_key: tempId,
          ...(reply && { couple_day_id: reply.couple_day_id }),
        });

        if (error || !data) {
          // Not unconditional: the row may have committed and only the response
          // been lost, in which case the stored note points at this very object.
          await discardUnreferencedImage(storagePath, userId, tempId);
          if (!ownsRequest()) return;

          // The database refused this row for good, so a Retry would only be
          // refused again: the note leaves the thread and goes back to the
          // composer, which keeps its text and picture, with the refusal in the
          // banner.
          if (isPostgrestError(error) && isServerRejection(error)) {
            URL.revokeObjectURL(imagePreviewUrl);
            ownSendBanner(NOTE_REFUSED_MESSAGE);
            set((state) => ({
              notes: state.notes.filter((note) => note.tempId !== tempId),
              notesError: NOTE_REFUSED_MESSAGE,
              // The note goes back to the composer, so its reply goes back with
              // it, unless the person started another reply meanwhile.
              ...(draft && !state.noteReplyDraft && { noteReplyDraft: draft }),
            }));
            throw new NoteRefusedError(NOTE_REFUSED_MESSAGE);
          }

          // Anything else, such as a dropped connection, may land next time:
          // mark the message as failed (preserve imageBlob for retry)
          set((state) => ({
            notes: state.notes.map((note) =>
              note.tempId === tempId
                ? { ...note, sending: false, imageUploading: false, error: true }
                : note
            ),
          }));

          logger.debug('[NotesSlice] Failed to send note:', error);

          return;
        }

        // Success - replace optimistic note with server response
        // Clean up preview URL
        URL.revokeObjectURL(imagePreviewUrl);

        // The note is committed whatever happened to the session meanwhile. The
        // session check guards only the store write; the broadcast below still
        // goes out, because the partner is owed a note the database now holds.
        if (ownsRequest()) {
          clearSendBanner(tap);

          confirmInThread(tempId, data);
          // Not awaited: the partner broadcast below must not wait on IndexedDB.
          void saveNotesCopy(userId, requestedInSession);
        }

        logger.debug('[NotesSlice] Note sent successfully:', data.id);

        // A different account now holds the session: the private couple topic
        // authorizes the sender's partner link, which belongs to that account,
        // not to the one that wrote this note. Only the same account may send it.
        if (get().userId !== userId) return;

        // Story 2.3: Broadcast message to partner's channel for realtime delivery
        //
        // Queued per topic. Opening the channel inline here meant that a second
        // note sent before the first one's channel had finished closing was handed
        // that same channel back by supabase.channel(), its subscribe callback
        // never fired, and the note never reached the partner in realtime.
        try {
          await sendEphemeralBroadcast(`love-notes:${partnerId}`, 'new_message', { message: data });
          logger.debug('[NotesSlice] Broadcast sent to partner:', partnerId);
        } catch (broadcastError) {
          // Non-fatal - message is saved, just realtime failed
          console.warn('[NotesSlice] Broadcast failed (non-fatal):', broadcastError);
        }
        // The partner's bell line was added in the note's own insert; poke
        // their open app to read it (best effort, never throws).
        void moodSyncService.announceNotificationsChanged(partnerId);
      } catch (error) {
        const errorMessage = bannerSentence(error, NOTE_SEND_FAILED_MESSAGE);
        console.error('[NotesSlice] Error sending note:', error);

        // If it's a rate limit error, throw it up
        if (error instanceof NoteRateLimitError) {
          throw error;
        }
        // Not accepted (a failed enqueue, an offline picture, a picture note
        // the database refused): the composer keeps the text.
        if (error instanceof NoteNotAcceptedError) {
          throw error;
        }

        if (!ownsRequest()) return;
        raiseSendBanner(errorMessage);
        // Nothing reached the thread (nobody signed in, no partner, a failed
        // partner lookup, a refused picture): the banner has the reason, and
        // the composer keeps the words and picture. A note already in the
        // thread is never also kept in the box, which would send it twice.
        if (!inThread) throw new NoteRefusedError(errorMessage, { cause: error });
      }
    },

    /**
     * Retry sending a failed message
     * Story 2.2 - AC-2.2.4
     * Love Notes Images - Retry uses cached imageBlob to avoid re-compression
     */
    retryFailedMessage: async (tempId: string) => {
      const { userId: capturedUserId, authSessionVersion: requestedInSession } = get();
      const ownsRequest = () =>
        get().userId === capturedUserId && get().authSessionVersion === requestedInSession;
      // This Retry's place among the taps: see `sendBannerTap`.
      const tap = ++sendTaps;

      retriesInFlight.set(tempId, (retriesInFlight.get(tempId) ?? 0) + 1);
      try {
        const { notes } = get();

        // Find the failed message
        const failedNote = notes.find((note) => note.tempId === tempId);
        if (!failedNote) {
          throw new NotesBannerError(NOTE_NOT_LOADED_MESSAGE);
        }

        // A note that is not queued carries a picture, and it needs a
        // connection: refused before the rate limit, the partner lookup or any
        // change, so it stays failed and the reason shown is the connection.
        const offline = knownOffline();
        if (offline && !failedNote.queued) {
          raiseSendBanner(IMAGE_NOTE_NEEDS_CONNECTION);
          return;
        }

        // A queued note retried offline is not checked against the limit or
        // counted toward it (as in sendNote). Online retries are checked.
        const rateLimit = offline ? null : get().checkRateLimit();

        // A queued note goes back through the drain under the same key, to the
        // recipient fixed when it was composed.
        if (failedNote.queued) {
          if (!capturedUserId) throw new NotesBannerError(SIGNED_OUT_SEND_MESSAGE);
          queuedNoteTaps.set(tempId, tap);
          const found = await setQueuedNoteFailed(tempId, false);
          if (!found) {
            // Its row is gone (removed elsewhere): queue it again as composed.
            await enqueueNote({
              id: tempId,
              userId: capturedUserId,
              toUserId: failedNote.to_user_id,
              content: failedNote.content,
              createdAt: failedNote.created_at,
              failed: false,
              ...(failedNote.couple_day_id
                ? {
                    coupleDayId: failedNote.couple_day_id,
                    ...(failedNote.replyDay ? { replyDay: failedNote.replyDay } : null),
                  }
                : null),
            });
          }
          if (!ownsRequest()) return;
          set((state) => ({
            notes: state.notes.map((note) =>
              note.tempId === tempId ? { ...note, sending: !knownOffline(), error: false } : note
            ),
            ...(rateLimit && {
              sentMessageTimestamps: [...rateLimit.recentTimestamps, rateLimit.now],
            }),
          }));
          await get().drainQueuedNotes();
          return;
        }

        // An offline picture was refused above, so the limit was already
        // checked; the fallback only narrows the type.
        const { recentTimestamps, now } = rateLimit ?? get().checkRateLimit();

        // Get partner ID. As in sendNote, a lookup that failed is not "no
        // partner". A throw here leaves the note failed, with Retry.
        const partnerId = await requirePartnerId(
          IMAGE_NOTE_NEEDS_CONNECTION,
          NOTE_SEND_FAILED_MESSAGE
        );

        if (!ownsRequest()) return;

        // Mark as sending again
        set((state) => ({
          notes: state.notes.map((note) =>
            note.tempId === tempId
              ? { ...note, sending: true, error: false, imageUploading: !!note.imageBlob }
              : note
          ),
        }));

        logger.debug('[NotesSlice] Retrying failed message:', tempId, {
          hasImage: !!failedNote.imageBlob,
        });

        // Get user ID for retry
        const userId = get().userId;
        if (!userId) {
          throw new NotesBannerError(SIGNED_OUT_SEND_MESSAGE);
        }

        // Handle image upload if cached blob exists (no re-compression needed)
        let storagePath: string | null = null;
        if (failedNote.imageBlob) {
          try {
            const uploadResult = await uploadCompressedBlob(failedNote.imageBlob, userId);
            storagePath = uploadResult.storagePath;

            logger.debug('[NotesSlice] Retry image uploaded:', storagePath);
          } catch (imageError) {
            console.error('[NotesSlice] Retry image upload failed:', imageError);
            if (!ownsRequest()) return;
            set((state) => ({
              notes: state.notes.map((note) =>
                note.tempId === tempId
                  ? { ...note, sending: false, imageUploading: false, error: true }
                  : note
              ),
            }));
            return;
          }

          // Same as sendNote: the session ended during the upload, so skip the
          // insert and remove the object nothing references yet.
          if (!ownsRequest()) {
            await discardOrphanedImage(storagePath);
            return;
          }
        }

        // Attempt to send again under the SAME key as the original attempt, so
        // if that attempt actually committed this resolves to it instead of
        // adding a second copy.
        const { data, error } = await insertNoteOnce({
          from_user_id: userId,
          to_user_id: partnerId,
          content: failedNote.content,
          image_url: storagePath,
          idempotency_key: tempId,
          ...(failedNote.couple_day_id ? { couple_day_id: failedNote.couple_day_id } : null),
        });

        if (error || !data) {
          // Not unconditional: the row may have committed and only the response
          // been lost, in which case the stored note points at this very object.
          await discardUnreferencedImage(storagePath, userId, tempId);
          if (!ownsRequest()) return;
          if (isPostgrestError(error) && error.code === '23514') {
            raiseSendBanner(NOTE_REFUSED_MESSAGE);
          }

          // Mark as failed again
          set((state) => ({
            notes: state.notes.map((note) =>
              note.tempId === tempId
                ? { ...note, sending: false, imageUploading: false, error: true }
                : note
            ),
          }));

          logger.debug('[NotesSlice] Retry failed:', error);

          return;
        }

        // The retry re-uploaded the image before it knew whether the note needed
        // resending, and the Edge Function mints a fresh storage path every time
        // -- it derives the name server-side and takes no idempotency key. So when
        // insertNoteOnce resolves to a row the first attempt had already
        // committed, that row still points at the ORIGINAL object and the one just
        // uploaded is referenced by nothing.
        //
        // Only the failure path used to clean up, which was right while a retry
        // inserted a second row pointing at the new object. Now that the resend
        // deduplicates, each retry of an image note would otherwise leave one
        // stranded object behind against the user's storage quota.
        if (storagePath && data.image_url !== storagePath) {
          await discardOrphanedImage(storagePath);
        }

        // Success - replace with server response and update rate limit timestamps
        // Clean up preview URL if exists
        if (failedNote.imagePreviewUrl) {
          URL.revokeObjectURL(failedNote.imagePreviewUrl);
        }

        // The note is committed whatever happened to the session meanwhile:
        // the session check guards only the store write, as in sendNote.
        if (ownsRequest()) {
          clearSendBanner(tap);

          confirmInThread(tempId, data, {
            sentMessageTimestamps: [...recentTimestamps, now],
          });
          await saveNotesCopy(userId, requestedInSession);
        }

        logger.debug('[NotesSlice] Retry successful:', data.id);

        // A resend reaches the partner live too, as a first send does. Only
        // the same account may send it (see sendNote).
        if (get().userId !== userId) return;
        try {
          await sendEphemeralBroadcast(`love-notes:${partnerId}`, 'new_message', { message: data });
          logger.debug('[NotesSlice] Resend broadcast to partner:', partnerId);
        } catch (broadcastError) {
          console.warn('[NotesSlice] Broadcast failed (non-fatal):', broadcastError);
        }
        void moodSyncService.announceNotificationsChanged(partnerId);
      } catch (error) {
        const errorMessage = bannerSentence(error, NOTE_SEND_FAILED_MESSAGE);
        console.error('[NotesSlice] Error retrying message:', error);

        // Shown, not thrown: the Retry button has no catch. The rate-limit
        // error lands here too. A session that has ended gets no banner.
        if (!ownsRequest()) return;
        raiseSendBanner(errorMessage);
      } finally {
        const remaining = (retriesInFlight.get(tempId) ?? 1) - 1;
        if (remaining > 0) retriesInFlight.set(tempId, remaining);
        else retriesInFlight.delete(tempId);
      }
    },

    /**
     * Remove a note from this user's own history.
     *
     * Not a delete. love_notes holds exactly one row per message and that row is
     * simultaneously the partner's copy, so it is never touched: the removal is a
     * row in love_note_removals, and love_notes_visible -- which both read paths
     * above select from -- anti-joins it. The partner reads the note unchanged.
     *
     * One-way by construction: love_note_removals has no DELETE policy and does
     * not grant the privilege, so there is nothing here to undo against.
     */
    removeNote: async (noteId: string) => {
      // Every path out of here either removes the note or throws. A resolved
      // promise is the confirmation dialog's success signal -- it closes on one --
      // so returning quietly would dismiss the dialog as though the message were
      // gone when nothing had been recorded.
      const { userId, authSessionVersion: requestedInSession } = get();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const target = get().notes.find((note) => note.id === noteId);
      if (!target) {
        // Reachable whenever the loaded window is replaced while the dialog is
        // open, which the refill below can itself do.
        throw new Error(NOTE_NOT_LOADED_MESSAGE);
      }

      // An optimistic note's id IS its tempId (see sendNote), so there is no
      // server row to point at and note_id would reject the `temp-` string. A
      // failed send keeps that id too. The UI offers no removal while a note
      // sends, and deletes a failed one with removeFailedMessage instead; this
      // guards the store for callers that bypass it.
      if (target.tempId) {
        logger.debug('[NotesSlice] Refusing to remove a note with no server row:', noteId);
        throw new Error('That message has not finished sending');
      }

      // Known offline: refused before the optimistic removal or the request, so
      // the note never leaves the list. Thrown, so the dialog shows the reason.
      if (knownOffline()) {
        throw new Error(NOTES_REMOVE_NEEDS_CONNECTION);
      }

      // Drop it before the round trip: the message has to leave the thread as
      // soon as the removal is confirmed, without a reload or a refetch.
      const originalIndex = get().notes.findIndex((note) => note.id === noteId);
      const remaining = get().notes.filter((note) => note.id !== noteId);

      // If this empties the loaded window we go straight into a refill, and
      // MessageList paints its empty state on `!isLoading && notes.length === 0`.
      // Without holding the loading flag the user gets a "No messages to show"
      // flash for the width of the round trip.
      const willEmptyWindow = remaining.length === 0 && get().notesHasMore;

      set({
        notes: remaining,
        notesError: null,
        // A read already in flight -- the mount fetch in useLoveNotes, or a page
        // request -- was issued before this removal commits and will come back
        // with the note still in it. Both read paths drop anything listed here.
        notesPendingRemoval: [...get().notesPendingRemoval, noteId],
        notesIsLoading: willEmptyWindow ? true : get().notesIsLoading,
      });
      // This removal owns the flag now: a dropped older page must not lower it.
      if (willEmptyWindow) notesLoadTicket += 1;
      const removalTicket = notesLoadTicket;

      const forgetPending = () =>
        get().notesPendingRemoval.filter((id) => id !== noteId);

      // Captured now: the cached image is keyed by the note's storage path.
      const imagePath = target.image_url ?? null;

      const { error } = await supabase.from('love_note_removals').upsert(
        { user_id: userId, note_id: noteId },
        { onConflict: 'user_id,note_id', ignoreDuplicates: true }
      );

      // Identity guard, as in fetchNotes above: Sign Out sits on the same screen
      // and the request goes out with a still-valid token, so it succeeds and its
      // write would land after clearAuth.
      //
      // The flag is half the guard. It was raised before the await when this
      // removal would empty the window, so returning without releasing it strands
      // MessageList on its spinner branch -- notes.length is 0 in exactly that
      // case, so the tab renders nothing else. signedOutState() happens to clear
      // it on sign-out, but setAuthUser (authSlice.ts:145) switches accounts
      // without going through it.
      if (get().userId !== userId || get().authSessionVersion !== requestedInSession) {
        if (willEmptyWindow) set({ notesIsLoading: false });
        return;
      }

      if (error) {
        console.error('[NotesSlice] Error removing note:', error);
        // Re-read rather than reusing a pre-await capture, so a note that arrived
        // over realtime while the request was in flight is not dropped by the
        // rollback. Splice it back where it was rather than re-sorting: server
        // rows carry Postgres timestamptz ('...485294+00:00') while an optimistic
        // note from sendNote carries toISOString ('...485Z'), and the two do not
        // collate against each other -- a whole-second server row sorts after a
        // client note it actually precedes -- so re-sorting could reorder a note
        // that is still sending.
        const current = get().notes;
        let restored = current;
        if (!current.some((note) => note.id === noteId)) {
          restored = [...current];
          restored.splice(Math.min(Math.max(originalIndex, 0), restored.length), 0, target);
        }
        set({
          notes: restored,
          // The thrown error is the single owner of this failure. Also setting
          // notesError would show it twice -- once in the dialog's own alert and
          // once in the page banner at LoveNotes.tsx -- and the banner would
          // outlive the dialog the user then cancels out of.
          notesPendingRemoval: forgetPending(),
          notesIsLoading: willEmptyWindow ? false : get().notesIsLoading,
        });
        // Tell the caller. The confirmation dialog closes on a resolved promise,
        // so swallowing this would dismiss it exactly as on success and leave the
        // user watching the message reappear with no explanation.
        throw error instanceof Error ? error : new Error('Failed to remove message');
      }

      // The removal is confirmed, so its image leaves this account's cache too.
      // Logged, never thrown: the removal itself has already succeeded.
      if (imagePath) {
        releaseImages(userId, [imagePath]);
        deleteCachedImages(userId, [imagePath]).catch((cacheError: unknown) => {
          console.error('[NotesSlice] Failed to drop a removed note’s cached image:', cacheError);
        });
      }

      // The removal is confirmed: the copy no longer holds the note.
      await saveNotesCopy(userId, requestedInSession);

      // MessageList early-returns its empty state before the virtualized list
      // whose onRowsRendered is the only caller of onLoadMore, so an emptied
      // window would strand the user on an empty thread with history behind it.
      // Saved older notes waiting on the device join instead of a server read.
      if (get().notes.length === 0 && savedOlderOf(userId, requestedInSession)) {
        await joinSavedPage(userId, requestedInSession, NOTES_PAGE_SIZE);
        // Lowered only while this session and this removal still own the flag.
        if (
          willEmptyWindow &&
          ownsSession(userId, requestedInSession) &&
          notesLoadTicket === removalTicket
        ) {
          set({ notesIsLoading: false });
        }
      } else if (get().notes.length === 0 && get().notesHasMore) {
        await get().fetchNotes();
      } else if (willEmptyWindow) {
        set({ notesIsLoading: false });
      }

      // Deliberately NOT cleared on success. The marker exists for a read whose
      // SELECT was evaluated server-side before this removal committed, and such a
      // read can resolve after this action returns -- both read paths sample the
      // list only after their own await. Clearing here would drop the guard at
      // exactly the moment it is still load-bearing, letting a page that was
      // already in flight prepend the note the user just removed. Note ids are
      // uuids and are never reused, and signedOutState() resets the list, so
      // keeping it costs one string per removal for the session.
    },

    /**
     * Edit the words of a note this account sent, server first: nothing on
     * screen changes until `edit_love_note` accepts, and then the note keeps
     * its id, `created_at` and place, with the new words and `edited_at`, and
     * the copy is rewritten. Refused, before any request, for a note that is
     * not a confirmed server row (sending, queued, failed) and while known
     * offline (no edit is ever queued). The server alone decides the sender
     * and the 15 minutes.
     */
    editNote: async (noteId: string, content: string) => {
      const { userId, authSessionVersion } = get();
      if (!userId) throw new NotesEditError('failed', NOTE_EDIT_FAILED_MESSAGE);

      const target = get().notes.find((note) => note.id === noteId);
      // A queued note carries its tempId until the server confirms it
      if (!target || !isConfirmedNote(target)) {
        throw new NotesEditError('failed', NOTE_EDIT_FAILED_MESSAGE);
      }

      if (knownOffline()) throw new NotesEditError('offline', NOTE_EDIT_NEEDS_CONNECTION);

      let data: unknown;
      let error: unknown;
      try {
        ({ data, error } = await supabase
          .rpc('edit_love_note', { p_note_id: noteId, p_content: content })
          .abortSignal(requestTimeout()));
      } catch (thrown) {
        error = thrown;
      }

      // Sign Out sits on the same screen: an answer for the outgoing session
      // writes nothing.
      if (!ownsSession(userId, authSessionVersion)) return;

      if (error) {
        if (
          typeof error === 'object' &&
          'code' in error &&
          error.code === NOTE_EDIT_TOO_LATE_CODE
        ) {
          set({ notesError: NOTE_EDIT_TOO_LATE_MESSAGE });
          throw new NotesEditError('too-late', NOTE_EDIT_TOO_LATE_MESSAGE, { cause: error });
        }
        console.error('[NotesSlice] Error editing note:', error);
        throw new NotesEditError('failed', bannerSentence(error, NOTE_EDIT_FAILED_MESSAGE), {
          cause: error,
        });
      }

      const row = (Array.isArray(data) ? data[0] : data) as
        { id?: unknown; content?: unknown; edited_at?: unknown } | null | undefined;
      if (!row || typeof row.content !== 'string' || typeof row.edited_at !== 'string') {
        console.error('[NotesSlice] Edit answered without the edited note:', data);
        throw new NotesEditError('failed', NOTE_EDIT_FAILED_MESSAGE);
      }
      const edited = { content: row.content, edited_at: row.edited_at };

      set((state) => ({
        notes: state.notes.map((note) => (note.id === noteId ? { ...note, ...edited } : note)),
      }));
      noteEdited(noteId);
      const copySaved = saveNotesCopy(userId, authSessionVersion);

      // The receiver's open thread shows the edit live (epic 18, story 2). The
      // session was re-checked above, after the RPC's await, so the account
      // that saved the edit is the one whose partner link authorizes the send.
      // Best effort: not awaited, and a refused or failed send never fails a
      // save the server has accepted. No push and no bell poke: an edit
      // announces nothing (INV-4).
      void broadcastEdit(target.to_user_id, { id: noteId, ...edited });

      await copySaved;
    },

    applyPartnerEdit: (edit, partnerId) => {
      // Captured now, synchronously: the copy is written for this session only.
      const { userId, authSessionVersion } = get();
      if (!userId) {
        logger.debug('[NotesSlice] Ignored a partner edit: nobody is signed in');
        return false;
      }

      const shown = get().notes.find((note) => note.id === edit.id && isConfirmedNote(note));
      if (!shown) {
        // A read that is out may answer with the row as it was before the
        // edit: it takes the held words when it lands (`editsOut`). No read
        // out: its page brings the note edited when it loads.
        for (const editedSince of editsOut) {
          const earlier = editedSince.get(edit.id);
          if (!earlier || isLaterEdit(edit.edited_at, earlier.edited_at)) {
            editedSince.set(edit.id, { ...edit, partnerId });
          }
        }
        // A saved older note waiting to join the thread (`savedOlder`) takes
        // the edit now, by the same rule, so it joins with the new words and
        // the copy keeps them (DW-728). The thread itself does not change.
        const waiting = savedOlderOf(userId, authSessionVersion);
        const saved = waiting?.notes.find((note) => note.id === edit.id);
        const words = saved
          ? partnerEditWords(saved, { ...edit, partnerId }, userId, saved.edited_at)
          : null;
        if (waiting && words) {
          set(
            waitingOlder(
              userId,
              authSessionVersion,
              waiting.notes.map((note) => (note.id === edit.id ? { ...note, ...words } : note))
            )
          );
          void saveNotesCopy(userId, authSessionVersion);
        }
        logger.debug('[NotesSlice] A partner edit names a note the thread does not show:', edit.id);
        return false;
      }

      // The stored note decides, never the wire: only the partner's note to
      // this account.
      if (shown.from_user_id !== partnerId || shown.to_user_id !== userId) {
        logger.debug('[NotesSlice] Ignored an edit of a note the partner did not send:', edit.id);
        return false;
      }

      if (!isLaterEdit(edit.edited_at, shown.edited_at)) {
        logger.debug('[NotesSlice] Ignored an edit no newer than the words shown:', edit.id);
        return false;
      }

      // The words and the edited time only (INV-2): id, sender, receiver,
      // picture, times, reply day and place stay.
      set((state) => ({
        notes: state.notes.map((note) =>
          note.id === shown.id && isConfirmedNote(note)
            ? { ...note, content: edit.content, edited_at: edit.edited_at }
            : note
        ),
      }));
      noteEdited(edit.id);
      void saveNotesCopy(userId, authSessionVersion);
      return true;
    },

    /**
     * Cleanup all preview URLs from notes
     * Call on component unmount to prevent memory leaks
     */
    cleanupPreviewUrls: () => {
      const { notes } = get();
      revokePreviewUrlsFromNotes(notes);

      const previewCount = notes.filter((n) => n.imagePreviewUrl?.startsWith('blob:')).length;
      if (previewCount > 0) {
        logger.debug('[NotesSlice] Cleaned up', previewCount, 'preview URLs');
      }
    },

    /**
     * Remove a failed message from the notes array
     * Cleans up any associated preview URLs
     *
     * Throws, with a message written for a person, unless the note is loaded,
     * still failed, and not being resent: a delete confirmed while a Retry is
     * in flight would drop the note and its queue row as the resend lands.
     */
    removeFailedMessage: (tempId: string) => {
      const { notes } = get();
      const failedNote = notes.find((n) => n.tempId === tempId);

      if (!failedNote) {
        throw new Error(NOTE_NOT_LOADED_MESSAGE);
      }
      if (!failedNote.error || failedNote.sending || retriesInFlight.has(tempId)) {
        throw new Error('That message is sending again');
      }

      if (failedNote?.imagePreviewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(failedNote.imagePreviewUrl);
      }

      set((state) => ({
        notes: state.notes.filter((n) => n.tempId !== tempId),
      }));

      // A queued note leaves the queue too, or a reload would bring it back.
      if (failedNote?.queued) {
        queuedNoteTaps.delete(tempId);
        removeQueuedNote(tempId).catch((error: unknown) => {
          console.error('[NotesSlice] Failed to remove a note from the queue:', error);
        });
      }

      logger.debug('[NotesSlice] Removed failed message:', tempId);
    },

    /**
     * Send the signed-in account's queued notes, oldest first (see
     * `drainOnce`). Called after each enqueue and by `App.tsx` on start, on
     * the `online` event and on the 5-minute interval, and by its own
     * backoff timer after a transient failure while online. Skipped while the
     * device is known to be offline. Never throws.
     */
    drainQueuedNotes: () => {
      if (drainInFlight) {
        drainRequested = true;
        // Nothing sends from this tab while it waits for another, so a note
        // just composed or retried waits too.
        if (waitingForLock) settleWaitingNotes();
        return drainInFlight;
      }
      const run = (async () => {
        // Yield first, so `drainInFlight` is set before this can finish.
        await Promise.resolve();
        // What the last pass that ran ended on; decides the retry below.
        let outcome: DrainPassOutcome | 'offline' | null = null;
        try {
          do {
            drainRequested = false;
            if (knownOffline()) {
              settleWaitingNotes();
              outcome = 'offline';
              break;
            }
            // Whatever the pass did (sent, stopped on a transient failure,
            // found the queue unreadable, or lost the lock to another tab),
            // nothing is sending from this tab once it ends.
            const pass = await withSyncLock(NOTE_QUEUE_LOCK, drainOnce);
            settleWaitingNotes();
            if (pass.ran) outcome = pass.result;
            if (!pass.ran) {
              // Another context holds the queue and may send this tab's notes.
              // Once it lets go, pass again: that sends what it left and
              // confirms what it sent.
              waitingForLock = true;
              try {
                await waitForSyncLock(NOTE_QUEUE_LOCK);
              } finally {
                waitingForLock = false;
              }
              drainRequested = true;
            } else {
              await confirmNotesSentElsewhere();
            }
          } while (drainRequested);

          // A transient stop while online retries on a backoff; a completed
          // pass resets it. Known offline, the `online` event drains instead.
          const { userId, authSessionVersion } = get();
          if (outcome === 'done' || outcome === 'offline') {
            cancelDrainRetry();
          } else if (outcome === 'transient' && userId && !knownOffline()) {
            scheduleDrainRetry(userId, authSessionVersion);
          }
        } catch (error) {
          console.error('[NotesSlice] Note queue drain failed:', error);
        } finally {
          drainInFlight = null;
        }
      })();
      drainInFlight = run;
      return run;
    },
  };
};
