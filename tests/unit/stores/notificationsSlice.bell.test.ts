/**
 * The bell's history in `notificationsSlice` (epic 12, story 12.1): `bellLines`
 * from the `bell-lines` local copy and the server, `markBellKindRead` online and
 * offline, the kept visit (`bell-pending-reads`) sent first with its own moment,
 * the identity re-check, and sign-out. Real local copies in fake-indexeddb, the
 * Supabase client and the history service mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const fetchNotificationLines = vi.hoisted(() => vi.fn());
const markNotificationsRead = vi.hoisted(() => vi.fn());

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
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
import type { BellLine } from '../../../src/services/notificationHistoryService';
import {
  BELL_LINES_COPY_KIND,
  BELL_PENDING_READS_COPY_KIND,
  bellLinesForPartner,
} from '../../../src/stores/slices/notificationsSlice';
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
  it('marks up to now, then re-reads the lines', async () => {
    useAppStore.setState({ bellLines: [UNREAD], bellLinesLoaded: true });
    markNotificationsRead.mockResolvedValue(3);
    fetchNotificationLines.mockResolvedValue([READ]);

    await state().markBellKindRead('love_note');

    expect(markNotificationsRead).toHaveBeenCalledTimes(1);
    expect(markNotificationsRead).toHaveBeenCalledWith('love_note');
    expect(state().bellLines).toEqual([READ]);
    expect(await savedLines()).toEqual([READ]);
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
    expect(await savedPending()).toEqual({ love_note: expect.any(String) });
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

      expect(markNotificationsRead.mock.calls).toEqual([['love_note', '2026-11-29T10:00:00.000Z']]);
      expect(await savedPending()).toEqual({ love_note: '2026-11-29T10:05:00.000Z' });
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
    const pending = (await savedPending()) as { love_note: string };
    expect(Date.parse(pending.love_note)).toBeGreaterThanOrEqual(before);
    expect(state().bellLines).toHaveLength(1);
    expect(state().bellLines[0]).toMatchObject({ isRead: true, readAt: pending.love_note });
    expect(await savedLines()).toEqual([UNREAD]);
  });

  it('shows nothing and leaves the saved copy alone before the lines are loaded', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    setOnline(false);

    await state().markBellKindRead('love_note');

    expect(state().bellLines).toEqual([]);
    expect(await savedLines()).toEqual([UNREAD]);
    expect(await savedPending()).toEqual({ love_note: expect.any(String) });
  });

  it('shows read on the saved copy at a later offline load, and leaves the copy as it was', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD, READ]);
    setOnline(false);
    await state().markBellKindRead('love_note');
    const { love_note: visitedAt } = (await savedPending()) as { love_note: string };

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
    const { love_note: visitedAt } = (await savedPending()) as { love_note: string };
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
    const kept = (await savedPending()) as { love_note: string };
    setOnline(true);
    markNotificationsRead.mockRejectedValue(new Error('boom'));
    fetchNotificationLines.mockResolvedValue([UNREAD]);

    await state().loadBellLines();

    expect(await savedPending()).toEqual(kept);
    expect(state().bellLines).toHaveLength(1);
    expect(state().bellLines[0]).toMatchObject({ isRead: true, readAt: kept.love_note, count: 3 });
    expect(await savedLines()).toEqual([UNREAD]);
  });

  it('keeps only the latest of two visits', async () => {
    // Only the clock is faked: IndexedDB and the store need the real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      setOnline(false);
      vi.setSystemTime(new Date('2026-11-29T10:00:00.000Z'));
      await state().markBellKindRead('love_note');
      expect(await savedPending()).toEqual({ love_note: '2026-11-29T10:00:00.000Z' });

      vi.setSystemTime(new Date('2026-11-29T10:05:00.000Z'));
      await state().markBellKindRead('love_note');
      expect(await savedPending()).toEqual({ love_note: '2026-11-29T10:05:00.000Z' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('is sent before a later online visit marks, so a note after the first stays unread', async () => {
    setOnline(false);
    await state().markBellKindRead('love_note');
    const { love_note: visitedAt } = (await savedPending()) as { love_note: string };
    setOnline(true);
    markNotificationsRead.mockResolvedValue(0);

    await state().markBellKindRead('love_note');

    expect(markNotificationsRead.mock.calls).toEqual([
      ['love_note', visitedAt],
      ['love_note'],
    ]);
    expect(await savedPending()).toBeNull();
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
