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
} from '../../support/factories/calendar-week';

export const DAY_ID = '00000000-0000-4000-8000-0000000000d1';

/** The date of the fixture day (`dailySnapshot().day`): a Thursday. */
export const FIXTURE_DAY = '2026-11-05';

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

/** The seven dates ending 2030-03-07, oldest first, all `open` unless `states` overrides the newest ones. */
export function streakWeek(states: CoupleStreak['week'][number]['state'][] = []): CoupleStreak['week'] {
  const padded = [...Array<'open'>(7 - states.length).fill('open'), ...states];
  return sevenDatesFrom('2030-03-01').map((day, index) => ({ day, state: padded[index] }));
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

/**
 * `coupleStreak` as the server answers it on the fixture day, beside `dailySnapshot`: its
 * `week` is the seven dates ending on `FIXTURE_DAY` (the newest take `states`, as in
 * `streakWeek`; today done by default) and its calendar week the one holding that date,
 * 2026-11-01 to 11-07. Daily claims the +1 of a streak whose today is done only beside that
 * date's reveal (`claimWaitsForDay`), which `coupleStreak`'s own date, 2030-03-07, never is.
 * `today` dates it another day of that calendar week instead (`DAY_AFTER_FIXTURE_DAY`).
 */
export function fixtureDayStreak(
  overrides: Partial<CoupleStreak> = {},
  states: CoupleStreak['week'][number]['state'][] = ['done'],
  today: string = FIXTURE_DAY
): CoupleStreak {
  const padded = [...Array<'open'>(7 - states.length).fill('open'), ...states];
  const week = sevenDatesEnding(today).map((day, index) => ({ day, state: padded[index] }));
  const calendar_week = calendarWeekFrom(
    '2026-11-01',
    today,
    (day) => week.find((entry) => entry.day === day)?.state
  );
  return coupleStreak({ week, calendar_week, ...overrides });
}

/**
 * The server's streak once both have answered the fixture day, the day before done too:
 * orange, dated `FIXTURE_DAY`, held 2.
 */
export function doneTodayStreak(overrides: Partial<CoupleStreak> = {}): CoupleStreak {
  return fixtureDayStreak({ held: 2, run: 2, ...overrides }, ['done', 'done']);
}

/**
 * Yesterday is done and today, the fixture day, is not: the server's streak beside a day
 * not yet answered by both. Grey unless `overrides` says blue.
 */
export function yesterdayDoneStreak(overrides: Partial<CoupleStreak> = {}): CoupleStreak {
  return fixtureDayStreak({ today_state: 'grey', ...overrides }, ['done', 'open']);
}

/**
 * The server's streak on the date after the fixture day (`DAY_AFTER_FIXTURE_DAY`), before
 * anyone has answered that date: the fixture day done, the new date open, grey, held 2.
 */
export function dayAfterStreak(overrides: Partial<CoupleStreak> = {}): CoupleStreak {
  return fixtureDayStreak(
    { held: 2, run: 2, today_state: 'grey', ...overrides },
    ['done', 'done', 'open'],
    DAY_AFTER_FIXTURE_DAY
  );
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
