/**
 * What the `send-push` handler tests share: the row fixtures, a fake `PushDb` that records what
 * the handler reads and claims, and the helpers that post to it. Moved out of `handler.test.ts`
 * (story 16.5) so `handler.pushedStreak.test.ts` uses the same fake rather than a copy. Not a
 * test file: `deno test` runs only `*.test.ts`.
 */

import {
  handleSendPush,
  type CoupleDayRow,
  type DailyNudgeRow,
  type DailyPickRow,
  type DailyReminderRow,
  type DateRow,
  type DeviceRow,
  type InteractionRow,
  type MoodRow,
  type NoteRow,
  type PartnerRequestRow,
  type PhotoRow,
  type PushDb,
  type PushKind,
  type PushPreference,
  type PushRequestRow,
} from './handler.ts';

export const NOTE_ID = '11111111-1111-4111-8111-111111111111';
export const MOOD_ID = '22222222-2222-4222-8222-222222222222';
export const PHOTO_ID = '33333333-3333-4333-8333-333333333333';
export const INTERACTION_ID = '44444444-4444-4444-8444-444444444444';
/** The id story 3.5's trigger posted under the `date` kind, which is gone. */
export const OLD_DATE_CHANGE_ID = '55555555-5555-4555-8555-555555555555';
export const PARTNER_REQUEST_ID = '66666666-6666-4666-8666-666666666666';
export const EVENT_ID = '77777777-7777-4777-8777-777777777777';
export const ANNIVERSARY_ID = '88888888-8888-4888-8888-888888888888';
export const DAILY_PICK_ID = '99999999-9999-4999-8999-999999999999';
export const DAILY_NUDGE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const DAILY_REMINDER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const COUPLE_DAY_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const SECRET = 'a-shared-secret-for-tests';

export const textNote: NoteRow = {
  id: NOTE_ID,
  from_user_id: 'sender',
  to_user_id: 'recipient',
  content: 'Thinking of you',
  image_url: null,
};

export const happyGrateful: MoodRow = {
  id: MOOD_ID,
  user_id: 'sender',
  mood_type: 'happy',
  mood_types: ['happy', 'grateful'],
};
export const photo: PhotoRow = { id: PHOTO_ID, user_id: 'sender' };
/** Asked by `sender` (Casey) of `recipient`; the fake lists devices only for `recipient`. */
export const pendingRequest: PartnerRequestRow = {
  id: PARTNER_REQUEST_ID,
  from_user_id: 'sender',
  to_user_id: 'recipient',
  status: 'pending',
};
/** Asked by `recipient`, accepted by `sender`: the acceptance goes to `recipient`. */
export const acceptedRequest: PartnerRequestRow = {
  id: PARTNER_REQUEST_ID,
  from_user_id: 'recipient',
  to_user_id: 'sender',
  status: 'accepted',
};
export const poke: InteractionRow = { id: INTERACTION_ID, from_user_id: 'sender', to_user_id: 'recipient', type: 'poke' };
export const event: DateRow = { id: EVENT_ID, user_id: 'sender', label: 'Paris trip' };
export const anniversary: DateRow = { id: ANNIVERSARY_ID, user_id: 'sender', label: 'First date' };

/** The pair's day: `recipient` and `sender` are the two seats (the fake does not check their order). */
export const coupleDay: CoupleDayRow = {
  id: COUPLE_DAY_ID,
  user_a: 'recipient',
  user_b: 'sender',
};
/** `sender` picked first: a first pick pushes nobody; the other seat is `recipient`. */
export const firstPick: DailyPickRow = { id: DAILY_PICK_ID, day_id: COUPLE_DAY_ID, user_id: 'sender', is_second: false };
/** `sender` picked second (`daily_both_answered`). */
export const secondPick: DailyPickRow = { ...firstPick, is_second: true };
/** From `sender` to `recipient`. */
export const dailyNudge: DailyNudgeRow = {
  id: DAILY_NUDGE_ID,
  from_user: 'sender',
  to_user: 'recipient',
  day_id: COUPLE_DAY_ID,
  held: false,
  released_at: null,
};
/** For `recipient`, whose partner is `sender` (these rows are used with `partnerId: 'sender'`). */
export const eveningSelf: DailyReminderRow = {
  id: DAILY_REMINDER_ID,
  user_id: 'recipient',
  kind: 'evening_self',
  day_id: COUPLE_DAY_ID,
};
/** Reminders of the kinds story 11.2's migration deletes; a row of either that is still read is no push. */
export const morningReminder: DailyReminderRow = { ...eveningSelf, kind: 'morning' };
export const eveningPartner: DailyReminderRow = { ...eveningSelf, kind: 'evening_partner' };

/**
 * A `couple_streak` answer as the database gives it for a pair whose day just got done: the
 * fake's default streak. The sender carries it as it is and reads nothing out of it.
 */
export const KIT_STREAK = {
  held: 4,
  run: 2,
  today_state: 'orange',
  milestones: 0,
  same: 3,
  done: 4,
  missed: 1,
  week: [
    { day: '2027-01-09', state: 'open' },
    { day: '2027-01-10', state: 'done' },
    { day: '2027-01-11', state: 'done' },
    { day: '2027-01-12', state: 'missed' },
    { day: '2027-01-13', state: 'open' },
    { day: '2027-01-14', state: 'done' },
    { day: '2027-01-15', state: 'done' },
  ],
  calendar_week: [
    { day: '2027-01-10', state: 'done' },
    { day: '2027-01-11', state: 'done' },
    { day: '2027-01-12', state: 'missed' },
    { day: '2027-01-13', state: 'open' },
    { day: '2027-01-14', state: 'done' },
    { day: '2027-01-15', state: 'done' },
    { day: '2027-01-16', state: 'upcoming' },
  ],
};

export function fakeDb(options: {
  dailyPick?: DailyPickRow | null;
  dailyNudge?: DailyNudgeRow | null;
  dailyReminder?: DailyReminderRow | null;
  coupleDay?: CoupleDayRow | null;
  /**
   * What `user_local_date` would answer, given to the fake as a method that is not on `PushDb`
   * any more: the sender never reads a date, and `legacyReads` records any call.
   */
  localDate?: string;
  /** Every call to the method `PushDb` no longer has. */
  legacyReads?: string[];
  /**
   * What `couple_streak` answers (`getCoupleStreak`); defaults to `KIT_STREAK`. An Error makes
   * the read fail, and a promise is the read itself, so one that never settles is a read that
   * stalls. Only a both-answered push reads it.
   */
  streak?: unknown;
  /** Every `getCoupleStreak` call, as `getCoupleStreak <user_a> <user_b> <viewer> <at>`. */
  streakReads?: string[];
  /** Every `getCoupleDay` call's day id. */
  dayLookups?: string[];
  note?: NoteRow | null;
  mood?: MoodRow | null;
  photo?: PhotoRow | null;
  interaction?: InteractionRow | null;
  partnerRequest?: PartnerRequestRow | null;
  event?: DateRow | null;
  anniversary?: DateRow | null;
  /** The display name of every account; defaults to Casey for `sender` and Jessie for the rest. */
  displayName?: string | null;
  /** The user ids whose devices were listed. */
  listed?: string[];
  /** The owner's partner; defaults to the recipient. `null` is an unlinked owner. */
  partnerId?: string | null;
  partnerLookups?: string[];
  devices?: DeviceRow[];
  secret?: string | null;
  claimed?: PushRequestRow[];
  released?: string[];
  deletedGone?: [string, number][];
  failOn?: 'getNote' | 'isPushEnabled' | 'getCoupleDay';
  /** `recipient`'s switches; one not listed is on, as is every switch of an account with no row. */
  preferences?: Partial<Record<PushPreference, boolean>>;
  /** `sender`'s own switches, read only when a push goes to `sender`; the default is all on. */
  senderPreferences?: Partial<Record<PushPreference, boolean>>;
  /** The devices listed for `sender`; the default is none. */
  senderDevices?: DeviceRow[];
  /** Every switch looked up, as `[userId, preference]`. */
  preferenceLookups?: [string, PushPreference][];
  /** The recipient's unread love-note count (the badge); defaults to 0. An Error makes the read fail. */
  unreadCount?: number | Error;
  /** Every user whose unread count was looked up. */
  countLookups?: string[];
}): PushDb {
  const claimed = options.claimed ?? [];
  const note = options.note === undefined ? textNote : options.note;
  const db: PushDb = {
    getSenderSecret: () => Promise.resolve(options.secret === undefined ? SECRET : options.secret),
    getNote: () =>
      options.failOn === 'getNote' ? Promise.reject(new Error('db down')) : Promise.resolve(note),
    getMood: () => Promise.resolve(options.mood === undefined ? null : options.mood),
    getPhoto: () => Promise.resolve(options.photo === undefined ? null : options.photo),
    getInteraction: () => Promise.resolve(options.interaction === undefined ? null : options.interaction),
    getPartnerRequest: () =>
      Promise.resolve(options.partnerRequest === undefined ? null : options.partnerRequest),
    getEvent: () => Promise.resolve(options.event === undefined ? null : options.event),
    getAnniversary: () => Promise.resolve(options.anniversary === undefined ? null : options.anniversary),
    getDailyPick: () => Promise.resolve(options.dailyPick === undefined ? null : options.dailyPick),
    getDailyNudge: () => Promise.resolve(options.dailyNudge === undefined ? null : options.dailyNudge),
    getDailyReminder: () => Promise.resolve(options.dailyReminder === undefined ? null : options.dailyReminder),
    getCoupleDay: (dayId) => {
      options.dayLookups?.push(dayId);
      if (options.failOn === 'getCoupleDay') return Promise.reject(new Error('db down'));
      return Promise.resolve(options.coupleDay === undefined ? coupleDay : options.coupleDay);
    },
    getPartnerId: (userId) => {
      options.partnerLookups?.push(userId);
      return Promise.resolve(options.partnerId === undefined ? 'recipient' : options.partnerId);
    },
    isPushEnabled: (userId, preference) => {
      options.preferenceLookups?.push([userId, preference]);
      if (options.failOn === 'isPushEnabled') return Promise.reject(new Error('db down'));
      const switches = userId === 'sender' ? options.senderPreferences : options.preferences;
      return Promise.resolve(switches?.[preference] ?? true);
    },
    getDisplayName: (userId) =>
      Promise.resolve(
        options.displayName !== undefined ? options.displayName : userId === 'sender' ? 'Casey' : 'Jessie'
      ),
    listDevices: (userId) => {
      options.listed?.push(userId);
      if (userId === 'sender') return Promise.resolve(options.senderDevices ?? []);
      return Promise.resolve(userId === 'recipient' ? (options.devices ?? []) : []);
    },
    countUnreadNotes: (userId) => {
      options.countLookups?.push(userId);
      const count = options.unreadCount ?? 0;
      return count instanceof Error ? Promise.reject(count) : Promise.resolve(count);
    },
    getCoupleStreak: (userA, userB, viewer, atIso) => {
      options.streakReads?.push(`getCoupleStreak ${userA} ${userB} ${viewer} ${atIso}`);
      const streak = 'streak' in options ? options.streak : KIT_STREAK;
      return streak instanceof Error ? Promise.reject(streak) : Promise.resolve(streak);
    },
    claimRequest: (row) => {
      if (claimed.some((c) => c.kind === row.kind && c.source_id === row.source_id && c.token === row.token)) {
        return Promise.resolve(false);
      }
      claimed.push(row);
      return Promise.resolve(true);
    },
    releaseRequest: (_kind, _sourceId, token) => {
      options.released?.push(token);
      const index = claimed.findIndex((c) => c.token === token);
      if (index >= 0) claimed.splice(index, 1);
      return Promise.resolve();
    },
    deleteGoneDevice: (token, goneAt) => {
      options.deletedGone?.push([token, goneAt]);
      return Promise.resolve();
    },
  };
  // The date read the sender used to make is no longer on `PushDb`; a fake that still has it
  // shows that nothing calls it (`legacyReads` stays empty).
  return Object.assign(db, {
    getUserLocalDate: (userId: string, atIso: string) => {
      options.legacyReads?.push(`getUserLocalDate ${userId} ${atIso}`);
      return Promise.resolve(options.localDate ?? '2027-01-15');
    },
  });
}

/** A timer `fakeTimers` recorded instead of starting: its id, its delay and `fire()` to run it now. */
export interface FakeTimer {
  id: number;
  ms: number;
  fire: () => void;
}

/**
 * Replaces `setTimeout` and `clearTimeout` until `restore()`, so no timer runs on the real
 * clock and no test waits for one: `started` lists every timer set, `cleared` the id of every
 * one cleared, and `nextStarted()` resolves with the next timer set, which is how a test waits
 * for the code to reach its timer. A timer runs only when the test calls its `fire()`.
 * `turn()` resolves after one turn of the event loop, on the real timer at 0 ms: by then
 * every promise already settled has run what waited on it, so the code under test has gone as
 * far as it can without a faked timer firing or an open read answering.
 */
export function fakeTimers() {
  const real = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  const started: FakeTimer[] = [];
  const cleared: number[] = [];
  const waiting: ((timer: FakeTimer) => void)[] = [];
  globalThis.setTimeout = ((callback: () => void, ms = 0) => {
    const timer: FakeTimer = { id: started.length + 1, ms, fire: () => callback() };
    started.push(timer);
    for (const resolve of waiting.splice(0)) resolve(timer);
    return timer.id;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((id?: number) => {
    if (id !== undefined) cleared.push(id);
  }) as unknown as typeof clearTimeout;
  return {
    started,
    cleared,
    nextStarted: () => new Promise<FakeTimer>((resolve) => waiting.push(resolve)),
    turn: () => new Promise<void>((resolve) => real.setTimeout(resolve, 0)),
    restore: () => {
      globalThis.setTimeout = real.setTimeout;
      globalThis.clearTimeout = real.clearTimeout;
    },
  };
}

export function request(body: unknown, headers: Record<string, string> = { 'x-push-secret': SECRET }): Request {
  return new Request('http://sender.test/send-push', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** The tests' fixed clock; a handler without a `now` override runs on the real one. */
export const NOW = 1800000000000;
export const DAY_MS = 86_400_000;
/** Far in the future, so it is fresh on the real clock and on `now: () => NOW`, whenever the tests run. */
export const FRESH = '2100-01-01T00:00:00.000Z';
/** 31 days before NOW: older than the 30-day limit. */
export const STALE = new Date(NOW - 31 * DAY_MS).toISOString();

export const TWO_DEVICES: DeviceRow[] = [
  { token: 'tok-a', environment: 'sandbox', updated_at: FRESH },
  { token: 'tok-b', environment: 'production', updated_at: FRESH },
];

export const ZEROS = { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 };

/** Posts one daily kind on the fixed clock and gives back the answer and what was claimed. */
export async function postDaily(
  body: Record<string, string>,
  options: Parameters<typeof fakeDb>[0],
  devices: DeviceRow[] = [TWO_DEVICES[0]]
) {
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request(body), {
    db: fakeDb({ devices, claimed, ...options }),
    apns: null,
    now: () => NOW,
  });
  const status = response.status;
  const answer = await response.json();
  return { status, answer, claimed };
}

export const BOTH_POST = { kind: 'daily_both_answered', id: DAILY_PICK_ID };
export const NUDGE_POST = { kind: 'daily_nudge', id: DAILY_NUDGE_ID };
export const EVENING_POST = { kind: 'daily_reminder', id: DAILY_REMINDER_ID };

/** One post per kind, with the rows that make `recipient` its receiver. */
export const KIND_CASES: { kind: PushKind; body: Record<string, string>; rows: Parameters<typeof fakeDb>[0] }[] = [
  { kind: 'love_note', body: { note_id: NOTE_ID }, rows: { note: textNote } },
  { kind: 'mood', body: { kind: 'mood', id: MOOD_ID }, rows: { mood: happyGrateful } },
  { kind: 'photo', body: { kind: 'photo', id: PHOTO_ID }, rows: { photo } },
  { kind: 'interaction', body: { kind: 'interaction', id: INTERACTION_ID }, rows: { interaction: poke } },
  {
    kind: 'partner_request',
    body: { kind: 'partner_request', id: PARTNER_REQUEST_ID },
    rows: { partnerRequest: pendingRequest },
  },
  {
    kind: 'partner_accept',
    body: { kind: 'partner_accept', id: PARTNER_REQUEST_ID },
    rows: { partnerRequest: acceptedRequest },
  },
  { kind: 'event', body: { kind: 'event', id: EVENT_ID }, rows: { event } },
  { kind: 'anniversary', body: { kind: 'anniversary', id: ANNIVERSARY_ID }, rows: { anniversary } },
  { kind: 'daily_nudge', body: { kind: 'daily_nudge', id: DAILY_NUDGE_ID }, rows: { dailyNudge } },
  {
    kind: 'daily_reminder',
    body: { kind: 'daily_reminder', id: DAILY_REMINDER_ID },
    rows: { dailyReminder: eveningSelf, partnerId: 'sender' },
  },
  {
    kind: 'daily_both_answered',
    body: { kind: 'daily_both_answered', id: DAILY_PICK_ID },
    rows: { dailyPick: secondPick },
  },
];
