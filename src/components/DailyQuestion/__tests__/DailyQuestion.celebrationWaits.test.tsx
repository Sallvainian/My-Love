/**
 * The streak's +1 waits for the day it is for (DailyQuestion.tsx,
 * streakClaimWait.ts) against the real store, with only the API module mocked.
 * A streak can say a date is done before that date's reveal is on the device:
 * the push carries the streak without the day, and a streak read can answer
 * while the day's read fails. Nothing plays and nothing is stored while the day
 * on screen is that date short of both answers; the +1 then plays once.
 * Meanwhile nothing on the page says the partner has not answered that day: no
 * "Your half is in" sentence, no waiting card or Nudge button, no nudge prompt.
 *
 * A check that nothing played never follows `data-streak-claim-waits` alone:
 * that attribute appears in the very render that decides to wait, before a
 * claim made instead could have answered. The store's claim action is wrapped
 * (`claims`), and each check follows an event the test drives and awaits inside
 * `act`, which returns once the render and every effect have run.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  dailySnapshot,
  DAY_AFTER_FIXTURE_DAY,
  DAY_BEFORE_FIXTURE_DAY,
  DAY_ID,
  dayAfterStreak,
  doneTodayStreak,
  FIXTURE_DAY,
  nudgesSnapshot,
  okStreak,
  QUESTION,
  revealSnapshot,
  streakOfDays,
  waitingSnapshot,
  yesterdayDoneStreak,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import {
  fetchCoupleStreak,
  fetchDailyDay,
  resetDailyQuestionMocks,
  submitDailyPickRequest,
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

import type { CoupleStreak } from '../../../api/dailyQuestionApi';
import { AccountDataError } from '../../../services/accountDataError';
import {
  type Celebrated,
  DAILY_CELEBRATED_KIND,
  readCelebrated,
} from '../../../services/dailyCelebrated';
import { DAILY_DAYS_COPY_KIND } from '../../../services/dailyDaysCopy';
import { DAILY_STREAK_COPY_KIND } from '../../../services/dailyStreakCopy';
import { writeLocalCopy } from '../../../services/localCopy';
import { useAppStore } from '../../../stores/useAppStore';
import { DailyQuestion } from '../DailyQuestion';
import {
  NEXT_DAY,
  ok,
  resetDailyQuestionView,
  restoreDailyQuestionView,
} from '../../../../tests/unit/stores/dailyQuestionViewFixture';
import { setOnline } from '../../../../tests/unit/stores/navigatorFixtures';

const USER = 'USER-A-ID';
const PARTNER = 'USER-B-ID';

/** The day after the fixture day, as the server first answers it: nobody has picked. */
const todayAfterMidnight = () =>
  dailySnapshot({ day_id: '00000000-0000-4000-8000-0000000000d2', day: DAY_AFTER_FIXTURE_DAY });

const serverDown = () => new AccountDataError('transport', 'The server is down');

const view = () => screen.getByTestId('daily-question-view');

type ClaimAction = ReturnType<typeof useAppStore.getState>['claimStreakCelebration'];
const realClaim: ClaimAction = useAppStore.getState().claimStreakCelebration;
/** The store's claim action, wrapped: every claim Daily asks for in a test, and its answer. */
let claims: Mock<ClaimAction>;

/** The device holds the fixture day with only the own answer in, and last celebrated `held`. */
async function savedHalfDone(held: number, milestones = 0) {
  await writeLocalCopy(USER, DAILY_DAYS_COPY_KIND, {
    [DAY_ID]: { ...waitingSnapshot(), partner_id: PARTNER },
  });
  await writeLocalCopy(USER, DAILY_CELEBRATED_KIND, { held, milestones, partner_id: PARTNER });
}

/**
 * The claim of `held` waits: Daily never asked the store for it, no screen is
 * up and the device still holds `stored`. The wait is seen first; then a second
 * streak read is driven and awaited inside `act`, so the render that decided
 * and every effect after it have run before the checks. A view that claimed
 * instead of waiting has called the action by then.
 */
async function expectClaimWaits(held: number, stored: Celebrated) {
  await waitFor(() => expect(view()).toHaveAttribute('data-streak-claim-waits', String(held)));
  await act(async () => {
    await useAppStore.getState().loadCoupleStreak();
  });
  expect(claims).not.toHaveBeenCalled();
  expect(view()).toHaveAttribute('data-streak-claim-waits', String(held));
  expect(view()).not.toHaveAttribute('data-streak-claimed');
  expect(screen.queryByTestId('daily-streak-up')).toBeNull();
  expect(screen.queryByTestId('daily-milestone')).toBeNull();
  expect(await readCelebrated(USER)).toEqual(stored);
}

/**
 * The claim of `held` waits in a mount that has already had an earlier claim
 * answered: the wait is seen, then a second streak read is driven and awaited
 * inside `act`, so the render that decided and every effect after it have run,
 * and no +1 is up.
 */
async function laterClaimWaits(held: number) {
  await waitFor(() => expect(view()).toHaveAttribute('data-streak-claim-waits', String(held)));
  await act(async () => {
    await useAppStore.getState().loadCoupleStreak();
  });
  expect(view()).toHaveAttribute('data-streak-claim-waits', String(held));
  expect(screen.queryByTestId('daily-streak-up')).toBeNull();
}

/**
 * The saved day's card is on screen with "Your pick", and nothing says the
 * partner has not answered it: no "Your half is in" sentence, no waiting card,
 * no Nudge button and no nudge prompt. Call it once the claim's wait is decided
 * and drawn (`expectClaimWaits`, `laterClaimWaits`).
 */
function expectNothingSaysPartnerHasNotAnswered() {
  expect(screen.getByTestId('daily-my-pick')).toHaveTextContent(QUESTION.this);
  expect(screen.queryByTestId('daily-streak-waiting')).toBeNull();
  expect(screen.queryByTestId('daily-waiting')).toBeNull();
  expect(screen.queryByTestId('daily-nudge')).toBeNull();
  expect(screen.queryByTestId('daily-nudge-sheet')).toBeNull();
}

/** Every claim asked for so far has answered, and Daily has drawn what it decided. */
async function claimsAnswered() {
  await act(async () => {
    await Promise.all(claims.mock.results.map((result) => result.value));
  });
}

/** The day's and the streak's reads both answer again, and Daily has drawn the answers. */
async function readAgain() {
  await act(async () => {
    await useAppStore.getState().loadDailyDay();
    await useAppStore.getState().loadCoupleStreak();
  });
}

/** The day's own read answers with the reveal (a retry, a reconnect, the partner's pick). */
async function revealLoads() {
  fetchDailyDay.mockResolvedValue(ok(revealSnapshot('this', 'that')));
  await useAppStore.getState().loadDailyDay();
}

beforeEach(async () => {
  resetDailyQuestionMocks();
  await resetDailyQuestionView();
  claims = vi.fn(realClaim);
  useAppStore.setState({ claimStreakCelebration: claims });
});

afterEach(() => {
  restoreDailyQuestionView();
  useAppStore.setState({ claimStreakCelebration: realClaim });
});

describe('the streak +1 waits for the day it is for', () => {
  it("the day's read fails beside a done streak: no +1, no milestone, nothing stored", async () => {
    await savedHalfDone(1);
    fetchDailyDay.mockRejectedValue(serverDown());
    fetchCoupleStreak.mockResolvedValue(okStreak(doneTodayStreak()));

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-error')).toHaveTextContent('The server is down');
    await expectClaimWaits(2, { held: 1, milestones: 0 });
    // The screen is the saved day beside the done streak.
    expectNothingSaysPartnerHasNotAnswered();
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
  });

  it('the reveal then loads: the +1 plays once, over it, and the new held is stored', async () => {
    await savedHalfDone(1);
    fetchDailyDay.mockRejectedValue(serverDown());
    fetchCoupleStreak.mockResolvedValue(okStreak(doneTodayStreak()));
    const user = userEvent.setup();
    render(<DailyQuestion />);
    await expectClaimWaits(2, { held: 1, milestones: 0 });

    await revealLoads();

    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
    expect(screen.getByTestId('daily-streak-up-continue')).toHaveTextContent("See Jessie's pick");
    expect(await readCelebrated(USER)).toEqual({ held: 2, milestones: 0 });
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');
    expect(claims).toHaveBeenCalledTimes(1);

    // Once: closed, a second answer of the day and of the streak is claimed again, and that
    // claim has answered before the screen is checked.
    await user.click(screen.getByTestId('daily-streak-up-continue'));
    expect(screen.getByTestId('daily-reveal')).toBeInTheDocument();
    await readAgain();
    expect(claims).toHaveBeenCalledTimes(2);
    await claimsAnswered();
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
    expect(view()).toHaveAttribute('data-streak-claimed', '2');
    expect(await readCelebrated(USER)).toEqual({ held: 2, milestones: 0 });
  });

  it('offline, the pushed streak saved beside the saved day: the same wait, no error', async () => {
    await savedHalfDone(1);
    // What `mergePushedStreak` leaves: the push's streak as the saved copy.
    await writeLocalCopy(USER, DAILY_STREAK_COPY_KIND, {
      ...doneTodayStreak(),
      partner_id: PARTNER,
    });
    setOnline(false);
    const offline = new AccountDataError('offline', 'You are offline.');
    fetchDailyDay.mockRejectedValue(offline);
    fetchCoupleStreak.mockRejectedValue(offline);

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    await expectClaimWaits(2, { held: 1, milestones: 0 });
    expectNothingSaysPartnerHasNotAnswered();
    expect(screen.queryByTestId('daily-error')).toBeNull();

    // Back online, the day's read answers with the reveal.
    setOnline(true);
    await revealLoads();
    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
  });

  it('a milestone total waits too: neither screen, then the +1 and its milestone', async () => {
    await savedHalfDone(24);
    fetchDailyDay.mockRejectedValue(serverDown());
    fetchCoupleStreak.mockResolvedValue(okStreak(doneTodayStreak(25)));
    const user = userEvent.setup();

    render(<DailyQuestion />);

    await expectClaimWaits(25, { held: 24, milestones: 0 });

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
    fetchDailyDay.mockRejectedValue(serverDown());
    fetchCoupleStreak.mockResolvedValue(okStreak(doneTodayStreak()));

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-error')).toBeInTheDocument();
    await expectClaimWaits(2, { held: 1, milestones: 0 });
    expect(screen.getByTestId('daily-reveal')).toBeInTheDocument();
  });

  it("today not done: an earlier day's +1 plays beside the waiting day, with no wait", async () => {
    await savedHalfDone(1);
    fetchDailyDay.mockResolvedValue(ok(waitingSnapshot()));
    // Both answered yesterday; today only this account has.
    fetchCoupleStreak.mockResolvedValue(okStreak(yesterdayDoneStreak(2)));

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
    expect(screen.getByTestId('daily-streak-up-continue')).toHaveTextContent('Continue');
    expect(screen.getByTestId('daily-streak-waiting')).toBeInTheDocument();
    expect(await readCelebrated(USER)).toEqual({ held: 2, milestones: 0 });
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');
  });
});

describe('past midnight, the app left open on the day before', () => {
  /** The store as the evening left it: the fixture day with the own answer alone, and `streak`. */
  async function leftOpenOnHalfDone(streak: CoupleStreak) {
    await savedHalfDone(1);
    useAppStore.setState({ dailyDay: ok(waitingSnapshot()), coupleStreak: okStreak(streak) });
    vi.setSystemTime(NEXT_DAY);
  }

  /** Today's question is on screen, with yesterday's +1 over it, once, and stored. */
  async function expectPlusOneBesideToday() {
    expect(await screen.findByTestId('daily-streak-up-held')).toHaveTextContent('2');
    await claimsAnswered();
    expect(screen.getAllByTestId('daily-streak-up')).toHaveLength(1);
    expect(screen.getByTestId('daily-streak-up-continue')).toHaveTextContent('Continue');
    expect(screen.queryByTestId('daily-streak-waiting')).toBeNull();
    expect(screen.getByTestId('daily-option-this')).toBeInTheDocument();
    expect(await readCelebrated(USER)).toEqual({ held: 2, milestones: 0 });
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');
    expect(view()).toHaveAttribute('data-streak-claimed', '2');
  }

  it('offline, the pushed streak says yesterday is done: no +1 over "Your half is in", then once beside today\'s question', async () => {
    // The push's streak (orange, dated yesterday) is in memory and saved, its +1 still waiting.
    await leftOpenOnHalfDone(doneTodayStreak());
    await writeLocalCopy(USER, DAILY_STREAK_COPY_KIND, {
      ...doneTodayStreak(),
      partner_id: PARTNER,
    });
    setOnline(false);
    const offline = new AccountDataError('offline', 'You are offline.');
    fetchDailyDay.mockRejectedValue(offline);
    fetchCoupleStreak.mockRejectedValue(offline);

    render(<DailyQuestion />);

    // Nothing is saved for the new date, so yesterday's day stays on screen; the streak has
    // left yesterday's orange and stands on the new date, yesterday done and today open.
    expect(await screen.findByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'grey');
    await expectClaimWaits(2, { held: 1, milestones: 0 });
    const shown = useAppStore.getState().coupleStreak;
    if (shown?.status !== 'ok') throw new Error('premise: a streak is shown');
    expect(shown.streak).toMatchObject({ today_state: 'grey', held: 2 });
    expect(shown.streak.week.slice(-2)).toEqual([
      { day: FIXTURE_DAY, state: 'done' },
      { day: DAY_AFTER_FIXTURE_DAY, state: 'open' },
    ]);
    expectNothingSaysPartnerHasNotAnswered();
    expect(screen.getByTestId('daily-streak-held')).toHaveTextContent('2');

    // Back online: the server answers with today's day and today's streak.
    setOnline(true);
    fetchDailyDay.mockResolvedValue(ok(todayAfterMidnight()));
    fetchCoupleStreak.mockResolvedValue(okStreak(dayAfterStreak()));
    await readAgain();
    await expectPlusOneBesideToday();
  });

  it("the streak read answers for the new date while the day's read fails: the same wait, then once beside today's question", async () => {
    // In memory: yesterday's streak from before the partner answered (held 1, yesterday open).
    await leftOpenOnHalfDone(yesterdayDoneStreak(1));
    fetchDailyDay.mockRejectedValue(serverDown());
    // The server's streak on the new date: yesterday done, today open, held 2.
    fetchCoupleStreak.mockResolvedValue(okStreak(dayAfterStreak()));

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-error')).toHaveTextContent('The server is down');
    await expectClaimWaits(2, { held: 1, milestones: 0 });
    expectNothingSaysPartnerHasNotAnswered();
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'grey');
    expect(screen.getByTestId('daily-streak-held')).toHaveTextContent('2');

    // The day's read then answers with today's day.
    fetchDailyDay.mockResolvedValue(ok(todayAfterMidnight()));
    await readAgain();
    await expectPlusOneBesideToday();
  });

  it("yesterday's orange streak still in memory, today's day answers and the streak read fails: yesterday's +1 plays", async () => {
    await leftOpenOnHalfDone(doneTodayStreak());
    fetchDailyDay.mockResolvedValue(ok(todayAfterMidnight()));
    fetchCoupleStreak.mockRejectedValue(serverDown());

    render(<DailyQuestion />);

    // The streak in memory was moved to the new date when the read started, so it no longer
    // says today is done and its +1 is an earlier day's.
    await expectPlusOneBesideToday();
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'grey');
    expect(useAppStore.getState().coupleStreakError).toBe('The server is down');
  });
});

describe('nothing says the partner has not answered a day the streak says is done', () => {
  /** This device has celebrated held 1, the streak from before the partner answered today. */
  async function celebratedOne() {
    await writeLocalCopy(USER, DAILY_CELEBRATED_KIND, {
      held: 1,
      milestones: 0,
      partner_id: PARTNER,
    });
    // Both answered yesterday; today is open.
    fetchCoupleStreak.mockResolvedValue(okStreak(yesterdayDoneStreak(1)));
  }

  /** That streak's claim has answered: nothing to play, and Daily has drawn it. */
  async function claimedOne() {
    await waitFor(() => expect(view()).toHaveAttribute('data-streak-claimed', '1'));
    expect(screen.queryByTestId('daily-streak-up')).toBeNull();
  }

  /** The partner answers: the streak's read says today is done, held 2; the day's read fails. */
  async function streakSaysDoneWhileDayReadFails() {
    fetchDailyDay.mockRejectedValue(serverDown());
    fetchCoupleStreak.mockResolvedValue(okStreak(doneTodayStreak()));
    await readAgain();
    expect(screen.getByTestId('daily-error')).toHaveTextContent('The server is down');
  }

  /** The ordinary waiting page: the sentence, the waiting card and its Nudge button. */
  function expectWaitingOnPartner() {
    expect(screen.getByTestId('daily-my-pick')).toHaveTextContent(QUESTION.this);
    expect(screen.getByTestId('daily-streak-waiting')).toHaveTextContent(
      'Your half is in. The streak lights up when Jessie answers too.'
    );
    const card = screen.getByTestId('daily-waiting');
    expect(card).toHaveTextContent('Waiting on Jessie');
    expect(card).toHaveTextContent("They can't see your pick until they make theirs.");
    expect(screen.getByTestId('daily-nudge')).toHaveTextContent('Nudge Jessie');
    expect(screen.getByTestId('daily-nudge')).toBeEnabled();
  }

  it('a streak that does not mark the day done: the sentence, the waiting card and Nudge all show', async () => {
    await celebratedOne();
    fetchDailyDay.mockResolvedValue(ok(nudgesSnapshot()));

    render(<DailyQuestion />);

    await claimedOne();
    expectWaitingOnPartner();
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'grey');
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');
  });

  it("the streak then says the day is done while the day's read fails: all three go, and the reveal brings the both-answered page", async () => {
    await celebratedOne();
    fetchDailyDay.mockResolvedValue(ok(nudgesSnapshot()));
    const user = userEvent.setup();
    render(<DailyQuestion />);
    await claimedOne();
    expectWaitingOnPartner();

    await streakSaysDoneWhileDayReadFails();

    await laterClaimWaits(2);
    expectNothingSaysPartnerHasNotAnswered();
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    expect(screen.getByTestId('daily-streak-held')).toHaveTextContent('2');

    // The day's read answers with the reveal: the +1, then the both-answered page.
    await revealLoads();
    await user.click(await screen.findByTestId('daily-streak-up-continue'));
    expect(screen.getByTestId('daily-reveal-mine')).toHaveTextContent(QUESTION.this);
    expect(screen.getByTestId('daily-reveal-partner')).toHaveTextContent(QUESTION.that);
    expect(screen.getByTestId('daily-reveal-mark')).toHaveTextContent('Different picks');
    expect(screen.queryByTestId('daily-streak-waiting')).toBeNull();
    expect(screen.queryByTestId('daily-waiting')).toBeNull();
    expect(screen.queryByTestId('daily-error')).toBeNull();
    expect(view()).not.toHaveAttribute('data-streak-claim-waits');
  });

  it('the nudge prompt, up after the own answer, goes once the streak says the partner answered', async () => {
    await celebratedOne();
    // Nobody has picked; the pick's own answer is the day with the own answer alone.
    fetchDailyDay.mockResolvedValue(
      ok(nudgesSnapshot({}, { state: 'none', my_choice: null, my_picked_at: null }))
    );
    submitDailyPickRequest.mockResolvedValue(nudgesSnapshot());
    const user = userEvent.setup();
    render(<DailyQuestion />);
    await user.click(await screen.findByTestId('daily-option-this'));
    await user.click(screen.getByTestId('daily-send-pick'));
    expect(await screen.findByTestId('daily-nudge-sheet')).toBeInTheDocument();
    await claimedOne();
    expectWaitingOnPartner();

    await streakSaysDoneWhileDayReadFails();

    await laterClaimWaits(2);
    expectNothingSaysPartnerHasNotAnswered();
  });

  it("a day with no own pick on this device: \"hasn't picked yet\" until the streak says the day is done, then \"has picked\" above the options and Send (DW-654)", async () => {
    await celebratedOne();
    // The own answer was made on another device: this one holds the day with nobody's pick.
    fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
    render(<DailyQuestion />);
    await claimedOne();
    // The streak does not mark the day done: the partner has not picked.
    expect(screen.getByTestId('daily-partner-status')).toHaveTextContent(
      /^Jessie hasn't picked yet$/
    );
    expect(screen.getByTestId('daily-send-pick')).toHaveTextContent(/^Send my pick$/);

    await streakSaysDoneWhileDayReadFails();

    await laterClaimWaits(2);
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    expect(screen.getByTestId('daily-partner-status')).toHaveTextContent(/^Jessie has picked$/);
    // The card still takes the pick: both options and Send, and no reveal.
    expect(screen.getByTestId('daily-option-this')).toHaveTextContent(QUESTION.this);
    expect(screen.getByTestId('daily-option-that')).toHaveTextContent(QUESTION.that);
    expect(screen.getByTestId('daily-send-pick')).toHaveTextContent(/^Send my pick$/);
    expect(screen.queryByTestId('daily-my-pick')).toBeNull();
    expect(screen.queryByTestId('daily-reveal')).toBeNull();
  });

  it("a pick queued on that day beside a streak that says it is done: \"has picked\" under the queued pick (DW-654)", async () => {
    await celebratedOne();
    fetchDailyDay.mockResolvedValue(ok(dailySnapshot()));
    render(<DailyQuestion />);
    await claimedOne();
    await streakSaysDoneWhileDayReadFails();
    await laterClaimWaits(2);

    // Offline, the pick is queued: the card shows it as the own pick, still waiting to be sent.
    setOnline(false);
    const user = userEvent.setup();
    await user.click(screen.getByTestId('daily-option-this'));
    await user.click(screen.getByTestId('daily-send-pick'));

    expect(await screen.findByTestId('daily-pick-queued')).toBeInTheDocument();
    expect(screen.getByTestId('daily-my-pick')).toHaveTextContent(QUESTION.this);
    expect(screen.getByTestId('daily-partner-status')).toHaveTextContent(/^Jessie has picked$/);
  });

  it("today is done and yesterday's day, a date the streak marks missed, is still on screen with only the own answer: the sentence, the waiting card and Nudge stay, and the +1 waits", async () => {
    await writeLocalCopy(USER, DAILY_CELEBRATED_KIND, {
      held: 1,
      milestones: 0,
      partner_id: PARTNER,
    });
    // Yesterday's day is still in the store (the app stayed open): the own answer and the
    // button's nudge went out, the partner never answered, and the day closed at midnight.
    useAppStore.setState({
      dailyDay: ok(
        nudgesSnapshot(
          { button: true, closesAt: new Date(2026, 10, 5).toISOString() },
          {
            day_id: '00000000-0000-4000-8000-0000000000d0',
            day: DAY_BEFORE_FIXTURE_DAY,
            my_picked_at: '2026-11-04T15:45:00.000Z',
          }
        )
      ),
    });
    // Both answered today, this account on another device; here today's read fails.
    fetchDailyDay.mockRejectedValue(serverDown());
    fetchCoupleStreak.mockResolvedValue(
      okStreak(streakOfDays(['done', 'missed', 'done'], { today: FIXTURE_DAY }))
    );

    render(<DailyQuestion />);

    expect(await screen.findByTestId('daily-error')).toHaveTextContent('The server is down');
    await expectClaimWaits(2, { held: 1, milestones: 0 });
    expect(screen.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    // The partner never answered yesterday, so everything that says so stays.
    expect(screen.getByTestId('daily-my-pick')).toHaveTextContent(QUESTION.this);
    expect(screen.getByTestId('daily-streak-waiting')).toHaveTextContent(
      'Your half is in. The streak lights up when Jessie answers too.'
    );
    expect(screen.getByTestId('daily-waiting')).toHaveTextContent('Waiting on Jessie');
    // Sent yesterday, so greyed: an unsent one is gone once the day has closed.
    expect(screen.getByTestId('daily-nudge')).toHaveTextContent('Nudge Jessie');
    expect(screen.getByTestId('daily-nudge')).toBeDisabled();
  });
});
