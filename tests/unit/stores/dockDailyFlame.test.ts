/**
 * dockDailyFlame: the rule behind the dock's Daily flame colour (story 13.3),
 * one row per scenario of the ticket's edge-case matrix.
 */
import { describe, expect, it } from 'vitest';
import { dockDailyFlame, type DockDailyFlameState } from '../../../src/stores/dockDailyFlame';
import { coupleStreak, knownPartnerState } from './dailyQuestionFixture';

function stateOf(
  todayState: 'orange' | 'blue' | 'grey',
  overrides: Partial<DockDailyFlameState> = {}
): DockDailyFlameState {
  return {
    coupleStreak: { status: 'ok', streak: coupleStreak({ today_state: todayState }) },
    ...knownPartnerState(),
    ...overrides,
  };
}

describe('dockDailyFlame', () => {
  it('is orange when the server says today is done', () => {
    expect(dockDailyFlame(stateOf('orange'))).toBe('orange');
  });

  it('is blue when the streak is frozen, held 0 included', () => {
    expect(dockDailyFlame(stateOf('blue'))).toBe('blue');
    expect(
      dockDailyFlame(
        stateOf('blue', {
          coupleStreak: { status: 'ok', streak: coupleStreak({ today_state: 'blue', held: 0 }) },
        })
      )
    ).toBe('blue');
  });

  it('is plain for a grey streak', () => {
    expect(dockDailyFlame(stateOf('grey'))).toBeNull();
  });

  it('is plain with no streak read yet', () => {
    expect(dockDailyFlame(stateOf('orange', { coupleStreak: null }))).toBeNull();
  });

  it('is plain for an unlinked answer', () => {
    expect(dockDailyFlame(stateOf('orange', { coupleStreak: { status: 'unlinked' } }))).toBeNull();
  });

  it('is plain when the partner is known to be null, even with a saved streak', () => {
    expect(dockDailyFlame(stateOf('orange', { partner: null, partnerKnown: true }))).toBeNull();
    expect(dockDailyFlame(stateOf('blue', { partner: null, partnerKnown: true }))).toBeNull();
  });

  it('follows the streak while the partner is not yet known (offline start)', () => {
    expect(dockDailyFlame(stateOf('orange', { partner: null, partnerKnown: false }))).toBe(
      'orange'
    );
  });
});
