/**
 * StreakRow -- the streak's row on Daily and the Partner card (story 11.3): the
 * server's calendar week, Sunday to Saturday, with weekday letters and a flame
 * with no circle for every date (owner, 2026-11-30): filled orange for done,
 * filled blue for missed, filled grey otherwise, and the viewer's date alone a
 * grey outline, or filled orange with an ink edge once done; a streak saved
 * before the calendar week falls back to `week`. The +1 screen's row
 * (`StreakWeek` with no `today`) keeps its circles.
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CoupleStreak } from '../../../api/dailyQuestionApi';
import { sevenDatesEnding, sevenDatesFrom } from '../../../../tests/support/factories/calendar-week';
import { calendarWeek, coupleStreak } from '../../../../tests/unit/stores/dailyQuestionFixture';
import { StreakRow, StreakWeek } from '../StreakWeek';

/** The seven dates ending on `last` (a `YYYY-MM-DD`), oldest first, all open: what `week` holds. */
function weekEnding(last: string): CoupleStreak['week'] {
  return sevenDatesEnding(last).map((day) => ({ day, state: 'open' as const }));
}

const DAYS = sevenDatesFrom('2030-03-03');

/** A streak whose viewer's date is weekday `todayIndex` (0 Sunday to 6 Saturday) of 03-03's week */
function streakOn(todayIndex: number): CoupleStreak {
  return coupleStreak({
    week: weekEnding(DAYS[todayIndex]),
    calendar_week: calendarWeek(todayIndex, { 1: 'done', 2: 'missed' }),
  });
}

function slots() {
  return within(screen.getByTestId('daily-streak-week')).getAllByTestId('daily-streak-day');
}

const renderRow = (streak: CoupleStreak) =>
  render(<StreakRow streak={streak} testIdPrefix="daily-streak" labelClass="text-muted" />);

describe('StreakRow', () => {
  it('labels the seven slots S M T W T F S and none reads Today', () => {
    renderRow(streakOn(4));

    expect(slots().map((slot) => slot.textContent)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    expect(screen.queryByText('Today')).toBeNull();
  });

  it.each([
    ['Sunday', 0],
    ['Thursday', 4],
    ['Saturday', 6],
  ])("outlines only the flame of the viewer's date: %s is slot %i", (_name, todayIndex) => {
    renderRow(streakOn(todayIndex));

    const marked = slots().flatMap((slot, index) =>
      slot.getAttribute('data-today') === 'true' ? [index] : []
    );
    expect(marked).toEqual([todayIndex]);
    // Every slot holds one flame; only today's is unfilled, and no slot has a ring.
    const unfilled = slots().flatMap((slot, index) => {
      const flame = slot.querySelector('svg.lucide-flame');
      expect(flame).not.toBeNull();
      return flame!.classList.contains('fill-current') ? [] : [index];
    });
    expect(unfilled).toEqual([todayIndex]);
    expect(screen.getByTestId('daily-streak-week').querySelector('.outline-2')).toBeNull();
  });

  it('draws every open and upcoming date as a filled grey flame and today as a grey outline, with no circle', () => {
    renderRow(streakOn(4));

    const grey = slots().filter((slot) =>
      ['open', 'upcoming'].includes(slot.getAttribute('data-state')!)
    );
    expect(grey).toHaveLength(5);
    const flames = grey.map((slot) => slot.querySelector('svg.lucide-flame')!);
    const today = flames[grey.findIndex((slot) => slot.getAttribute('data-today') === 'true')];
    for (const flame of flames) {
      expect(flame).toHaveClass('h-[26px]', 'w-[26px]');
      if (flame === today) {
        expect(flame).toHaveClass('text-ash-ink');
        expect(flame).not.toHaveClass('fill-current');
      } else {
        expect(flame).toHaveClass('fill-current', 'text-ash-ink/30');
      }
    }
    for (const slot of grey) {
      expect(slot.querySelector('.rounded-full')).toBeNull();
      expect(slot.innerHTML).not.toContain('dashed');
    }
  });

  it('draws a done date as a filled orange flame and a missed one as a filled blue flame, with no circle', () => {
    renderRow(streakOn(4));

    const done = slots()[1];
    const missed = slots()[2];
    expect(done.querySelector('svg.lucide-flame')).toHaveClass('fill-current', 'text-fire');
    expect(done.querySelector('svg.lucide-check')).toBeNull();
    expect(missed.querySelector('svg.lucide-flame')).toHaveClass('fill-current', 'text-cold');
    expect(missed.querySelector('svg.lucide-snowflake')).toBeNull();
    for (const slot of [done, missed]) expect(slot.querySelector('.rounded-full')).toBeNull();
  });

  it('fills today orange with an ink edge once both answered it, and no other date has an edge', () => {
    renderRow(
      coupleStreak({
        week: weekEnding(DAYS[4]),
        calendar_week: calendarWeek(4, { 1: 'done', 2: 'missed', 4: 'done' }),
      })
    );

    const today = slots()[4];
    expect(today).toHaveAttribute('data-today', 'true');
    const flame = today.querySelector('svg.lucide-flame');
    expect(flame).toHaveClass('fill-fire', 'text-ink', 'h-[26px]', 'w-[26px]');
    expect(flame).not.toHaveClass('text-fire');
    expect(flame).not.toHaveClass('fill-current');
    // The edge is today's alone: every other date's stroke is its fill.
    slots().forEach((slot, index) => {
      if (index === 4) return;
      const other = slot.querySelector('svg.lucide-flame');
      expect(other).toHaveClass('fill-current');
      expect(other).not.toHaveClass('text-ink');
    });
  });

  it('falls back to week for a streak saved before the calendar week, today last', () => {
    const saved = coupleStreak({ week: weekEnding('2030-03-07') });
    delete saved.calendar_week;
    renderRow(saved);

    // 2030-03-01 is a Friday.
    expect(slots().map((slot) => slot.textContent)).toEqual(['F', 'S', 'S', 'M', 'T', 'W', 'T']);
    expect(slots().map((slot) => slot.getAttribute('data-today'))).toEqual([
      null, null, null, null, null, null, 'true',
    ]);
    expect(screen.queryByText('Today')).toBeNull();
  });
});

describe('StreakWeek without today (the +1 screen)', () => {
  it('still reads Today on the last slot and draws an open date as a dashed ring', () => {
    render(
      <StreakWeek
        week={weekEnding('2030-03-07')}
        testIdPrefix="daily-streak"
        labelClass="text-muted"
      />
    );

    expect(slots().map((slot) => slot.textContent)).toEqual([
      'F',
      'S',
      'S',
      'M',
      'T',
      'W',
      'Today',
    ]);
    expect(slots().every((slot) => slot.getAttribute('data-today') === null)).toBe(true);
    expect(slots()[0].innerHTML).toContain('border-dashed');
  });

  it('keeps its circles: a done date is a check on fire, a missed one a flame on cold', () => {
    const week = weekEnding('2030-03-07');
    week[4] = { ...week[4], state: 'done' };
    week[5] = { ...week[5], state: 'missed' };
    render(<StreakWeek week={week} testIdPrefix="daily-streak" labelClass="text-muted" />);

    expect(slots()[4].querySelector('.bg-fire svg.lucide-check')).not.toBeNull();
    expect(slots()[5].querySelector('.bg-cold svg.lucide-flame')).not.toBeNull();
  });
});
