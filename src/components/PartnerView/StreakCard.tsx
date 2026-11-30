/**
 * StreakCard -- the couple's streak on the Partner page.
 *
 * Shows what `get_couple_streak` answered and computes nothing: the days held,
 * the run since the last missed day, the calendar week, and how far the next
 * milestone (every 25 days) is. The card is orange when the viewer's date is
 * done (`today_state` orange), blue when a date was missed since (blue) and
 * grey otherwise. Its icon is a flame with no circle: filled orange, filled
 * blue, or a grey outline. The week strip is the shared `StreakRow`, also used
 * by Daily.
 *
 * @component
 */

import { Flame } from 'lucide-react';
import type { CoupleStreak } from '../../api/dailyQuestionApi';
import { StreakRow } from '../shared/StreakWeek';

/** Days between milestones (`milestones` is `floor(held / 25)`). */
const MILESTONE_DAYS = 25;

type TodayState = CoupleStreak['today_state'];

/** The classes of each state: card surface, flame, big number, secondary text. */
const TONE: Record<TodayState, { card: string; tile: string; ink: string; soft: string }> = {
  orange: {
    card: 'bg-fire-tint',
    tile: 'text-fire fill-current',
    ink: 'text-fire-ink',
    soft: 'text-fire-soft',
  },
  blue: {
    card: 'bg-cold-tint',
    tile: 'text-cold fill-current',
    ink: 'text-cold-ink',
    soft: 'text-cold-ink',
  },
  grey: {
    card: 'bg-ash-tint',
    tile: 'text-ash-ink',
    ink: 'text-ash-ink',
    soft: 'text-ash-ink',
  },
};

export function StreakCard({ streak }: { streak: CoupleStreak }) {
  const tone = TONE[streak.today_state];
  const nextMilestone = (streak.milestones + 1) * MILESTONE_DAYS;

  return (
    <section
      className={`flex flex-col gap-3.5 rounded-[22px] p-4 ${tone.card}`}
      data-testid="partner-streak-card"
      data-state={streak.today_state}
    >
      <div className="flex items-center gap-3.5">
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center"
          data-testid="partner-streak-icon"
        >
          <Flame className={`h-14 w-14 ${tone.tile}`} aria-hidden="true" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p
            className={`font-serif text-[40px] leading-none font-bold ${tone.ink}`}
            data-testid="partner-streak-held"
          >
            {streak.held}
          </p>
          <p className={`text-sm font-medium ${tone.soft}`}>
            {streak.held === 1 ? 'day' : 'days'} answered together
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <p
            className={`text-[22px] leading-none font-bold ${tone.ink}`}
            data-testid="partner-streak-run"
          >
            {streak.run}
          </p>
          <p className={`text-sm font-medium ${tone.soft}`}>in a row</p>
        </div>
      </div>

      <StreakRow streak={streak} testIdPrefix="partner-streak" labelClass={tone.soft} />

      <p className={`text-xs font-semibold ${tone.soft}`} data-testid="partner-streak-next">
        Next milestone: {nextMilestone} days · {nextMilestone - streak.held} to go
      </p>
    </section>
  );
}
