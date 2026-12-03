/**
 * The push a love note becomes. Pure: no network, no clock.
 *
 * Payload contract (story 3.1): `aps.alert.title` is the sender's display
 * name, `body` the note's text or "Sent you a picture" for a picture-only
 * note, `thread-id` is `love-notes` so love notes stack apart from every other
 * push. No image.
 *
 * Story 3.4 adds the partner's mood, photo, poke and kiss. They share one
 * thread, `partner-activity`, so they stack apart from love notes; the title
 * is again the sender's display name; no image. Story 13.2: the mood, poke and kiss
 * carry no `sound`; every other kind does (see below).
 *
 * Story 3.5 added a push for each date change; story 5.4 removed it. On
 * 2026-11-05 an added event or anniversary pushes again (`Added an event: Paris`,
 * `Added an anniversary: First date`), on `partner-activity`; an edit never does.
 *
 * Story 3.6 adds a partner request and its acceptance, again on
 * `partner-activity`. The title is the other person's display name. A request
 * comes from someone who is not a partner yet, so with no name it falls back to
 * `Someone`; an acceptance comes from a linked partner, so it keeps `Your partner`.
 *
 * Story 3.8 adds the badge. The builders leave it out; `withBadge` puts the
 * recipient's unread love-note count in `aps.badge` of every payload, `0`
 * included (0 clears the icon's badge). There are two thread ids, pinned by
 * `payload.test.ts`: `love-notes` (`LOVE_NOTES_THREAD_ID`) for a love note and
 * `partner-activity` (`PARTNER_ACTIVITY_THREAD_ID`) for every other kind,
 * which story 4.6's reminders will use too.
 *
 * Story 3.9 adds `kind`, a top-level key beside `aps` (an APNs custom key): the
 * `PushKind` the sender handled (`love_note`, `mood`, `photo`, `interaction`,
 * `partner_request`, `partner_accept`). `withKind` puts it on every
 * payload. The web code reads it on a tap to choose the view to open
 * (`viewForPush`, `src/services/pushNotifications.ts`); `aps` is unchanged.
 *
 * Story 8.3 added five daily kinds; story 11.2 cut them to three (`daily_nudge`,
 * `daily_reminder`, `daily_both_answered`), pure copy from `push-copy.md`
 * (_bmad-output/initiative-my-love/tickets/epic-daily-pushes-and-nudge/). All three keep
 * `partner-activity`. The reminder and both-answered wording is the same for every
 * recipient and day, so those builders take no argument. A payload carries no pick's
 * `choice`: no builder is given one.
 *
 * Story 13.2 gives every kind but three `aps.sound: 'default'` (`PUSH_SOUND`, the sound
 * date reminders play): love note, photo, partner request, partner accept, event,
 * anniversary, nudge, 8 PM reminder and both answered. The mood, poke and kiss stay
 * soundless; epic 10 deletes them. The shell plays the sound in the app only when it
 * also keeps `.sound` in its foreground choice (`PushPresentationRule.swift`).
 */

export const LOVE_NOTES_THREAD_ID = 'love-notes';
export const PICTURE_ONLY_BODY = 'Sent you a picture';
/** Used when the sender has no display name on record. */
export const FALLBACK_SENDER_NAME = 'Your partner';
/** The lock-screen stack for a partner's mood, photo, poke and kiss. */
export const PARTNER_ACTIVITY_THREAD_ID = 'partner-activity';
export const MOOD_BODY_PREFIX = 'Logged a mood';
export const PHOTO_BODY = 'Added a photo';
export const POKE_BODY = 'Poked you';
export const KISS_BODY = 'Sent you a kiss';
export const PARTNER_REQUEST_BODY = 'Sent you a partner request';
export const PARTNER_ACCEPT_BODY = 'Accepted your partner request';
export const EVENT_ADDED_PREFIX = 'Added an event';
export const ANNIVERSARY_ADDED_PREFIX = 'Added an anniversary';
/** Used when the asker has no display name: they are not a partner yet. */
export const FALLBACK_REQUESTER_NAME = 'Someone';
/** The sound every push but mood, poke and kiss plays: `REMINDER_SOUND` of the date reminders. */
export const PUSH_SOUND = 'default';
export const DAILY_REMINDER_TITLE = "Time's running out!";
export const DAILY_REMINDER_BODY = 'Answer your daily question before the day is over!';
export const DAILY_BOTH_ANSWERED_TITLE = "You both answered today's question";
export const DAILY_BOTH_ANSWERED_BODY = 'Click to see what your partner answered!';

/**
 * Display labels for the 12 mood types, in `MOOD_TYPES` order. A copy: this
 * function cannot import `src/`. The source is `MOOD_DISPLAY`
 * (`src/constants/moodDisplay.ts`); change both together.
 */
export const MOOD_LABELS: Record<string, string> = {
  loved: 'Loved',
  happy: 'Happy',
  content: 'Content',
  excited: 'Excited',
  thoughtful: 'Thoughtful',
  grateful: 'Grateful',
  sad: 'Sad',
  anxious: 'Anxious',
  frustrated: 'Frustrated',
  angry: 'Angry',
  lonely: 'Lonely',
  tired: 'Tired',
};

/** The columns of `love_notes` the payload is built from. */
export interface PushNote {
  content: string;
  image_url: string | null;
}

/**
 * The couple's streak a both-answered push carries for the iOS shell: who the push is for, the
 * second picker, and `get_couple_streak`'s answer for the recipient, exactly as the database gives
 * it. The shell's notification service extension keeps it and the app shows it before its own
 * streak read answers (`src/services/pushedStreak.ts`). It is data: nothing here reads a count
 * out of it, and it never changes the words of the push.
 */
export interface PushedStreak {
  user_id: string;
  partner_id: string;
  answer: { status: 'ok'; streak: Record<string, unknown> };
}

export interface ApnsPayload {
  /** The `PushKind` this push is about; the web code's tap routing key. Set by `withKind`. */
  kind?: string;
  /** Only on `daily_both_answered`, when the streak could be read. Set by `withStreak`. */
  streak?: PushedStreak;
  aps: {
    alert: { title: string; body: string };
    'thread-id': string;
    /** The app icon's badge: the recipient's unread love notes. Set by `withBadge`. */
    badge?: number;
    /** `default` for every push but mood, poke and kiss, which are silent. */
    sound?: string;
    /** Has iOS start the shell's notification service extension. Set by `withStreak`, with `streak`. */
    'mutable-content'?: 1;
  };
}

/** A copy of the payload carrying `aps.badge`; the input is not changed. */
export function withBadge(payload: ApnsPayload, count: number): ApnsPayload {
  return { ...payload, aps: { ...payload.aps, badge: count } };
}

/** A copy of the payload carrying the top-level `kind`; the input is not changed. */
export function withKind(payload: ApnsPayload, kind: string): ApnsPayload {
  return { ...payload, kind };
}

/**
 * A copy of the payload carrying the top-level `streak` and `aps['mutable-content']: 1`, the two
 * keys that go together; the input is not changed. `null` (no streak could be read) gives the
 * payload back as it is, so the push goes out as it did before it carried a streak.
 */
export function withStreak(payload: ApnsPayload, pushed: PushedStreak | null): ApnsPayload {
  if (pushed === null) return payload;
  return { ...payload, streak: pushed, aps: { ...payload.aps, 'mutable-content': 1 } };
}

/**
 * A picture-only note stores no caption: its `content` is `''`. Text that is
 * only spaces counts as no text too.
 */
function hasCaption(note: PushNote): boolean {
  return note.content.trim().length > 0;
}

export function buildLoveNotePayload(note: PushNote, senderName: string | null): ApnsPayload {
  const title = senderName?.trim() || FALLBACK_SENDER_NAME;
  const body = note.image_url && !hasCaption(note) ? PICTURE_ONLY_BODY : note.content;
  return {
    aps: {
      alert: { title, body },
      'thread-id': LOVE_NOTES_THREAD_ID,
      sound: PUSH_SOUND,
    },
  };
}

/** The columns of `moods` the payload is built from. */
export interface PushMood {
  mood_type: string | null;
  mood_types: string[] | null;
}

function isMoodType(value: unknown): value is string {
  return typeof value === 'string' && Object.hasOwn(MOOD_LABELS, value);
}

/**
 * The labels of a mood, by the rule of `normalizeMoodValues`
 * (`src/types/moods.ts`): the valid `mood_types` in stored order, else
 * `mood_type` when valid, else none. No reordering and no deduplication.
 */
export function moodLabels(mood: PushMood): string[] {
  const valid = Array.isArray(mood.mood_types) ? mood.mood_types.filter(isMoodType) : [];
  if (valid.length === 0 && isMoodType(mood.mood_type)) valid.push(mood.mood_type);
  return valid.map((value) => MOOD_LABELS[value]);
}

function partnerActivityPayload(
  body: string,
  senderName: string | null,
  sound: boolean
): ApnsPayload {
  return {
    aps: {
      alert: { title: senderName?.trim() || FALLBACK_SENDER_NAME, body },
      'thread-id': PARTNER_ACTIVITY_THREAD_ID,
      ...(sound ? { sound: PUSH_SOUND } : {}),
    },
  };
}

/** `Logged a mood: Happy, Grateful`; the mood's note is never included. */
export function buildMoodPayload(mood: PushMood, senderName: string | null): ApnsPayload {
  const labels = moodLabels(mood);
  return partnerActivityPayload(
    labels.length > 0 ? `${MOOD_BODY_PREFIX}: ${labels.join(', ')}` : MOOD_BODY_PREFIX,
    senderName,
    false
  );
}

export function buildPhotoPayload(senderName: string | null): ApnsPayload {
  return partnerActivityPayload(PHOTO_BODY, senderName, true);
}

/** Null for a type that is not a push (only `poke` and `kiss` are). */
export function buildInteractionPayload(type: string, senderName: string | null): ApnsPayload | null {
  if (type === 'poke') return partnerActivityPayload(POKE_BODY, senderName, false);
  if (type === 'kiss') return partnerActivityPayload(KISS_BODY, senderName, false);
  return null;
}

/** `Sent you a partner request`, titled with the asker's name or `Someone`. */
export function buildPartnerRequestPayload(askerName: string | null): ApnsPayload {
  return {
    aps: {
      alert: { title: askerName?.trim() || FALLBACK_REQUESTER_NAME, body: PARTNER_REQUEST_BODY },
      'thread-id': PARTNER_ACTIVITY_THREAD_ID,
      sound: PUSH_SOUND,
    },
  };
}

/** `Accepted your partner request`, titled with the accepter's name or `Your partner`. */
export function buildPartnerAcceptPayload(accepterName: string | null): ApnsPayload {
  return partnerActivityPayload(PARTNER_ACCEPT_BODY, accepterName, true);
}

/** `Added an event: Paris trip`, titled with the partner's name. */
export function buildEventPayload(label: string, senderName: string | null): ApnsPayload {
  return partnerActivityPayload(`${EVENT_ADDED_PREFIX}: ${label}`, senderName, true);
}

/** `Added an anniversary: First date`, titled with the partner's name. */
export function buildAnniversaryPayload(label: string, senderName: string | null): ApnsPayload {
  return partnerActivityPayload(`${ANNIVERSARY_ADDED_PREFIX}: ${label}`, senderName, true);
}

function dailyPayload(title: string, body: string): ApnsPayload {
  return {
    aps: {
      alert: { title, body },
      'thread-id': PARTNER_ACTIVITY_THREAD_ID,
      sound: PUSH_SOUND,
    },
  };
}

function partnerName(name: string | null): string {
  return name?.trim() || FALLBACK_SENDER_NAME;
}

/** `{From} nudged you` / `{From} answered the daily question and wants to know your answer!`. Plays the default sound. */
export function buildDailyNudgePayload(fromName: string | null): ApnsPayload {
  const from = partnerName(fromName);
  return dailyPayload(`${from} nudged you`, `${from} answered the daily question and wants to know your answer!`);
}

/** 8 PM, to whoever has not answered: `Time's running out!` / `Answer your daily question before the day is over!`. Plays the default sound. */
export function buildDailyReminderPayload(): ApnsPayload {
  return dailyPayload(DAILY_REMINDER_TITLE, DAILY_REMINDER_BODY);
}

/**
 * The partner answered second: `You both answered today's question` / `Click to see what your
 * partner answered!`, whatever the day or the streak. Plays the default sound, no choice.
 */
export function buildDailyBothAnsweredPayload(): ApnsPayload {
  return dailyPayload(DAILY_BOTH_ANSWERED_TITLE, DAILY_BOTH_ANSWERED_BODY);
}
