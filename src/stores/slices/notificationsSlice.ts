/**
 * Notifications Slice
 *
 * Push switches (story 3.7): `pushPreferences` holds the account's
 * `public.push_preferences` row (a missing row reads as all on). It is NOT
 * persisted: Settings' push section calls `loadPushPreferences` when it opens,
 * and `setPushPreference` writes one column server first, then updates state.
 * `signedOutState()` clears both fields. Story 4.3 added the date reminders'
 * switch to the row (`dateReminders`) and keeps the whole row as the local copy
 * of kind `push-preferences`, filled only from a successful read or a
 * confirmed write (a failed read never writes or clears it), so the shell can
 * plan the reminders offline. `loadPushPreferences` shows that copy at once,
 * online or offline, while nothing is loaded, so the switches stay usable
 * offline and after a failed read. The kind's refresher runs
 * `loadPushPreferences` only in a shell with the local-notifications plugin,
 * so the web and an older shell never read the table on their own.
 *
 * The bell's history (epic 12, story 12.1): `bellLines` holds the account's
 * lines as the server grouped them (`get_notification_lines`), loaded from the
 * `bell-lines` local copy first and then the server, on start, on `online`, and
 * on the partner's `notifications_changed` poke. `showSavedBellLines` does the
 * first step alone; the app's start-up (`initializeApp`) awaits it, so the saved
 * lines, and with them the bell's dot, are there before the start-up screen
 * ends. A visit to the place a kind
 * points to reads that kind (`markBellKindRead`): online it asks the server and
 * re-reads; offline, or when the call fails, it keeps the moment of the visit
 * in the `bell-pending-reads` copy (`{ [kind]?: { at: ISO, partner_id }, items?:
 * string[] }`, the latest visit of a kind wins) and the refresher sends it first
 * on the next read, so notes that arrived after the visit stay unread. A kept
 * visit is tagged with the partner it was made with and is sent only while that
 * is still the partner: it is sent with that partner and the server marks
 * nothing when it is no longer the current one (`keptVisitFate`), so after a
 * re-link made elsewhere it never reads the new partner's lines. Until it is sent,
 * every set of lines shown (the saved copy's or the server's) shows the lines
 * it covers read; the copy itself holds server answers only. Read state, not
 * unsent content: a sign-out may drop it. Both fields go in `signedOutState()`.
 *
 * Story 12.2 added every other kind. Photos, partner kinds and daily kinds are
 * read by a visit (`markBellKindRead`, called by `useBellVisitReads` and the
 * bell's tap). A date line (an event, an anniversary, a date reminder) is read
 * by a tap on that one line only (`markBellLineRead`), whose item id is kept in
 * the pending copy's `items` while offline or while the call fails.
 */

import { requireOnline } from '../../services/accountDataError';
import { serializeAccountDataWrite } from '../../services/accountDataQueue';
import { hasNativeReminders } from '../../services/dateReminders';
import {
  deleteLocalCopy,
  readLocalCopy,
  readLocalCopyStatus,
  registerLocalCopy,
  writeLocalCopy,
} from '../../services/localCopy';
import {
  type BellLine,
  type NotificationKind,
  fetchNotificationLines,
  isDateKind,
  isNotificationKind,
  markNotificationItemRead,
  markNotificationsRead,
} from '../../services/notificationHistoryService';
import {
  type PushPreferenceKey,
  type PushPreferences,
  pushPreferencesService,
} from '../../services/pushPreferencesService';
import { BELL_PENDING_READS_LOCK, withWaitingLock } from '../../services/syncLock';
import { readSavedPartner } from './partnerSlice';
import type { AppStateCreator } from '../types';
import { isOnline } from '../../api/errorHandlers';

export interface NotificationsSlice {
  /**
   * The account's push switches, from `public.push_preferences` via its local
   * copy. `null` until the saved copy or the server has answered; a failed read
   * leaves what is shown as it was.
   */
  pushPreferences: PushPreferences | null;
  /**
   * The last `loadPushPreferences` failed and nothing is shown (no saved copy,
   * no earlier answer); the section disables its rows.
   */
  pushPreferencesLoadFailed: boolean;

  /**
   * Load the account's push switches: the saved copy first (online or offline,
   * only while nothing is loaded), then the server's row when online. Never
   * throws. A failed read keeps what is shown and sets
   * `pushPreferencesLoadFailed` only when nothing is.
   */
  loadPushPreferences: () => Promise<void>;
  /**
   * Set one push switch. Server first, then state. Throws:
   * `AccountDataError('offline')` without a connection, and the save's error.
   */
  setPushPreference: (key: PushPreferenceKey, enabled: boolean) => Promise<void>;

  /**
   * The bell's lines for the signed-in account: New first, then Old newest
   * first. Empty until the saved copy or the server has answered. A line is
   * tagged with its partner; the bell shows only the current partner's.
   */
  bellLines: BellLine[];
  /** Whether `bellLines` came from an answer (the saved copy's or the server's), even an empty one. */
  bellLinesLoaded: boolean;

  /**
   * Load the bell's lines: the saved copy first (while nothing is loaded), then,
   * online, any pending read of a visit made while offline, then the server's
   * lines. Never throws. A failed read keeps what is shown.
   */
  loadBellLines: () => Promise<void>;
  /**
   * Lay the saved bell lines on the store, any visit still kept applied, with
   * no server read and nothing sent. Only while nothing is loaded: a server
   * answer is newer. Only for the session that asked. Never throws. Start-up
   * awaits it (`initializeApp`), so the bell's dot is on the first frame.
   */
  showSavedBellLines: () => Promise<void>;
  /**
   * The person visited the place `kind` points to: read every line of that
   * kind. Online it marks on the server and re-reads. Offline, or when the call
   * fails, it keeps the moment of the visit to send later. Offline only, and
   * only once the lines are loaded, the kind's lines also show read on this
   * screen at once; the saved copy is left as it was, and every later load
   * shows the kept visit until it is sent. Never throws.
   */
  markBellKindRead: (kind: NotificationKind) => Promise<void>;
  /**
   * The person tapped a date line (an event, an anniversary or a date
   * reminder): read that one line. Online it asks the server and re-reads.
   * Offline, or when the call fails, it keeps the item's id to send later and
   * shows the line read at once. Nothing for a line already read or of another
   * kind. Never throws.
   */
  markBellLineRead: (line: BellLine) => Promise<void>;
}

/** Local-copy kind for the bell's lines (the whole `BellLine[]`). */
export const BELL_LINES_COPY_KIND = 'bell-lines';

/**
 * Local-copy kind for reads not yet sent: `{ [kind]?: { at: ISO time of the
 * visit, partner_id: the partner it was made with, null unlinked }, items?:
 * tapped date items' ids }`. A copy saved before the partner tag holds a
 * kind's time alone (`{ [kind]?: ISO }`).
 */
export const BELL_PENDING_READS_COPY_KIND = 'bell-pending-reads';

/**
 * A visit not yet sent: its moment, and the partner it was made with (`null`
 * while unlinked; absent when neither the store nor the saved partner copy
 * knew one, saved as `{ at }`). `legacy` marks a visit saved as a bare time
 * before the tag, whose partner is unknowable: it is dropped unsent.
 */
interface KeptVisit {
  at: string;
  partnerId?: string | null;
  legacy?: true;
}

/** Visits not yet sent (one per kind) and tapped date items not yet sent. */
interface PendingReads {
  visits: Partial<Record<NotificationKind, KeptVisit>>;
  items: string[];
}

/** The key that holds the tapped items in the saved pending-reads copy; no kind is named so. */
const PENDING_ITEMS_KEY = 'items';

function isBellLine(value: object): value is BellLine {
  const line = value as Record<string, unknown>;
  return (
    typeof line.key === 'string' &&
    isNotificationKind(line.kind) &&
    typeof line.partnerId === 'string' &&
    (line.partnerName === null || typeof line.partnerName === 'string') &&
    typeof line.count === 'number' &&
    typeof line.latestAt === 'string' &&
    typeof line.isRead === 'boolean' &&
    (line.readAt === null || typeof line.readAt === 'string') &&
    // A copy saved before story 12.2 has no `detail`; it reads as null.
    (line.detail === null || typeof line.detail === 'string')
  );
}

/**
 * A saved bell-lines copy: an array of well-formed lines, otherwise `null`. A
 * line of a kind this build does not know is dropped (a newer build saved it),
 * and a line saved before story 12.2 gets `detail: null`.
 */
function parseSavedBellLines(value: unknown): BellLine[] | null {
  if (!Array.isArray(value)) return null;
  const lines: BellLine[] = [];
  for (const entry of value) {
    if (typeof entry === 'object' && entry !== null) {
      const record = entry as Record<string, unknown>;
      if (typeof record.kind === 'string' && !isNotificationKind(record.kind)) continue;
      const line = { ...record, detail: record.detail ?? null };
      if (!isBellLine(line)) return null;
      lines.push(line);
    } else {
      return null;
    }
  }
  return lines;
}

/**
 * A saved pending-reads copy: only known kinds with a parseable time are kept
 * as visits, and `items` keeps its string ids.
 */
function parsePendingReads(value: unknown): PendingReads {
  const pending: PendingReads = { visits: {}, items: [] };
  if (typeof value !== 'object' || value === null) return pending;
  for (const [key, at] of Object.entries(value as Record<string, unknown>)) {
    if (key === PENDING_ITEMS_KEY) {
      if (Array.isArray(at)) {
        pending.items = at.filter((id): id is string => typeof id === 'string' && id !== '');
      }
    } else if (isNotificationKind(key)) {
      const visit = parseKeptVisit(at);
      if (visit) pending.visits[key] = visit;
    }
  }
  return pending;
}

const isTime = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

/**
 * A saved visit: `{ at, partner_id }` (tagged), `{ at }` (no partner was known
 * at the visit), or a time alone (saved before the tag: legacy).
 */
function parseKeptVisit(value: unknown): KeptVisit | null {
  if (typeof value === 'string') return isTime(value) ? { at: value, legacy: true } : null;
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  if (!isTime(record.at)) return null;
  if (!('partner_id' in record)) return { at: record.at };
  const partnerId = record.partner_id;
  if (partnerId !== null && typeof partnerId !== 'string') return null;
  return { at: record.at, partnerId };
}

/**
 * The copy's saved shape: each visit as `{ at, partner_id }`, `{ at }` when no
 * partner was known, or its time alone when legacy (so it stays legacy), and
 * `items` only while some are kept.
 */
function serializePendingReads(pending: PendingReads): Record<string, unknown> {
  const visits = Object.fromEntries(
    Object.entries(pending.visits).map(([kind, visit]) => [
      kind,
      visit.legacy
        ? visit.at
        : visit.partnerId === undefined
          ? { at: visit.at }
          : { at: visit.at, partner_id: visit.partnerId },
    ])
  );
  return {
    ...visits,
    ...(pending.items.length > 0 ? { [PENDING_ITEMS_KEY]: pending.items } : {}),
  };
}

/**
 * Whether a kept visit of `kind` is sent, and with which partner. The server,
 * not this device, decides whether that partner is still the current one: the
 * device learns of a re-link made elsewhere only from the partner read's
 * answer, which may land after the visit is sent, so a visit sent with
 * another partner marks nothing (0) and is then forgotten like any sent one.
 * A partner request is read whoever sent it, linked or not (as the server and
 * `bellLinesForPartner` treat it), so it is sent with no partner. A visit with
 * no partner known at the time is sent with none, as before the tag. A visit
 * made while unlinked (`null`) could read nothing then, and is dropped, so
 * it never reads a partner linked since. A legacy visit (a bare time) is
 * dropped: whose lines it covered is unknowable, and the safe reading is to
 * leave them unread for the next visit.
 */
function keptVisitFate(
  kind: NotificationKind,
  visit: KeptVisit
): { send: false } | { send: true; partnerId?: string } {
  if (kind === 'partner_request') return { send: true };
  if (visit.legacy || visit.partnerId === null) return { send: false };
  return visit.partnerId === undefined ? { send: true } : { send: true, partnerId: visit.partnerId };
}

function isPendingEmpty(pending: PendingReads): boolean {
  return Object.keys(pending.visits).length === 0 && pending.items.length === 0;
}

/**
 * The lines as a kept visit leaves them: the kind's unread lines no newer than
 * the visit, of the partner it was made with (any sender for a partner
 * request, any partner when none was known), show read, as the server will
 * answer once it is sent. A visit that is never sent (legacy, or made while
 * unlinked) shows nothing read.
 */
function showVisit(lines: BellLine[], kind: NotificationKind, visit: KeptVisit): BellLine[] {
  const { at: visitedAt, partnerId, legacy } = visit;
  const visitedMs = Date.parse(visitedAt);
  const covers = (line: BellLine) =>
    kind === 'partner_request' ||
    (!legacy && (partnerId === undefined || line.partnerId === partnerId));
  return lines.map((line) =>
    line.kind === kind && !line.isRead && Date.parse(line.latestAt) <= visitedMs && covers(line)
      ? { ...line, key: `visit:${visitedAt}:${line.key}`, isRead: true, readAt: visitedAt }
      : line
  );
}

/**
 * The lines as the kept taps leave them: each unread line whose item id was
 * tapped shows read (at the moment it is shown, so it heads Old).
 */
function showItems(lines: BellLine[], itemIds: readonly string[]): BellLine[] {
  if (itemIds.length === 0) return lines;
  const ids = new Set(itemIds);
  const readAt = new Date().toISOString();
  return lines.map((line) =>
    !line.isRead && isDateKind(line.kind) && ids.has(line.key) ? { ...line, isRead: true, readAt } : line
  );
}

/** The saved bell-lines copy for `userId`, or `null` (absent, failed or malformed). */
export async function readSavedBellLines(userId: string): Promise<BellLine[] | null> {
  return parseSavedBellLines(await readLocalCopy<unknown>(userId, BELL_LINES_COPY_KIND));
}

/**
 * The bell's lines for one partner: a line saved for another partner is hidden
 * once the partner is known (a loaded answer, linked or not), except a partner
 * request, which shows whoever sent it and while unlinked. While nothing has
 * answered, the account's own saved lines show. The server applies the same rule.
 */
export function bellLinesForPartner(
  lines: readonly BellLine[],
  partnerId: string | null,
  partnerKnown: boolean
): BellLine[] {
  if (!partnerKnown) return [...lines];
  return lines.filter(
    (line) => line.kind === 'partner_request' || (partnerId !== null && line.partnerId === partnerId)
  );
}

/** Local-copy kind for the account's push switches (the whole `PushPreferences` row). */
export const PUSH_PREFERENCES_COPY_KIND = 'push-preferences';

const PUSH_PREFERENCE_KEYS: readonly (keyof PushPreferences)[] = [
  'loveNotes',
  'moods',
  'photos',
  'pokesAndKisses',
  'partnerRequests',
  'dates',
  'dateReminders',
  'dailyNudge',
  'dailyReminder',
  'dailyBothAnswered',
];

/** Keys a saved copy may lack, because they came after it was written; each reads as on. */
const DEFAULT_ON_WHEN_MISSING = {
  dates: true,
  dailyNudge: true,
  dailyReminder: true,
  dailyBothAnswered: true,
};

/**
 * A saved push-preferences copy: an object whose ten switches are all
 * booleans, otherwise `null`. A copy saved before the `dates` switch came back
 * (2026-11-05), or before the three daily switches (story 8.4), lacks those keys
 * and reads each as on, the server's default. A copy saved before story 11.2 also
 * holds `dailyQuestion` and `dailyPartnerPicked`; only the listed keys are kept,
 * so both drop out.
 */
function parseSavedPushPreferences(value: unknown): PushPreferences | null {
  if (typeof value !== 'object' || value === null) return null;
  const record: Record<string, unknown> = {
    ...DEFAULT_ON_WHEN_MISSING,
    ...(value as Record<string, unknown>),
  };
  if (!PUSH_PREFERENCE_KEYS.every((key) => typeof record[key] === 'boolean')) return null;
  return Object.fromEntries(
    PUSH_PREFERENCE_KEYS.map((key) => [key, record[key]])
  ) as unknown as PushPreferences;
}

/** The saved push-preferences copy for `userId`, or `null` (absent, failed or malformed). */
export async function readSavedPushPreferences(userId: string): Promise<PushPreferences | null> {
  return parseSavedPushPreferences(await readLocalCopy<unknown>(userId, PUSH_PREFERENCES_COPY_KIND));
}

export const createNotificationsSlice: AppStateCreator<NotificationsSlice> = (set, get, _api) => {
  // Only a shell with the local-notifications plugin needs the date reminders'
  // switch; the web and an older shell make no push_preferences read here.
  registerLocalCopy(PUSH_PREFERENCES_COPY_KIND, () =>
    hasNativeReminders() ? get().loadPushPreferences() : Promise.resolve()
  );

  registerLocalCopy(BELL_LINES_COPY_KIND, () => get().loadBellLines());

  // One chain for the bell's reads and marks: a read that started before a mark
  // would otherwise land after it and show the lines unread again.
  let bellTail: Promise<unknown> = Promise.resolve();
  const serializeBell = <T>(task: () => Promise<T>): Promise<T> => {
    const run = bellTail.then(task, task);
    bellTail = run.catch(() => {});
    return run;
  };

  /** Save the lines as the copy, unless the session ended meanwhile. A failed save is logged. */
  const saveBellLinesCopy = async (userId: string, isCurrent: () => boolean, lines: BellLine[]) => {
    if (!isCurrent()) return;
    try {
      await writeLocalCopy(userId, BELL_LINES_COPY_KIND, lines);
    } catch (error) {
      console.error('[Notifications] Failed to save the bell lines copy:', error);
    }
  };

  /** The lines as shown: every visit and tapped item still kept (not yet sent) applied to them. */
  const withKeptVisits = async (userId: string, lines: BellLine[]): Promise<BellLine[]> => {
    const read = await readLocalCopyStatus<unknown>(userId, BELL_PENDING_READS_COPY_KIND);
    if (read.status !== 'found') return lines;
    const pending = parsePendingReads(read.value);
    const visited = (Object.keys(pending.visits) as NotificationKind[]).reduce(
      (shown, kind) => showVisit(shown, kind, pending.visits[kind]!),
      lines
    );
    return showItems(visited, pending.items);
  };

  /** Write the pending reads back, or delete the copy once nothing is kept. A failed write is logged. */
  const writePendingReads = async (userId: string, pending: PendingReads, failure: string) => {
    try {
      if (isPendingEmpty(pending)) {
        await deleteLocalCopy(userId, BELL_PENDING_READS_COPY_KIND);
      } else {
        await writeLocalCopy(userId, BELL_PENDING_READS_COPY_KIND, serializePendingReads(pending));
      }
    } catch (error) {
      console.error(failure, error);
    }
  };

  /**
   * Lay the saved copy on the store, every visit still kept applied, unless
   * lines are already loaded (a server answer is newer). Answers `false` when
   * the account or the session changed during the device reads, and nothing
   * was written.
   */
  const applySavedBellLines = async (userId: string, isCurrent: () => boolean) => {
    if (get().bellLinesLoaded) return true;
    const saved = await readSavedBellLines(userId);
    const shown = saved && (await withKeptVisits(userId, saved));
    if (!isCurrent()) return false;
    if (shown && !get().bellLinesLoaded) set({ bellLines: shown, bellLinesLoaded: true });
    return true;
  };

  /**
   * Read the server's lines into state and copy: state shows any visit still
   * kept, the copy holds the answer as it came. A failed read keeps what is shown.
   */
  const readBellLines = async (userId: string, isCurrent: () => boolean) => {
    try {
      const lines = await fetchNotificationLines();
      const shown = await withKeptVisits(userId, lines);
      if (!isCurrent()) return;
      set({ bellLines: shown, bellLinesLoaded: true });
      await saveBellLinesCopy(userId, isCurrent, lines);
    } catch (error) {
      console.error('[Notifications] Failed to load the bell lines:', error);
    }
  };

  // Each update of the kept reads below is a read-modify-write of one copy
  // that every open tab shares, so it runs under BELL_PENDING_READS_LOCK
  // (waiting, across tabs): a visit or tap kept in one tab is never lost to
  // another tab's write of what it read before.

  /** Keep the moment of a visit until a mark succeeds; the latest visit wins. */
  const savePendingRead = (
    userId: string,
    isCurrent: () => boolean,
    kind: NotificationKind,
    visit: KeptVisit
  ) =>
    withWaitingLock(BELL_PENDING_READS_LOCK, async () => {
      const read = await readLocalCopyStatus<unknown>(userId, BELL_PENDING_READS_COPY_KIND);
      // A failed read must not overwrite a visit already kept.
      if (read.status === 'failed' || !isCurrent()) return;
      const pending =
        read.status === 'found' ? parsePendingReads(read.value) : parsePendingReads(null);
      await writePendingReads(
        userId,
        { ...pending, visits: { ...pending.visits, [kind]: visit } },
        '[Notifications] Failed to keep the visit for later:'
      );
    });

  /** Keep a tapped date item's id until the server has read it. */
  const savePendingItem = (userId: string, isCurrent: () => boolean, itemId: string) =>
    withWaitingLock(BELL_PENDING_READS_LOCK, async () => {
      const read = await readLocalCopyStatus<unknown>(userId, BELL_PENDING_READS_COPY_KIND);
      // A failed read must not overwrite what is already kept.
      if (read.status === 'failed' || !isCurrent()) return;
      const pending =
        read.status === 'found' ? parsePendingReads(read.value) : parsePendingReads(null);
      if (pending.items.includes(itemId)) return;
      await writePendingReads(
        userId,
        { ...pending, items: [...pending.items, itemId] },
        '[Notifications] Failed to keep the tap for later:'
      );
    });

  /** Forget a kept item once it was sent. */
  const clearPendingItem = (userId: string, isCurrent: () => boolean, itemId: string) =>
    withWaitingLock(BELL_PENDING_READS_LOCK, async () => {
      const read = await readLocalCopyStatus<unknown>(userId, BELL_PENDING_READS_COPY_KIND);
      if (read.status !== 'found' || !isCurrent()) return;
      const pending = parsePendingReads(read.value);
      if (!pending.items.includes(itemId)) return;
      await writePendingReads(
        userId,
        { ...pending, items: pending.items.filter((id) => id !== itemId) },
        '[Notifications] Failed to clear the kept tap:'
      );
    });

  /** Forget a kept visit once it was sent, unless a later visit replaced it. */
  const clearPendingRead = (
    userId: string,
    isCurrent: () => boolean,
    kind: NotificationKind,
    sentAt: string
  ) =>
    withWaitingLock(BELL_PENDING_READS_LOCK, async () => {
      const read = await readLocalCopyStatus<unknown>(userId, BELL_PENDING_READS_COPY_KIND);
      if (read.status !== 'found' || !isCurrent()) return;
      const pending = parsePendingReads(read.value);
      if (pending.visits[kind]?.at !== sentAt) return;
      // Only this kind goes; the other kinds' kept visits and the kept items are written back.
      const { [kind]: _sent, ...rest } = pending.visits;
      await writePendingReads(
        userId,
        { ...pending, visits: rest },
        '[Notifications] Failed to clear the kept visit:'
      );
    });

  /**
   * Send every kept visit, each with its own moment, so notes that arrived
   * after it stay unread, then every kept date tap. Each visit goes with the
   * partner it was made with, so the server reads nothing of a partner linked
   * since; a legacy visit, or one made while unlinked, is dropped unsent
   * (`keptVisitFate`). Resolves `false` when one failed (it stays kept).
   */
  const sendPendingReads = async (userId: string, isCurrent: () => boolean): Promise<boolean> => {
    const read = await readLocalCopyStatus<unknown>(userId, BELL_PENDING_READS_COPY_KIND);
    if (read.status !== 'found') return true;
    const pending = parsePendingReads(read.value);
    for (const kind of Object.keys(pending.visits) as NotificationKind[]) {
      const visit = pending.visits[kind];
      if (!visit || !isCurrent()) continue;
      const fate = keptVisitFate(kind, visit);
      if (fate.send) {
        try {
          await (fate.partnerId
            ? markNotificationsRead(kind, visit.at, { partnerId: fate.partnerId })
            : markNotificationsRead(kind, visit.at));
        } catch (error) {
          console.error('[Notifications] Could not send a kept visit:', error);
          return false;
        }
      }
      await clearPendingRead(userId, isCurrent, kind, visit.at);
    }
    for (const itemId of pending.items) {
      if (!isCurrent()) continue;
      try {
        await markNotificationItemRead(itemId);
      } catch (error) {
        console.error('[Notifications] Could not send a kept tap:', error);
        return false;
      }
      await clearPendingItem(userId, isCurrent, itemId);
    }
    return true;
  };

  /** After a confirmed server answer for `userId`: save the row as the copy. A failed save is logged. */
  const savePushPreferencesCopy = async (userId: string, value: PushPreferences) => {
    try {
      await writeLocalCopy(userId, PUSH_PREFERENCES_COPY_KIND, value);
    } catch (error) {
      console.error('[Settings] Failed to save the push settings copy:', error);
    }
  };

  return {
    pushPreferences: null,
    pushPreferencesLoadFailed: false,
    bellLines: [],
    bellLinesLoaded: false,

    loadPushPreferences: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // 1. The saved copy, at once — online or offline. Only while the state is
      // not loaded: a server answer or a confirmed write is newer.
      if (get().pushPreferences === null) {
        const saved = await readSavedPushPreferences(requestedBy);
        if (!isCurrent()) return;
        if (saved && get().pushPreferences === null) {
          set({ pushPreferences: saved, pushPreferencesLoadFailed: false });
        }
      }

      // 2. Offline there is nothing to ask, and nothing worth reporting; the
      // copy (or nothing) stays shown.
      if (!isOnline()) return;

      // 3. The server's row replaces state and copy — only on success.
      try {
        await serializeAccountDataWrite(async () => {
          // The queue may have held this read past a sign-out (DW-750).
          if (!isCurrent()) return;
          const next = await pushPreferencesService.fetchPushPreferences(requestedBy);
          if (!isCurrent()) return;
          set({ pushPreferences: next, pushPreferencesLoadFailed: false });
          await savePushPreferencesCopy(requestedBy, next);
        });
      } catch (error) {
        console.error('[Settings] Failed to load the push settings:', error);
        // Whatever is shown (the saved copy or an earlier answer) stays; only
        // an empty section is flagged, and it disables its rows.
        if (isCurrent() && get().pushPreferences === null) {
          set({ pushPreferencesLoadFailed: true });
        }
      }
    },

    setPushPreference: async (key, enabled) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to change your push settings');
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // Refused before any request, so an offline edit changes nothing.
      requireOnline('Push settings');

      await serializeAccountDataWrite(async () => {
        if (!isCurrent()) return;
        const next = await pushPreferencesService.savePushPreference(requestedBy, key, enabled);
        if (!isCurrent()) return;
        set({ pushPreferences: next, pushPreferencesLoadFailed: false });
        await savePushPreferencesCopy(requestedBy, next);
      });
    },

    loadBellLines: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // 1. The saved copy, at once, online or offline: only while nothing is
      // loaded, since a server answer is newer. A visit kept offline shows.
      // With lines loaded there is no wait here, so a read asked for before a
      // mark in the same turn is still ahead of it on the bell's chain.
      if (!get().bellLinesLoaded && !(await applySavedBellLines(requestedBy, isCurrent))) return;

      // 2. Offline there is nothing to ask; the copy (or nothing) stays shown.
      if (!isOnline()) return;

      // 3. A visit kept while offline goes first, then the server's lines
      // replace state and copy, only on success.
      await serializeBell(async () => {
        if (!isCurrent()) return;
        await sendPendingReads(requestedBy, isCurrent);
        if (!isCurrent()) return;
        await readBellLines(requestedBy, isCurrent);
      });
    },

    showSavedBellLines: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;
      try {
        await applySavedBellLines(requestedBy, isCurrent);
      } catch (error) {
        console.error('[Notifications] Could not read the saved bell lines:', error);
      }
    },

    markBellKindRead: async (kind) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;
      const visitedAt = new Date().toISOString();
      // The visit's moment on a monotonic clock: an online mark sends how long
      // ago it was, never the wall clock, which may run behind the server's.
      const visitedMono = performance.now();
      // The partner this visit is made with, should it be kept: the store's, or
      // on a cold start before the partner copy has loaded, the saved copy's;
      // with neither, none (sent without a partner, as before the tag).
      const visit: KeptVisit = { at: visitedAt };
      const { partner, partnerKnown } = get();
      if (partnerKnown) {
        visit.partnerId = partner?.id ?? null;
      } else {
        const saved = await readSavedPartner(requestedBy);
        if (saved) visit.partnerId = saved.status === 'linked' ? saved.partner.id : null;
      }

      await serializeBell(async () => {
        if (!isCurrent()) return;
        const online = isOnline();

        if (online) {
          try {
            // An earlier visit kept offline is sent first, with its own moment.
            if (await sendPendingReads(requestedBy, isCurrent)) {
              if (!isCurrent()) return;
              // Up to the visit's own moment, not the moment the call runs: a
              // call queued behind another on the chain must leave the lines
              // that arrived after the visit unread. Sent as the visit's age,
              // so the server marks up to its own now minus it; a device clock
              // behind the server's never leaves the line just arrived unread.
              const marked = await markNotificationsRead(kind, undefined, {
                visitAgeMs: performance.now() - visitedMono,
              });
              if (!isCurrent()) return;
              const showsUnread = get().bellLines.some((l) => l.kind === kind && !l.isRead);
              if (marked > 0 || showsUnread) await readBellLines(requestedBy, isCurrent);
              return;
            }
          } catch (error) {
            // The lines stay as they are; the visit is kept below.
            console.error('[Notifications] Could not mark the bell lines read:', error);
          }
        }

        // No connection, or the call failed: the visit counts at the moment it
        // happened, whenever it is sent.
        await savePendingRead(requestedBy, isCurrent, kind, visit);
        if (online || !isCurrent()) return;

        // Offline, nothing will tell the screen: the lines this visit covers
        // show read now, as the server will answer once it is sent. A failed
        // call shows nothing, so the line stays unread. Before the lines are
        // loaded nothing is shown here; the load applies the kept visit. The
        // copy is never written from here: it holds server answers only.
        if (!get().bellLinesLoaded) return;
        set({ bellLines: showVisit(get().bellLines, kind, visit) });
      });
    },

    markBellLineRead: async (line) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      if (line.isRead || !isDateKind(line.kind)) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      await serializeBell(async () => {
        if (!isCurrent()) return;
        const online = isOnline();

        if (online) {
          try {
            // Anything kept while offline goes first.
            if (await sendPendingReads(requestedBy, isCurrent)) {
              if (!isCurrent()) return;
              await markNotificationItemRead(line.key);
              if (!isCurrent()) return;
              await readBellLines(requestedBy, isCurrent);
              return;
            }
          } catch (error) {
            // The tap is kept below and sent with the next read.
            console.error('[Notifications] Could not mark the bell line read:', error);
          }
        }

        // No connection, or the call failed: keep the item to send later and
        // show the line read now. The copy is never written with it: it holds
        // server answers only.
        await savePendingItem(requestedBy, isCurrent, line.key);
        if (!isCurrent() || !get().bellLinesLoaded) return;
        set({ bellLines: showItems(get().bellLines, [line.key]) });
      });
    },
  };
};
