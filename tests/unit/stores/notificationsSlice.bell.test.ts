/**
 * The bell's lines in `notificationsSlice` (epic 12, stories 12.1 and 12.2):
 * `bellLines` from the `bell-lines` local copy and the server, a copy saved
 * before story 12.2, the partner rule, sign-out, and a bell call that runs out
 * of time. Marking lines read is in `notificationsSlice.bell.reads.test.ts`;
 * the shared accounts, lines and copy helpers are in
 * `notificationsBellFixture.ts`. Real local copies in fake-indexeddb, the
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
    readLocalCopy: vi.fn(actual.readLocalCopy),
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
import {
  A,
  B,
  PARTNER,
  OLD_PARTNER,
  line,
  UNREAD,
  READ,
  REQUEST,
  state,
  clearCopies,
  savedLines,
  savedPending,
  kept,
  linkTo,
  holdNextCopyRead,
  type KeptCopy,
} from './notificationsBellFixture';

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

describe('showSavedBellLines (awaited by start-up)', () => {
  const VISITED_AT = '2026-11-29T10:00:00.000Z';

  it('lays the saved copy on the store, online too, and asks the server nothing', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD, READ]);

    await expect(state().showSavedBellLines()).resolves.toBeUndefined();

    expect(state().bellLines).toEqual([UNREAD, READ]);
    expect(state().bellLinesLoaded).toBe(true);
    expect(fetchNotificationLines).not.toHaveBeenCalled();
    expect(markNotificationsRead).not.toHaveBeenCalled();
  });

  it('shows a visit kept for later on the saved lines, and sends nothing', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD, READ]);
    await writeLocalCopy(A, BELL_PENDING_READS_COPY_KIND, { love_note: kept(VISITED_AT) });

    await state().showSavedBellLines();

    expect(state().bellLines).toEqual([
      { ...UNREAD, key: `visit:${VISITED_AT}:${UNREAD.key}`, isRead: true, readAt: VISITED_AT },
      READ,
    ]);
    expect(state().bellLinesLoaded).toBe(true);
    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(await savedPending()).toEqual({ love_note: kept(VISITED_AT) });
    expect(await savedLines()).toEqual([UNREAD, READ]);
  });

  it('leaves lines already loaded as they are', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    useAppStore.setState({ bellLines: [READ], bellLinesLoaded: true });

    await state().showSavedBellLines();

    expect(state().bellLines).toEqual([READ]);
  });

  it("keeps a server answer that lands while the device's copy is read", async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    const copyRead = holdNextCopyRead();

    const shown = state().showSavedBellLines();
    await vi.waitFor(() => expect(readLocalCopyStatus).toHaveBeenCalledTimes(1));
    useAppStore.setState({ bellLines: [READ], bellLinesLoaded: true });
    copyRead.settle();
    await shown;

    expect(state().bellLines).toEqual([READ]);
  });

  it('writes nothing when the account changes while the copy is read', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    const copyRead = holdNextCopyRead();

    const shown = state().showSavedBellLines();
    await vi.waitFor(() => expect(readLocalCopyStatus).toHaveBeenCalledTimes(1));
    state().clearAuth();
    state().setAuthUser(B);
    copyRead.settle();
    await shown;

    expect(state().bellLines).toEqual([]);
    expect(state().bellLinesLoaded).toBe(false);
  });

  it('leaves the lines not loaded when no copy, or a malformed one, is saved', async () => {
    await state().showSavedBellLines();
    expect(state().bellLinesLoaded).toBe(false);

    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [{ nope: true }]);
    await state().showSavedBellLines();

    expect(state().bellLines).toEqual([]);
    expect(state().bellLinesLoaded).toBe(false);
  });

  it('reads nothing from the device when signed out', async () => {
    state().clearAuth();
    await accountDeletesSettled(vi.mocked(deleteAccountCopies));
    vi.mocked(readLocalCopy).mockClear();

    await expect(state().showSavedBellLines()).resolves.toBeUndefined();

    expect(readLocalCopy).not.toHaveBeenCalled();
    expect(state().bellLines).toEqual([]);
    expect(state().bellLinesLoaded).toBe(false);
  });

  it('shows the saved lines as saved when the device read of the kept visits fails', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD, READ]);
    await writeLocalCopy(A, BELL_PENDING_READS_COPY_KIND, { love_note: kept(VISITED_AT) });
    // The lines are read inside localCopy's own module, so the next read through
    // this mock is the kept visits': it fails as the real read does, by its answer.
    vi.mocked(readLocalCopyStatus).mockResolvedValueOnce({ status: 'failed' });

    await expect(state().showSavedBellLines()).resolves.toBeUndefined();

    expect(vi.mocked(readLocalCopyStatus).mock.calls).toEqual([[A, BELL_PENDING_READS_COPY_KIND]]);
    expect(state().bellLines).toEqual([UNREAD, READ]);
    expect(state().bellLinesLoaded).toBe(true);
    expect(await savedPending()).toEqual({ love_note: kept(VISITED_AT) });
  });

  // No device read rejects today: `readLocalCopyStatus` catches every error and
  // answers `failed`. This pins the action's own catch, which keeps start-up
  // going should a read ever throw.
  it('never throws if a device read ever rejects (none does today), so start-up goes on', async () => {
    await writeLocalCopy(A, BELL_LINES_COPY_KIND, [UNREAD]);
    const failure = new Error('the database is closing');
    vi.mocked(readLocalCopyStatus).mockRejectedValueOnce(failure);

    await expect(state().showSavedBellLines()).resolves.toBeUndefined();

    expect(state().bellLines).toEqual([]);
    expect(state().bellLinesLoaded).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      '[Notifications] Could not read the saved bell lines:',
      failure
    );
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
