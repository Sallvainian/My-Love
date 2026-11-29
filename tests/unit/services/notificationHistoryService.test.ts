/**
 * The bell's RPC layer (src/services/notificationHistoryService.ts, stories
 * 12.1 and 12.2): how `get_notification_lines` rows become `BellLine`s (an
 * unknown kind or a row with no key or partner dropped, a blank name or detail
 * read as none), and what `mark_notifications_read` and
 * `mark_notification_item_read` are sent, and that every call is bounded by
 * `requestTimeout()` and throws once it runs out of time. The Supabase client
 * is mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
const abortSignal = vi.hoisted(() => vi.fn());

// `rpc` answers the call's result, or a function of the call's signal (a
// request that answers only when it is aborted, as `stalled` does).
vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    rpc: (...args: unknown[]) => {
      const result = rpc(...args);
      return {
        abortSignal: (signal: AbortSignal) => {
          abortSignal(signal);
          return typeof result === 'function' ? result(signal) : result;
        },
        // Awaited with no signal: a stalled request then never answers.
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          (typeof result === 'function' ? new Promise(() => {}) : Promise.resolve(result)).then(
            resolve,
            reject
          ),
      };
    },
  },
}));

import { REQUEST_TIMEOUT_MS } from '../../../src/services/accountDataError';
import {
  fetchNotificationLines,
  isDateKind,
  isNotificationKind,
  markNotificationItemRead,
  markNotificationsRead,
} from '../../../src/services/notificationHistoryService';

const PARTNER = 'PARTNER-1';

function row(overrides: Record<string, unknown> = {}) {
  return {
    line_key: `love_note:${PARTNER}`,
    kind: 'love_note',
    partner_id: PARTNER,
    partner_name: 'Jessie',
    item_count: 3,
    latest_at: '2026-11-01T10:00:00+00:00',
    is_read: false,
    read_at: null,
    detail: null,
    ...overrides,
  };
}

beforeEach(() => {
  rpc.mockReset();
  abortSignal.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * A request whose server never answers: it settles only when its signal aborts,
 * with the error postgrest-js resolves an aborted fetch to.
 */
const stalled = () => (signal: AbortSignal) =>
  new Promise((resolve) => {
    signal.addEventListener('abort', () =>
      resolve({ data: null, error: { message: 'TimeoutError: signal timed out', code: '' } })
    );
  });

const CALLS = [
  ['fetchNotificationLines', () => fetchNotificationLines(), { data: [], error: null }],
  ['markNotificationsRead', () => markNotificationsRead('love_note'), { data: 1, error: null }],
  ['markNotificationItemRead', () => markNotificationItemRead('item-1'), { data: 1, error: null }],
] as const;

describe('request bounds', () => {
  // The slice runs every bell call on one chain, so a call left pending by a
  // stalled socket would hold every later read and mark.
  it.each(CALLS)('%s carries a timeout signal', async (_name, call, answer) => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    rpc.mockResolvedValue(answer);

    await call();

    expect(timeout).toHaveBeenCalledExactlyOnceWith(REQUEST_TIMEOUT_MS);
    expect(abortSignal).toHaveBeenCalledExactlyOnceWith(timeout.mock.results[0].value);
  });

  it.each(CALLS)('%s throws once its time runs out, as a failed call does', async (_name, call) => {
    const timeouts: AbortController[] = [];
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
      const controller = new AbortController();
      timeouts.push(controller);
      return controller.signal;
    });
    rpc.mockReturnValue(stalled());

    const failure = (call() as Promise<unknown>).then(
      () => 'answered',
      (error: unknown) => error
    );
    await vi.waitFor(() => expect(timeouts).toHaveLength(1));
    timeouts[0].abort(new DOMException('signal timed out', 'TimeoutError'));

    await expect(failure).resolves.toEqual({ message: 'TimeoutError: signal timed out', code: '' });
  });
});

describe('fetchNotificationLines', () => {
  it('maps each row of a known kind to a line', async () => {
    rpc.mockResolvedValue({
      data: [
        row(),
        row({ line_key: 'batch-1', item_count: 2, is_read: true, read_at: '2026-11-01T11:00:00+00:00' }),
      ],
      error: null,
    });

    await expect(fetchNotificationLines()).resolves.toEqual([
      {
        key: `love_note:${PARTNER}`,
        kind: 'love_note',
        partnerId: PARTNER,
        partnerName: 'Jessie',
        count: 3,
        latestAt: '2026-11-01T10:00:00+00:00',
        isRead: false,
        readAt: null,
        detail: null,
      },
      {
        key: 'batch-1',
        kind: 'love_note',
        partnerId: PARTNER,
        partnerName: 'Jessie',
        count: 2,
        latestAt: '2026-11-01T10:00:00+00:00',
        isRead: true,
        readAt: '2026-11-01T11:00:00+00:00',
        detail: null,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith('get_notification_lines');
  });

  it('drops a row of a kind this build does not know, and a row with no key or partner', async () => {
    rpc.mockResolvedValue({
      data: [row({ kind: 'date' }), row({ line_key: null }), row({ partner_id: null }), row()],
      error: null,
    });

    const lines = await fetchNotificationLines();

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ kind: 'love_note', key: `love_note:${PARTNER}` });
  });

  it('maps the other kinds and carries a date line\'s detail', async () => {
    rpc.mockResolvedValue({
      data: [
        row({ line_key: 'item-1', kind: 'event', item_count: 1, detail: 'Paris trip' }),
        row({ line_key: 'item-2', kind: 'partner_request', partner_name: null }),
        row({ line_key: 'item-3', kind: 'daily_both_answered', detail: '  ' }),
        row({ line_key: 'item-4', kind: 'photo', item_count: 3 }),
      ],
      error: null,
    });

    const lines = await fetchNotificationLines();

    expect(lines.map((line) => [line.kind, line.detail])).toEqual([
      ['event', 'Paris trip'],
      ['partner_request', null],
      ['daily_both_answered', null],
      ['photo', null],
    ]);
    expect(lines[3].count).toBe(3);
  });

  it('keeps a late-answer line with the earlier question\'s date as its detail', async () => {
    rpc.mockResolvedValue({
      data: [row({ line_key: 'late-1', kind: 'daily_late_answer', item_count: 1, detail: '2026-11-23' })],
      error: null,
    });

    const lines = await fetchNotificationLines();

    expect(lines.map((line) => [line.kind, line.detail])).toEqual([['daily_late_answer', '2026-11-23']]);
  });

  it('reads a blank or missing partner name as none', async () => {
    rpc.mockResolvedValue({
      data: [row({ partner_name: '   ' }), row({ line_key: 'b', partner_name: null })],
      error: null,
    });

    const lines = await fetchNotificationLines();

    expect(lines.map((line) => line.partnerName)).toEqual([null, null]);
  });

  it('answers no lines for no data, and throws the error of a failed read', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(fetchNotificationLines()).resolves.toEqual([]);

    const failure = { message: 'boom', code: 'XX000' };
    rpc.mockResolvedValueOnce({ data: null, error: failure });
    await expect(fetchNotificationLines()).rejects.toBe(failure);
  });
});

describe('markNotificationsRead', () => {
  it('sends no p_seen_at when no visit time is given, and answers the count', async () => {
    rpc.mockResolvedValue({ data: 4, error: null });

    await expect(markNotificationsRead('love_note')).resolves.toBe(4);
    expect(rpc).toHaveBeenCalledWith('mark_notifications_read', { p_kind: 'love_note' });
  });

  it("sends the visit's time as p_seen_at", async () => {
    rpc.mockResolvedValue({ data: 1, error: null });

    await markNotificationsRead('love_note', '2026-11-29T10:00:00.000Z');

    expect(rpc).toHaveBeenCalledWith('mark_notifications_read', {
      p_kind: 'love_note',
      p_seen_at: '2026-11-29T10:00:00.000Z',
    });
  });

  it("sends the visit's age as p_visit_age_ms, in whole ms and never below 0, and no p_seen_at", async () => {
    rpc.mockResolvedValue({ data: 1, error: null });

    await markNotificationsRead('love_note', undefined, { visitAgeMs: 1234.6 });
    await markNotificationsRead('love_note', undefined, { visitAgeMs: -3 });

    expect(rpc.mock.calls).toEqual([
      ['mark_notifications_read', { p_kind: 'love_note', p_visit_age_ms: 1235 }],
      ['mark_notifications_read', { p_kind: 'love_note', p_visit_age_ms: 0 }],
    ]);
  });

  it('sends the partner a kept visit was made with as p_partner_id', async () => {
    rpc.mockResolvedValue({ data: 0, error: null });

    await expect(
      markNotificationsRead('love_note', '2026-11-29T10:00:00.000Z', { partnerId: 'PARTNER-0' })
    ).resolves.toBe(0);

    expect(rpc).toHaveBeenCalledWith('mark_notifications_read', {
      p_kind: 'love_note',
      p_seen_at: '2026-11-29T10:00:00.000Z',
      p_partner_id: 'PARTNER-0',
    });
  });

  it('throws the error of a failed call', async () => {
    const failure = { message: 'boom', code: 'XX000' };
    rpc.mockResolvedValue({ data: null, error: failure });

    await expect(markNotificationsRead('love_note')).rejects.toBe(failure);
  });
});

describe('markNotificationItemRead', () => {
  it('sends the item id and answers the count', async () => {
    rpc.mockResolvedValue({ data: 1, error: null });

    await expect(markNotificationItemRead('item-1')).resolves.toBe(1);
    expect(rpc).toHaveBeenCalledWith('mark_notification_item_read', { p_item_id: 'item-1' });
  });

  it('throws the error of a failed call', async () => {
    const failure = { message: 'boom', code: 'XX000' };
    rpc.mockResolvedValue({ data: null, error: failure });

    await expect(markNotificationItemRead('item-1')).rejects.toBe(failure);
  });
});

describe('isNotificationKind', () => {
  it('knows the ten kinds', () => {
    for (const kind of [
      'love_note',
      'photo',
      'partner_request',
      'partner_accept',
      'event',
      'anniversary',
      'date_reminder',
      'daily_nudge',
      'daily_both_answered',
      'daily_late_answer',
    ]) {
      expect(isNotificationKind(kind)).toBe(true);
    }
    expect(isNotificationKind('date')).toBe(false);
    expect(isNotificationKind('mood')).toBe(false);
    expect(isNotificationKind(undefined)).toBe(false);
  });

  it('treats events, anniversaries and reminders as date kinds', () => {
    expect(isDateKind('event')).toBe(true);
    expect(isDateKind('anniversary')).toBe(true);
    expect(isDateKind('date_reminder')).toBe(true);
    expect(isDateKind('daily_nudge')).toBe(false);
    expect(isDateKind('partner_request')).toBe(false);
  });
});
