/**
 * The bell's history in `notificationsSlice` (epic 12, stories 12.1 and 12.2):
 * `bellLines` from the `bell-lines` local copy and the server, `markBellKindRead`
 * online and offline, `markBellLineRead` for a date line, the kept visit and
 * kept date taps (`bell-pending-reads`) sent first, a copy saved before story
 * 12.2, the partner rule, the identity re-check, and sign-out. Real local copies in fake-indexeddb, the
 * Supabase client and the history service mocked; the time-limit tests run the
 * real service over the mocked client, so a call that runs out of time takes
 * the slice's failure path and the bell's chain moves on.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const fetchNotificationLines = vi.hoisted(() => vi.fn());
const markNotificationsRead = vi.hoisted(() => vi.fn());
const markNotificationItemRead = vi.hoisted(() => vi.fn());
const rpc = vi.hoisted(() => vi.fn());

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: vi.fn(),
    auth: {},
    channel: vi.fn(),
    removeChannel: vi.fn(),
    rpc: (...args: unknown[]) => rpc(...args),
  },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return {
    ...actual,
    deleteAccountCopies: vi.fn(actual.deleteAccountCopies),
    readLocalCopyStatus: vi.fn(actual.readLocalCopyStatus),
  };
});
vi.mock('../../../src/services/imageCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/imageCache')>();
  return { ...actual, deleteAccountImages: vi.fn(actual.deleteAccountImages) };
});
vi.mock('../../../src/services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

vi.mock('../../../src/services/notificationHistoryService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/notificationHistoryService')>()),
  fetchNotificationLines: (...args: unknown[]) => fetchNotificationLines(...args),
  markNotificationsRead: (...args: unknown[]) => markNotificationsRead(...args),
  markNotificationItemRead: (...args: unknown[]) => markNotificationItemRead(...args),
}));

import { openMyLoveDB } from '../../../src/services/dbSchema';
import { cancelDateReminders } from '../../../src/services/dateReminders';
import { deleteAccountImages } from '../../../src/services/imageCache';
import {
  deleteAccountCopies,
  readLocalCopy,
  readLocalCopyStatus,
  refreshLocalCopy,
  writeLocalCopy,
} from '../../../src/services/localCopy';
import { moodService } from '../../../src/services/moodService';
import type { BellLine, NotificationKind } from '../../../src/services/notificationHistoryService';
import {
  BELL_LINES_COPY_KIND,
  BELL_PENDING_READS_COPY_KIND,
  bellLinesForPartner,
} from '../../../src/stores/slices/notificationsSlice';
import { PARTNER_COPY_KIND } from '../../../src/stores/slices/partnerSlice';
import { useAppStore } from '../../../src/stores/useAppStore';
import { accountDeletesSettled, deferred, setOnline } from './accountDataFixtures';

const A = 'USER-A-ID';
const B = 'USER-B-ID';
const PARTNER = 'PARTNER-1';
const OLD_PARTNER = 'PARTNER-0';

function line(overrides: Partial<BellLine> = {}): BellLine {
  return {
    key: `love_note:${PARTNER}`,
    kind: 'love_note',
    partnerId: PARTNER,
    partnerName: 'Jessie',
    count: 3,
    latestAt: '2026-11-01T10:00:00.000Z',
    isRead: false,
    readAt: null,
    detail: null,
    ...overrides,
  };
}

const UNREAD = line();
const READ = line({
  key: 'batch-1',
  count: 2,
  isRead: true,
  readAt: '2026-11-01T09:00:00.000Z',
  latestAt: '2026-11-01T08:00:00.000Z',
});

function state() {
  return useAppStore.getState();
}

async function clearCopies(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

const savedLines = (userId: string = A) => readLocalCopy<unknown>(userId, BELL_LINES_COPY_KIND);
const savedPending = (userId: string = A) =>
  readLocalCopy<unknown>(userId, BELL_PENDING_READS_COPY_KIND);

/** A visit as the pending-reads copy keeps it: its moment, tagged with the partner it was made with. */
const kept = (at: unknown, partnerId: string | null = PARTNER) => ({ at, partner_id: partnerId });
type KeptCopy = Record<string, { at: string; partner_id: string | null }>;

/** Link the signed-in account to `id`, as a loaded partner answer does. */
const linkTo = (id: string) =>
  useAppStore.setState({
    partner: { id, email: 'p@example.com', displayName: 'Jessie', linkedSince: null, birthday: null },
    partnerKnown: true,
  });

/** Hold the next local-copy status read open until the returned gate settles. */
function holdNextCopyRead() {
  const gate = deferred<void>();
  const status = vi.mocked(readLocalCopyStatus);
  const real = status.getMockImplementation()!;
  status.mockImplementationOnce(async (...args) => {
    await gate.promise;
    return real(...args);
  });
  return gate;
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(moodService, 'deleteSyncedForUser');
  setOnline(true);
  state().clearAuth();
  state().setAuthUser(A);
  linkTo(PARTNER);
  await clearCopies();
});

afterEach(async () => {
  await accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser),
    vi.mocked(cancelDateReminders)
  );
  vi.restoreAllMocks();
  await clearCopies();
});

describe('loadBellLines', () => {
  it('shows the saved copy at once offline, and asks the server nothing', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD, READ]);
    setOnline(false);

    await state().loadBellLines();

    expect(state().bellLines).toEqual([UNREAD, READ]);
    expect(state().bellLinesLoaded).toBe(true);
    expect(fetchNotificationLines).not.toHaveBeenCalled();
  });

  it("replaces state and copy with the server's lines, and saves them", async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [READ]);
    fetchNotificationLines.mockResolvedValue([UNREAD]);

    await state().loadBellLines();

    expect(state().bellLines).toEqual([UNREAD]);
    expect(await savedLines()).toEqual([UNREAD]);
  });

  it('saves "nothing" when the server says there are no lines', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    fetchNotificationLines.mockResolvedValue([]);

    await state().loadBellLines();

    expect(state().bellLines).toEqual([]);
    expect(await savedLines()).toEqual([]);
  });

  it('keeps what is shown and the copy when the read fails', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    fetchNotificationLines.mockRejectedValue(new Error('boom'));

    await state().loadBellLines();

    expect(state().bellLines).toEqual([UNREAD]);
    expect(await savedLines()).toEqual([UNREAD]);
    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Failed to load the bell lines:',
      expect.any(Error)
    );
  });

  it('ignores a malformed saved copy', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [{ nope: true }]);
    setOnline(false);

    await state().loadBellLines();

    expect(state().bellLines).toEqual([]);
    expect(state().bellLinesLoaded).toBe(false);
  });

  it("never shows another account's saved copy", async () => {
    await writeLocalCopy(B, BELL_LINES_COPY_KIND, [UNREAD]);
    setOnline(false);

    await state().loadBellLines();

    expect(state().bellLines).toEqual([]);
  });

  it('is what the bell-lines local-copy refresher runs', async () => {
    fetchNotificationLines.mockResolvedValue([UNREAD]);

    await refreshLocalCopy(BELL_LINES_COPY_KIND);

    expect(state().bellLines).toEqual([UNREAD]);
  });

  it('drops a read that lands after a sign-out or an account switch', async () => {
    const answer = deferred<BellLine[]>();
    fetchNotificationLines.mockReturnValue(answer.promise);

    const loading = state().loadBellLines();
    await vi.waitFor(() => expect(fetchNotificationLines).toHaveBeenCalled());
    state().clearAuth();
    state().setAuthUser(B);
    answer.settle([UNREAD]);
    await loading;

    expect(state().bellLines).toEqual([]);
    expect(await savedLines(A)).toBeNull();
    expect(await savedLines(B)).toBeNull();
  });

  it('does nothing when signed out', async () => {
    state().clearAuth();

    await state().loadBellLines();

    expect(fetchNotificationLines).not.toHaveBeenCalled();
  });
});

describe('markBellKindRead, online', () => {
  it("marks up to the visit's moment, sent as its age, then re-reads the lines", async () => {
    vi.spyOn(performance, 'now').mockReturnValue(1_000);
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    markNotificationsRead.mockResolvedValue(3);
    fetchNotificationLines.mockResolvedValue([READ]);

    await state().markBellKindRead('love_note');

    expect(markNotificationsRead).toHaveBeenCalledTimes(1);
    // No wall-clock time: the server marks up to its own now minus the age.
    expect(markNotificationsRead).toHaveBeenCalledWith('love_note', undefined, { visitAgeMs: 0 });
    expect(state().bellLines).toEqual([READ]);
    expect(await savedLines()).toEqual([READ]);
  });

  it("sends the visit's age when the mark waits behind a read, not the moment it runs", async () => {
    let mono = 1_000;
    vi.spyOn(performance, 'now').mockImplementation(() => mono);
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    const stuckRead = deferred<BellLine[]>();
    fetchNotificationLines.mockReturnValueOnce(stuckRead.promise).mockResolvedValue([READ]);
    markNotificationsRead.mockResolvedValue(3);

    const loading = state().loadBellLines();
    await vi.waitFor(() => expect(fetchNotificationLines).toHaveBeenCalledTimes(1));
    // The visit happens while the read holds the bell's chain.
    mono = 5_000;
    const marking = state().markBellKindRead('love_note');
    // The read answers a minute later; only then does the mark run.
    mono = 65_000;
    stuckRead.settle([UNREAD]);
    await loading;
    await marking;

    expect(markNotificationsRead.mock.calls).toEqual([['love_note', undefined, { visitAgeMs: 60_000 }]]);
  });

  it('does not re-read when nothing was marked and nothing shows unread', async () => {
    useAppStore.setState({ bellLines: [READ], bellLinesLoaded: true });
    markNotificationsRead.mockResolvedValue(0);

    await state().markBellKindRead('love_note');

    expect(fetchNotificationLines).not.toHaveBeenCalled();
  });

  it('re-reads when the server marked something the screen did not show', async () => {
    markNotificationsRead.mockResolvedValue(1);
    fetchNotificationLines.mockResolvedValue([READ]);

    await state().markBellKindRead('love_note');

    expect(state().bellLines).toEqual([READ]);
  });

  it('leaves the line unread, logs, and keeps the visit when the call fails', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    markNotificationsRead.mockRejectedValue(new Error('boom'));

    await state().markBellKindRead('love_note');

    expect(state().bellLines).toEqual([UNREAD]);
    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Could not mark the bell lines read:',
      expect.any(Error)
    );
    expect(await savedPending()).toEqual({ love_note: kept(expect.any(String)) });
  });

  it('does nothing when signed out', async () => {
    state().clearAuth();

    await state().markBellKindRead('love_note');

    expect(markNotificationsRead).not.toHaveBeenCalled();
  });

  it("never marks for the next account when the session changes while a kept visit is looked up", async () => {
    const gate = holdNextCopyRead();

    const marking = state().markBellKindRead('love_note');
    await vi.waitFor(() => expect(readLocalCopyStatus).toHaveBeenCalled());
    state().clearAuth();
    state().setAuthUser(B);
    gate.settle();
    await marking;

    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(await savedPending(B)).toBeNull();
  });

  it('keeps the newer visit when sending an earlier kept one fails', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      setOnline(false);
      vi.setSystemTime(new Date('2026-11-29T10:00:00.000Z'));
      await state().markBellKindRead('love_note');
      setOnline(true);
      markNotificationsRead.mockRejectedValue(new Error('boom'));
      vi.setSystemTime(new Date('2026-11-29T10:05:00.000Z'));

      await state().markBellKindRead('love_note');

      expect(markNotificationsRead.mock.calls).toEqual([
        ['love_note', '2026-11-29T10:00:00.000Z', { partnerId: PARTNER }],
      ]);
      expect(await savedPending()).toEqual({ love_note: kept('2026-11-29T10:05:00.000Z') });
      expect(console.error).toHaveBeenCalledWith(
        '[Notifications] Could not send a kept visit:',
        expect.any(Error)
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('an offline visit', () => {
  it('keeps the moment it happened, sends nothing, shows the kind read and leaves the copy as it was', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    setOnline(false);
    const before = Date.now();

    await state().markBellKindRead('love_note');

    expect(markNotificationsRead).not.toHaveBeenCalled();
    const pending = (await savedPending()) as KeptCopy;
    expect(pending.love_note.partner_id).toBe(PARTNER);
    expect(Date.parse(pending.love_note.at)).toBeGreaterThanOrEqual(before);
    expect(state().bellLines).toHaveLength(1);
    expect(state().bellLines[0]).toMatchObject({ isRead: true, readAt: pending.love_note.at });
    expect(await savedLines()).toEqual([UNREAD]);
  });

  it('shows nothing and leaves the saved copy alone before the lines are loaded', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    setOnline(false);

    await state().markBellKindRead('love_note');

    expect(state().bellLines).toEqual([]);
    expect(await savedLines()).toEqual([UNREAD]);
    expect(await savedPending()).toEqual({ love_note: kept(expect.any(String)) });
  });

  it('shows read on the saved copy at a later offline load, and leaves the copy as it was', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD, READ]);
    setOnline(false);
    await state().markBellKindRead('love_note');
    const { at: visitedAt } = ((await savedPending()) as KeptCopy).love_note;

    await state().loadBellLines();

    expect(state().bellLines).toHaveLength(2);
    expect(state().bellLines[0]).toMatchObject({ isRead: true, readAt: visitedAt, count: 3 });
    expect(state().bellLines[1]).toEqual(READ);
    expect(await savedLines()).toEqual([UNREAD, READ]);
  });

  it('is not saved for the outgoing account when it signs out while the visit is kept', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    setOnline(false);
    const gate = holdNextCopyRead();

    const marking = state().markBellKindRead('love_note');
    await vi.waitFor(() => expect(readLocalCopyStatus).toHaveBeenCalled());
    state().clearAuth();
    await accountDeletesSettled(vi.mocked(deleteAccountCopies));
    state().setAuthUser(B);
    gate.settle();
    await marking;

    expect(await savedPending(A)).toBeNull();
    expect(await savedPending(B)).toBeNull();
    expect(state().bellLines).toEqual([]);
  });

  it('is sent first, with its own time, on the next read, then forgotten', async () => {
    const calls: string[] = [];
    setOnline(false);
    await state().markBellKindRead('love_note');
    const { at: visitedAt } = ((await savedPending()) as KeptCopy).love_note;
    setOnline(true);
    markNotificationsRead.mockImplementation(async (_kind: string, at?: string) => {
      calls.push(`mark:${at}`);
      return 1;
    });
    fetchNotificationLines.mockImplementation(async () => {
      calls.push('fetch');
      return [UNREAD, READ];
    });

    await state().loadBellLines();

    expect(calls).toEqual([`mark:${visitedAt}`, 'fetch']);
    expect(state().bellLines).toEqual([UNREAD, READ]);
    expect(await savedPending()).toBeNull();
  });

  it('stays kept when sending fails, and the read still goes ahead, showing the visit', async () => {
    setOnline(false);
    await state().markBellKindRead('love_note');
    const saved = (await savedPending()) as KeptCopy;
    setOnline(true);
    markNotificationsRead.mockRejectedValue(new Error('boom'));
    fetchNotificationLines.mockResolvedValue([UNREAD]);

    await state().loadBellLines();

    expect(await savedPending()).toEqual(saved);
    expect(state().bellLines).toHaveLength(1);
    expect(state().bellLines[0]).toMatchObject({ isRead: true, readAt: saved.love_note.at, count: 3 });
    expect(await savedLines()).toEqual([UNREAD]);
  });

  it('keeps only the latest of two visits', async () => {
    // Only the clock is faked: IndexedDB and the store need the real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      setOnline(false);
      vi.setSystemTime(new Date('2026-11-29T10:00:00.000Z'));
      await state().markBellKindRead('love_note');
      expect(await savedPending()).toEqual({ love_note: kept('2026-11-29T10:00:00.000Z') });

      vi.setSystemTime(new Date('2026-11-29T10:05:00.000Z'));
      await state().markBellKindRead('love_note');
      expect(await savedPending()).toEqual({ love_note: kept('2026-11-29T10:05:00.000Z') });
    } finally {
      vi.useRealTimers();
    }
  });

  it('is sent before a later online visit marks, so a note after the first stays unread', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-29T10:00:00.000Z'));
      setOnline(false);
      await state().markBellKindRead('love_note');
      const { at: visitedAt } = ((await savedPending()) as KeptCopy).love_note;
      setOnline(true);
      markNotificationsRead.mockResolvedValue(0);
      vi.setSystemTime(new Date('2026-11-29T10:05:00.000Z'));
      vi.spyOn(performance, 'now').mockReturnValue(1_000);

      await state().markBellKindRead('love_note');

      // The kept visit with its own moment; the online one with its age.
      expect(markNotificationsRead.mock.calls).toEqual([
        ['love_note', visitedAt, { partnerId: PARTNER }],
        ['love_note', undefined, { visitAgeMs: 0 }],
      ]);
      expect(await savedPending()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a kept visit and the partner it was made with', () => {
  /** An offline visit at `at`, kept; resolves once it is saved. */
  async function keepVisitAt(at: string, kind: NotificationKind = 'love_note') {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(at));
      setOnline(false);
      await state().markBellKindRead(kind);
    } finally {
      vi.useRealTimers();
    }
  }

  it('is sent with the partner it was made with after a re-link, and forgotten when the server reads nothing', async () => {
    linkTo(OLD_PARTNER);
    await keepVisitAt('2026-11-29T10:00:00.000Z');
    expect(await savedPending()).toEqual({
      love_note: kept('2026-11-29T10:00:00.000Z', OLD_PARTNER),
    });

    // The device has not heard of the re-link yet, or has: the server decides.
    linkTo(PARTNER);
    setOnline(true);
    markNotificationsRead.mockResolvedValue(0);
    fetchNotificationLines.mockResolvedValue([UNREAD]);
    await state().loadBellLines();

    expect(markNotificationsRead.mock.calls).toEqual([
      ['love_note', '2026-11-29T10:00:00.000Z', { partnerId: OLD_PARTNER }],
    ]);
    expect(await savedPending()).toBeNull();
    expect(state().bellLines).toEqual([UNREAD]);
  });

  it('a visit made while unlinked is dropped unsent once the account is linked', async () => {
    useAppStore.setState({ partner: null, partnerKnown: true });
    await keepVisitAt('2026-11-29T10:00:00.000Z');
    expect(await savedPending()).toEqual({ love_note: kept('2026-11-29T10:00:00.000Z', null) });

    linkTo(PARTNER);
    setOnline(true);
    fetchNotificationLines.mockResolvedValue([UNREAD]);
    await state().loadBellLines();

    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(await savedPending()).toBeNull();
  });

  it('on a cold start before the partner copy has loaded, is tagged with the saved partner copy', async () => {
    // Offline straight onto Love Notes: the store has no partner answer yet.
    useAppStore.setState({ partner: null, partnerKnown: false });
    await writeLocalCopy(A, PARTNER_COPY_KIND, {
      status: 'linked',
      partner: {
        id: PARTNER,
        email: 'p@example.com',
        displayName: 'Jessie',
        linkedSince: null,
        birthday: null,
      },
    });
    await keepVisitAt('2026-11-29T10:00:00.000Z');

    expect(await savedPending()).toEqual({ love_note: kept('2026-11-29T10:00:00.000Z', PARTNER) });

    linkTo(PARTNER);
    setOnline(true);
    markNotificationsRead.mockResolvedValue(1);
    fetchNotificationLines.mockResolvedValue([READ]);
    await state().loadBellLines();

    expect(markNotificationsRead.mock.calls).toEqual([
      ['love_note', '2026-11-29T10:00:00.000Z', { partnerId: PARTNER }],
    ]);
    expect(await savedPending()).toBeNull();
  });

  it('with no partner known anywhere, is kept as { at } and sent with no partner, never dropped', async () => {
    useAppStore.setState({ partner: null, partnerKnown: false });
    await keepVisitAt('2026-11-29T10:00:00.000Z');

    // Not the bare time a visit saved before the partner tag holds.
    expect(await savedPending()).toEqual({ love_note: { at: '2026-11-29T10:00:00.000Z' } });

    setOnline(true);
    markNotificationsRead.mockResolvedValue(1);
    fetchNotificationLines.mockResolvedValue([READ]);
    await state().loadBellLines();

    expect(markNotificationsRead.mock.calls).toEqual([['love_note', '2026-11-29T10:00:00.000Z']]);
    expect(await savedPending()).toBeNull();
  });

  it("shows read offline only the lines of the partner it was made with", async () => {
    const oldLine = line({ key: `love_note:${OLD_PARTNER}`, partnerId: OLD_PARTNER });
    useAppStore.setState({ bellLines: [UNREAD, oldLine], bellLinesLoaded: true });
    linkTo(OLD_PARTNER);
    setOnline(false);

    await state().markBellKindRead('love_note');

    expect(state().bellLines.map((l) => [l.partnerId, l.isRead])).toEqual([
      [PARTNER, false],
      [OLD_PARTNER, true],
    ]);
  });

  it('sends a partner-request visit kept while unlinked after the account is linked', async () => {
    useAppStore.setState({ partner: null, partnerKnown: true });
    setOnline(false);
    await state().markBellKindRead('partner_request');
    const { at: visitedAt } = ((await savedPending()) as KeptCopy).partner_request;

    linkTo(PARTNER);
    setOnline(true);
    markNotificationsRead.mockResolvedValue(1);
    fetchNotificationLines.mockResolvedValue([]);
    await state().loadBellLines();

    expect(markNotificationsRead.mock.calls).toEqual([['partner_request', visitedAt]]);
    expect(await savedPending()).toBeNull();
  });
});

describe('an arrival mark when the device clock runs behind the server', () => {
  // The real service over a mocked client, answering as mark_notifications_read
  // (20261129070000) and get_notification_lines do, on a server clock 5 s
  // ahead of the device's.
  const SERVER_AHEAD_MS = 5_000;
  const serverNow = () => Date.now() + SERVER_AHEAD_MS;
  let note: { createdAt: number; readAt: number | null };

  beforeEach(async () => {
    const actual = await vi.importActual<
      typeof import('../../../src/services/notificationHistoryService')
    >('../../../src/services/notificationHistoryService');
    fetchNotificationLines.mockImplementation(actual.fetchNotificationLines);
    markNotificationsRead.mockImplementation(actual.markNotificationsRead);

    // The partner's note lands on the server now: after the device's "now".
    note = { createdAt: serverNow(), readAt: null };
    const answer = (fn: string, args: Record<string, unknown>) => {
      if (fn === 'mark_notifications_read') {
        const now = serverNow();
        const cutoff =
          typeof args.p_visit_age_ms === 'number'
            ? now - Math.max(args.p_visit_age_ms, 0)
            : Math.min(typeof args.p_seen_at === 'string' ? Date.parse(args.p_seen_at) : now, now);
        if (note.readAt !== null || note.createdAt > cutoff) return 0;
        note.readAt = now;
        return 1;
      }
      return [
        {
          line_key: `love_note:${PARTNER}`,
          kind: 'love_note',
          partner_id: PARTNER,
          partner_name: 'Jessie',
          item_count: 1,
          latest_at: new Date(note.createdAt).toISOString(),
          is_read: note.readAt !== null,
          read_at: note.readAt === null ? null : new Date(note.readAt).toISOString(),
          detail: null,
        },
      ];
    };
    rpc.mockImplementation((fn: string, args: Record<string, unknown> = {}) => {
      const settle = () => Promise.resolve({ data: answer(fn, args), error: null });
      return {
        abortSignal: () => settle(),
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          settle().then(resolve, reject),
      };
    });
  });

  it('reads the line the person is looking at, which arrived after the device clock says it is', async () => {
    await state().loadBellLines();
    expect(state().bellLines).toMatchObject([{ kind: 'love_note', isRead: false }]);

    // Love Notes is open: the arrival mark runs at once.
    await state().markBellKindRead('love_note');

    expect(note.readAt).not.toBeNull();
    expect(state().bellLines).toMatchObject([{ kind: 'love_note', isRead: true }]);
    expect(rpc).toHaveBeenCalledWith('mark_notifications_read', {
      p_kind: 'love_note',
      p_visit_age_ms: expect.any(Number),
    });
  });
});

describe('sign-out', () => {
  it('leaves no lines and no kept visit of that account', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    setOnline(false);
    await state().markBellKindRead('love_note');
    expect(await savedPending()).not.toBeNull();

    state().clearAuth();
    await accountDeletesSettled(vi.mocked(deleteAccountCopies));

    expect(state().bellLines).toEqual([]);
    expect(state().bellLinesLoaded).toBe(false);
    expect(await savedLines()).toBeNull();
    expect(await savedPending()).toBeNull();
  });
});

describe('bellLinesForPartner', () => {
  const lines = [UNREAD, line({ key: 'old', partnerId: OLD_PARTNER })];

  it('shows the account\'s saved lines while no partner answer is known', () => {
    expect(bellLinesForPartner(lines, null, false)).toEqual(lines);
  });

  it("shows only the current partner's lines once known", () => {
    expect(bellLinesForPartner(lines, PARTNER, true)).toEqual([UNREAD]);
  });

  it('shows none once the account is known to be unlinked', () => {
    expect(bellLinesForPartner(lines, null, true)).toEqual([]);
  });
});

const EVENT = line({
  key: 'item-event-1',
  kind: 'event',
  count: 1,
  detail: 'Paris trip',
  latestAt: '2026-11-29T09:00:00.000Z',
});
const REMINDER = line({
  key: 'item-reminder-1',
  kind: 'date_reminder',
  count: 1,
  detail: 'Tomorrow: Paris trip',
  latestAt: '2026-11-29T09:30:00.000Z',
});
const REQUEST = line({
  key: 'item-request-1',
  kind: 'partner_request',
  partnerId: 'STRANGER',
  partnerName: 'Casey',
  count: 1,
});

describe('a copy saved before story 12.2', () => {
  it('reads a line with no detail as detail null, and drops a line of a kind it does not know', async () => {
    const { detail: _detail, ...old } = UNREAD;
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [old, { ...old, key: 'x', kind: 'future_kind' }]);
    setOnline(false);

    await state().loadBellLines();

    expect(state().bellLines).toEqual([UNREAD]);
    expect(state().bellLinesLoaded).toBe(true);
  });

  it('drops a kept visit saved as { love_note: ISO } (no partner tag) unsent, and reads no kept taps', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    await writeLocalCopy(A, BELL_PENDING_READS_COPY_KIND, { love_note: '2026-11-29T12:00:00.000Z' });
    fetchNotificationLines.mockResolvedValue([UNREAD]);

    await state().loadBellLines();

    // Whose lines it covered is unknown, so it is never sent: they stay unread.
    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(markNotificationItemRead).not.toHaveBeenCalled();
    expect(await savedPending()).toBeNull();
    expect(state().bellLines).toEqual([UNREAD]);
  });
});

describe('markBellLineRead', () => {
  it('reads one date line on the server, then re-reads', async () => {
    useAppStore.setState({ bellLines: [EVENT, REMINDER], bellLinesLoaded: true });
    markNotificationItemRead.mockResolvedValue(1);
    fetchNotificationLines.mockResolvedValue([
      { ...EVENT, isRead: true, readAt: '2026-11-29T10:00:00.000Z' },
      REMINDER,
    ]);

    await state().markBellLineRead(EVENT);

    expect(markNotificationItemRead).toHaveBeenCalledTimes(1);
    expect(markNotificationItemRead).toHaveBeenCalledWith('item-event-1');
    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(state().bellLines.map((l) => [l.key, l.isRead])).toEqual([
      ['item-event-1', true],
      ['item-reminder-1', false],
    ]);
  });

  it('does nothing for a line already read, a line of another kind, or when signed out', async () => {
    await state().markBellLineRead({ ...EVENT, isRead: true, readAt: '2026-11-29T10:00:00.000Z' });
    await state().markBellLineRead(UNREAD);
    await state().markBellLineRead(REQUEST);
    state().clearAuth();
    await state().markBellLineRead(EVENT);

    expect(markNotificationItemRead).not.toHaveBeenCalled();
  });

  it('keeps the item and shows the line read when offline, leaving the saved copy as it was', async () => {
    useAppStore.setState({ bellLines: [EVENT, REMINDER], bellLinesLoaded: true });
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [EVENT, REMINDER]);
    setOnline(false);

    await state().markBellLineRead(EVENT);

    expect(markNotificationItemRead).not.toHaveBeenCalled();
    expect(state().bellLines[0]).toMatchObject({ key: 'item-event-1', isRead: true });
    expect(state().bellLines[1]).toMatchObject({ key: 'item-reminder-1', isRead: false });
    expect(await savedPending()).toEqual({ items: ['item-event-1'] });
    expect(await savedLines()).toEqual([EVENT, REMINDER]);
  });

  it('keeps the item and shows the line read when the call fails, and logs', async () => {
    useAppStore.setState({ bellLines: [EVENT], bellLinesLoaded: true });
    markNotificationItemRead.mockRejectedValue(new Error('boom'));

    await state().markBellLineRead(EVENT);

    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Could not mark the bell line read:',
      expect.any(Error)
    );
    expect(state().bellLines[0]).toMatchObject({ isRead: true });
    expect(await savedPending()).toEqual({ items: ['item-event-1'] });
  });

  it('keeps each tapped item once, beside a kept visit', async () => {
    useAppStore.setState({ bellLines: [EVENT, REMINDER], bellLinesLoaded: true });
    setOnline(false);

    await state().markBellKindRead('photo');
    await state().markBellLineRead(EVENT);
    await state().markBellLineRead(EVENT);
    await state().markBellLineRead(REMINDER);

    expect(await savedPending()).toEqual({
      photo: kept(expect.any(String)),
      items: ['item-event-1', 'item-reminder-1'],
    });
  });

  it('shows the kept items read at a later load, online or off, and sends them first', async () => {
    await writeLocalCopy(A, BELL_PENDING_READS_COPY_KIND, { items: ['item-event-1'] });
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [EVENT, REMINDER]);
    setOnline(false);

    await state().loadBellLines();
    expect(state().bellLines.map((l) => [l.key, l.isRead])).toEqual([
      ['item-event-1', true],
      ['item-reminder-1', false],
    ]);

    setOnline(true);
    markNotificationItemRead.mockResolvedValue(1);
    fetchNotificationLines.mockResolvedValue([
      { ...EVENT, isRead: true, readAt: '2026-11-29T10:00:00.000Z' },
      REMINDER,
    ]);
    await state().loadBellLines();

    expect(markNotificationItemRead).toHaveBeenCalledWith('item-event-1');
    expect(fetchNotificationLines).toHaveBeenCalledTimes(1);
    expect(markNotificationItemRead.mock.invocationCallOrder[0]).toBeLessThan(
      fetchNotificationLines.mock.invocationCallOrder[0]
    );
    expect(await savedPending()).toBeNull();
  });

  it('keeps a kept item when sending it fails, and still reads the lines', async () => {
    await writeLocalCopy(A, BELL_PENDING_READS_COPY_KIND, {
      photo: kept('2026-11-29T10:00:00.000Z'),
      items: ['item-event-1'],
    });
    markNotificationsRead.mockResolvedValue(1);
    markNotificationItemRead.mockRejectedValue(new Error('boom'));
    fetchNotificationLines.mockResolvedValue([EVENT]);

    await state().loadBellLines();

    // The visit was sent and forgotten; the tap stays.
    expect(await savedPending()).toEqual({ items: ['item-event-1'] });
    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Could not send a kept tap:',
      expect.any(Error)
    );
    expect(state().bellLines[0]).toMatchObject({ isRead: true });
  });

  it('never marks for the next account when the session changes while the kept reads are looked up', async () => {
    const gate = holdNextCopyRead();

    const marking = state().markBellLineRead(EVENT);
    await vi.waitFor(() => expect(readLocalCopyStatus).toHaveBeenCalled());
    state().clearAuth();
    state().setAuthUser(B);
    gate.settle();
    await marking;

    expect(markNotificationItemRead).not.toHaveBeenCalled();
    expect(await savedPending(B)).toBeNull();
  });
});

describe('markBellKindRead for the other kinds', () => {
  it('reads a visit to Photos (the photo kind) and shows its line read offline', async () => {
    const photo = line({ key: `photo:${PARTNER}`, kind: 'photo', count: 2 });
    useAppStore.setState({ bellLines: [photo, UNREAD], bellLinesLoaded: true });
    setOnline(false);

    await state().markBellKindRead('photo');

    expect(state().bellLines[0]).toMatchObject({ kind: 'photo', isRead: true });
    expect(state().bellLines[1]).toMatchObject({ kind: 'love_note', isRead: false });
    expect(await savedPending()).toEqual({ photo: kept(expect.any(String)) });
  });

  it("reads a single-item kind's lines, each of them, with the visit", async () => {
    const nudge = line({ key: 'item-n1', kind: 'daily_nudge', count: 1 });
    const answered = line({ key: 'item-b1', kind: 'daily_both_answered', count: 1 });
    useAppStore.setState({ bellLines: [nudge, answered, EVENT], bellLinesLoaded: true });
    setOnline(false);

    await state().markBellKindRead('daily_nudge');
    await state().markBellKindRead('daily_both_answered');

    expect(state().bellLines.map((l) => [l.kind, l.isRead])).toEqual([
      ['daily_nudge', true],
      ['daily_both_answered', true],
      ['event', false],
    ]);
  });
});

describe('bellLinesForPartner: partner requests', () => {
  const lines = [UNREAD, REQUEST, line({ key: 'old', partnerId: OLD_PARTNER })];

  it('shows a partner request whoever sent it, linked or unlinked', () => {
    expect(bellLinesForPartner(lines, PARTNER, true)).toEqual([UNREAD, REQUEST]);
    expect(bellLinesForPartner(lines, null, true)).toEqual([REQUEST]);
  });
});

describe('a bell call that runs out of time', () => {
  /** One RPC as the real service sends it; it settles only when its signal aborts, or with `answer`. */
  interface Call {
    fn: string;
    signal: AbortSignal | null;
  }

  let calls: Call[];
  let timeouts: AbortController[];
  let answers: Record<string, unknown>;

  beforeEach(async () => {
    const actual = await vi.importActual<
      typeof import('../../../src/services/notificationHistoryService')
    >('../../../src/services/notificationHistoryService');
    fetchNotificationLines.mockImplementation(actual.fetchNotificationLines);
    markNotificationsRead.mockImplementation(actual.markNotificationsRead);
    markNotificationItemRead.mockImplementation(actual.markNotificationItemRead);

    calls = [];
    timeouts = [];
    answers = {};
    // requestTimeout()'s signal, fired by the test instead of after 30 s.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
      const controller = new AbortController();
      timeouts.push(controller);
      return controller.signal;
    });
    // A call with no answer set never answers: only its abort settles it, with
    // the error postgrest-js resolves an aborted fetch to. A call sent with no
    // signal would wait for ever.
    rpc.mockImplementation((fn: string) => {
      const call: Call = { fn, signal: null };
      calls.push(call);
      const settle = () =>
        new Promise((resolve) => {
          if (fn in answers) return resolve({ data: answers[fn], error: null });
          call.signal?.addEventListener('abort', () =>
            resolve({ data: null, error: { message: 'TimeoutError: signal timed out', code: '' } })
          );
        });
      return {
        abortSignal: (signal: AbortSignal) => {
          call.signal = signal;
          return settle();
        },
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          settle().then(resolve, reject),
      };
    });
  });

  const timeOut = (index: number) =>
    timeouts[index].abort(new DOMException('signal timed out', 'TimeoutError'));

  it('fails a stuck read, keeps what is shown, and lets the mark queued behind it run', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);

    const loading = state().loadBellLines();
    const marking = state().markBellKindRead('love_note');
    await vi.waitFor(() => expect(timeouts).toHaveLength(1));
    // The mark waits on the bell's chain behind the stuck read.
    expect(calls.map((call) => call.fn)).toEqual(['get_notification_lines']);

    timeOut(0);
    await loading;

    expect(state().bellLines).toEqual([UNREAD]);
    expect(await savedLines()).toEqual([UNREAD]);
    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Failed to load the bell lines:',
      expect.objectContaining({ message: 'TimeoutError: signal timed out' })
    );

    // The mark now goes out; its own time runs out too, so the visit is kept to resend.
    await vi.waitFor(() =>
      expect(calls.map((call) => call.fn)).toEqual(['get_notification_lines', 'mark_notifications_read'])
    );
    timeOut(1);
    await marking;

    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Could not mark the bell lines read:',
      expect.objectContaining({ message: 'TimeoutError: signal timed out' })
    );
    expect(await savedPending()).toEqual({ love_note: kept(expect.any(String)) });
    expect(state().bellLines).toEqual([UNREAD]);
  });

  it('runs the next read at once after a timed-out mark, and sends the kept visit with it', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });

    const marking = state().markBellKindRead('love_note');
    await vi.waitFor(() => expect(timeouts).toHaveLength(1));
    timeOut(0);
    await marking;
    const saved = (await savedPending()) as KeptCopy;
    expect(saved).toEqual({ love_note: kept(expect.any(String)) });

    answers = { mark_notifications_read: 3, get_notification_lines: [] };
    await state().loadBellLines();

    expect(calls.map((call) => call.fn)).toEqual([
      'mark_notifications_read',
      'mark_notifications_read',
      'get_notification_lines',
    ]);
    expect(rpc).toHaveBeenLastCalledWith('get_notification_lines');
    expect(rpc).toHaveBeenNthCalledWith(2, 'mark_notifications_read', {
      p_kind: 'love_note',
      p_seen_at: saved.love_note.at,
      p_partner_id: PARTNER,
    });
    expect(await savedPending()).toBeNull();
    expect(state().bellLines).toEqual([]);
  });

  it('keeps a tapped date line to resend when its mark runs out of time', async () => {
    const dateLine = line({ key: 'item-e1', kind: 'event', count: 1, detail: 'Paris trip' });
    useAppStore.setState({ bellLines: [dateLine], bellLinesLoaded: true });

    const marking = state().markBellLineRead(dateLine);
    await vi.waitFor(() => expect(timeouts).toHaveLength(1));
    expect(calls.map((call) => call.fn)).toEqual(['mark_notification_item_read']);
    timeOut(0);
    await marking;

    expect(await savedPending()).toEqual({ items: ['item-e1'] });
    expect(state().bellLines).toEqual([
      expect.objectContaining({ key: 'item-e1', isRead: true }),
    ]);
  });
});
