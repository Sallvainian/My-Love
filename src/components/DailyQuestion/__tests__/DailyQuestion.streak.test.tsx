/**
 * The Daily Question view's streak: the header, the chip and strip in each
 * state, the missed-days banner (the server's own answer, and a saved blue
 * streak shown on a later date), and a failed streak read. Against the real
 * store, with only the API module mocked.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  coupleStreak,
  dailySnapshot,
  DAY_AFTER_FIXTURE_DAY,
  DAY_BEFORE_FIXTURE_DAY,
  revealSnapshot,
  streakOfDays,
  streakWeek,
  waitingSnapshot,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import {
  fetchCoupleStreak,
  fetchDailyDay,
  resetDailyQuestionMocks,
} from '../../../../tests/unit/stores/dailyQuestionViewMocks';

vi.mock('../../../api/supabaseClient', async () =>
  (await import('../../../../tests/unit/stores/dailyQuestionViewMocks')).supabaseClientMock(),
);
vi.mock('../../../hooks/useDailyPickListener', async () =>
  (await import('../../../../tests/unit/stores/dailyQuestionViewMocks')).dailyPickListenerMock(),
);
vi.mock('../../../api/dailyQuestionApi', async (importOriginal) =>
  (await import('../../../../tests/unit/stores/dailyQuestionViewMocks')).dailyQuestionApiMock(
    await importOriginal<typeof import('../../../api/dailyQuestionApi')>(),
  ),
);

import type { CoupleStreak } from '../../../api/dailyQuestionApi';
import { AccountDataError } from '../../../services/accountDataError';
import { DAILY_STREAK_COPY_KIND } from '../../../services/dailyStreakCopy';
import { writeLocalCopy } from '../../../services/localCopy';
import { useAppStore } from '../../../stores/useAppStore';
import { formatDateISO } from '../../../utils/dateUtils';
import { DailyQuestion } from '../DailyQuestion';
import {
  NEXT_DAY,
  ok,
  resetDailyQuestionView,
  restoreDailyQuestionView,
} from '../../../../tests/unit/stores/dailyQuestionViewFixture';

beforeEach(async () => {
  resetDailyQuestionMocks();
  await resetDailyQuestionView();
});

afterEach(restoreDailyQuestionView);

describe('DailyQuestion', () => {
  describe('the streak', () => {
    const okStreak = (overrides: Parameters<typeof coupleStreak>[0] = {}) => ({
      status: 'ok' as const,
      streak: coupleStreak(overrides),
    });

    it('reads the streak on mount', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));

      render(<DailyQuestion />);
      await screen.findByTestId('daily-question');

      await waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalledTimes(1));
    });

    it('header: "Today\'s question" as plain text and the snapshot\'s date, the question stays the h1', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot({ day: '2026-11-05' })));

      render(<DailyQuestion />);

      const header = await screen.findByTestId('daily-header');
      expect(header).toHaveTextContent("Today's question");
      expect(screen.getByTestId('daily-title')).toHaveTextContent(/^Today's question$/);
      expect(screen.getByTestId('daily-date')).toHaveTextContent('Thursday, November 5');
      expect(screen.getByRole('heading', { level: 1 })).toBe(screen.getByTestId('daily-question'));
      expect(screen.queryByRole('heading', { name: "Today's question" })).toBeNull();
    });

    describe('the title says which day is on screen (DW-653)', () => {
      const serverDown = () => new AccountDataError('transport', 'The server is down');
      /** The day's read fails, so the day already in the store stays on screen. */
      const leftOnScreen = (day: string) => {
        useAppStore.setState({ dailyDay: ok(dailySnapshot({ day })) });
        fetchDailyDay.mockRejectedValue(serverDown());
      };

      it("yesterday's day: \"Yesterday's question\" above its own date", async () => {
        leftOnScreen(DAY_BEFORE_FIXTURE_DAY);

        render(<DailyQuestion />);

        expect(await screen.findByTestId('daily-error')).toHaveTextContent('The server is down');
        expect(screen.getByTestId('daily-date')).toHaveTextContent('Wednesday, November 4');
        expect(screen.getByTestId('daily-title')).toHaveTextContent(/^Yesterday's question$/);
        expect(screen.getByTestId('daily-header')).not.toHaveTextContent("Today's question");
        expect(screen.queryByRole('heading', { name: "Yesterday's question" })).toBeNull();
      });

      it('an older day: its date alone, with no title', async () => {
        leftOnScreen('2026-11-03');

        render(<DailyQuestion />);

        expect(await screen.findByTestId('daily-error')).toHaveTextContent('The server is down');
        expect(screen.getByTestId('daily-date')).toHaveTextContent('Tuesday, November 3');
        expect(screen.queryByTestId('daily-title')).toBeNull();
        expect(screen.getByTestId('daily-header')).toHaveTextContent(/^Tuesday, November 3$/);
      });

      it("left open past midnight with the re-read failing: today's title becomes yesterday's, the date stays", async () => {
        fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
        render(<DailyQuestion />);
        expect(await screen.findByTestId('daily-title')).toHaveTextContent(/^Today's question$/);
        expect(screen.getByTestId('daily-date')).toHaveTextContent('Thursday, November 5');

        // Midnight passes; the re-read the app makes then fails.
        vi.setSystemTime(NEXT_DAY);
        fetchDailyDay.mockRejectedValue(serverDown());
        await act(async () => {
          await useAppStore.getState().loadDailyDay();
        });

        expect(screen.getByTestId('daily-error')).toHaveTextContent('The server is down');
        expect(screen.getByTestId('daily-title')).toHaveTextContent(/^Yesterday's question$/);
        expect(screen.getByTestId('daily-date')).toHaveTextContent('Thursday, November 5');
      });

      it('a day dated after the device\'s date keeps "Today\'s question"', async () => {
        fetchDailyDay.mockResolvedValue(ok(dailySnapshot({ day: DAY_AFTER_FIXTURE_DAY })));

        render(<DailyQuestion />);

        expect(await screen.findByTestId('daily-date')).toHaveTextContent('Friday, November 6');
        expect(screen.getByTestId('daily-title')).toHaveTextContent(/^Today's question$/);
      });
    });

    it('grey: a grey chip with the held total, the run line and the strip, no banner', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(okStreak({ held: 2, run: 2, today_state: 'grey' }));

      render(<DailyQuestion />);

      const chip = await screen.findByTestId('daily-streak-chip');
      expect(chip).toHaveAttribute('data-state', 'grey');
      expect(chip).toHaveClass('bg-ash-tint', 'text-ash-ink');
      expect(screen.getByTestId('daily-streak-held')).toHaveTextContent('2');
      expect(screen.getByTestId('daily-streak-run')).toHaveTextContent('2 in a row');
      expect(chip.querySelector('svg.lucide-flame')).not.toBeNull();
      expect(chip.querySelector('svg.lucide-flame')).not.toHaveClass('fill-current');
      expect(chip.querySelector('svg.lucide-snowflake')).toBeNull();
      expect(screen.getByTestId('daily-streak-week')).toBeInTheDocument();
      expect(screen.getAllByTestId('daily-streak-day')).toHaveLength(7);
      expect(screen.queryByTestId('daily-streak-cold')).toBeNull();
    });

    it('orange: an orange chip with a flame, no banner', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(okStreak({ today_state: 'orange' }));

      render(<DailyQuestion />);

      const chip = await screen.findByTestId('daily-streak-chip');
      expect(chip).toHaveAttribute('data-state', 'orange');
      expect(chip).toHaveClass('bg-fire-tint', 'text-fire-ink');
      expect(chip.querySelector('svg.lucide-flame')).not.toBeNull();
      expect(screen.queryByTestId('daily-streak-cold')).toBeNull();
    });

    it('blue with one missed date: a blue chip with a filled flame and the "Yesterday was" banner', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(
        okStreak({
          held: 12,
          run: 0,
          today_state: 'blue',
          missed: 1,
          week: streakWeek(['open', 'open', 'open', 'open', 'done', 'missed', 'open']),
        })
      );

      render(<DailyQuestion />);

      const chip = await screen.findByTestId('daily-streak-chip');
      expect(chip).toHaveAttribute('data-state', 'blue');
      expect(chip).toHaveClass('bg-cold-tint', 'text-cold-ink');
      expect(chip.querySelector('svg.lucide-flame')).toHaveClass('fill-current');
      expect(chip.querySelector('svg.lucide-snowflake')).toBeNull();
      const banner = screen.getByTestId('daily-streak-cold');
      expect(banner).toHaveTextContent('Your streak went cold');
      expect(banner).toHaveTextContent(
        "Yesterday was missed, so it's frozen at 12. You keep the 12. Both answer today to light it back up."
      );
    });

    it('blue with several missed dates, yesterday among them: "The last 3 days were missed"', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(
        okStreak({
          held: 5,
          today_state: 'blue',
          missed: 3,
          week: streakWeek(['open', 'open', 'done', 'missed', 'missed', 'missed', 'open']),
        })
      );

      render(<DailyQuestion />);

      expect(await screen.findByTestId('daily-streak-cold')).toHaveTextContent(
        "The last 3 days were missed, so it's frozen at 5. You keep the 5."
      );
    });

    it('one missed date that is the day before yesterday (yesterday still open): names its weekday (DW-515)', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(
        okStreak({
          held: 2,
          run: 0,
          today_state: 'blue',
          missed: 1,
          // The week ends Thursday 2030-03-07: the fifth entry (03-05) is a Tuesday, and
          // yesterday (Wednesday) has not closed yet.
          week: streakWeek(['open', 'open', 'open', 'open', 'missed', 'open', 'open']),
        })
      );

      render(<DailyQuestion />);

      const banner = await screen.findByTestId('daily-streak-cold');
      expect(banner).toHaveTextContent(
        "Tuesday was missed, so it's frozen at 2. You keep the 2. Both answer today to light it back up."
      );
      expect(banner).not.toHaveTextContent('Yesterday');
    });

    it('one missed date, an older one with yesterday not missed: names the newest missed date', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(
        okStreak({
          held: 4,
          today_state: 'blue',
          missed: 1,
          week: streakWeek(['open', 'open', 'open', 'missed', 'open', 'open', 'open']),
        })
      );

      render(<DailyQuestion />);

      // The fourth entry of the week (2030-03-04) is a Monday.
      expect(await screen.findByTestId('daily-streak-cold')).toHaveTextContent(
        "Monday was missed, so it's frozen at 4."
      );
    });

    it('several missed dates, yesterday open and an older one missed: "{n} days were missed"', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(
        okStreak({
          held: 3,
          today_state: 'blue',
          missed: 2,
          week: streakWeek(['open', 'done', 'missed', 'missed', 'open', 'open', 'open']),
        })
      );

      render(<DailyQuestion />);

      const banner = await screen.findByTestId('daily-streak-cold');
      expect(banner).toHaveTextContent("2 days were missed, so it's frozen at 3.");
      expect(banner).not.toHaveTextContent('The last');
    });

    it('the strip shows the calendar week in the state the server gave, with today ringed and no "Today"', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(okStreak({ today_state: 'orange' }));

      render(<DailyQuestion />);

      const days = await screen.findAllByTestId('daily-streak-day');
      expect(days.map((day) => day.getAttribute('data-state'))).toEqual([
        'open', 'open', 'open', 'open', 'done', 'upcoming', 'upcoming',
      ]);
      expect(days.map((day) => day.textContent)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
      // The viewer's date is 2030-03-07, a Thursday.
      expect(days.map((day) => day.getAttribute('data-today'))).toEqual([
        null, null, null, null, 'true', null, null,
      ]);
    });

    it('a streak with no calendar_week, as a copy saved before it reads, shows its last seven dates, today last', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockResolvedValue(
        okStreak({ calendar_week: undefined, week: streakWeek(['done']) }),
      );

      render(<DailyQuestion />);

      const days = await screen.findAllByTestId('daily-streak-day');
      expect(days.map((day) => day.getAttribute('data-state'))).toEqual([
        'open', 'open', 'open', 'open', 'open', 'open', 'done',
      ]);
      expect(days.map((day) => day.getAttribute('data-today'))).toEqual([
        null, null, null, null, null, null, 'true',
      ]);
      expect(days.map((day) => day.textContent)).not.toContain('Today');
    });

    it.each([
      ['not read yet', null],
      ['unlinked', { status: 'unlinked' as const }],
    ])('no streak (%s): the header without a chip, no strip, no banner', async (_label, answer) => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      if (answer) fetchCoupleStreak.mockResolvedValue(answer);
      else fetchCoupleStreak.mockReturnValue(new Promise(() => {}));

      render(<DailyQuestion />);

      await screen.findByTestId('daily-header');
      await waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalled());
      expect(screen.queryByTestId('daily-streak-chip')).toBeNull();
      expect(screen.queryByTestId('daily-streak-week')).toBeNull();
      expect(screen.queryByTestId('daily-streak-cold')).toBeNull();
    });

    it('a failed streak read shows no chip and no error on Daily', async () => {
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
      fetchCoupleStreak.mockRejectedValue(new AccountDataError('transport', 'STREAK-DOWN'));

      render(<DailyQuestion />);

      await screen.findByTestId('daily-header');
      await waitFor(() => expect(useAppStore.getState().coupleStreakError).not.toBeNull());
      expect(screen.queryByTestId('daily-streak-chip')).toBeNull();
      expect(screen.queryByText('STREAK-DOWN')).toBeNull();
      expect(screen.queryByTestId('daily-error')).toBeNull();
    });

    it('the unlinked invitation has no header, chip or strip', async () => {
      fetchDailyDay.mockResolvedValue({ status: 'unlinked' });

      render(<DailyQuestion />);

      await screen.findByTestId('daily-invite');
      expect(screen.queryByTestId('daily-header')).toBeNull();
      expect(screen.queryByTestId('daily-streak-chip')).toBeNull();
    });

    it('waiting: the own pick is in, so the sentence names the partner', async () => {
      fetchDailyDay.mockResolvedValue(ok(waitingSnapshot('this')));

      render(<DailyQuestion />);

      expect(await screen.findByTestId('daily-streak-waiting')).toHaveTextContent(
        'Your half is in. The streak lights up when Jessie answers too.'
      );
      expect(screen.getByTestId('daily-waiting')).toHaveTextContent('Waiting on Jessie');
    });

    it.each([
      ['none', dailySnapshot()],
      ['partner', dailySnapshot({ state: 'partner' })],
      ['both', revealSnapshot('this', 'that')],
    ])('no waiting sentence while the state is %s', async (_label, snapshot) => {
      fetchDailyDay.mockResolvedValue(ok(snapshot));

      render(<DailyQuestion />);

      await screen.findByTestId('daily-question');
      expect(screen.queryByTestId('daily-streak-waiting')).toBeNull();
    });
  });

  describe('the cold banner of a saved blue streak shown on a later date', () => {
    /**
     * The device holds the blue streak the server answered on Thursday 2030-03-07, the last
     * date of its `week`. `daysLater` days on, today's question loads and the streak's read
     * fails, so Daily shows the saved streak on the device's date (`streakOnDay`): a date
     * the server never spoke for is open. Resolves the banner once that streak is claimed.
     */
    async function savedBlueShown(saved: CoupleStreak, daysLater: number): Promise<HTMLElement> {
      const today = new Date(2030, 2, 7 + daysLater, 12);
      vi.setSystemTime(today);
      await writeLocalCopy('USER-A-ID', DAILY_STREAK_COPY_KIND, {
        ...saved,
        partner_id: 'USER-B-ID',
      });
      fetchDailyDay.mockResolvedValue(ok(dailySnapshot({ day: formatDateISO(today) })));
      fetchCoupleStreak.mockRejectedValue(new AccountDataError('transport', 'STREAK-DOWN'));

      render(<DailyQuestion />);

      const banner = await screen.findByTestId('daily-streak-cold');
      await waitFor(() =>
        expect(screen.getByTestId('daily-question-view')).toHaveAttribute(
          'data-streak-claimed',
          String(saved.held)
        )
      );
      expect(useAppStore.getState().coupleStreakError).toBe('STREAK-DOWN');
      return banner;
    }

    /** The states of the seven dates the streak on screen holds, oldest first. */
    function shownWeek(): string[] {
      const shown = useAppStore.getState().coupleStreak;
      if (shown?.status !== 'ok') throw new Error('premise: a streak is shown');
      return shown.streak.week.map((entry) => entry.state);
    }

    /**
     * One missed date, held 12: every date up to Tuesday 03-05 done (five in the week, seven
     * before it), Wednesday 03-06 missed, Thursday 03-07 open.
     */
    const oneMissed = () =>
      streakOfDays(['done', 'done', 'done', 'done', 'done', 'missed', 'open'], { earlier: 7 });

    it('a week later, no missed date is left in the week: "A day was missed", no day named', async () => {
      const banner = await savedBlueShown(oneMissed(), 7);

      // Premise: every date now shown is one the server never spoke for.
      expect(shownWeek()).toEqual(['open', 'open', 'open', 'open', 'open', 'open', 'open']);
      expect(banner).toHaveTextContent('Your streak went cold');
      expect(banner).toHaveTextContent(
        "A day was missed, so it's frozen at 12. You keep the 12. Both answer today to light it back up."
      );
      expect(banner).not.toHaveTextContent('Yesterday');
      expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'blue');
    });

    it('a week later with several missed dates, none left in the week: "{n} days were missed"', async () => {
      // Held 5: three done dates in the week and two before it, then three missed.
      const banner = await savedBlueShown(
        streakOfDays(['done', 'done', 'done', 'missed', 'missed', 'missed', 'open'], {
          earlier: 2,
        }),
        7
      );

      expect(shownWeek()).not.toContain('missed');
      expect(banner).toHaveTextContent(
        "3 days were missed, so it's frozen at 5. You keep the 5. Both answer today to light it back up."
      );
      expect(banner).not.toHaveTextContent('The last');
    });

    it('two days later the missed date is still in the week: it is named by its weekday, as before', async () => {
      const banner = await savedBlueShown(oneMissed(), 2);

      // Saturday 03-09: Wednesday is still shown as missed, Thursday and Friday are open.
      expect(shownWeek()).toEqual(['done', 'done', 'done', 'missed', 'open', 'open', 'open']);
      expect(banner).toHaveTextContent(
        "Wednesday was missed, so it's frozen at 12. You keep the 12. Both answer today to light it back up."
      );
    });
  });
});
