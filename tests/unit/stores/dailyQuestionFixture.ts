/**
 * Daily Question snapshots for unit tests: the AD-16 shape `get_daily_day` and
 * `submit_daily_pick` answer, with the pair's question fixed.
 */
import type { CoupleStreak, DailyDaySnapshot } from '../../../src/api/validation/dailyQuestionSchemas';
import type { PartnerTag } from '../../../src/services/dailyPartnerTag';
import {
  calendarWeekFrom,
  sevenDatesEnding,
  sevenDatesFrom,
  sundayOf,
} from '../../support/factories/calendar-week';

export const DAY_ID = '00000000-0000-4000-8000-0000000000d1';

/** The date of the fixture day (`dailySnapshot().day`): a Thursday. */
export const FIXTURE_DAY = '2026-11-05';

/** The date before the fixture day, a Wednesday in the same calendar week. */
export const DAY_BEFORE_FIXTURE_DAY = '2026-11-04';

/** The date after the fixture day, a Friday in the same calendar week (`NEXT_DAY`'s date). */
export const DAY_AFTER_FIXTURE_DAY = '2026-11-06';

export const QUESTION = { this: 'Beach day', that: 'Mountain day' } as const;

/** A day nobody has picked on; override any field. */
export function dailySnapshot(overrides: Partial<DailyDaySnapshot> = {}): DailyDaySnapshot {
  return {
    day_id: DAY_ID,
    day: FIXTURE_DAY,
    question: { ...QUESTION },
    state: 'none',
    my_choice: null,
    my_picked_at: null,
    partner_choice: null,
    same: null,
    write: { mine: false, done: false },
    ...overrides,
  };
}

/** The viewer picked `my_choice`, the partner has not. */
export function waitingSnapshot(
  myChoice: 'this' | 'that' = 'this',
  pickedAt = '2026-11-05T15:45:00.000Z'
): DailyDaySnapshot {
  return dailySnapshot({ state: 'me', my_choice: myChoice, my_picked_at: pickedAt });
}

/**
 * A closing instant well after the fixture's day (2026-11-05) in any zone: the
 * question still takes nudges unless a test moves its clock past it.
 */
export const NUDGE_CLOSES_AT = '2026-11-07T00:00:00+00:00';

/**
 * The viewer picked and the partner has not, with the day's `nudges` as given:
 * which sources are sent (neither by default) and the closing instant
 * (`NUDGE_CLOSES_AT` by default; `null` gives none).
 */
export function nudgesSnapshot(
  nudges: { prompt?: boolean; button?: boolean; closesAt?: string | null } = {},
  overrides: Partial<DailyDaySnapshot> = {}
): DailyDaySnapshot {
  return {
    ...waitingSnapshot('this'),
    nudges: {
      prompt_sent: nudges.prompt ?? false,
      button_sent: nudges.button ?? false,
      closes_at: nudges.closesAt === undefined ? NUDGE_CLOSES_AT : nudges.closesAt,
    },
    ...overrides,
  };
}

/**
 * The viewer picked and the partner has not, as the build before story 11.1
 * saved it: its `nudge { slot, spent }` and no `nudges`.
 */
export function legacyNudgeSnapshot(
  slot: 'after_pick' | 'evening' | null,
  spent: boolean,
  overrides: Partial<DailyDaySnapshot> = {}
): DailyDaySnapshot {
  return { ...waitingSnapshot('this'), nudge: { slot, spent }, ...overrides };
}

/** Both picked: the reveal. */
export function revealSnapshot(
  myChoice: 'this' | 'that',
  partnerChoice: 'this' | 'that'
): DailyDaySnapshot {
  return dailySnapshot({
    state: 'both',
    my_choice: myChoice,
    my_picked_at: '2026-11-05T15:45:00.000Z',
    partner_choice: partnerChoice,
    same: myChoice === partnerChoice,
  });
}

/** The viewer is the day's writer and picked `myChoice`: the turn to write is open (or `done`). */
export function writerSnapshot(
  myChoice: 'this' | 'that' = 'this',
  overrides: Partial<DailyDaySnapshot> = {}
): DailyDaySnapshot {
  return {
    ...waitingSnapshot(myChoice),
    write: { mine: true, done: false },
    ...overrides,
  };
}

/**
 * `dates`, seven of them oldest first, as a `week`: the newest take `states`, and the dates
 * before them are `open`.
 */
function weekOf(
  dates: string[],
  states: CoupleStreak['week'][number]['state'][]
): CoupleStreak['week'] {
  const padded = [...Array<'open'>(7 - states.length).fill('open'), ...states];
  return dates.map((day, index) => ({ day, state: padded[index] }));
}

/** The seven dates ending 2030-03-07, oldest first, all `open` unless `states` overrides the newest ones. */
export function streakWeek(states: CoupleStreak['week'][number]['state'][] = []): CoupleStreak['week'] {
  return weekOf(sevenDatesFrom('2030-03-01'), states);
}

/** The Sunday the fixtures' calendar week starts on. */
const FIXTURE_SUNDAY = '2030-03-03';

/**
 * The calendar week 2030-03-03 (Sunday) to 2030-03-09 (Saturday) as the server
 * answers it for a viewer whose date is `todayIndex` (0 Sunday .. 6 Saturday,
 * default 4: Thursday 03-07): `states` gives the state of an index, every
 * other date up to today is `open` and every date after it `upcoming`.
 */
export function calendarWeek(
  todayIndex = 4,
  states: Partial<Record<number, 'done' | 'missed' | 'open'>> = {}
): NonNullable<CoupleStreak['calendar_week']> {
  const today = sevenDatesFrom(FIXTURE_SUNDAY)[todayIndex];
  return calendarWeekFrom(FIXTURE_SUNDAY, today, (_day, index) => states[index]);
}

/** The streak `get_couple_streak` answers; override any field. Defaults to one done day, orange. */
export function coupleStreak(overrides: Partial<CoupleStreak> = {}): CoupleStreak {
  const week = overrides.week ?? streakWeek(['done']);
  // The calendar week 2030-03-03..03-09 as the server would derive it from `week`: its last
  // date is the viewer's date, later dates are `upcoming`, an earlier date takes its state in
  // `week` and a date `week` does not hold is `open`.
  const today = week[week.length - 1].day;
  const calendar_week = calendarWeekFrom(
    FIXTURE_SUNDAY,
    today,
    (day) => week.find((entry) => entry.day === day)?.state
  );
  return {
    held: 1,
    run: 1,
    today_state: 'orange',
    milestones: 0,
    same: 1,
    done: 1,
    missed: 0,
    week,
    calendar_week,
    ...overrides,
  };
}

/** An `ok` answer of `get_couple_streak` holding `coupleStreak(overrides)`. */
export const okStreak = (overrides: Partial<CoupleStreak> = {}) => ({
  status: 'ok' as const,
  streak: coupleStreak(overrides),
});

/**
 * A streak with every field as `couple_streak` derives it from the pair's days
 * (`supabase/migrations/20261127020000_streak_calendar_week.sql`), so it is an answer the
 * server can return. `states` are the newest dates of the week ending on `today`
 * (2030-03-07 unless given). With fewer than seven, the dates before them are before the
 * pair's first day, so `open`, and every count comes from `states` alone. With seven,
 * `earlier` done dates lie before the week, none of them missed.
 *
 * - `held` and `done`: every done date; `milestones`: `held / 25`, whole.
 * - `run`: the done dates after the newest missed one; `missed`: the missed dates after
 *   the newest done one.
 * - `today_state`: orange when `today` is done, else blue when `missed` is above 0, else
 *   grey.
 * - `same`: every done date unless given (the server counts the done dates both chose alike).
 * - `calendar_week`: the Sunday-to-Saturday week holding `today`, later dates `upcoming`.
 *
 * Not checked here: after the pair's first day the server leaves a past date `open` only
 * while it has not closed for both, so only the date before `today`.
 */
export function streakOfDays(
  states: CoupleStreak['week'][number]['state'][],
  options: { earlier?: number; same?: number; today?: string } = {}
): CoupleStreak {
  const { earlier = 0, today = '2030-03-07' } = options;
  if (earlier > 0 && states.length < 7) {
    throw new Error('streakOfDays: done dates before the week need all seven states');
  }
  const week = weekOf(sevenDatesEnding(today), states);
  const padded = week.map((entry) => entry.state);
  const newestMissed = padded.lastIndexOf('missed');
  const newestDone = padded.lastIndexOf('done');
  const held = earlier + padded.filter((state) => state === 'done').length;
  const missed = padded.filter((state, index) => state === 'missed' && index > newestDone).length;
  return {
    held,
    run:
      padded.filter((state, index) => state === 'done' && index > newestMissed).length +
      (newestMissed < 0 ? earlier : 0),
    today_state: padded[6] === 'done' ? 'orange' : missed > 0 ? 'blue' : 'grey',
    milestones: Math.floor(held / 25),
    same: options.same ?? held,
    done: held,
    missed,
    week,
    calendar_week: calendarWeekFrom(
      sundayOf(today),
      today,
      (day) => week.find((entry) => entry.day === day)?.state
    ),
  };
}

/**
 * `coupleStreak` dated the fixture day, beside `dailySnapshot`: its `week` is the seven
 * dates ending on `FIXTURE_DAY`, that date done and the rest open, and its calendar week the
 * one holding that date, 2026-11-01 to 11-07. Daily claims the +1 of a streak whose today is
 * done only beside that date's reveal (`claimWaitsForDay`), which `coupleStreak`'s own date,
 * 2030-03-07, never is. `overrides` are taken as given, so a count they set is not checked
 * against the week; `streakOfDays` builds a streak whose every field the server can answer.
 */
export function fixtureDayStreak(overrides: Partial<CoupleStreak> = {}): CoupleStreak {
  const week = weekOf(sevenDatesEnding(FIXTURE_DAY), ['done']);
  const calendar_week = calendarWeekFrom(
    '2026-11-01',
    FIXTURE_DAY,
    (day) => week.find((entry) => entry.day === day)?.state
  );
  return coupleStreak({ week, calendar_week, ...overrides });
}

/**
 * A streak the server can answer (`streakOfDays`) dated `today`: `held` done dates in a
 * row, then `after`, the states of the newest dates. The done dates fill the week up to
 * `after`, and those that do not fit lie before the week.
 */
function heldStreak(
  held: number,
  after: CoupleStreak['week'][number]['state'][],
  today: string
): CoupleStreak {
  const inWeek = Math.min(held, 7 - after.length);
  return streakOfDays([...Array<'done'>(inWeek).fill('done'), ...after], {
    earlier: held - inWeek,
    today,
  });
}

/**
 * The server's streak once both have answered the fixture day: orange, dated `FIXTURE_DAY`,
 * with `held` done dates in a row ending on it (2 unless given: the day before is done too).
 */
export function doneTodayStreak(held = 2): CoupleStreak {
  return heldStreak(held, [], FIXTURE_DAY);
}

/**
 * Yesterday is done and today, the fixture day, is not: the server's streak beside a day
 * not yet answered by both. Grey, with `held` done dates in a row ending yesterday (1 unless
 * given).
 */
export function yesterdayDoneStreak(held = 1): CoupleStreak {
  return heldStreak(held, ['open'], FIXTURE_DAY);
}

/**
 * The server's streak on the date after the fixture day (`DAY_AFTER_FIXTURE_DAY`), before
 * anyone has answered that date: the fixture day and the day before it done, the new date
 * open, grey, held 2.
 */
export function dayAfterStreak(): CoupleStreak {
  return heldStreak(2, ['open'], DAY_AFTER_FIXTURE_DAY);
}

/** The partner the store holds once `loadPartner` has answered: `partner` and `partnerKnown` together. */
export const KNOWN_PARTNER_ID = 'PARTNER-KNOWN-ID';
export const knownPartnerState = (id = KNOWN_PARTNER_ID) => ({
  partner: { id, email: 'partner@example.com', displayName: 'Harper', linkedSince: null, birthday: null },
  partnerKnown: true,
});

/** The partner a copy write is tagged with: a linked partner, none, or a failed lookup. */
export const linked = (partnerId: string): PartnerTag => ({ status: 'linked', partnerId });
export const UNLINKED: PartnerTag = { status: 'unlinked' };
export const UNKNOWN_PARTNER: PartnerTag = { status: 'unknown' };
