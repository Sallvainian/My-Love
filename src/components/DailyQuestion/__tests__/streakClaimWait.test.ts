/**
 * `claimWaitsForDay` (streakClaimWait.ts): when the streak's +1 waits for the
 * day it is for. One test per row of the rule.
 */
import { describe, expect, it } from 'vitest';
import {
  dailySnapshot,
  DAY_AFTER_FIXTURE_DAY,
  dayAfterStreak,
  doneTodayStreak,
  FIXTURE_DAY,
  fixtureDayStreak,
  revealSnapshot,
  waitingSnapshot,
  yesterdayDoneStreak,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import { claimWaitsForDay } from '../streakClaimWait';

/** The reveal of the date before the fixture day. */
const yesterdaysReveal = () => ({ ...revealSnapshot('this', 'that'), day: '2026-11-04' });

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

  it.each(['grey', 'blue'] as const)(
    "today not done (%s): no wait beside today's own day, nor another date's reveal",
    (today_state) => {
      // The held total is from an earlier date: both answered yesterday, today is open.
      const caughtUp = yesterdayDoneStreak({ held: 2, today_state });

      expect(claimWaitsForDay(caughtUp, dailySnapshot())).toBe(false);
      expect(claimWaitsForDay(caughtUp, waitingSnapshot())).toBe(false);
      expect(claimWaitsForDay(caughtUp, dailySnapshot({ state: 'partner' }))).toBe(false);
      expect(claimWaitsForDay(caughtUp, yesterdaysReveal())).toBe(false);
    }
  );

  describe('past midnight: the streak stands on the new date, today open', () => {
    it('premise: the streak is dated the day after the fixture day, which it marks done', () => {
      const streak = dayAfterStreak();

      expect(streak.today_state).toBe('grey');
      expect(streak.week.at(-1)).toEqual({ day: DAY_AFTER_FIXTURE_DAY, state: 'open' });
      expect(streak.week.at(-2)).toEqual({ day: FIXTURE_DAY, state: 'done' });
    });

    it.each(UNFINISHED)(
      "yesterday's day, which the streak marks done, is on screen with %s: waits",
      (_label, shown) => {
        expect(claimWaitsForDay(dayAfterStreak(), shown)).toBe(true);
        expect(claimWaitsForDay(dayAfterStreak({ today_state: 'blue' }), shown)).toBe(true);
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
        const streak = fixtureDayStreak(
          { held: 1, today_state: state === 'missed' ? 'blue' : 'grey' },
          ['done', state, 'open'],
          DAY_AFTER_FIXTURE_DAY
        );

        expect(claimWaitsForDay(streak, waitingSnapshot())).toBe(false);
      }
    );
  });
});
