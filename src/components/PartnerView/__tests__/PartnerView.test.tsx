/**
 * PartnerView: the Partner page. Its states in the old view's order (loading,
 * load error, Connect alone, partner + streak), the streak card's copy and
 * colours, and what the old mood view showed that this one must not.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoupleStreakAnswer, DailyDaySnapshot } from '../../../api/validation/dailyQuestionSchemas';
import {
  calendarWeek,
  coupleStreak,
  revealSnapshot,
  streakWeek,
} from '../../../../tests/unit/stores/dailyQuestionFixture';

vi.mock('../../../hooks/usePartnerStreakListener', () => ({
  usePartnerStreakListener: vi.fn(),
}));
vi.mock('../../../stores/useAppStore', () => ({
  // PastQuestionsPage subscribes to see its first history read settle.
  useAppStore: Object.assign(
    (selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state),
    { subscribe: () => () => {} }
  ),
}));

import { usePartnerStreakListener } from '../../../hooks/usePartnerStreakListener';
import { PartnerView } from '../PartnerView';

const PARTNER = { id: 'partner-1', email: 'jessie@example.test', displayName: 'Jessie' };

function makeState(overrides: Record<string, unknown> = {}) {
  return {
    partner: PARTNER as typeof PARTNER | null,
    isLoadingPartner: false,
    partnerLoadError: false,
    syncStatus: { isOnline: true },
    loadPartner: vi.fn(async () => {}),
    loadPendingRequests: vi.fn(async () => {}),
    sentRequests: [],
    receivedRequests: [],
    searchResult: null,
    isSearching: false,
    searchUsers: vi.fn(),
    clearSearch: vi.fn(),
    sendPartnerRequest: vi.fn(),
    acceptPartnerRequest: vi.fn(),
    declinePartnerRequest: vi.fn(),
    coupleStreak: null as CoupleStreakAnswer | null,
    coupleStreakLoading: false,
    coupleStreakError: null as string | null,
    loadCoupleStreak: vi.fn(async () => {}),
    dailyHistory: null as DailyDaySnapshot[] | null,
    dailyHistoryLoading: false,
    dailyHistoryError: null as string | null,
    loadDailyHistory: vi.fn(async () => {}),
    loadMoreDailyHistory: vi.fn(async () => {}),
    dailyHistoryEnd: false,
    partnerPath: '',
    showPartnerPage: vi.fn(),
    openPartnerPage: vi.fn(),
    ...overrides,
  };
}

let state = makeState();

const okStreak = (overrides: Parameters<typeof coupleStreak>[0] = {}): CoupleStreakAnswer => ({
  status: 'ok',
  streak: coupleStreak(overrides),
});

describe('PartnerView', () => {
  beforeEach(() => {
    cleanup();
    state = makeState();
  });

  describe('page states', () => {
    it('loading the partner: the loading block, and neither Connect nor the card', () => {
      state = makeState({ isLoadingPartner: true, coupleStreak: okStreak() });
      render(<PartnerView />);

      expect(screen.getByText('Loading partner information...')).toBeInTheDocument();
      expect(screen.queryByTestId('partner-streak-card')).not.toBeInTheDocument();
      expect(screen.queryByTestId('partner-search-card')).not.toBeInTheDocument();
    });

    it('no partner and a failed read: the load-error card, retry reads the partner again', async () => {
      state = makeState({ partner: null, partnerLoadError: true, coupleStreak: okStreak() });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-load-error')).toBeInTheDocument();
      expect(screen.queryByTestId('partner-search-card')).not.toBeInTheDocument();
      expect(screen.queryByTestId('partner-streak-card')).not.toBeInTheDocument();
      state.loadPartner.mockClear();
      screen.getByTestId('partner-load-retry').click();
      expect(state.loadPartner).toHaveBeenCalledTimes(1);
    });

    it('no partner, nothing failed: Connect alone, whatever the slice holds', () => {
      state = makeState({
        partner: null,
        coupleStreak: okStreak({ held: 40 }),
        coupleStreakLoading: true,
      });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-view')).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 1, name: 'Connect with Your Partner' })
      ).toBeInTheDocument();
      expect(screen.getByTestId('partner-search-card')).toBeInTheDocument();
      expect(screen.queryByTestId('partner-streak-card')).not.toBeInTheDocument();
      expect(screen.queryByTestId('partner-streak-loading')).not.toBeInTheDocument();
    });

    it("a partner: the partner's name, then the card", () => {
      state = makeState({ coupleStreak: okStreak() });
      render(<PartnerView />);

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Jessie');
      expect(screen.getByTestId('partner-streak-card')).toBeInTheDocument();
      expect(screen.queryByTestId('partner-search-card')).not.toBeInTheDocument();
    });

    it('a partner and no streak yet: loading, then the error with nothing to show', () => {
      state = makeState({ coupleStreakLoading: true });
      const { rerender } = render(<PartnerView />);
      expect(screen.getByTestId('partner-streak-loading')).toBeInTheDocument();

      state = makeState({ coupleStreakError: 'The streak could not be read.' });
      rerender(<PartnerView />);
      expect(screen.queryByTestId('partner-streak-loading')).not.toBeInTheDocument();
      expect(screen.getByTestId('partner-streak-error')).toHaveTextContent(
        'The streak could not be read.'
      );
    });

    it('a partner and a null streak with nothing loading or failed: the loading block, not the name alone', () => {
      state = makeState({ coupleStreak: null, coupleStreakLoading: false, coupleStreakError: null });
      render(<PartnerView />);

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Jessie');
      expect(screen.getByTestId('partner-streak-loading')).toHaveTextContent('Loading your streak...');
      expect(screen.queryByTestId('partner-streak-error')).not.toBeInTheDocument();
    });

    it('a partner and an unlinked streak: the partner is read again, once per answer, so the slice decides', () => {
      state = makeState({ coupleStreak: { status: 'unlinked' } as CoupleStreakAnswer });
      const { rerender } = render(<PartnerView />);

      // Only the mount's own read: the answer was in the slice before this
      // partner's streak read, so it is not yet this pair's.
      expect(state.loadPartner).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('partner-streak-card')).not.toBeInTheDocument();

      // The streak read answers unlinked: one more partner read.
      state = { ...state, coupleStreak: { status: 'unlinked' } as CoupleStreakAnswer };
      rerender(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(2);

      // The same answer again is not a new one.
      rerender(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(2);

      // The partner read failed and kept the name; a later unlinked answer tries again.
      state = { ...state, coupleStreak: { status: 'unlinked' } as CoupleStreakAnswer };
      rerender(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(3);

      // The slice answered unlinked: Connect replaces the name.
      state = { ...state, partner: null };
      rerender(<PartnerView />);
      expect(screen.getByTestId('partner-search-card')).toBeInTheDocument();
    });

    it('a stale unlinked answer from before a first link does not read the partner again', () => {
      state = makeState({ partner: null, coupleStreak: { status: 'unlinked' } as CoupleStreakAnswer });
      const { rerender } = render(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(1);

      // The link lands (acceptPartnerRequest or partner_linked); the answer in
      // the slice is still the one from before it.
      state = { ...state, partner: PARTNER };
      rerender(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(1);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);

      // The new pair's streak read answers unlinked: that one is asked about.
      state = { ...state, coupleStreak: { status: 'unlinked' } as CoupleStreakAnswer };
      rerender(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(2);
    });

    it('an ok streak, or none, reads the partner on mount only', () => {
      state = makeState({ coupleStreak: okStreak() });
      const { unmount } = render(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(1);
      unmount();

      state = makeState({ coupleStreak: null });
      render(<PartnerView />);
      expect(state.loadPartner).toHaveBeenCalledTimes(1);
    });

    it('offers Retry on the streak error online, which reads the streak again', () => {
      state = makeState({ coupleStreakError: 'The streak could not be read.' });
      render(<PartnerView />);

      const error = screen.getByTestId('partner-streak-error');
      expect(error).toHaveTextContent('The streak could not be read.');
      state.loadCoupleStreak.mockClear();
      const retry = within(error).getByTestId('partner-streak-retry');
      expect(retry).toBeEnabled();
      retry.click();
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
    });

    it('offers no Retry on the streak error offline', () => {
      state = makeState({
        coupleStreakError: 'You are offline.',
        syncStatus: { isOnline: false },
      });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-streak-error')).toHaveTextContent('You are offline.');
      expect(screen.queryByTestId('partner-streak-retry')).not.toBeInTheDocument();
    });

    it('a failed refresh leaves the card that is shown', () => {
      state = makeState({ coupleStreak: okStreak(), coupleStreakError: 'boom' });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-streak-card')).toBeInTheDocument();
      expect(screen.queryByTestId('partner-streak-error')).not.toBeInTheDocument();
    });

    it('shows none of the old mood view', () => {
      state = makeState({ coupleStreak: okStreak() });
      render(<PartnerView />);

      expect(screen.queryByTestId('partner-mood-card')).not.toBeInTheDocument();
      expect(screen.queryByTestId('partner-mood-list')).not.toBeInTheDocument();
      expect(screen.queryByTestId('poke-kiss-interface')).not.toBeInTheDocument();
      expect(screen.queryByTestId('partner-mood-notification')).not.toBeInTheDocument();
    });
  });

  describe('loading', () => {
    it('reads the partner on mount and the pending requests while online', () => {
      render(<PartnerView />);

      expect(state.loadPartner).toHaveBeenCalledTimes(1);
      expect(state.loadPendingRequests).toHaveBeenCalledTimes(1);
      expect(usePartnerStreakListener).toHaveBeenCalled();
    });

    it('does not read the pending requests offline', () => {
      state = makeState({ syncStatus: { isOnline: false } });
      render(<PartnerView />);

      expect(state.loadPartner).toHaveBeenCalledTimes(1);
      expect(state.loadPendingRequests).not.toHaveBeenCalled();
    });

    it('reads the streak when a partner is present, and not without one', () => {
      render(<PartnerView />);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);

      cleanup();
      state = makeState({ partner: null });
      render(<PartnerView />);
      expect(state.loadCoupleStreak).not.toHaveBeenCalled();
    });

    it("reads the streak again for a different partner (keyed on the partner's id)", () => {
      const { rerender } = render(<PartnerView />);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);

      state = { ...state, partner: { ...PARTNER, id: 'partner-2' } };
      rerender(<PartnerView />);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(2);

      // The same partner again is no new read.
      rerender(<PartnerView />);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(2);
    });

    it('reads the past questions with the streak: with a partner, not without, again for a new one', () => {
      const { rerender } = render(<PartnerView />);
      expect(state.loadDailyHistory).toHaveBeenCalledTimes(1);

      state = { ...state, partner: { ...PARTNER, id: 'partner-2' } };
      rerender(<PartnerView />);
      expect(state.loadDailyHistory).toHaveBeenCalledTimes(2);

      rerender(<PartnerView />);
      expect(state.loadDailyHistory).toHaveBeenCalledTimes(2);

      cleanup();
      state = makeState({ partner: null });
      render(<PartnerView />);
      expect(state.loadDailyHistory).not.toHaveBeenCalled();
    });

    it('reads the past questions offline too, and again when the device comes back online', () => {
      state = makeState({ syncStatus: { isOnline: false } });
      const { rerender } = render(<PartnerView />);
      expect(state.loadDailyHistory).toHaveBeenCalledTimes(1);

      state = { ...state, syncStatus: { isOnline: true } };
      rerender(<PartnerView />);

      expect(state.loadDailyHistory).toHaveBeenCalledTimes(2);
    });

    it('reads the streak offline too, and again when the device comes back online', () => {
      state = makeState({ syncStatus: { isOnline: false } });
      const { rerender } = render(<PartnerView />);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);

      state = { ...state, syncStatus: { isOnline: true } };
      rerender(<PartnerView />);

      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(2);
    });
  });

  describe('the past questions card', () => {
    const history = [
      { ...revealSnapshot('this', 'this'), day_id: 'd2', day: '2026-11-05' },
      { ...revealSnapshot('this', 'that'), day_id: 'd1', day: '2026-11-04' },
    ];

    it('shows under the streak card when the history holds a day', () => {
      state = makeState({ coupleStreak: okStreak(), dailyHistory: history });
      render(<PartnerView />);

      const streak = screen.getByTestId('partner-streak-card');
      const past = screen.getByTestId('partner-past-questions');
      expect(streak.compareDocumentPosition(past) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getAllByTestId('partner-past-question')).toHaveLength(2);
    });

    it.each([[null], [[]]])('is absent when the history is %j', (dailyHistory) => {
      state = makeState({ coupleStreak: okStreak(), dailyHistory });
      render(<PartnerView />);

      expect(screen.queryByTestId('partner-past-questions')).not.toBeInTheDocument();
    });

    it('stays up after a failed refresh', () => {
      state = makeState({ dailyHistory: history, dailyHistoryError: 'boom' });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-past-questions')).toBeInTheDocument();
    });

    it('is absent without a partner, whatever the slice holds', () => {
      state = makeState({ partner: null, dailyHistory: history });
      render(<PartnerView />);

      expect(screen.queryByTestId('partner-past-questions')).not.toBeInTheDocument();
    });
  });

  describe('the history page (partnerPath history)', () => {
    const history = [
      { ...revealSnapshot('this', 'this'), day_id: 'd2', day: '2026-11-05' },
      { ...revealSnapshot('this', 'that'), day_id: 'd1', day: '2026-11-04' },
    ];

    beforeEach(() => {
      // Two entries, so the depth the entry claims is within the history.
      window.history.replaceState(null, '', '/partner');
      window.history.pushState({ inApp: true, depth: 1 }, '', '/partner/history');
    });

    afterEach(() => {
      window.history.replaceState(null, '', '/');
    });

    it('with a partner: the page in place of the name, the streak card and the card', () => {
      state = makeState({
        partnerPath: 'history',
        coupleStreak: okStreak({ same: 9, done: 13 }),
        dailyHistory: history,
      });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-history')).toBeInTheDocument();
      expect(screen.getByTestId('partner-history-summary')).toHaveTextContent(
        'Same pick on 9 of your 13 days'
      );
      expect(screen.getAllByTestId('partner-history-row')).toHaveLength(2);
      expect(screen.queryByTestId('partner-streak-card')).not.toBeInTheDocument();
      expect(screen.queryByTestId('partner-past-questions')).not.toBeInTheDocument();
      // The load effect is shared.
      expect(state.loadDailyHistory).toHaveBeenCalledTimes(1);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
    });

    it('with a partner and nothing read yet (null history): the loading card, not "No past questions yet"', () => {
      state = makeState({ partnerPath: 'history', coupleStreak: okStreak(), dailyHistory: null });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-history-loading')).toBeInTheDocument();
      expect(screen.queryByTestId('partner-history-empty')).not.toBeInTheDocument();
    });

    it('no partner confirmed on an entry the app created: goes back, so no /partner entry is doubled', () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
      state = makeState({ partnerPath: 'history', partner: null, isLoadingPartner: true });
      const { rerender } = render(<PartnerView />);
      expect(back).not.toHaveBeenCalled();

      state = { ...state, isLoadingPartner: false };
      rerender(<PartnerView />);

      expect(back).toHaveBeenCalledTimes(1);
      expect(window.location.pathname).toBe('/partner/history');
      expect(state.showPartnerPage).toHaveBeenCalledWith('');
      expect(screen.getByTestId('partner-search-card')).toBeInTheDocument();
      back.mockRestore();
    });

    it('no partner confirmed on a fresh-load entry: replaces it with /partner', () => {
      window.history.replaceState(null, '', '/partner/history');
      const length = window.history.length;
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
      state = makeState({ partnerPath: 'history', partner: null, isLoadingPartner: true });
      const { rerender } = render(<PartnerView />);

      state = { ...state, isLoadingPartner: false };
      rerender(<PartnerView />);

      expect(back).not.toHaveBeenCalled();
      expect(window.location.pathname).toBe('/partner');
      expect(window.history.length).toBe(length);
      expect(state.showPartnerPage).toHaveBeenCalledWith('');
      back.mockRestore();
    });

    it('mounted with a partner, then a refresh answers unlinked: leaves the history page', () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
      state = makeState({ partnerPath: 'history' });
      const { rerender } = render(<PartnerView />);
      expect(back).not.toHaveBeenCalled();

      state = { ...state, partner: null };
      rerender(<PartnerView />);

      expect(back).toHaveBeenCalledTimes(1);
      expect(state.showPartnerPage).toHaveBeenCalledWith('');
      back.mockRestore();
    });

    it('the first render, before any load is under way, does not redirect', () => {
      state = makeState({ partnerPath: 'history', partner: null });
      render(<PartnerView />);

      expect(window.location.pathname).toBe('/partner/history');
      expect(state.showPartnerPage).not.toHaveBeenCalled();
    });

    it('loading the partner: the loading block, and the entry stays', () => {
      state = makeState({ partnerPath: 'history', partner: null, isLoadingPartner: true });
      render(<PartnerView />);

      expect(screen.getByText('Loading partner information...')).toBeInTheDocument();
      expect(window.location.pathname).toBe('/partner/history');
      expect(state.showPartnerPage).not.toHaveBeenCalled();
    });

    it('a failed read: the load-error card, and the entry stays', () => {
      state = makeState({ partnerPath: 'history', partner: null, partnerLoadError: true });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-load-error')).toBeInTheDocument();
      expect(window.location.pathname).toBe('/partner/history');
      expect(state.showPartnerPage).not.toHaveBeenCalled();
    });
  });

  describe('the streak card', () => {
    it('held 1 reads "day"; held 12 reads "days"', () => {
      state = makeState({ coupleStreak: okStreak({ held: 1, run: 1 }) });
      const { rerender } = render(<PartnerView />);
      expect(screen.getByTestId('partner-streak-held')).toHaveTextContent(/^1$/);
      expect(screen.getByTestId('partner-streak-card')).toHaveTextContent('day answered together');
      expect(screen.getByTestId('partner-streak-card')).not.toHaveTextContent('days answered');

      state = makeState({ coupleStreak: okStreak({ held: 12, run: 5 }) });
      rerender(<PartnerView />);
      expect(screen.getByTestId('partner-streak-held')).toHaveTextContent(/^12$/);
      expect(screen.getByTestId('partner-streak-run')).toHaveTextContent(/^5$/);
      expect(screen.getByTestId('partner-streak-card')).toHaveTextContent('days answered together');
      expect(screen.getByTestId('partner-streak-card')).toHaveTextContent('in a row');
    });

    it.each([
      [0, 0, 'Next milestone: 25 days · 25 to go'],
      [24, 0, 'Next milestone: 25 days · 1 to go'],
      [25, 1, 'Next milestone: 50 days · 25 to go'],
      [130, 5, 'Next milestone: 150 days · 20 to go'],
    ])('with %i held the next milestone reads "%s"', (held, milestones, text) => {
      state = makeState({ coupleStreak: okStreak({ held, milestones }) });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-streak-next')).toHaveTextContent(text);
    });

    it.each(['grey', 'orange', 'blue'] as const)('carries data-state %s', (todayState) => {
      state = makeState({ coupleStreak: okStreak({ today_state: todayState }) });
      render(<PartnerView />);

      expect(screen.getByTestId('partner-streak-card')).toHaveAttribute('data-state', todayState);
    });

    it('draws a flame with no circle: filled blue, filled orange, a grey outline', () => {
      state = makeState({ coupleStreak: okStreak({ today_state: 'blue', missed: 1 }) });
      const { rerender } = render(<PartnerView />);
      const tile = () => screen.getByTestId('partner-streak-icon');
      const tileIcon = () => tile().querySelector('svg')!;
      expect(tileIcon()).toHaveClass('lucide-flame', 'fill-current', 'text-cold');
      expect(tile().querySelector('svg.lucide-snowflake')).toBeNull();

      state = makeState({ coupleStreak: okStreak({ today_state: 'orange' }) });
      rerender(<PartnerView />);
      expect(tileIcon()).toHaveClass('lucide-flame', 'fill-current', 'text-fire');

      state = makeState({ coupleStreak: okStreak({ today_state: 'grey' }) });
      rerender(<PartnerView />);
      expect(tileIcon()).toHaveClass('lucide-flame', 'text-ash-ink');
      expect(tileIcon()).not.toHaveClass('fill-current');

      for (const today_state of ['blue', 'orange', 'grey'] as const) {
        state = makeState({ coupleStreak: okStreak({ today_state }) });
        rerender(<PartnerView />);
        expect(tile().className).not.toMatch(/rounded-full|\bbg-/);
      }
    });

    it('shows the calendar week Sunday to Saturday with the server states; no slot reads Today', () => {
      state = makeState({
        coupleStreak: okStreak({
          calendar_week: calendarWeek(4, { 0: 'open', 1: 'done', 2: 'missed', 3: 'open', 4: 'done' }),
        }),
      });
      render(<PartnerView />);

      const days = within(screen.getByTestId('partner-streak-week')).getAllByTestId(
        'partner-streak-day'
      );
      expect(days.map((day) => day.getAttribute('data-state'))).toEqual([
        'open',
        'done',
        'missed',
        'open',
        'done',
        'upcoming',
        'upcoming',
      ]);
      // 2030-03-03 is a Sunday: S M T W T F S, read as local dates, with no "Today".
      expect(days.map((day) => day.textContent)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
      // The viewer's date, 2030-03-07 (the last date of `week`), is Thursday: its slot alone is ringed.
      expect(days.map((day) => day.getAttribute('data-today'))).toEqual([
        null,
        null,
        null,
        null,
        'true',
        null,
        null,
      ]);
    });

    it('draws a streak saved before the calendar week from its last seven dates, today last and ringed', () => {
      state = makeState({
        coupleStreak: okStreak({ calendar_week: undefined, week: streakWeek(['missed', 'done']) }),
      });
      render(<PartnerView />);

      const days = within(screen.getByTestId('partner-streak-week')).getAllByTestId(
        'partner-streak-day'
      );
      expect(days.map((day) => day.getAttribute('data-state'))).toEqual([
        'open',
        'open',
        'open',
        'open',
        'open',
        'missed',
        'done',
      ]);
      // 2030-03-01 is a Friday: F S S M T W T, today last, ringed, and no "Today".
      expect(days.map((day) => day.textContent)).toEqual(['F', 'S', 'S', 'M', 'T', 'W', 'T']);
      expect(days.map((day) => day.getAttribute('data-today'))).toEqual([
        null,
        null,
        null,
        null,
        null,
        null,
        'true',
      ]);
    });
  });
});
