import { z } from 'zod/v4';
import type { LoveNote } from '../../types/models';
import { logger } from '../../utils/logger';
import { SupabaseMoodSchema, TimestampSchema, UUIDSchema } from './supabaseSchemas';
import type { SupabaseMood } from './supabaseSchemas';

/**
 * Sent on `mood-updates:<senderId>` by the account that just accepted
 * `senderId`'s partner request, so the sender's open Partner tab re-reads its
 * partner instead of showing "Connect" until a reload; see
 * `moodSyncService.announcePartnerLinked`.
 *
 * It rides the sender's own mood topic because that is the one channel an
 * unlinked account already listens on, and `couple_broadcast_partner_can_send`
 * lets exactly the new partner publish there the moment the link exists. The
 * payload is empty and trusted for nothing: it only prompts a server re-read.
 */
export const PARTNER_LINKED_EVENT = 'partner_linked';

/**
 * Sent on `mood-updates:<partnerId>` after a confirmed daily pick. The body is
 * `{ day_id }` and nothing else: never a choice. The receiver re-reads that
 * day from the server (architecture AD-11).
 */
export const DAILY_PICK_EVENT = 'daily_pick';

/**
 * Sent on `mood-updates:<partnerId>` after a confirmed nudge (`send_daily_nudge`).
 * The body is `{ day_id }` and nothing else, as `daily_pick`'s: the receiver
 * re-reads that day from the server (architecture AD-11), and the push that
 * carries the nudge's words is the server's.
 */
export const DAILY_NUDGE_EVENT = 'daily_nudge';

/** Sent on `mood-updates:<partnerId>` by `moodSyncService.broadcastMoodToPartner`. */
export const NEW_MOOD_EVENT = 'new_mood';

/**
 * Sent on `mood-updates:<partnerId>` by a device that just added, edited or
 * deleted an event or an anniversary (`moodSyncService.announceDatesChanged`),
 * so the partner's open app re-reads both instead of showing a date that is
 * gone until it next loads them. Like PARTNER_LINKED_EVENT, the payload is
 * empty and trusted for nothing: it only prompts a server re-read, and
 * `couple_broadcast_partner_can_send` lets only the partner publish on the
 * topic.
 */
export const DATES_CHANGED_EVENT = 'dates_changed';

/**
 * Sent on `mood-updates:<partnerId>` by a device that just sent a love note or
 * uploaded a photo (`moodSyncService.announceNotificationsChanged`), so the
 * partner's open app re-reads the bell's lines (the server added one in the
 * note's or photo's own insert).
 * Like DATES_CHANGED_EVENT, the payload is empty and trusted for nothing: it
 * only prompts a server re-read.
 */
export const NOTIFICATIONS_CHANGED_EVENT = 'notifications_changed';

/**
 * Sent on `love-notes:<receiverId>` by the sender's `notesSlice.editNote` once
 * `edit_love_note` has accepted an edit, beside `new_message` on the same
 * topic. The body is `{ edit: { id, content, edited_at } }` and nothing else:
 * the wire names the note and its new words, and the receiver's stored note
 * decides whether the partner may change it (`applyPartnerEdit`). See
 * `parseLoveNoteEditBroadcast`.
 */
export const LOVE_NOTE_EDITED_EVENT = 'note_edited';

/** Every event the `mood-updates:<uuid>` channel binds, once each, when it is created. */
export const PARTNER_EVENTS = [
  PARTNER_LINKED_EVENT,
  DAILY_PICK_EVENT,
  DAILY_NUDGE_EVENT,
  NEW_MOOD_EVENT,
  DATES_CHANGED_EVENT,
  NOTIFICATIONS_CHANGED_EVENT,
] as const;

export type PartnerEventName = (typeof PARTNER_EVENTS)[number];

/** A validated partner broadcast. */
export type PartnerEvent =
  | { event: typeof PARTNER_LINKED_EVENT }
  | { event: typeof DAILY_PICK_EVENT; day_id: string }
  | { event: typeof DAILY_NUDGE_EVENT; day_id: string }
  | { event: typeof NEW_MOOD_EVENT; mood: SupabaseMood }
  | { event: typeof DATES_CHANGED_EVENT }
  | { event: typeof NOTIFICATIONS_CHANGED_EVENT };

/**
 * Wire validation for the two couple broadcast topics
 *
 * `love-notes:<uuid>` and `mood-updates:<uuid>` carry client-to-client
 * Realtime broadcasts. `love-notes:<uuid>` carries a new note (`new_message`,
 * `parseLoveNoteBroadcast`) and an accepted edit of one (`note_edited`,
 * `parseLoveNoteEditBroadcast`: id, words and edited time only, every other
 * key stripped). `mood-updates:<uuid>` carries one registry of partner
 * events (`PartnerEvent`: `partner_linked`, `daily_pick`, `daily_nudge`,
 * `new_mood`, `dates_changed`, `notifications_changed`), and
 * `parsePartnerEvent` is the one door each of them passes through.
 *
 * RLS on `realtime.messages` decides who may join and who may send, but it
 * says nothing about what a permitted sender puts in the body — and until this module existed both receivers trusted the wire
 * completely: `useRealtimeMessages` destructured `payload.payload.message`
 * straight into `addNote`, and `moodSyncService` hand-built a
 * `SupabaseMoodRecord` field by field with no parse.
 *
 * Two things happen here, and both matter:
 *
 *   1. **Shape.** A zod object parse, so a missing id, a non-string content or
 *      a non-object payload is dropped instead of reaching state. Zod's default
 *      object behaviour is to STRIP unknown keys, which is what removes every
 *      client-only `LoveNote` field from the wire — `imagePreviewUrl` above
 *      all. `LoveNoteMessage.tsx:126-128` prefers `imagePreviewUrl` over the
 *      signed Storage URL and lands it in an `<img src>`, so a forged preview
 *      URL would otherwise make the victim's browser fetch an attacker host.
 *      The field is legitimate for locally created `blob:` previews; it is
 *      never legitimate off the wire.
 *
 *   2. **Direction.** The ids in the body must match the identity this client
 *      subscribed as. A love note must be addressed TO the signed-in user and
 *      FROM the partner snapshot taken at join; a mood must come FROM that same
 *      partner. RLS alone cannot cover this — authorization is evaluated at
 *      join and cached until the JWT refreshes, so a relationship that ends
 *      mid-session is caught here, at the message, not there.
 *
 * Both features share this boundary deliberately. `usePartnerMood.ts:84`
 * already filtered on the sender, but `PartnerMoodView.tsx:182-190` raised a
 * toast for any broadcast at all, so the check has to sit where every consumer
 * passes through it.
 *
 * Every rejection is a debug log and a `null`, never a throw: a forged or
 * malformed broadcast is not an application error, and a receiver that threw
 * inside a Realtime callback would take the channel's handler down with it.
 *
 * @module api/validation/broadcastSchemas
 */

/**
 * Identity a love-note broadcast is validated against.
 *
 * Both fields are snapshots taken by the subscriber: `currentUserId` at
 * subscribe, `partnerId` at join and refreshed on `SUBSCRIBED`.
 */
export interface LoveNoteBroadcastIdentity {
  currentUserId: string | null;
  partnerId: string | null;
}

/** Identity a partner event is validated against. */
export interface PartnerEventIdentity {
  partnerId: string | null;
}

/** Identity a mood broadcast is validated against. */
export interface MoodBroadcastIdentity {
  partnerId: string | null;
}

/**
 * Server-side fields of a love note, and nothing else.
 *
 * Deliberately NOT derived from the `LoveNote` interface: that type carries the
 * client-only optimistic-update fields (`sending`, `error`, `tempId`,
 * `imageUploading`, `imageBlob`, `imagePreviewUrl`), none of which may cross
 * the wire. Listing only the server columns is what makes zod's strip
 * meaningful.
 */
export const LoveNoteBroadcastSchema = z.object({
  id: UUIDSchema,
  from_user_id: UUIDSchema,
  to_user_id: UUIDSchema,
  // Bounded to the DB's own range, with the refine below. `love_notes_content_check`
  // is `char_length(content) <= 1000` and text or a picture
  // (20261128120000_love_notes_text_or_picture.sql), so anything outside it
  // cannot be a real row and has no business reaching the chat.
  content: z.string().max(1000),
  created_at: TimestampSchema,
  image_url: z.string().nullable().optional(),
  idempotency_key: z.string().nullable().optional(),
  // Optional: a client from before the column existed sends no such key.
  written_at: TimestampSchema.nullable().optional(),
  // The daily-question day a reply names (AD-14). Optional for the same reason;
  // the receiver reads the day itself, and nothing but the id crosses the wire.
  couple_day_id: UUIDSchema.nullable().optional(),
}).refine(
  // Text, a picture, or both: a picture-only note carries `content ''`, and a
  // note with neither (an empty `image_url` is no picture) cannot be a row.
  (note) => note.content.length >= 1 || (note.image_url?.length ?? 0) >= 1,
  { message: 'A love note needs text or a picture' }
);

/**
 * An accepted edit of a love note, as `editNote` broadcasts it: the note's id,
 * its new words and the server's time of the edit, and nothing else. Zod
 * strips every other key (a sender, a picture, a stored time, a reply day), so
 * an edit can carry no change but the words and edited time (INV-2). The words
 * follow `edit_love_note`'s own rule: 1 to 1,000 characters, not only
 * whitespace.
 */
export const LoveNoteEditBroadcastSchema = z.object({
  id: UUIDSchema,
  content: z
    .string()
    .min(1)
    .max(1000)
    .refine((content) => content.trim().length > 0, { message: 'An edit needs words' }),
  // An ordering key and the caption's trigger: it must parse as a time.
  edited_at: TimestampSchema.refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'An edit needs a readable time',
  }),
});

/** A validated edit: which note, its new words, and when the server accepted them. */
export type LoveNoteEdit = z.infer<typeof LoveNoteEditBroadcastSchema>;

/**
 * Mood wire schema: the validated mood row, minus `updated_at`.
 *
 * `moodSyncService.broadcastMoodToPartner` sends six fields and no
 * `updated_at`, so the row schema would reject every legitimate broadcast on a
 * missing key. `created_at` stays required — a mood with no timestamp is the
 * malformed case, not a tolerated one.
 */
export const MoodBroadcastSchema = SupabaseMoodSchema.extend({
  // Bounded to the DB's own range, for the same reason `content` is on the note
  // schema. `moods_note_check` is `char_length(note) <= 500`
  // (20251206024345_remote_schema.sql:117), so a longer one cannot be a real
  // row -- and PartnerMoodDisplay renders it unbounded.
  note: z.string().max(500).nullable(),
  // Non-null, unlike the row schema. `moods.created_at` is nullable in the
  // column, but a null one off the wire is indistinguishable from a missing
  // one downstream: PartnerMoodDisplay substitutes `new Date()` and renders the
  // mood as "Just now", so a forged null becomes a fake fresh mood.
  created_at: TimestampSchema,
  updated_at: TimestampSchema.nullable().optional(),
});

/**
 * Parse and authorize one love-note broadcast body.
 *
 * @param raw - The broadcast payload's `message` value, unvalidated
 * @param identity - Who this subscriber is, and who its partner was at join
 * @returns The note with client-only fields stripped, or `null` if it is
 *   malformed, misdirected, or arrived while no partner was known
 */
export function parseLoveNoteBroadcast(
  raw: unknown,
  identity: LoveNoteBroadcastIdentity
): LoveNote | null {
  const { currentUserId, partnerId } = identity;

  // No identity means nothing to compare against, so nothing can be trusted.
  // This is the sign-out window and the not-yet-linked case.
  if (!currentUserId || !partnerId) {
    logger.debug('[BroadcastValidation] Dropped a love note: no partner identity to check against');
    return null;
  }

  const result = LoveNoteBroadcastSchema.safeParse(raw);
  if (!result.success) {
    logger.debug('[BroadcastValidation] Dropped a malformed love note broadcast');
    return null;
  }

  const note = result.data;

  if (note.to_user_id !== currentUserId) {
    logger.debug('[BroadcastValidation] Dropped a love note addressed to someone else');
    return null;
  }

  if (note.from_user_id !== partnerId) {
    logger.debug('[BroadcastValidation] Dropped a love note from a non-partner sender');
    return null;
  }

  return note;
}

/**
 * Parse one love-note edit broadcast body.
 *
 * The wire carries no sender or receiver to check: the receiver checks the
 * note it holds (from the partner snapshot, to the signed-in user) before it
 * changes anything. Here the identity only has to exist, as for a new note: no
 * signed-in user or no partner snapshot means nothing can be trusted.
 *
 * @param raw - The broadcast payload's `edit` value, unvalidated
 * @param identity - Who this subscriber is, and who its partner was at join
 * @returns `{ id, content, edited_at }` with every other key stripped, or
 *   `null` if it is malformed or arrived while no partner was known
 */
export function parseLoveNoteEditBroadcast(
  raw: unknown,
  identity: LoveNoteBroadcastIdentity
): LoveNoteEdit | null {
  if (!identity.currentUserId || !identity.partnerId) {
    logger.debug(
      '[BroadcastValidation] Dropped a love note edit: no partner identity to check against'
    );
    return null;
  }

  const result = LoveNoteEditBroadcastSchema.safeParse(raw);
  if (!result.success) {
    logger.debug('[BroadcastValidation] Dropped a malformed love note edit broadcast');
    return null;
  }

  return result.data;
}

/**
 * Parse and authorize one mood broadcast body.
 *
 * @param raw - The broadcast payload, unvalidated
 * @param identity - The partner snapshot taken at join
 * @returns A complete mood record, or `null` if it is malformed or not the
 *   partner's
 */
export function parseMoodBroadcast(
  raw: unknown,
  identity: MoodBroadcastIdentity
): SupabaseMood | null {
  const { partnerId } = identity;

  if (!partnerId) {
    logger.debug('[BroadcastValidation] Dropped a mood: no partner identity to check against');
    return null;
  }

  const result = MoodBroadcastSchema.safeParse(raw);
  if (!result.success) {
    logger.debug('[BroadcastValidation] Dropped a malformed mood broadcast');
    return null;
  }

  const mood = result.data;

  if (mood.user_id !== partnerId) {
    logger.debug('[BroadcastValidation] Dropped a mood broadcast from a non-partner sender');
    return null;
  }

  // The sender never puts `updated_at` on the wire; the receiver has always
  // used the creation time in its place.
  return { ...mood, updated_at: mood.updated_at ?? mood.created_at };
}

/**
 * Wire schema of a `daily_pick` body. Zod strips unknown keys, so a payload
 * carrying anything beside `day_id` -- a choice above all -- reaches no
 * handler with it. A `daily_nudge` body has the same shape.
 */
export const DailyPickBroadcastSchema = z.object({ day_id: UUIDSchema });

/**
 * A `daily_pick` or `daily_nudge` body: a known partner and `{ day_id: uuid }`,
 * or `null`. `what` names the event in the debug log.
 */
function parseDayBroadcast(
  what: string,
  raw: unknown,
  identity: PartnerEventIdentity
): string | null {
  if (!identity.partnerId) {
    logger.debug(`[BroadcastValidation] Dropped a ${what}: no partner identity to check against`);
    return null;
  }
  const result = DailyPickBroadcastSchema.safeParse(raw);
  if (!result.success) {
    logger.debug(`[BroadcastValidation] Dropped a malformed ${what} broadcast`);
    return null;
  }
  return result.data.day_id;
}

/**
 * Parse and authorize one partner broadcast, whichever event it is.
 *
 * - `partner_linked`, `dates_changed` and `notifications_changed` are always
 *   returned: their bodies are trusted for nothing, they only prompt a server
 *   re-read.
 * - `new_mood` goes through `parseMoodBroadcast`.
 * - `daily_pick` and `daily_nudge` need a known partner (a channel whose account changed is
 *   muted that way) and a body of `{ day_id: uuid }`. It too only asks for a
 *   server re-read, so nothing else on the wire is read.
 *
 * @param event - The broadcast's event name
 * @param raw - The broadcast payload, unvalidated
 * @param identity - The partner snapshot taken at join
 * @returns The validated event, or `null` if it is unknown, malformed or
 *   arrived while no partner was known
 */
export function parsePartnerEvent(
  event: string,
  raw: unknown,
  identity: PartnerEventIdentity
): PartnerEvent | null {
  switch (event) {
    case PARTNER_LINKED_EVENT:
      return { event: PARTNER_LINKED_EVENT };
    case DATES_CHANGED_EVENT:
      return { event: DATES_CHANGED_EVENT };
    case NOTIFICATIONS_CHANGED_EVENT:
      return { event: NOTIFICATIONS_CHANGED_EVENT };
    case NEW_MOOD_EVENT: {
      const mood = parseMoodBroadcast(raw, identity);
      return mood ? { event: NEW_MOOD_EVENT, mood } : null;
    }
    case DAILY_PICK_EVENT: {
      const dayId = parseDayBroadcast('daily pick', raw, identity);
      return dayId ? { event: DAILY_PICK_EVENT, day_id: dayId } : null;
    }
    case DAILY_NUDGE_EVENT: {
      const dayId = parseDayBroadcast('daily nudge', raw, identity);
      return dayId ? { event: DAILY_NUDGE_EVENT, day_id: dayId } : null;
    }
    default:
      logger.debug('[BroadcastValidation] Dropped a partner broadcast of an unknown event');
      return null;
  }
}
