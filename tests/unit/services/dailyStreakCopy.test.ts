/**
 * The `daily-streak` local copy (src/services/dailyStreakCopy.ts).
 *
 * Runs against fake-indexeddb through the real `openMyLoveDB`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import {
  DAILY_STREAK_COPY_KIND,
  readSavedStreak,
  saveStreakAnswer,
  streakOnDay,
} from '../../../src/services/dailyStreakCopy';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import * as localCopy from '../../../src/services/localCopy';
import { readLocalCopy, writeLocalCopy } from '../../../src/services/localCopy';
import { formatDateISO } from '../../../src/utils/dateUtils';
import { calendarWeekFrom, sevenDatesEnding } from '../../support/factories/calendar-week';
import {
  coupleStreak,
  linked,
  streakOfDays,
  streakWeek,
  UNKNOWN_PARTNER,
  UNLINKED,
} from '../stores/dailyQuestionFixture';

const current = () => true;

/** The date the fixtures' streak is saved on (Thursday), and the dates around it. */
const SAVED_DAY = '2030-03-07';
const DAY_BEFORE = '2030-03-06';
const NEXT_DAY = '2030-03-08';

const A = 'USER-A';
const B = 'USER-B';
const PARTNER_X = 'PARTNER-X';
const PARTNER_Y = 'PARTNER-Y';

async function clearStores(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

beforeEach(async () => {
  await clearStores();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await clearStores();
});

describe('readSavedStreak', () => {
  it('answers null when nothing is saved', async () => {
    expect(await readSavedStreak(A, null, SAVED_DAY)).toBeNull();
  });

  it('answers the saved streak', async () => {
    const streak = coupleStreak({ held: 4 });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, streak);

    expect(await readSavedStreak(A, null, SAVED_DAY)).toEqual(streak);
  });

  it('answers a streak saved before the calendar week, with no calendar_week', async () => {
    const before = coupleStreak({ held: 4 });
    delete before.calendar_week;
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, before);

    const read = await readSavedStreak(A, null, SAVED_DAY);

    expect(read).toEqual(before);
    expect(read).not.toHaveProperty('calendar_week');
  });

  it('answers the calendar week of a streak saved with it', async () => {
    const streak = coupleStreak({ held: 4 });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, streak);

    expect((await readSavedStreak(A, null, SAVED_DAY))?.calendar_week).toEqual(
      streak.calendar_week
    );
  });

  it("never answers another account's streak", async () => {
    await writeLocalCopy(B, DAILY_STREAK_COPY_KIND, coupleStreak({ held: 9 }));

    expect(await readSavedStreak(A, null, SAVED_DAY)).toBeNull();
  });

  it.each([
    ['a string', 'streak'],
    ['an object missing fields', { held: 3 }],
    ['an answer wrapper instead of the streak', { status: 'ok', streak: coupleStreak() }],
    ['a week of the wrong length', { ...coupleStreak(), week: [] }],
  ])('answers null for a malformed value: %s', async (_name, value) => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, value);

    expect(await readSavedStreak(A, null, SAVED_DAY)).toBeNull();
  });

  it('answers the streak tagged with the partner it is read for', async () => {
    const streak = coupleStreak({ held: 4 });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...streak, partner_id: PARTNER_X });

    expect(await readSavedStreak(A, PARTNER_X, SAVED_DAY)).toEqual(streak);
  });

  it('answers null for a streak tagged with another partner', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, {
      ...coupleStreak({ held: 4 }),
      partner_id: PARTNER_X,
    });

    expect(await readSavedStreak(A, PARTNER_Y, SAVED_DAY)).toBeNull();
    expect(await readSavedStreak(A, null, SAVED_DAY)).toBeNull();
  });

  it('reads an untagged streak as partner null: hidden for a known partner, shown for none', async () => {
    const streak = coupleStreak({ held: 4 });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, streak);

    expect(await readSavedStreak(A, PARTNER_X, SAVED_DAY)).toBeNull();
    expect(await readSavedStreak(A, null, SAVED_DAY)).toEqual(streak);
  });

  it('never leaks the partner tag to the caller', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, {
      ...coupleStreak({ held: 4 }),
      partner_id: PARTNER_X,
    });

    expect(await readSavedStreak(A, PARTNER_X, SAVED_DAY)).not.toHaveProperty('partner_id');
  });

  it('answers null when the read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, coupleStreak());
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(() => {
      throw new Error('READ-FAILED');
    });

    expect(await readSavedStreak(A, null, SAVED_DAY)).toBeNull();
  });
});

describe('readSavedStreak on a later date', () => {
  it("reads yesterday's orange streak as not yet done and leaves the copy orange", async () => {
    const stored = { ...coupleStreak({ held: 4 }), partner_id: PARTNER_X };
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, stored);

    const read = await readSavedStreak(A, PARTNER_X, NEXT_DAY);

    expect(read?.today_state).toBe('grey');
    expect(read?.held).toBe(4);
    expect(read?.week.at(-1)).toEqual({ day: NEXT_DAY, state: 'open' });
    expect(read?.week.at(-2)).toEqual({ day: SAVED_DAY, state: 'done' });
    expect(read).not.toHaveProperty('partner_id');
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual(stored);
  });

  it("reads yesterday's grey streak on the device's date and leaves the copy as saved", async () => {
    // Saved on Thursday 03-07, not yet answered by both, after four done dates
    const stored = {
      ...streakOfDays(['done', 'done', 'done', 'done', 'open']),
      partner_id: PARTNER_X,
    };
    expect(stored, 'premise: the saved streak is grey, held 4').toMatchObject({
      today_state: 'grey',
      held: 4,
    });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, stored);

    const read = await readSavedStreak(A, PARTNER_X, NEXT_DAY);

    expect(read?.today_state).toBe('grey');
    expect(read?.held).toBe(4);
    expect(read?.week.at(-1)).toEqual({ day: NEXT_DAY, state: 'open' });
    expect(read?.week.at(-2)).toEqual({ day: SAVED_DAY, state: 'open' });
    expect(read?.week.at(-3)).toEqual({ day: DAY_BEFORE, state: 'done' });
    expect(read).not.toHaveProperty('partner_id');
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual(stored);
  });

  it('reads the same copy as saved on the date it was saved on', async () => {
    const streak = coupleStreak({ held: 4 });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, streak);

    expect(await readSavedStreak(A, null, SAVED_DAY)).toEqual(streak);
  });
});

describe('streakOnDay', () => {
  /** A missed date, then two done ones ending on the saved date: 4 held, today orange. */
  const orange = () =>
    coupleStreak({
      held: 4,
      run: 2,
      milestones: 1,
      same: 3,
      done: 5,
      missed: 1,
      week: streakWeek(['missed', 'done', 'done']),
    });

  it('shows a saved orange today as not yet done on the next date', () => {
    const streak = orange();
    const before = structuredClone(streak);

    const shown = streakOnDay(streak, NEXT_DAY);

    expect(shown.today_state).toBe('grey');
    // The seven dates ending on the device's date, each with its saved state
    expect(shown.week).toEqual([
      { day: '2030-03-02', state: 'open' },
      { day: '2030-03-03', state: 'open' },
      { day: '2030-03-04', state: 'open' },
      { day: '2030-03-05', state: 'missed' },
      { day: '2030-03-06', state: 'done' },
      { day: SAVED_DAY, state: 'done' },
      { day: NEXT_DAY, state: 'open' },
    ]);
    // The saved week: the device's date is no longer upcoming, Saturday still is
    expect(shown.calendar_week).toEqual([
      { day: '2030-03-03', state: 'open' },
      { day: '2030-03-04', state: 'open' },
      { day: '2030-03-05', state: 'missed' },
      { day: '2030-03-06', state: 'done' },
      { day: SAVED_DAY, state: 'done' },
      { day: NEXT_DAY, state: 'open' },
      { day: '2030-03-09', state: 'upcoming' },
    ]);
    // Counts are the server's
    expect(shown).toMatchObject({ held: 4, run: 2, milestones: 1, same: 3, done: 5, missed: 1 });
    // The streak passed in is not changed
    expect(streak).toEqual(before);
  });

  /**
   * The server's streak on the saved date (Thursday 03-07) in each colour, four done dates
   * held. Orange: Sunday missed, Monday to Thursday done. Blue: Saturday to Tuesday done,
   * Wednesday missed, Thursday not yet done. Grey: Sunday to Wednesday done, Thursday not
   * yet done.
   */
  const savedInColour = {
    orange: () => streakOfDays(['missed', 'done', 'done', 'done', 'done']),
    blue: () => streakOfDays(['done', 'done', 'done', 'done', 'missed', 'open']),
    grey: () => streakOfDays(['done', 'done', 'done', 'done', 'open']),
  };

  it('leaves an orange streak saved on the device date as it is, the same object', () => {
    const streak = savedInColour.orange();
    expect(streak, 'premise: the server answers orange').toMatchObject({
      today_state: 'orange',
      held: 4,
    });

    const shown = streakOnDay(streak, SAVED_DAY);

    expect(shown).toBe(streak);
    expect(shown).toEqual(savedInColour.orange());
  });

  it('leaves an orange streak dated after the device date as it is, the same object', () => {
    const streak = savedInColour.orange();
    expect(streak, 'premise: the server answers orange').toMatchObject({
      today_state: 'orange',
      held: 4,
    });

    const shown = streakOnDay(streak, DAY_BEFORE);

    expect(shown).toBe(streak);
    expect(shown).toEqual(savedInColour.orange());
  });

  it.each([
    ['blue', DAY_BEFORE],
    ['blue', SAVED_DAY],
    ['grey', DAY_BEFORE],
    ['grey', SAVED_DAY],
  ] as const)('leaves a %s streak as it is on %s, the same object', (todayState, today) => {
    const streak = savedInColour[todayState]();
    expect(streak, 'premise: the server answers this colour').toMatchObject({
      today_state: todayState,
      held: 4,
    });

    const shown = streakOnDay(streak, today);

    expect(shown).toBe(streak);
    expect(shown).toEqual(savedInColour[todayState]());
  });

  // Blue: a date was missed after the newest done one, so the run is 0. Grey: the newest
  // date before today is done, so nothing is missed and the run is 1.
  it.each([
    ['blue', 'done', 'missed', { run: 0, missed: 1 }],
    ['grey', 'missed', 'done', { run: 1, missed: 0 }],
  ] as const)(
    "moves a %s streak dated yesterday to the device's date, its colour and counts kept",
    (todayState, tuesday, wednesday, counts) => {
      // Saved on Thursday 03-07, which nobody had finished: Friday to Monday done and 25
      // done dates before them, so 30 held with Tuesday's or Wednesday's, 17 chosen alike
      const saved = () =>
        streakOfDays(['done', 'done', 'done', 'done', tuesday, wednesday, 'open'], {
          earlier: 25,
          same: 17,
        });
      const streak = saved();
      expect(streak, 'premise: the server answers this colour and these counts').toMatchObject({
        today_state: todayState,
        held: 30,
        milestones: 1,
        same: 17,
        done: 30,
        ...counts,
      });

      const shown = streakOnDay(streak, NEXT_DAY);

      expect(shown.today_state).toBe(todayState);
      // The device's date is today; Thursday stays open, never missed
      expect(shown.week).toEqual([
        { day: '2030-03-02', state: 'done' },
        { day: '2030-03-03', state: 'done' },
        { day: '2030-03-04', state: 'done' },
        { day: '2030-03-05', state: tuesday },
        { day: '2030-03-06', state: wednesday },
        { day: SAVED_DAY, state: 'open' },
        { day: NEXT_DAY, state: 'open' },
      ]);
      expect(shown.calendar_week).toEqual([
        { day: '2030-03-03', state: 'done' },
        { day: '2030-03-04', state: 'done' },
        { day: '2030-03-05', state: tuesday },
        { day: '2030-03-06', state: wednesday },
        { day: SAVED_DAY, state: 'open' },
        { day: NEXT_DAY, state: 'open' },
        { day: '2030-03-09', state: 'upcoming' },
      ]);
      // Counts are the server's
      expect(shown).toMatchObject({ held: 30, milestones: 1, same: 17, done: 30, ...counts });
      // The streak passed in is not changed
      expect(streak).toEqual(saved());
    }
  );

  it('returns a streak it has already moved to the device date as the same object', () => {
    const moved = streakOnDay(streakOfDays(['missed', 'done', 'done']), NEXT_DAY);

    expect(streakOnDay(moved, NEXT_DAY)).toBe(moved);
  });

  it('opens the dates in between when several days have passed', () => {
    // Saved on Monday 03-04, read on Thursday 03-07
    const monday = coupleStreak({
      held: 2,
      week: sevenDatesEnding('2030-03-04').map((day) => ({
        day,
        state: day >= '2030-03-03' ? ('done' as const) : ('open' as const),
      })),
    });

    const shown = streakOnDay(monday, SAVED_DAY);

    expect(shown.today_state).toBe('grey');
    expect(shown.week).toEqual([
      { day: '2030-03-01', state: 'open' },
      { day: '2030-03-02', state: 'open' },
      { day: '2030-03-03', state: 'done' },
      { day: '2030-03-04', state: 'done' },
      { day: '2030-03-05', state: 'open' },
      { day: '2030-03-06', state: 'open' },
      { day: SAVED_DAY, state: 'open' },
    ]);
    expect(shown.calendar_week).toEqual([
      { day: '2030-03-03', state: 'done' },
      { day: '2030-03-04', state: 'done' },
      { day: '2030-03-05', state: 'open' },
      { day: '2030-03-06', state: 'open' },
      { day: SAVED_DAY, state: 'open' },
      { day: '2030-03-08', state: 'upcoming' },
      { day: '2030-03-09', state: 'upcoming' },
    ]);
    expect(shown.held).toBe(2);
  });

  it('hands on the next calendar week when the device date is in it', () => {
    // Saved on Saturday 03-09, the third done date since the pair's first day (Thursday),
    // read on Sunday 03-10
    const saturday = streakOfDays(['done', 'done', 'done'], { today: '2030-03-09' });
    expect(saturday, 'premise: the server answers orange, held 3').toMatchObject({
      today_state: 'orange',
      held: 3,
    });
    expect(saturday.calendar_week?.at(-1)).toEqual({ day: '2030-03-09', state: 'done' });

    const shown = streakOnDay(saturday, '2030-03-10');

    expect(shown.today_state).toBe('grey');
    expect(shown.week.at(-1)).toEqual({ day: '2030-03-10', state: 'open' });
    expect(shown.week.at(-2)).toEqual({ day: '2030-03-09', state: 'done' });
    // The week holding the device date: Sunday is today and nothing after it has come
    expect(shown.calendar_week).toEqual([
      { day: '2030-03-10', state: 'open' },
      { day: '2030-03-11', state: 'upcoming' },
      { day: '2030-03-12', state: 'upcoming' },
      { day: '2030-03-13', state: 'upcoming' },
      { day: '2030-03-14', state: 'upcoming' },
      { day: '2030-03-15', state: 'upcoming' },
      { day: '2030-03-16', state: 'upcoming' },
    ]);
    expect(shown.held).toBe(3);
  });

  it('builds the later week of a streak saved mid-week: open up to the device date, then upcoming', () => {
    // Saved on Thursday 03-07 (Friday and Saturday upcoming), read on Tuesday 03-12: Tuesday
    // missed, Wednesday and Thursday done, and before Tuesday the four done dates of the week
    // and 25 more, so 31 held, 17 of them chosen alike
    const thursday = streakOfDays(['done', 'done', 'done', 'done', 'missed', 'done', 'done'], {
      earlier: 25,
      same: 17,
    });
    const counts = { held: 31, run: 2, milestones: 1, same: 17, done: 31, missed: 0 };
    expect(thursday, 'premise: the server answers orange with these counts').toMatchObject({
      today_state: 'orange',
      ...counts,
    });
    expect(thursday.calendar_week?.slice(-2)).toEqual([
      { day: '2030-03-08', state: 'upcoming' },
      { day: '2030-03-09', state: 'upcoming' },
    ]);

    const shown = streakOnDay(thursday, '2030-03-12');

    expect(shown.today_state).toBe('grey');
    // The dates saved as upcoming were never spoken for: open, like any unsaved date
    expect(shown.week).toEqual([
      { day: '2030-03-06', state: 'done' },
      { day: SAVED_DAY, state: 'done' },
      { day: '2030-03-08', state: 'open' },
      { day: '2030-03-09', state: 'open' },
      { day: '2030-03-10', state: 'open' },
      { day: '2030-03-11', state: 'open' },
      { day: '2030-03-12', state: 'open' },
    ]);
    expect(shown.calendar_week).toEqual([
      { day: '2030-03-10', state: 'open' },
      { day: '2030-03-11', state: 'open' },
      { day: '2030-03-12', state: 'open' },
      { day: '2030-03-13', state: 'upcoming' },
      { day: '2030-03-14', state: 'upcoming' },
      { day: '2030-03-15', state: 'upcoming' },
      { day: '2030-03-16', state: 'upcoming' },
    ]);
    // No date is marked missed and no count moves
    expect(shown).toMatchObject(counts);
  });

  it('builds the later week of a blue streak and keeps it blue', () => {
    // Saved on Thursday 03-07: Tuesday done (the pair's first day), Wednesday missed. Read
    // on Sunday 03-10.
    const blue = streakOfDays(['done', 'missed', 'open']);
    expect(blue, 'premise: the server answers blue').toMatchObject({
      today_state: 'blue',
      held: 1,
      run: 0,
      missed: 1,
    });

    const shown = streakOnDay(blue, '2030-03-10');

    expect(shown.today_state).toBe('blue');
    expect(shown.week).toEqual([
      { day: '2030-03-04', state: 'open' },
      { day: '2030-03-05', state: 'done' },
      { day: '2030-03-06', state: 'missed' },
      { day: SAVED_DAY, state: 'open' },
      { day: '2030-03-08', state: 'open' },
      { day: '2030-03-09', state: 'open' },
      { day: '2030-03-10', state: 'open' },
    ]);
    expect(shown.calendar_week).toEqual(calendarWeekFrom('2030-03-10', '2030-03-10'));
    expect(shown).toMatchObject({ held: 1, run: 0, missed: 1 });
  });

  it('rolls the week of a copy saved before the calendar week and adds none', () => {
    const before = orange();
    delete before.calendar_week;

    const shown = streakOnDay(before, NEXT_DAY);

    expect(shown.today_state).toBe('grey');
    expect(shown.week.map((entry) => entry.day)).toEqual(sevenDatesEnding(NEXT_DAY));
    expect(shown.week.at(-2)).toEqual({ day: SAVED_DAY, state: 'done' });
    expect(shown).not.toHaveProperty('calendar_week');
  });

  it('adds no calendar week to a grey copy saved before it, read in a later week', () => {
    const before = coupleStreak({ today_state: 'grey', week: streakWeek(['done', 'open']) });
    delete before.calendar_week;

    const shown = streakOnDay(before, '2030-03-12');

    expect(shown.today_state).toBe('grey');
    expect(shown.week.map((entry) => entry.day)).toEqual(sevenDatesEnding('2030-03-12'));
    expect(shown.week.at(-1)).toEqual({ day: '2030-03-12', state: 'open' });
    expect(shown.week[0]).toEqual({ day: DAY_BEFORE, state: 'done' });
    expect(shown).not.toHaveProperty('calendar_week');
  });

  it('rolls the week across a month and a year on the local calendar', () => {
    const newYearsEve = coupleStreak({
      week: sevenDatesEnding('2029-12-31').map((day) => ({ day, state: 'done' as const })),
    });

    const shown = streakOnDay(newYearsEve, '2030-01-02');

    expect(shown.week).toEqual([
      { day: '2029-12-27', state: 'done' },
      { day: '2029-12-28', state: 'done' },
      { day: '2029-12-29', state: 'done' },
      { day: '2029-12-30', state: 'done' },
      { day: '2029-12-31', state: 'done' },
      { day: '2030-01-01', state: 'open' },
      { day: '2030-01-02', state: 'open' },
    ]);
  });
});

describe("streakOnDay on the device's own date, where the UTC date differs", () => {
  /**
   * A grey streak dated `day`: the day before it done (the pair's first day), `day` itself
   * not yet, in the calendar week holding `day`.
   */
  const greyOn = (day: string) => streakOfDays(['done', 'open'], { today: day });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    // Node re-reads TZ when it is set back to the suite's zone
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('leaves a streak as it is at 21:00 on its date, when the UTC date is the day after', () => {
    // The suite's zone is west of UTC (America/New_York, vitest.config.ts)
    const evening = new Date(2030, 2, 9, 21);
    expect(evening.toISOString().slice(0, 10), 'premise: the UTC date is the day after').toBe(
      '2030-03-10'
    );
    vi.setSystemTime(evening);
    const streak = greyOn('2030-03-09');

    expect(streakOnDay(streak, formatDateISO(new Date()))).toBe(streak);
  });

  it("builds the device's week at 21:00 on a Saturday, when the UTC date is in the next week", () => {
    const evening = new Date(2030, 2, 9, 21);
    expect(evening.toISOString().slice(0, 10), 'premise: the UTC date is Sunday').toBe(
      '2030-03-10'
    );
    vi.setSystemTime(evening);

    // Saved the Saturday before, 03-02
    const shown = streakOnDay(greyOn('2030-03-02'), formatDateISO(new Date()));

    expect(shown.today_state).toBe('grey');
    expect(shown.week.map((entry) => entry.day)).toEqual(sevenDatesEnding('2030-03-09'));
    // Sunday 03-03 to Saturday 03-09, today last and nothing upcoming
    expect(shown.calendar_week).toEqual(calendarWeekFrom('2030-03-03', '2030-03-09'));
  });

  it('moves a streak to the next date and week at 00:30, when the UTC date is still its date', () => {
    // East of UTC the device's date turns first
    vi.stubEnv('TZ', 'Asia/Tokyo');
    const afterMidnight = new Date(2030, 2, 10, 0, 30);
    expect(
      afterMidnight.toISOString().slice(0, 10),
      'premise: the UTC date is the day before'
    ).toBe('2030-03-09');
    vi.setSystemTime(afterMidnight);

    // Saved on Saturday 03-09, read on Sunday 03-10
    const shown = streakOnDay(greyOn('2030-03-09'), formatDateISO(new Date()));

    expect(shown.today_state).toBe('grey');
    expect(shown.week.slice(-3)).toEqual([
      { day: '2030-03-08', state: 'done' },
      { day: '2030-03-09', state: 'open' },
      { day: '2030-03-10', state: 'open' },
    ]);
    expect(shown.week.map((entry) => entry.day)).toEqual(sevenDatesEnding('2030-03-10'));
    // Sunday 03-10 is today; Monday to Saturday have not come
    expect(shown.calendar_week).toEqual(calendarWeekFrom('2030-03-10', '2030-03-10'));
  });
});

describe('saveStreakAnswer', () => {
  it('writes the streak of an ok answer, replacing the previous one', async () => {
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 2 }) }, UNLINKED, current);
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 3 }) }, UNLINKED, current);

    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 3 }),
      partner_id: null,
    });
  });

  it('keeps the calendar week of an ok answer in the saved copy', async () => {
    const streak = coupleStreak({ held: 6 });
    await saveStreakAnswer(A, { status: 'ok', streak }, UNLINKED, current);

    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toMatchObject({
      calendar_week: streak.calendar_week,
    });
  });

  it('tags an ok answer with the partner it was read with', async () => {
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 5 }) }, linked(PARTNER_X), current);

    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 5 }),
      partner_id: PARTNER_X,
    });
  });

  it('deletes the copy for an unlinked answer, keeping other kinds and accounts', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, coupleStreak());
    await writeLocalCopy(A, 'daily-days', {});
    await writeLocalCopy(B, DAILY_STREAK_COPY_KIND, coupleStreak({ held: 7 }));

    await saveStreakAnswer(A, { status: 'unlinked' }, UNLINKED, current);

    expect(await readSavedStreak(A, null, SAVED_DAY)).toBeNull();
    expect(await readLocalCopy(A, 'daily-days')).toEqual({});
    expect(await readSavedStreak(B, null, SAVED_DAY)).toEqual(coupleStreak({ held: 7 }));
  });

  it('keeps the stored tag when the partner is unknown', async () => {
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 2 }) }, linked(PARTNER_X), current);

    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 3 }) }, UNKNOWN_PARTNER, current);

    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 3 }),
      partner_id: PARTNER_X,
    });
  });

  it('leaves an unknown partner untagged when nothing is stored, or the stored copy has no tag', async () => {
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 2 }) }, UNKNOWN_PARTNER, current);
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 2 }),
      partner_id: null,
    });

    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, coupleStreak({ held: 4 }));
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 5 }) }, UNKNOWN_PARTNER, current);
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 5 }),
      partner_id: null,
    });
  });

  it('writes nothing when the stored copy cannot be read to keep its tag', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 2 }) }, linked(PARTNER_X), current);
    const failure = new Error('READ-FAILED');
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(() => {
      throw failure;
    });
    const write = vi.spyOn(localCopy, 'writeLocalCopy');
    errorSpy.mockClear();

    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 3 }) }, UNKNOWN_PARTNER, current);

    expect(errorSpy).toHaveBeenCalledWith('[localCopy] Failed to read daily-streak copy:', failure);
    expect(write).not.toHaveBeenCalled();

    vi.mocked(IDBObjectStore.prototype.get).mockRestore();
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 2 }),
      partner_id: PARTNER_X,
    });
  });

  it('writes nothing when the session ends while the stored copy is being read', async () => {
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 2 }) }, linked(PARTNER_X), current);
    let live = true;
    const realRead = localCopy.readLocalCopyStatus;
    vi.spyOn(localCopy, 'readLocalCopyStatus').mockImplementation(async (...args) => {
      const result = await realRead(...args);
      live = false;
      return result;
    });
    const write = vi.spyOn(localCopy, 'writeLocalCopy');

    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak({ held: 3 }) }, UNKNOWN_PARTNER, () => live);

    expect(write).not.toHaveBeenCalled();
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...coupleStreak({ held: 2 }),
      partner_id: PARTNER_X,
    });
  });

  it('writes nothing once the session is no longer current, read or not', async () => {
    const write = vi.spyOn(localCopy, 'writeLocalCopy');
    const del = vi.spyOn(localCopy, 'deleteLocalCopy');

    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak() }, linked(PARTNER_X), () => false);
    await saveStreakAnswer(A, { status: 'ok', streak: coupleStreak() }, UNKNOWN_PARTNER, () => false);
    await saveStreakAnswer(A, { status: 'unlinked' }, UNLINKED, () => false);

    expect(write).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('throws when the storage fails', async () => {
    vi.spyOn(localCopy, 'writeLocalCopy').mockRejectedValue(new Error('WRITE-FAILED'));

    await expect(
      saveStreakAnswer(A, { status: 'ok', streak: coupleStreak() }, UNLINKED, current)
    ).rejects.toThrow('WRITE-FAILED');
  });
});
