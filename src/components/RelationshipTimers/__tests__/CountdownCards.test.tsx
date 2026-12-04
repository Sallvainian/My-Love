/**
 * Home countdown cards on the style kit (CAP-3)
 *
 * The "the day has arrived" states of every countdown that shares
 * CountdownCard: a birthday today, an event today and an anniversary that is
 * celebrating each highlight the icon tile (solid `bg-fill`, white icon) and
 * read a plain value with no emoji, while the card itself stays the plain kit
 * card. The clock is faked throughout; the repo pins `TZ=America/New_York`.
 */
import type { ReactNode } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnniversaryCountdown } from '../../CountdownTimer/CountdownTimer';
import { BirthdayCountdown } from '../BirthdayCountdown';
import { BirthdayWeddingCards } from '../BirthdayWeddingCards';
import { EventCountdown } from '../EventCountdown';
import { useAppStore } from '../../../stores/useAppStore';
import { TimeTogether } from '../TimeTogether';

// Render every motion element as its plain tag, dropping animation props.
const MOTION_PROPS = new Set(['initial', 'animate', 'exit', 'transition', 'whileHover']);
vi.mock('motion/react', () => ({
  m: {
    div: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) => (
      <div {...Object.fromEntries(Object.entries(props).filter(([key]) => !MOTION_PROPS.has(key)))}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

const EMOJI = /\p{Extended_Pictographic}/u;

/** A linked couple with no start date; each test spreads in the dates it needs. */
const LINKED = { status: 'linked', partnerId: 'partner', relationshipStart: null } as const;

/** Parts of one CountdownCard; their ids repeat across cards, so always scope to the card. */
const tileOf = (card: HTMLElement) => within(card).getByTestId('countdown-tile');
const iconOf = (card: HTMLElement) => within(card).getByTestId('countdown-icon');
const labelOf = (card: HTMLElement) => within(card).getByRole('heading', { level: 3 });
const valueOf = (card: HTMLElement) => within(card).getByTestId('countdown-value');
const clockOf = (card: HTMLElement) => within(card).queryByTestId('countdown-clock');

function expectHighlighted(card: HTMLElement) {
  expect(tileOf(card)).toHaveClass('bg-fill', 'text-white');
  expect(card).toHaveClass('bg-card', 'border-line');
  expect(card.textContent ?? '').not.toMatch(EMOJI);
}

beforeEach(() => {
  vi.useFakeTimers();
  // Noon on 16 March 2026 -- the partner birthday used below.
  vi.setSystemTime(new Date(2026, 2, 16, 12, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
  // In `act`: a card still mounted re-renders on the store change.
  act(() => {
    useAppStore.setState({ coupleSettings: null });
  });
});

describe('Countdown cards on the day itself', () => {
  it('highlights the tile and reads "Happy Birthday!" on a birthday', () => {
    render(
      <BirthdayCountdown
        name="Pat"
        birthday="2000-03-16"
        tone="partner"
        testId="birthday-countdown-partner"
      />
    );

    const card = screen.getByTestId('birthday-countdown-partner');
    expect(card).toHaveTextContent('Pat turns 26');
    expect(card).toHaveTextContent('Happy Birthday!');
    expectHighlighted(card);
  });

  it('uses the partner tile pair for a partner birthday that is not today', () => {
    render(
      <BirthdayCountdown
        name="Pat"
        birthday="2000-03-18"
        tone="partner"
        testId="birthday-countdown-partner"
      />
    );

    const card = screen.getByTestId('birthday-countdown-partner');
    // Noon on 16 March to midnight starting 18 March: 1 day 12h.
    // Exact, on the value element: a substring match also passes "11 days".
    expect(valueOf(card).textContent).toBe('1 day');
    expect(clockOf(card)?.textContent).toBe('12h 00m 00s');
    expect(card).not.toHaveTextContent('Happy Birthday!');
    expect(tileOf(card)).toHaveClass('bg-ptint', 'text-partner');
  });

  it('highlights the tile and reads "Today!" for an event dated today', () => {
    render(<EventCountdown label="Meetup" icon="plane" date={new Date(2026, 2, 16)} />);

    const card = screen.getByTestId('event-countdown-meetup');
    expect(card).toHaveTextContent('Today!');
    expectHighlighted(card);
  });

  it('shows the muted placeholder as the value when an event has no date', () => {
    render(<EventCountdown label="Wedding" icon="ring" date={null} placeholderText="Date TBD" />);

    const card = screen.getByTestId('event-countdown-wedding');
    const value = valueOf(card);
    expect(value).toHaveTextContent('Date TBD');
    expect(value).toHaveClass('text-muted');
    expect(card).not.toHaveTextContent('XX:XX:XX');
    expect(tileOf(card)).toHaveClass('bg-tint', 'text-accent');
  });

  it('highlights a celebrating anniversary with Sparkles and "Today!"', () => {
    render(
      <AnniversaryCountdown anniversary={{ id: 1, date: '2024-03-16', label: 'First date' }} />
    );

    const card = screen.getByTestId('anniversary-countdown-1');
    expect(card).toHaveTextContent('First date');
    expect(card).toHaveTextContent('Today!');
    expect(iconOf(card)).toHaveClass('lucide-sparkles');
    expectHighlighted(card);
  });
});

describe('Countdown cards on an ordinary day', () => {
  it('reads years and days with a padded h/m/s remainder for Together', () => {
    // 367 days, 3h 5m 7s after the 2025-10-04 18:00 start (both EDT): past
    // the first anniversary, so the years prefix shows.
    vi.setSystemTime(new Date(2026, 9, 6, 21, 5, 7));
    useAppStore.setState({
      coupleSettings: {
        ...LINKED,
        relationshipStart: new Date(2025, 9, 4, 18, 0, 0).toISOString(),
        weddingDate: null,
      },
    });

    render(<TimeTogether />);

    const card = screen.getByTestId('time-together');
    expect(labelOf(card).textContent).toBe('Together for');
    expect(valueOf(card).textContent).toBe('1 year 2 days');
    expect(card).toHaveTextContent('03h 05m 07s');
    expect(card.textContent ?? '').toMatch(/\d{2}h \d{2}m \d{2}s/);
  });

  it('reads the same day count as an event on the same date', () => {
    render(
      <>
        <BirthdayCountdown name="Pat" birthday="2000-03-18" testId="birthday-countdown-partner" />
        <EventCountdown label="Meetup" icon="plane" date={new Date(2026, 2, 18)} />
      </>
    );

    const birthday = screen.getByTestId('birthday-countdown-partner');
    const event = screen.getByTestId('event-countdown-meetup');
    expect(valueOf(birthday).textContent).toBe(valueOf(event).textContent);
  });

  it('counts wall-clock time across the 23-hour DST spring-forward day', () => {
    // TZ=America/New_York springs forward at 02:00 on 8 March 2026. From
    // 01:00 on 8 March the birthday's midnight on 9 March is 22 real hours
    // away, but the card reads what a wall clock would: 23h to midnight.
    vi.setSystemTime(new Date(2026, 2, 8, 1, 0, 0));
    render(
      <BirthdayCountdown name="Pat" birthday="2000-03-09" testId="birthday-countdown-partner" />
    );

    const card = screen.getByTestId('birthday-countdown-partner');
    expect(valueOf(card).textContent).toBe('0 days');
    expect(clockOf(card)?.textContent).toBe('23h 00m 00s');
  });

  it('ticks the clock every second and rolls into "Happy Birthday!" at midnight', () => {
    vi.setSystemTime(new Date(2026, 2, 16, 23, 59, 58));
    render(
      <BirthdayCountdown name="Pat" birthday="2000-03-17" testId="birthday-countdown-partner" />
    );

    const card = screen.getByTestId('birthday-countdown-partner');
    expect(valueOf(card).textContent).toBe('0 days');
    expect(clockOf(card)?.textContent).toBe('00h 00m 02s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(clockOf(card)?.textContent).toBe('00h 00m 01s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(valueOf(card).textContent).toBe('Happy Birthday!');
    expect(clockOf(card)).toBeNull();
  });

  it('shows the live clock on an upcoming event', () => {
    // Noon on 16 March to midnight starting 19 March: 2 days 12h.
    render(<EventCountdown label="Meetup" icon="plane" date={new Date(2026, 2, 19)} />);

    const card = screen.getByTestId('event-countdown-meetup');
    expect(valueOf(card).textContent).toBe('2 days');
    expect(clockOf(card)?.textContent).toBe('12h 00m 00s');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(clockOf(card)?.textContent).toBe('11h 59m 57s');
  });

  it('shows no clock on a card dated today or with no date', () => {
    render(
      <>
        <EventCountdown label="Today" icon="calendar" date={new Date(2026, 2, 16)} />
        <EventCountdown label="Wedding" icon="ring" date={null} />
      </>
    );

    expect(clockOf(screen.getByTestId('event-countdown-today'))).toBeNull();
    expect(clockOf(screen.getByTestId('event-countdown-wedding'))).toBeNull();
  });

  it('shows a plain calendar tile, a day count and a live clock for an upcoming anniversary', () => {
    // Noon on 16 March to midnight on 20 March: 3 days 12h 0m.
    render(
      <AnniversaryCountdown anniversary={{ id: 2, date: '2024-03-20', label: 'First kiss' }} />
    );

    const card = screen.getByTestId('anniversary-countdown-2');
    expect(labelOf(card).textContent).toBe('First kiss');
    expect(valueOf(card).textContent).toBe('3 days');
    expect(clockOf(card)?.textContent).toBe('12h 00m 00s');
    expect(iconOf(card)).toHaveClass('lucide-calendar');
    expect(tileOf(card)).toHaveClass('bg-tint', 'text-accent');
    expect(tileOf(card)).not.toHaveClass('bg-fill');
    expect(screen.queryByTestId('celebration-animation')).toBeNull();
  });
});

describe('Anniversary clock in the last minute', () => {
  it('keeps counting seconds until midnight, then reads "Today!"', () => {
    vi.setSystemTime(new Date(2026, 2, 19, 23, 59, 30));
    render(
      <AnniversaryCountdown anniversary={{ id: 3, date: '2024-03-20', label: 'First kiss' }} />
    );

    const card = screen.getByTestId('anniversary-countdown-3');
    expect(valueOf(card).textContent).toBe('0 days');
    expect(clockOf(card)?.textContent).toBe('00h 00m 30s');
    expect(screen.queryByTestId('celebration-animation')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    const after = screen.getByTestId('anniversary-countdown-3');
    expect(valueOf(after).textContent).toBe('Today!');
    expect(clockOf(after)).toBeNull();
  });
});

describe('Together for, from the couple start date', () => {
  afterEach(() => {
    act(() => {
      useAppStore.setState({ coupleSettings: null });
    });
  });

  it('shows the Settings placeholder for a linked couple with no start date yet', () => {
    useAppStore.setState({
      coupleSettings: { ...LINKED, weddingDate: null },
    });

    render(<TimeTogether />);

    const card = screen.getByTestId('time-together');
    expect(labelOf(card).textContent).toBe('Together for');
    expect(card).toHaveTextContent('Set your start date in Settings');
    expect(card.textContent ?? '').not.toMatch(/\d{2}h \d{2}m \d{2}s/);
  });

  it('is hidden with no partner', () => {
    useAppStore.setState({ coupleSettings: { status: 'unlinked' } });

    render(<TimeTogether />);

    expect(screen.queryByTestId('time-together')).toBeNull();
  });

  it('is hidden while nothing is known yet (no saved copy, no server answer)', () => {
    useAppStore.setState({ coupleSettings: null });

    render(<TimeTogether />);

    expect(screen.queryByTestId('time-together')).toBeNull();
  });

  /** The Together card of a linked couple whose start is `start`, with the clock at `now`. */
  function renderTogether(start: Date, now: Date) {
    vi.setSystemTime(now);
    useAppStore.setState({
      coupleSettings: { ...LINKED, relationshipStart: start.toISOString(), weddingDate: null },
    });

    render(<TimeTogether />);

    return screen.getByTestId('time-together');
  }

  it('turns the fourth year at the fourth anniversary, to the second', () => {
    // 1 June 2020 to 1 June 2024 holds one 29 February: 1,461 days, which a
    // 365-day year reads as "4 years 1 day".
    const card = renderTogether(new Date(2020, 5, 1, 10, 0, 0), new Date(2024, 5, 1, 10, 0, 0));

    expect(valueOf(card).textContent).toBe('4 years 0 days');
    expect(clockOf(card)?.textContent).toBe('00h 00m 00s');
  });

  it('still reads the third year one second before the fourth anniversary', () => {
    // 1 June 2023 10:00 to 1 June 2024 09:59:59: 366 days less one second.
    const card = renderTogether(new Date(2020, 5, 1, 10, 0, 0), new Date(2024, 5, 1, 9, 59, 59));

    expect(valueOf(card).textContent).toBe('3 years 365 days');
    expect(clockOf(card)?.textContent).toBe('23h 59m 59s');
  });

  it('turns the first year at the first anniversary across a 29 February', () => {
    // 10 March 2019 to 10 March 2020 is 366 days (both 09:00 EDT).
    const card = renderTogether(new Date(2019, 2, 10, 9, 0, 0), new Date(2020, 2, 10, 9, 0, 0));

    expect(valueOf(card).textContent).toBe('1 year 0 days');
    expect(clockOf(card)?.textContent).toBe('00h 00m 00s');
  });

  it('counts a 29 February start as a year on 28 February of a year without one', () => {
    // 29 February 2020 12:00 to 28 February 2021 11:59:59: 365 days less one second.
    const card = renderTogether(new Date(2020, 1, 29, 12, 0, 0), new Date(2021, 1, 28, 11, 59, 59));

    expect(valueOf(card).textContent).toBe('364 days');
    expect(clockOf(card)?.textContent).toBe('23h 59m 59s');

    // One tick on, at 12:00:00 on 28 February, the year turns.
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(valueOf(card).textContent).toBe('1 year 0 days');
    expect(clockOf(card)?.textContent).toBe('00h 00m 00s');
  });

  it('counts days from the start with no years part before the first anniversary', () => {
    // 1 January to 1 March 2026 (both 08:00 EST): 31 + 28 days.
    const card = renderTogether(new Date(2026, 0, 1, 8, 0, 0), new Date(2026, 2, 1, 8, 0, 0));

    expect(valueOf(card).textContent).toBe('59 days');
    expect(clockOf(card)?.textContent).toBe('00h 00m 00s');
  });

  // TZ=America/New_York: the clocks go forward at 02:00 on 8 March 2026 (a
  // 23-hour day) and back at 02:00 on 1 November 2026 (a 25-hour day).
  describe('across a daylight-saving change', () => {
    const tick = (ms = 1000) => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };

    it("reads the day that began at the start's clock time, after the clocks went forward", () => {
      // The fifth anniversary is 6 March 2026 12:00 EST. 9 March 12:30 EDT is
      // three calendar days and half an hour on, but 71.5 hours: counted in
      // 24-hour blocks it reads "5 years 2 days" and "23h 30m 00s".
      const card = renderTogether(new Date(2021, 2, 6, 12, 0, 0), new Date(2026, 2, 9, 12, 30, 0));

      expect(valueOf(card).textContent).toBe('5 years 3 days');
      expect(clockOf(card)?.textContent).toBe('00h 30m 00s');
    });

    it("turns the day at the start's clock time on the 23-hour day, to the second", () => {
      // 8 March 2026 11:59:59 EDT, 23 hours less a second after 7 March 12:00 EST.
      const card = renderTogether(new Date(2021, 2, 6, 12, 0, 0), new Date(2026, 2, 8, 11, 59, 59));

      expect(valueOf(card).textContent).toBe('5 years 1 day');
      expect(clockOf(card)?.textContent).toBe('23h 59m 59s');

      tick();
      expect(valueOf(card).textContent).toBe('5 years 2 days');
      expect(clockOf(card)?.textContent).toBe('00h 00m 00s');
    });

    it("still reads the day before, until the start's clock time, after the clocks went back", () => {
      // The sixth anniversary is 30 October 2026 12:00 EDT. 2 November 11:30
      // EST is half an hour short of three calendar days on, but 72.5 hours:
      // counted in 24-hour blocks it reads "6 years 3 days" and "00h 30m 00s".
      const card = renderTogether(
        new Date(2020, 9, 30, 12, 0, 0),
        new Date(2026, 10, 2, 11, 30, 0)
      );

      expect(valueOf(card).textContent).toBe('6 years 2 days');
      expect(clockOf(card)?.textContent).toBe('23h 30m 00s');
    });

    it("turns the day at the start's clock time on the 25-hour day, never reading 24 hours", () => {
      // 1 November 2026 11:59:59 EST, 25 hours less a second after 31 October 12:00 EDT.
      const card = renderTogether(
        new Date(2020, 9, 30, 12, 0, 0),
        new Date(2026, 10, 1, 11, 59, 59)
      );

      expect(valueOf(card).textContent).toBe('6 years 1 day');
      expect(clockOf(card)?.textContent).toBe('23h 59m 59s');

      tick();
      expect(valueOf(card).textContent).toBe('6 years 2 days');
      expect(clockOf(card)?.textContent).toBe('00h 00m 00s');
    });

    it('moves the remainder on an hour as the clock skips one', () => {
      // 8 March 2026 01:59:59 EST; one second later the clock reads 03:00:00 EDT.
      const card = renderTogether(new Date(2026, 2, 1, 14, 0, 0), new Date('2026-03-08T06:59:59Z'));

      expect(valueOf(card).textContent).toBe('6 days');
      expect(clockOf(card)?.textContent).toBe('11h 59m 59s');

      tick();
      expect(clockOf(card)?.textContent).toBe('13h 00m 00s');
      expect(valueOf(card).textContent).toBe('6 days');
    });

    it('repeats an hour of the remainder as the clock repeats one', () => {
      // 1 November 2026 01:59:59 EDT; one second later the clock reads 01:00:00 EST.
      const card = renderTogether(
        new Date(2026, 9, 25, 14, 0, 0),
        new Date('2026-11-01T05:59:59Z')
      );

      expect(valueOf(card).textContent).toBe('6 days');
      expect(clockOf(card)?.textContent).toBe('11h 59m 59s');

      tick();
      expect(clockOf(card)?.textContent).toBe('11h 00m 00s');
      expect(valueOf(card).textContent).toBe('6 days');
    });

    it('holds at 23h 59m 59s, never 24 hours, for a start whose clock time is skipped', () => {
      // A 02:30 start. 8 March 2026 has no 02:30, so that day turns at 03:30
      // EDT. At 03:00:00 EDT the clock is 24 and a half hours past 02:30.
      const card = renderTogether(new Date(2026, 2, 1, 2, 30, 0), new Date('2026-03-08T07:00:00Z'));

      expect(valueOf(card).textContent).toBe('6 days');
      expect(clockOf(card)?.textContent).toBe('23h 59m 59s');

      // 03:30:00 EDT: the day turns, an hour past 02:30 by the clock.
      tick(30 * 60 * 1000);
      expect(valueOf(card).textContent).toBe('7 days');
      expect(clockOf(card)?.textContent).toBe('01h 00m 00s');
    });

    it('holds at 00h 00m 00s, never below, for a start whose clock time is repeated', () => {
      // A 01:30 start. 1 November 2026 has two 01:30s and the day turns at the
      // first. At the second 01:00:00 (EST) the clock is half an hour short of
      // 01:30 again.
      const card = renderTogether(
        new Date(2026, 9, 25, 1, 30, 0),
        new Date('2026-11-01T06:00:00Z')
      );

      expect(valueOf(card).textContent).toBe('7 days');
      expect(clockOf(card)?.textContent).toBe('00h 00m 00s');

      // The second 01:30:01: counting again.
      tick(30 * 60 * 1000 + 1000);
      expect(valueOf(card).textContent).toBe('7 days');
      expect(clockOf(card)?.textContent).toBe('00h 00m 01s');
    });
  });

  it('moves the clock on one second, every second', () => {
    // 10 days, 4h 30m 57s after the start (both EST). Two ticks in a row: a
    // card that updated once and stopped passes the first and fails the second.
    const card = renderTogether(new Date(2026, 0, 5, 8, 0, 0), new Date(2026, 0, 15, 12, 30, 57));

    expect(valueOf(card).textContent).toBe('10 days');
    expect(clockOf(card)?.textContent).toBe('04h 30m 57s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(clockOf(card)?.textContent).toBe('04h 30m 58s');
    expect(valueOf(card).textContent).toBe('10 days');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(clockOf(card)?.textContent).toBe('04h 30m 59s');
    expect(valueOf(card).textContent).toBe('10 days');
  });

  it('reads exactly "Not set yet" as the value for a linked couple with no start date', () => {
    useAppStore.setState({
      coupleSettings: { ...LINKED, weddingDate: null },
    });

    render(<TimeTogether />);

    const card = screen.getByTestId('time-together');
    expect(valueOf(card).textContent).toBe('Not set yet');
    expect(clockOf(card)).toBeNull();
  });
});

describe('Birthday cards from the server-held birthdays', () => {
  it('labels your card "You turn N" when you have not chosen a name', () => {
    render(<BirthdayCountdown name={null} birthday="1999-08-14" testId="birthday-countdown-self" />);

    const card = screen.getByTestId('birthday-countdown-self');
    // Noon on 16 March 2026: the next 14 August is in 2026, the 27th birthday.
    expect(labelOf(card).textContent).toBe('You turn 27');
    expect(tileOf(card)).toHaveClass('bg-tint', 'text-accent');
  });

  it('labels a card with the display name it is given', () => {
    render(
      <BirthdayCountdown
        name="Partner"
        birthday="2000-03-17"
        tone="partner"
        testId="birthday-countdown-partner"
      />
    );

    const card = screen.getByTestId('birthday-countdown-partner');
    expect(labelOf(card).textContent).toBe('Partner turns 26');
    expect(valueOf(card).textContent).toBe('0 days');
    expect(clockOf(card)?.textContent).toBe('12h 00m 00s');
  });

  it('counts to next year once this year\'s birthday has passed', () => {
    render(<BirthdayCountdown name="Sam" birthday="1990-03-15" testId="birthday-countdown-self" />);

    const card = screen.getByTestId('birthday-countdown-self');
    expect(labelOf(card).textContent).toBe('Sam turns 37');
    expect(valueOf(card).textContent).toBe('363 days');
  });

  it('keeps an unset card in place with "Not set yet" and the Settings hint', () => {
    render(
      <BirthdayCountdown
        name={null}
        birthday={null}
        unsetDescription="Set it in Settings"
        testId="birthday-countdown-self"
      />
    );

    const card = screen.getByTestId('birthday-countdown-self');
    expect(labelOf(card).textContent).toBe('Your birthday');
    const value = valueOf(card);
    expect(value?.textContent).toBe('Not set yet');
    expect(value).toHaveClass('text-muted');
    expect(card).toHaveTextContent('Set it in Settings');
  });

  it("shows the partner's unset card with no Settings hint", () => {
    render(
      <BirthdayCountdown
        name="Pat"
        birthday={null}
        tone="partner"
        testId="birthday-countdown-partner"
      />
    );

    const card = screen.getByTestId('birthday-countdown-partner');
    expect(labelOf(card).textContent).toBe("Pat's birthday");
    expect(valueOf(card).textContent).toBe('Not set yet');
    expect(within(card).queryByTestId('countdown-description')).toBeNull();
  });

  it('treats an unreadable birthday as not set', () => {
    render(<BirthdayCountdown name="Pat" birthday="2000-02-30" testId="birthday-countdown-partner" />);

    expect(screen.getByTestId('birthday-countdown-partner')).toHaveTextContent('Not set yet');
  });
});

describe("Home's birthday and wedding cards", () => {
  const PARTNER = {
    id: 'partner',
    email: 'partner@example.test',
    displayName: 'Pat',
    linkedSince: null,
    birthday: '2000-03-18',
  };
  /** Your own profile: a chosen name and a birthday. */
  const SAM = { displayName: 'Sam', birthday: '1999-08-14' };

  afterEach(() => {
    act(() => {
      useAppStore.setState({ ownProfile: null, partner: null, coupleSettings: null });
    });
  });

  /** A linked couple: your chosen name, the partner, and a wedding date. */
  function renderLinked() {
    useAppStore.setState({
      ownProfile: SAM,
      partner: PARTNER,
      coupleSettings: { ...LINKED, weddingDate: '2026-06-12' },
    });

    render(<BirthdayWeddingCards />);
  }

  it('linked: shows both birthday cards side by side', () => {
    renderLinked();

    expect(screen.getByTestId('birthday-cards')).toHaveClass('grid-cols-2');
  });

  it('linked: labels each birthday card with its display name, the partner card in partner tint', () => {
    renderLinked();

    expect(labelOf(screen.getByTestId('birthday-countdown-self')).textContent).toBe(
      'Sam turns 27'
    );
    const partnerCard = screen.getByTestId('birthday-countdown-partner');
    expect(labelOf(partnerCard).textContent).toBe('Pat turns 26');
    expect(tileOf(partnerCard)).toHaveClass('bg-ptint', 'text-partner');
  });

  it('linked: counts down to the wedding date', () => {
    renderLinked();

    // Noon on 16 March to midnight starting 12 June 2026: 87 days 12h.
    expect(valueOf(screen.getByTestId('event-countdown-wedding')).textContent).toBe('87 days');
  });

  it('with no chosen names: "You turn N" and "Partner turns N"', () => {
    useAppStore.setState({
      ownProfile: { ...SAM, displayName: null },
      partner: { ...PARTNER, displayName: 'Partner' },
      coupleSettings: { ...LINKED, weddingDate: null },
    });

    render(<BirthdayWeddingCards />);

    expect(screen.getByTestId('birthday-countdown-self')).toHaveTextContent('You turn 27');
    expect(screen.getByTestId('birthday-countdown-partner')).toHaveTextContent('Partner turns 26');
  });

  it('linked with no wedding date: "Date TBD"; unset birthdays stay in place', () => {
    useAppStore.setState({
      ownProfile: { ...SAM, birthday: null },
      partner: { ...PARTNER, birthday: null },
      coupleSettings: { ...LINKED, weddingDate: null },
    });

    render(<BirthdayWeddingCards />);

    const self = screen.getByTestId('birthday-countdown-self');
    expect(self).toHaveTextContent('Not set yet');
    expect(self).toHaveTextContent('Set it in Settings');
    const partnerCard = screen.getByTestId('birthday-countdown-partner');
    expect(partnerCard).toHaveTextContent('Not set yet');
    expect(partnerCard).not.toHaveTextContent('Set it in Settings');
    expect(screen.getByTestId('event-countdown-wedding')).toHaveTextContent('Date TBD');
  });

  it('unlinked: your card only, full width, and no partner or wedding card', () => {
    useAppStore.setState({
      ownProfile: SAM,
      partner: null,
      coupleSettings: { status: 'unlinked' },
    });

    render(<BirthdayWeddingCards />);

    expect(screen.getByTestId('birthday-cards')).toHaveClass('grid-cols-1');
    expect(screen.getByTestId('birthday-countdown-self')).toBeInTheDocument();
    expect(screen.queryByTestId('birthday-countdown-partner')).toBeNull();
    expect(screen.queryByTestId('event-countdown-wedding')).toBeNull();
  });

  it('shows nothing while nothing is known yet', () => {
    render(<BirthdayWeddingCards />);

    expect(screen.queryByTestId('birthday-cards')).toBeNull();
    expect(screen.queryByTestId('event-countdown-wedding')).toBeNull();
  });

  // Matrix: "Display name changed" — the label follows the store, no reload.
  it("relabels your card when your display name changes", () => {
    useAppStore.setState({ ownProfile: { ...SAM, displayName: null } });
    render(<BirthdayWeddingCards />);
    expect(screen.getByTestId('birthday-countdown-self')).toHaveTextContent('You turn 27');

    act(() => {
      useAppStore.setState({ ownProfile: SAM });
    });

    expect(screen.getByTestId('birthday-countdown-self')).toHaveTextContent('Sam turns 27');
  });
});
