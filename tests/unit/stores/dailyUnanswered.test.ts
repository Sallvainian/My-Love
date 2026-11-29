/**
 * isTodayUnanswered: the rule behind the bell's pinned "You haven't answered
 * today's question" line (story 12.3), one row per scenario of the ticket's
 * edge-case matrix.
 */
import { describe, expect, it } from 'vitest';
import { isTodayUnanswered, type DailyUnansweredState } from '../../../src/stores/dailyUnanswered';
import { DAY_ID, dailySnapshot, waitingSnapshot, revealSnapshot } from './dailyQuestionFixture';

const TODAY = '2026-11-05';
const PARTNER = {
  id: 'partner-1',
  displayName: 'Jessie',
  email: 'b@example.com',
  linkedSince: null,
  birthday: null,
};

function stateOf(overrides: Partial<DailyUnansweredState> = {}): DailyUnansweredState {
  return {
    dailyDay: { status: 'ok', snapshot: dailySnapshot({ day: TODAY }) },
    dailyQueuedPicks: [],
    partner: PARTNER,
    partnerKnown: true,
    ...overrides,
  };
}

const queued = (overrides: Partial<DailyUnansweredState['dailyQueuedPicks'][number]> = {}) => ({
  day_id: DAY_ID,
  choice: 'this' as const,
  picked_at: '2026-11-05T15:45:00.000Z',
  failed: false,
  failure: null,
  ...overrides,
});

describe('isTodayUnanswered', () => {
  it('is true while the shown day is the device date and nobody has answered', () => {
    expect(isTodayUnanswered(stateOf(), TODAY)).toBe(true);
  });

  it('is true while only the partner has answered', () => {
    const snapshot = dailySnapshot({ day: TODAY, state: 'partner', partner_choice: 'that' });
    expect(isTodayUnanswered(stateOf({ dailyDay: { status: 'ok', snapshot } }), TODAY)).toBe(true);
  });

  it('is false once the person answered online (`me`)', () => {
    const snapshot = { ...waitingSnapshot('this'), day: TODAY };
    expect(isTodayUnanswered(stateOf({ dailyDay: { status: 'ok', snapshot } }), TODAY)).toBe(false);
  });

  it('is false once both answered', () => {
    const snapshot = { ...revealSnapshot('this', 'that'), day: TODAY };
    expect(isTodayUnanswered(stateOf({ dailyDay: { status: 'ok', snapshot } }), TODAY)).toBe(false);
  });

  it('is false while a pending queued pick covers the shown day', () => {
    expect(isTodayUnanswered(stateOf({ dailyQueuedPicks: [queued()] }), TODAY)).toBe(false);
  });

  it('is true again when the queued pick was refused (`failed`)', () => {
    const failed = queued({ failed: true, failure: 'refused' });
    expect(isTodayUnanswered(stateOf({ dailyQueuedPicks: [failed] }), TODAY)).toBe(true);
  });

  it('ignores a pending pick queued for another day', () => {
    const other = queued({ day_id: 'another-day' });
    expect(isTodayUnanswered(stateOf({ dailyQueuedPicks: [other] }), TODAY)).toBe(true);
  });

  it('is true once the device date has moved past the shown day, answered or not', () => {
    const answered = { ...waitingSnapshot('this'), day: '2026-11-04' };
    expect(isTodayUnanswered(stateOf({ dailyDay: { status: 'ok', snapshot: answered } }), TODAY)).toBe(
      true
    );
    const unanswered = dailySnapshot({ day: '2026-11-04' });
    expect(
      isTodayUnanswered(stateOf({ dailyDay: { status: 'ok', snapshot: unanswered } }), TODAY)
    ).toBe(true);
  });

  it('is true past midnight even with a pending pick for the old day', () => {
    const snapshot = dailySnapshot({ day: '2026-11-04' });
    const state = stateOf({ dailyDay: { status: 'ok', snapshot }, dailyQueuedPicks: [queued()] });
    expect(isTodayUnanswered(state, TODAY)).toBe(true);
  });

  it('is false when the shown day is ahead of the device date', () => {
    const snapshot = dailySnapshot({ day: '2026-11-06' });
    expect(isTodayUnanswered(stateOf({ dailyDay: { status: 'ok', snapshot } }), TODAY)).toBe(false);
  });

  it('is false with no day read, and for an `unlinked` answer', () => {
    expect(isTodayUnanswered(stateOf({ dailyDay: null }), TODAY)).toBe(false);
    expect(isTodayUnanswered(stateOf({ dailyDay: { status: 'unlinked' } }), TODAY)).toBe(false);
  });

  it('is false when the partner is known to be null, true while it is not yet known', () => {
    expect(isTodayUnanswered(stateOf({ partner: null, partnerKnown: true }), TODAY)).toBe(false);
    expect(isTodayUnanswered(stateOf({ partner: null, partnerKnown: false }), TODAY)).toBe(true);
  });
});
