/**
 * The bell's RPC layer (src/services/notificationHistoryService.ts, story
 * 12.1): how `get_notification_lines` rows become `BellLine`s (an unknown kind
 * or a row with no key or partner dropped, a blank name read as none), and what
 * `mark_notifications_read` is sent. The Supabase client is mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import {
  fetchNotificationLines,
  isNotificationKind,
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
    ...overrides,
  };
}

beforeEach(() => {
  rpc.mockReset();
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

  it('throws the error of a failed call', async () => {
    const failure = { message: 'boom', code: 'XX000' };
    rpc.mockResolvedValue({ data: null, error: failure });

    await expect(markNotificationsRead('love_note')).rejects.toBe(failure);
  });
});

describe('isNotificationKind', () => {
  it('knows love_note only', () => {
    expect(isNotificationKind('love_note')).toBe(true);
    expect(isNotificationKind('date')).toBe(false);
    expect(isNotificationKind(undefined)).toBe(false);
  });
});
