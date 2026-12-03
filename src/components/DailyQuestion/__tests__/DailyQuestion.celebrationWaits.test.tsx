/**
 * The streak's +1 waits for the day it is for (DailyQuestion.tsx,
 * streakClaimWait.ts) against the real store, with only the API module mocked.
 * A streak that says today is done can be on the device before that date's
 * reveal is: the push carries the streak without the day, and a streak read can
 * answer while the day's read fails. Nothing plays and nothing is stored until
 * the day on screen is that date with both answers in; the +1 then plays once.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DAY_ID,
  fixtureDayStreak,
  revealSnapshot,
  waitingSnapshot,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import {
  fetchCoupleStreak,
  fetchDailyDay,
  resetDailyQuestionMocks,
} from '../../../../tests/unit/stores/dailyQuestionViewMocks';

vi.mock('../../../api/supabaseClient', async () =>
  (await import('../../../../tests/unit/stores/dailyQuestionViewMocks')).supabaseClientMock()
);
vi.mock('../../../hooks/useDailyPickListener', async () =>
  (await import('../../../../tests/unit/stores/dailyQuestionViewMocks')).dailyPickListenerMock()
);
vi.mock('../../../api/dailyQuestionApi', async (importOriginal) =>
  (await import('../../../../tests/unit/stores/dailyQuestionViewMocks')).dailyQuestionApiMock(
    await importOriginal<typeof import('../../../api/dailyQuestionApi')>()
  )
);

import { AccountDataError } from '../../../services/accountDataError';
import { DAILY_CELEBRATED_KIND, readCelebrated } from '../../../services/dailyCelebrated';
import { DAILY_DAYS_COPY_KIND } from '../../../services/dailyDaysCopy';
import { DAILY_STREAK_COPY_KIND } from '../../../services/dailyStreakCopy';
import { writeLocalCopy } from '../../../services/localCopy';
import { useAppStore } from '../../../stores/useAppStore';
import { DailyQuestion } from '../DailyQuestion';
import {
  ok,
  resetDailyQuestionView,
  restoreDailyQuestionView,
} from '../../../../tests/unit/stores/dailyQuestionViewFixture';
import { setOnline } from '../../../../tests/unit/stores/navigatorFixtures';

const USER = 'USER-A-ID';
const PARTNER = 'USER-B-ID';

/** The server's streak once both answered the fixture day: orange, dated that day. */
const doneToday = (overrides: Parameters<typeof fixtureDayStreak>[0] = {}) => ({
  status: 'ok' as const,
  streak: fixtureDayStreak({ held: 2, run: 2, ...overrides }, ['done', 'done']),
});

const view = () => screen.getByTestId('daily-question-view');

/** The device holds today's day with only the own answer in, and last celebrated `held`. */
async function savedHalfDone(held: number, milestones = 0) {
  await writeLocalCopy(USER, DAILY_DAYS_COPY_KIND, {
    [DAY_ID]: { ...waitingSnapshot(), partner_id: PARTNER },
  });
  await writeLocalCopy(USER, DAILY_CELEBRATED_KIND, { held, milestones, partner_id: PARTNER });
}

/**
 * This mount has decided about the streak of `held`, which it does only after its
 * own read of the day has finished: the claim answered, or it waits for the day.
 */
async function claimDecided(held: number) {
  await waitFor(() =>
    expect([
      view().getAttribute('data-streak-claimed'),
      view().getAttribute('data-streak-claim-waits'),
    ]).toContain(String(held))
  );
}

/** The day's own read answers with the reveal (a retry, a reconnect, the partner's pick). */
async function revealLoads() {
  fetchDailyDay.mockResolvedValue(ok(revealSnapshot('this', 'that')));
  await useAppStore.getState().loadDailyDay();
}

beforeEach(async () => {
  resetDailyQuestionMocks();
  await resetDailyQuestionView();
});

afterEach(restoreDailyQuestionView);

describe('the streak +1 waits for the day it is for', () => {
  it("the day's read fails beside a done streak: no +1, no milestone, nothing stored", async () => {
    await savedHalfDone(1);
    fetchDailyDay.mockRejectedValue(new AccountDataError('transport', 'The server is down'));
    fetchCoupleStreak.mockResolvedValue(doneToday());

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-error')).toHaveTextContent('The server is down');
    await claimDecided(2);
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
    expect(screen.queryByTestId('daily-milestone')).toBeNull();
    expect(await readCelebrated(USER)).toEqual({ held: 1, milestones: 0 });
    expect(view()).toHaveAttribute('data-streak-claim-waits', '2');
    expect(view()).not.toHaveAttribute('data-streak-claimed');
    // The screen is the saved day beside the done streak.
    expect(screen.getByTestId('daily-streak-waiting')).toBeInTheDocument();
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
  });

  it('the reveal then loads: the +1 plays once, over it, and the new held is stored', async () => {
    await savedHalfDone(1);
    fetchDailyDay.mockRejectedValue(new AccountDataError('transport', 'The server is down'));
    fetchCoupleStreak.mockResolvedValue(doneToday());
    const user = userEvent.setup();
    render(<DailyQuestion />);
    await claimDecided(2);
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();

    await revealLoads();

    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
    expect(screen.getByTestId('daily-streak-up-continue')).toHaveTextContent("See Jessie's pick");
    expect(await readCelebrated(USER)).toEqual({ held: 2, milestones: 0 });
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');

    // Once: closed, a second answer of the day and of the streak plays nothing.
    await user.click(screen.getByTestId('daily-streak-up-continue'));
    expect(screen.getByTestId('daily-reveal')).toBeInTheDocument();
    await useAppStore.getState().loadDailyDay();
    await useAppStore.getState().loadCoupleStreak();
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
    expect(view()).toHaveAttribute('data-streak-claimed', '2');
  });

  it('offline, the pushed streak saved beside the saved day: the same wait, no error', async () => {
    await savedHalfDone(1);
    // What `mergePushedStreak` leaves: the push's streak as the saved copy.
    await writeLocalCopy(USER, DAILY_STREAK_COPY_KIND, {
      ...doneToday().streak,
      partner_id: PARTNER,
    });
    setOnline(false);
    const offline = new AccountDataError('offline', 'You are offline.');
    fetchDailyDay.mockRejectedValue(offline);
    fetchCoupleStreak.mockRejectedValue(offline);

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    await claimDecided(2);
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
    expect(await readCelebrated(USER)).toEqual({ held: 1, milestones: 0 });
    expect(screen.getByTestId('daily-streak-waiting')).toBeInTheDocument();
    expect(screen.queryByTestId('daily-error')).toBeNull();

    // Back online, the day's read answers with the reveal.
    setOnline(true);
    await revealLoads();
    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
  });

  it('a milestone total waits too: neither screen, then the +1 and its milestone', async () => {
    await savedHalfDone(24);
    fetchDailyDay.mockRejectedValue(new AccountDataError('transport', 'The server is down'));
    fetchCoupleStreak.mockResolvedValue(doneToday({ held: 25, run: 25, milestones: 1 }));
    const user = userEvent.setup();

    render(<DailyQuestion />);

    await claimDecided(25);
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
    expect(screen.queryByTestId('daily-milestone')).toBeNull();
    expect(await readCelebrated(USER)).toEqual({ held: 24, milestones: 0 });

    await revealLoads();
    await user.click(await screen.findByTestId('daily-streak-up-continue'));
    expect(await screen.findByTestId('daily-milestone-held')).toHaveTextContent('25');
    expect(await readCelebrated(USER)).toEqual({ held: 25, milestones: 1 });
  });

  it("another date's reveal on screen beside today's done streak: waits", async () => {
    await writeLocalCopy(USER, DAILY_CELEBRATED_KIND, {
      held: 1,
      milestones: 0,
      partner_id: PARTNER,
    });
    // Yesterday's reveal is still in the store (the app stayed open); nothing is saved for today.
    useAppStore.setState({
      dailyDay: ok({
        ...revealSnapshot('this', 'that'),
        day_id: '00000000-0000-4000-8000-0000000000d0',
        day: '2026-11-04',
      }),
    });
    fetchDailyDay.mockRejectedValue(new AccountDataError('transport', 'The server is down'));
    fetchCoupleStreak.mockResolvedValue(doneToday());

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-error')).toBeInTheDocument();
    await claimDecided(2);
    expect(screen.getByTestId('daily-reveal')).toBeInTheDocument();
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
    expect(await readCelebrated(USER)).toEqual({ held: 1, milestones: 0 });
  });

  it("today not done: an earlier day's +1 plays beside the waiting day, with no wait", async () => {
    await savedHalfDone(1);
    fetchDailyDay.mockResolvedValue(ok(waitingSnapshot()));
    // Both answered yesterday; today only this account has.
    fetchCoupleStreak.mockResolvedValue({
      status: 'ok' as const,
      streak: fixtureDayStreak({ held: 2, today_state: 'grey' }, ['done', 'open']),
    });

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
    expect(screen.getByTestId('daily-streak-up-continue')).toHaveTextContent('Continue');
    expect(screen.getByTestId('daily-streak-waiting')).toBeInTheDocument();
    expect(await readCelebrated(USER)).toEqual({ held: 2, milestones: 0 });
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');
  });
});
