/**
 * `claimWaitsForDay` (streakClaimWait.ts): when the streak's +1 waits for the
 * day it is for. One test per row of the rule.
 */
import { describe, expect, it } from 'vitest';
import {
  dailySnapshot,
  FIXTURE_DAY,
  fixtureDayStreak,
  revealSnapshot,
  waitingSnapshot,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import { claimWaitsForDay } from '../streakClaimWait';

/** The streak says the fixture day is done: orange, its week ending there. */
const doneToday = () => fixtureDayStreak({ held: 2, run: 2 }, ['done', 'done']);

/** The reveal of the date before the fixture day. */
const yesterdaysReveal = () => ({ ...revealSnapshot('this', 'that'), day: '2026-11-04' });

describe('claimWaitsForDay', () => {
  it("premise: the fixture streak's date is the fixture day", () => {
    expect(doneToday().week.at(-1)).toEqual({ day: FIXTURE_DAY, state: 'done' });
    expect(doneToday().today_state).toBe('orange');
  });

  it('today done, and the day on screen is that date with both answers: no wait', () => {
    expect(claimWaitsForDay(doneToday(), revealSnapshot('this', 'that'))).toBe(false);
  });

  it.each([
    ['only the own answer', waitingSnapshot()],
    ['no answer', dailySnapshot()],
    ["only the partner's answer", dailySnapshot({ state: 'partner' })],
  ])('today done, and the day on screen has %s: waits', (_label, shown) => {
    expect(claimWaitsForDay(doneToday(), shown)).toBe(true);
  });

  it("today done, and the day on screen is another date's reveal: waits", () => {
    expect(claimWaitsForDay(doneToday(), yesterdaysReveal())).toBe(true);
  });

  it.each(['grey', 'blue'] as const)(
    'today not done (%s): never waits, whatever day is on screen',
    (today_state) => {
      // The held total is from an earlier date: both answered yesterday, today is open.
      const caughtUp = fixtureDayStreak({ held: 2, today_state }, ['done', 'open']);

      expect(claimWaitsForDay(caughtUp, dailySnapshot())).toBe(false);
      expect(claimWaitsForDay(caughtUp, waitingSnapshot())).toBe(false);
      expect(claimWaitsForDay(caughtUp, yesterdaysReveal())).toBe(false);
    }
  );
});
