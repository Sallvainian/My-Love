/**
 * `claimWaitsForDay` (streakClaimWait.ts): when the streak's +1 waits for the
 * day it is for. One test per row of the rule. `streakSaysDayDone`, the part of
 * that rule the page reads too: when the streak says the unfinished day on
 * screen is done.
 */
import { describe, expect, it } from 'vitest';
import {
  dailySnapshot,
  DAY_AFTER_FIXTURE_DAY,
  DAY_BEFORE_FIXTURE_DAY,
  dayAfterStreak,
  doneTodayStreak,
  FIXTURE_DAY,
  revealSnapshot,
  streakOfDays,
  waitingSnapshot,
  yesterdayDoneStreak,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import { claimWaitsForDay, streakSaysDayDone } from '../streakClaimWait';

/** The reveal of the date before the fixture day. */
const yesterdaysReveal = () => ({ ...revealSnapshot('this', 'that'), day: DAY_BEFORE_FIXTURE_DAY });

/**
 * The server's blue streak dated the fixture day: the day before it missed, the one before
 * that done. A blue streak never has yesterday done: its missed dates are after its newest
 * done one, and today's own date is never missed.
 */
const blueToday = () => streakOfDays(['done', 'missed', 'open'], { today: FIXTURE_DAY });

/**
 * The server's blue streak that marks the fixture day done: dated two days after it, with
 * the date between them missed. The nearest a blue streak comes to "yesterday done".
 */
const blueTwoDaysOn = () => streakOfDays(['done', 'missed', 'open'], { today: '2026-11-07' });

/** The day on screen in each state short of both answers. */
const UNFINISHED = [
  ['only the own answer', waitingSnapshot()],
  ['no answer', dailySnapshot()],
  ["only the partner's answer", dailySnapshot({ state: 'partner' })],
] as const;

describe('claimWaitsForDay', () => {
  it("premise: the fixture streak's date is the fixture day", () => {
    expect(doneTodayStreak().week.at(-1)).toEqual({ day: FIXTURE_DAY, state: 'done' });
    expect(doneTodayStreak().today_state).toBe('orange');
  });

  it('today done, and the day on screen is that date with both answers: no wait', () => {
    expect(claimWaitsForDay(doneTodayStreak(), revealSnapshot('this', 'that'))).toBe(false);
  });

  it.each(UNFINISHED)('today done, and the day on screen has %s: waits', (_label, shown) => {
    expect(claimWaitsForDay(doneTodayStreak(), shown)).toBe(true);
  });

  it("today done, and the day on screen is another date's reveal: waits", () => {
    expect(claimWaitsForDay(doneTodayStreak(), yesterdaysReveal())).toBe(true);
  });

  it.each([
    // The held total is from an earlier date: both answered yesterday, today is open.
    ['grey', yesterdayDoneStreak(2), yesterdaysReveal()],
    // Yesterday was missed: the held total, and the other date's reveal, are the day before's.
    ['blue', blueToday(), { ...yesterdaysReveal(), day: '2026-11-03' }],
  ] as const)(
    "today not done (%s): no wait beside today's own day, nor another date's reveal",
    (today_state, caughtUp, earlierReveal) => {
      expect(caughtUp.today_state).toBe(today_state);
      expect(caughtUp.week.find((entry) => entry.day === earlierReveal.day)?.state).toBe('done');

      expect(claimWaitsForDay(caughtUp, dailySnapshot())).toBe(false);
      expect(claimWaitsForDay(caughtUp, waitingSnapshot())).toBe(false);
      expect(claimWaitsForDay(caughtUp, dailySnapshot({ state: 'partner' }))).toBe(false);
      expect(claimWaitsForDay(caughtUp, earlierReveal)).toBe(false);
    }
  );

  describe('past midnight: the streak stands on the new date, today open', () => {
    it('premise: the streak is dated the day after the fixture day, which it marks done', () => {
      const streak = dayAfterStreak();

      expect(streak.today_state).toBe('grey');
      expect(streak.week.at(-1)).toEqual({ day: DAY_AFTER_FIXTURE_DAY, state: 'open' });
      expect(streak.week.at(-2)).toEqual({ day: FIXTURE_DAY, state: 'done' });
    });

    it('premise: a blue streak that marks the fixture day done is dated two days after it', () => {
      const streak = blueTwoDaysOn();

      expect(streak.today_state).toBe('blue');
      expect(streak.week.slice(-3).map((entry) => entry.state)).toEqual(['done', 'missed', 'open']);
      expect(streak.week.at(-3)?.day).toBe(FIXTURE_DAY);
    });

    it.each(UNFINISHED)(
      "yesterday's day, which the streak marks done, is on screen with %s: waits",
      (_label, shown) => {
        expect(claimWaitsForDay(dayAfterStreak(), shown)).toBe(true);
        // Blue: the same day left up a date longer, the date after it missed.
        expect(claimWaitsForDay(blueTwoDaysOn(), shown)).toBe(true);
      }
    );

    it("yesterday's reveal is on screen: no wait", () => {
      expect(claimWaitsForDay(dayAfterStreak(), revealSnapshot('this', 'that'))).toBe(false);
    });

    it.each(UNFINISHED)("today's own day is on screen with %s: no wait", (_label, shown) => {
      const today = { ...shown, day: DAY_AFTER_FIXTURE_DAY };

      expect(claimWaitsForDay(dayAfterStreak(), today)).toBe(false);
    });

    it.each(['open', 'missed'] as const)(
      "yesterday's unfinished day is on screen and the streak marks its date %s: no wait",
      (state) => {
        // Yesterday was not finished: the held total is from the date before it.
        const streak = streakOfDays(['done', state, 'open'], { today: DAY_AFTER_FIXTURE_DAY });

        expect(streak.today_state).toBe(state === 'missed' ? 'blue' : 'grey');
        expect(claimWaitsForDay(streak, waitingSnapshot())).toBe(false);
      }
    );
  });
});

describe('streakSaysDayDone', () => {
  it.each(UNFINISHED)(
    'the streak says today is done and the day on screen is that date with %s: true',
    (_label, shown) => {
      expect(streakSaysDayDone(doneTodayStreak(), shown)).toBe(true);
    }
  );

  it.each(UNFINISHED)(
    "past midnight, the streak marks yesterday done and yesterday's day is on screen with %s: true",
    (_label, shown) => {
      expect(streakSaysDayDone(dayAfterStreak(), shown)).toBe(true);
      // Blue: the same day left up a date longer, the date after it missed.
      expect(streakSaysDayDone(blueTwoDaysOn(), shown)).toBe(true);
    }
  );

  it('the day on screen is answered by both: false', () => {
    expect(streakSaysDayDone(doneTodayStreak(), revealSnapshot('this', 'that'))).toBe(false);
    expect(streakSaysDayDone(dayAfterStreak(), revealSnapshot('this', 'that'))).toBe(false);
  });

  it("another date's reveal beside today's done streak: false, though the claim waits", () => {
    expect(streakSaysDayDone(doneTodayStreak(), yesterdaysReveal())).toBe(false);
    expect(claimWaitsForDay(doneTodayStreak(), yesterdaysReveal())).toBe(true);
  });

  it("today is done and yesterday's day, a date the streak marks missed, is on screen with only the own answer: false, though the claim waits", () => {
    // Both answered today (this account on another device) and the partner never answered
    // yesterday: this device still shows yesterday's day, and what it says about them is true.
    const streak = streakOfDays(['done', 'missed', 'done'], { today: FIXTURE_DAY });
    const yesterdaysHalf = { ...waitingSnapshot(), day: DAY_BEFORE_FIXTURE_DAY };

    expect(streak.today_state).toBe('orange');
    expect(streak.week.at(-2)).toEqual({ day: DAY_BEFORE_FIXTURE_DAY, state: 'missed' });
    expect(streakSaysDayDone(streak, yesterdaysHalf)).toBe(false);
    expect(claimWaitsForDay(streak, yesterdaysHalf)).toBe(true);
  });

  it.each(UNFINISHED)(
    'the streak does not mark the date of the day on screen done, the day has %s: false',
    (_label, shown) => {
      // Today's own day beside a streak whose today is open, grey or blue.
      expect(streakSaysDayDone(yesterdayDoneStreak(2), shown)).toBe(false);
      expect(streakSaysDayDone(blueToday(), shown)).toBe(false);
      // Past midnight, today's own day beside a streak that marks only yesterday done.
      expect(streakSaysDayDone(dayAfterStreak(), { ...shown, day: DAY_AFTER_FIXTURE_DAY })).toBe(
        false
      );
    }
  );

  it.each(['open', 'missed'] as const)(
    "yesterday's unfinished day is on screen and the streak marks its date %s: false",
    (state) => {
      const streak = streakOfDays(['done', state, 'open'], { today: DAY_AFTER_FIXTURE_DAY });

      expect(streak.today_state).toBe(state === 'missed' ? 'blue' : 'grey');
      expect(streakSaysDayDone(streak, waitingSnapshot())).toBe(false);
    }
  );
});
