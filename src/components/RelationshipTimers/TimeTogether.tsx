/**
 * TimeTogether Component
 *
 * Real-time count-up timer showing how long you've been together, from the
 * couple's shared start (`coupleSettings.relationshipStart`, a date and time
 * either partner sets in Settings). Updates every second for a live feel.
 *
 * Rendered as the shared CountdownCard: "Together for", the years/days as the
 * value, and the padded h/m/s remainder as the trailing figure.
 *
 * - Linked, start set: the live counter.
 * - Linked, not set yet: the same card with a "Set your start date in
 *   Settings" placeholder.
 * - Unlinked, or nothing known yet (no saved copy, no server answer): hidden —
 *   a placeholder there could be wrong.
 *
 * Both linked cards open the Together since page from Home (`dates/together-since`).
 */

import { Heart } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../stores/useAppStore';
import { CountdownCard } from './CountdownCard';

const TEST_ID = 'time-together';

interface TimeDifference {
  years: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMilliseconds: number;
}

/**
 * The anniversary `years` after `start`: the same local date and time with the
 * year moved on. A 29 February start falls on 28 February in a year without one.
 */
function anniversaryOf(start: Date, years: number): Date {
  const at = new Date(start);
  at.setFullYear(start.getFullYear() + years);
  if (at.getMonth() !== start.getMonth()) at.setDate(0);
  return at;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The calendar date of `at` in the device's time zone, as a count of days. */
function calendarDay(at: Date): number {
  return Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / DAY_MS;
}

/** What a clock in the device's time zone shows at `at`, in milliseconds past midnight. */
function clockTime(at: Date): number {
  return (
    ((at.getHours() * 60 + at.getMinutes()) * 60 + at.getSeconds()) * 1000 + at.getMilliseconds()
  );
}

/**
 * Calculate time difference between two dates, in the device's time zone: one
 * year for each anniversary of the earlier one that has passed, then one day
 * for each calendar day since the latest anniversary, turning when the clock
 * reaches the start's time of day, then the hours, minutes and seconds the
 * clock shows past that time of day.
 *
 * Days are calendar days, not 24-hour blocks, so the day turns at the same
 * clock time on the 23-hour and 25-hour days of a daylight-saving change. The
 * remainder is read off the clock, so it follows the clock through the change:
 * it moves on an hour when the clock skips one and repeats an hour when the
 * clock does. It is held between 00h 00m 00s and 23h 59m 59s, which only a
 * start whose own clock time the change skips or repeats ever reaches.
 * `totalMilliseconds` is the real elapsed time.
 */
function calculateTimeDifference(from: Date, to: Date): TimeDifference {
  const [start, end] = from.getTime() <= to.getTime() ? [from, to] : [to, from];

  let years = end.getFullYear() - start.getFullYear();
  if (anniversaryOf(start, years).getTime() > end.getTime()) years -= 1;

  // Today's turn: the start's time of day on `end`'s date.
  const turn = new Date(end);
  turn.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds());
  const turned = end.getTime() >= turn.getTime();

  const sinceAnniversary = calendarDay(end) - calendarDay(anniversaryOf(start, years));
  const days = sinceAnniversary - (turned ? 0 : 1);

  const onClock = clockTime(end) - clockTime(start) + (turned ? 0 : DAY_MS);
  const sinceTurn = Math.min(Math.max(onClock, 0), DAY_MS - 1);
  const seconds = Math.floor(sinceTurn / 1000) % 60;
  const minutes = Math.floor(sinceTurn / (1000 * 60)) % 60;
  const hours = Math.floor(sinceTurn / (1000 * 60 * 60));

  return {
    years,
    days,
    hours,
    minutes,
    seconds,
    totalMilliseconds: end.getTime() - start.getTime(),
  };
}

export function TimeTogether() {
  const coupleSettings = useAppStore((s) => s.coupleSettings);
  const openSettingsPage = useAppStore((s) => s.openSettingsPage);
  const onOpen = () => openSettingsPage('dates/together-since', { fromHome: true });

  if (!coupleSettings || coupleSettings.status !== 'linked') return null;

  if (!coupleSettings.relationshipStart) {
    return (
      <CountdownCard
        icon={Heart}
        iconFilled
        label="Together for"
        value="Not set yet"
        valueMuted
        description="Set your start date in Settings"
        onOpen={onOpen}
        testId={TEST_ID}
      />
    );
  }

  return <TimeTogetherCounter start={coupleSettings.relationshipStart} onOpen={onOpen} />;
}

function TimeTogetherCounter({ start, onOpen }: { start: string; onOpen: () => void }) {
  const startDate = useMemo(() => new Date(start), [start]);
  const [now, setNow] = useState(() => new Date());

  // Update every second for real-time feel
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const timeDiff = calculateTimeDifference(startDate, now);

  // Pluralize helper
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  const pad = (n: number) => String(n).padStart(2, '0');
  const yearsPrefix = timeDiff.years > 0 ? `${plural(timeDiff.years, 'year')} ` : '';
  const value = `${yearsPrefix}${plural(timeDiff.days, 'day')}`;

  return (
    <CountdownCard
      icon={Heart}
      iconFilled
      label="Together for"
      value={value}
      trailing={`${pad(timeDiff.hours)}h ${pad(timeDiff.minutes)}m ${pad(timeDiff.seconds)}s`}
      onOpen={onOpen}
      testId={TEST_ID}
    />
  );
}
