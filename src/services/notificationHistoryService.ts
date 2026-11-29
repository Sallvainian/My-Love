/**
 * Notification History Service — the bell's per-account history on the server
 * (`public.notifications`, grouped into lines by `get_notification_lines()`).
 *
 * One item is one thing the account received (story 12.2 added every kind but
 * the love note). The server groups them: a partner's unread love notes (and
 * photos) are one New line (a count and the latest time) and each read call's
 * items one Old line; every other kind is one line per item. The newest 50 Old
 * lines are kept. A line is never computed on the device.
 *
 * `fetchNotificationLines` THROWS on a failed read, so the caller keeps what it
 * shows. `markNotificationsRead` and `markNotificationItemRead` THROW too; their
 * caller decides what a failure means (the slice keeps a visit or a tap and
 * sends it again). The date-reminder items are written by the server's
 * date-reminder-lines job (`write_date_reminder_lines`), never by a device.
 *
 * Every call is bounded by `requestTimeout()`, as the account-data services
 * are: the slice runs the bell's reads and marks on one chain, so a call left
 * pending by a stalled socket would hold every later one. A call that runs out
 * of time is aborted and throws like any other failure. Each is safe to repeat
 * after a timeout that fired once the server had committed: the read changes
 * nothing, and a mark only reads what is still unread.
 *
 * @module services/notificationHistoryService
 */

import { supabase } from '../api/supabaseClient';
import { requestTimeout } from './accountDataError';

/** The kinds of item the history holds. */
export const NOTIFICATION_KINDS = [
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
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** The kinds a tap reads on their own (never a visit): a date added, a date reminder. */
export function isDateKind(kind: NotificationKind): boolean {
  return kind === 'event' || kind === 'anniversary' || kind === 'date_reminder';
}

/** One line of the bell's list, as the server grouped it. */
export interface BellLine {
  /**
   * Stable per line: for a grouped kind `kind:partnerId` while unread and the
   * read batch's id once read; for every other kind the item's id.
   */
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
  /**
   * What the line says beyond the partner: an event's or anniversary's title,
   * a date reminder's text, or (for a both-answered line or a late answer) the
   * question's date as `YYYY-MM-DD`; `null` otherwise (and for a copy saved
   * before story 12.2). A both-answered line written before 20261129050000
   * holds `null` (the date it arrived) or the weekday of an earlier question.
   */
  detail: string | null;
}

/** Whether `value` is a kind this build knows: the one list every check uses. */
export function isNotificationKind(value: unknown): value is NotificationKind {
  return typeof value === 'string' && (NOTIFICATION_KINDS as readonly string[]).includes(value);
}

/**
 * The account's lines, New first and then Old newest first. A row of a kind
 * this build does not know is dropped (an older shell meeting a newer server).
 * Throws when the read fails.
 */
export async function fetchNotificationLines(): Promise<BellLine[]> {
  const { data, error } = await supabase
    .rpc('get_notification_lines')
    .abortSignal(requestTimeout());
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
      detail: row.detail?.trim() ? row.detail : null,
    });
  }
  return lines;
}

/** What else bounds a mark (`markNotificationsRead`). */
export interface MarkReadOptions {
  /**
   * How long ago the visit happened, in ms, measured with a monotonic clock:
   * the server marks up to its own now minus this age, so the device's wall
   * clock never decides. Wins over `seenAt`.
   */
  visitAgeMs?: number;
  /**
   * The partner the visit was made with: when it is not the caller's current
   * partner (a re-link made elsewhere), the server marks nothing and answers 0.
   */
  partnerId?: string;
}

/**
 * Mark the account's unread items of `kind` from the current partner as read,
 * up to the server's now minus `options.visitAgeMs` when given, else up to
 * `seenAt` (an ISO time; the server clamps it to its own now), else up to now;
 * nothing when `options.partnerId` is not the current partner. Returns how many
 * items it marked. Throws when it fails.
 */
export async function markNotificationsRead(
  kind: NotificationKind,
  seenAt?: string,
  options: MarkReadOptions = {}
): Promise<number> {
  const { visitAgeMs, partnerId } = options;
  const { data, error } = await supabase
    .rpc('mark_notifications_read', {
      p_kind: kind,
      ...(seenAt ? { p_seen_at: seenAt } : {}),
      ...(visitAgeMs !== undefined ? { p_visit_age_ms: Math.max(0, Math.round(visitAgeMs)) } : {}),
      ...(partnerId ? { p_partner_id: partnerId } : {}),
    })
    .abortSignal(requestTimeout());
  if (error) throw error;
  return data ?? 0;
}

/**
 * Read one date line (`kind` event, anniversary or date_reminder) on its own,
 * by its item id (the line's key). Returns how many items it marked (0 or 1).
 * Throws when it fails.
 */
export async function markNotificationItemRead(itemId: string): Promise<number> {
  const { data, error } = await supabase
    .rpc('mark_notification_item_read', { p_item_id: itemId })
    .abortSignal(requestTimeout());
  if (error) throw error;
  return data ?? 0;
}
