/**
 * Notification History Service — the bell's per-account history on the server
 * (`public.notifications`, grouped into lines by `get_notification_lines()`).
 *
 * One item is one thing the account received; today the only kind is a
 * partner's love note. The server groups them: the current partner's unread
 * items of a kind are one New line (a count and the latest time), and each read
 * call's items are one Old line, the newest 50 kept. A line is never computed
 * on the device.
 *
 * `fetchNotificationLines` THROWS on a failed read, so the caller keeps what it
 * shows. `markNotificationsRead` THROWS too; its caller decides what a failure
 * means (the slice keeps the visit and sends it again).
 *
 * @module services/notificationHistoryService
 */

import { supabase } from '../api/supabaseClient';

/** The kinds of item the history holds. Story 12.2 adds the rest. */
export type NotificationKind = 'love_note';

/** One line of the bell's list, as the server grouped it. */
export interface BellLine {
  /** Stable per line: `kind:partnerId` while unread, the read batch's id once read. */
  key: string;
  kind: NotificationKind;
  /** Who it came from. A copy saved for one partner is hidden once another is known. */
  partnerId: string;
  /** The partner's display name, `null` when they have none. */
  partnerName: string | null;
  /** How many items the line holds (an unread line counts up as more arrive). */
  count: number;
  /** When the newest item arrived (ISO). */
  latestAt: string;
  isRead: boolean;
  /** When the line was read (ISO); `null` while unread. */
  readAt: string | null;
}

/** Whether `value` is a kind this build knows: the one list every check uses. */
export function isNotificationKind(value: unknown): value is NotificationKind {
  return value === 'love_note';
}

/**
 * The account's lines, New first and then Old newest first. A row of a kind
 * this build does not know is dropped (an older shell meeting a newer server).
 * Throws when the read fails.
 */
export async function fetchNotificationLines(): Promise<BellLine[]> {
  const { data, error } = await supabase.rpc('get_notification_lines');
  if (error) throw error;
  const lines: BellLine[] = [];
  for (const row of data ?? []) {
    if (!isNotificationKind(row.kind) || !row.line_key || !row.partner_id) continue;
    lines.push({
      key: row.line_key,
      kind: row.kind,
      partnerId: row.partner_id,
      partnerName: row.partner_name?.trim() ? row.partner_name : null,
      count: row.item_count,
      latestAt: row.latest_at,
      isRead: row.is_read,
      readAt: row.read_at,
    });
  }
  return lines;
}

/**
 * Mark the account's unread items of `kind` from the current partner as read,
 * up to `seenAt` (an ISO time; the server clamps it to its own now), or up to
 * now when omitted. Returns how many items it marked. Throws when it fails.
 */
export async function markNotificationsRead(
  kind: NotificationKind,
  seenAt?: string
): Promise<number> {
  const { data, error } = await supabase.rpc('mark_notifications_read', {
    p_kind: kind,
    ...(seenAt ? { p_seen_at: seenAt } : {}),
  });
  if (error) throw error;
  return data ?? 0;
}
