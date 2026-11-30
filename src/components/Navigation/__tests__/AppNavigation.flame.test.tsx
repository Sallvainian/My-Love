/**
 * AppNavigation -- the Daily button's flame (story 13.3).
 *
 * The icon takes its colour from the store's `coupleStreak` through
 * `dockDailyFlame`: filled orange when today is done, filled blue when the
 * streak is frozen, as today otherwise. Only the icon changes: no dot, number or
 * second icon, and the button's tint and label keep their classes.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SideColumn } from '../../../hooks/useSideColumn';
import type { ViewType } from '../../../stores/slices/navigationSlice';
import { useAppStore } from '../../../stores/useAppStore';
import {
  coupleStreak,
  knownPartnerState,
} from '../../../../tests/unit/stores/dailyQuestionFixture';
import { AppNavigation } from '../AppNavigation';

const sideColumn = vi.hoisted(() => ({ current: null as SideColumn | null }));
vi.mock('../../../hooks/useSideColumn', () => ({
  useSideColumn: () => sideColumn.current,
}));

function renderDock(currentView: ViewType, badgeCounts?: Partial<Record<ViewType, number>>) {
  return render(
    <AppNavigation currentView={currentView} onViewChange={vi.fn()} badgeCounts={badgeCounts} />
  );
}

function setStreak(todayState: 'orange' | 'blue' | 'grey') {
  act(() =>
    useAppStore.setState({
      coupleStreak: { status: 'ok', streak: coupleStreak({ today_state: todayState }) },
    })
  );
}

const dailyIcon = () => screen.getByTestId('nav-daily').querySelector('svg')!;

beforeEach(() => {
  sideColumn.current = null;
  useAppStore.setState({ coupleStreak: null, ...knownPartnerState() });
});

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-dock');
});

describe.each([
  ['bottom', null],
  ['column', 'left'],
] as const)('AppNavigation Daily flame, %s dock', (_form, column) => {
  beforeEach(() => {
    sideColumn.current = column as SideColumn | null;
  });

  describe.each([
    ['unselected', 'home'],
    ['selected', 'daily'],
  ] as const)('with Daily %s', (_label, view) => {
    it('fills the flame orange when today is done', () => {
      renderDock(view);
      setStreak('orange');

      expect(screen.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');
      expect(dailyIcon()).toHaveClass('lucide-flame', 'fill-current', 'text-fire');
      expect(dailyIcon()).not.toHaveClass('text-cold');
    });

    it('fills the flame blue when the streak is frozen', () => {
      renderDock(view);
      setStreak('blue');

      expect(screen.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'blue');
      expect(dailyIcon()).toHaveClass('lucide-flame', 'fill-current', 'text-cold');
      expect(dailyIcon()).not.toHaveClass('text-fire');
    });

    it.each([
      ['grey', () => setStreak('grey')],
      ['no streak read', () => undefined],
      [
        'unlinked',
        () => act(() => useAppStore.setState({ coupleStreak: { status: 'unlinked' } })),
      ],
    ])('keeps the plain flame for %s', (_name, arrange) => {
      renderDock(view);
      arrange();

      expect(screen.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');
      expect(dailyIcon()).toHaveClass('lucide-flame');
      expect(dailyIcon()).not.toHaveClass('fill-current');
      expect(dailyIcon()).not.toHaveClass('text-fire');
      expect(dailyIcon()).not.toHaveClass('text-cold');
    });
  });

  it('keeps the plain flame when the partner is known to be null', () => {
    renderDock('home');
    act(() =>
      useAppStore.setState({
        partner: null,
        partnerKnown: true,
        coupleStreak: { status: 'ok', streak: coupleStreak({ today_state: 'orange' }) },
      })
    );

    expect(screen.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');
    expect(dailyIcon()).not.toHaveClass('fill-current');
  });

  it('keeps the unseen-count badge beside a filled flame', () => {
    renderDock('home', { daily: 2 });
    setStreak('orange');

    const daily = screen.getByTestId('nav-daily');
    expect(screen.getByTestId('nav-daily-badge')).toHaveTextContent('2');
    expect(daily.querySelectorAll('svg')).toHaveLength(1);
    expect(dailyIcon()).toHaveClass('fill-current', 'text-fire');
  });

  it('changes only the Daily icon: no badge, no second icon, other buttons plain', () => {
    renderDock('home');
    setStreak('orange');

    const daily = screen.getByTestId('nav-daily');
    expect(daily.querySelectorAll('svg')).toHaveLength(1);
    expect(screen.queryByTestId('nav-daily-badge')).not.toBeInTheDocument();
    expect(daily).toHaveAccessibleName('Daily');
    for (const view of ['home', 'notes', 'photos', 'partner']) {
      const button = screen.getByTestId(`nav-${view}`);
      expect(button).not.toHaveAttribute('data-flame');
      expect(button.querySelector('svg')).not.toHaveClass('text-fire');
    }
  });
});

it('keeps the selected tint and label on a filled Daily flame', () => {
  renderDock('daily');
  setStreak('orange');

  const daily = screen.getByTestId('nav-daily');
  expect(daily).toHaveClass('bg-tint', 'text-accent');
  expect(daily).toHaveTextContent('Daily');
});
