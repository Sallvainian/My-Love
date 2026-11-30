/**
 * AppNavigation
 *
 * App chrome: a slim sticky top bar carrying the "My Love" wordmark and a
 * Settings gear, plus a floating frosted-glass dock at the bottom holding the
 * five everyday destinations. Replaces the hamburger tray, which hid every
 * destination behind a tap; the dock has no disclosure, so there is no
 * backdrop and no focus trap to maintain.
 *
 * The top bar stays sticky and in normal flow, exactly 4rem plus `.safe-top`,
 * for the reason the tray's header was: every existing `4rem`/`5rem` top offset
 * (MoodTracker's sticky tabs, SyncToast, PartnerMoodView, PokeKiss,
 * InteractionHistory) keeps meaning "below the chrome" without an edit.
 *
 * The dock is `fixed`, so it is invisible to layout. The space it needs lives
 * in one place, `--dock-clearance` (and `--dock-top`, the dock's top edge) in
 * index.css; <main> and the floating buttons read them rather than hardcoding
 * the dock's size. Change the dock's inset or height and update both.
 *
 * The dock has a second form. Where the screen keeps a column beside the page
 * (the iPhone Duo shell: folded, unfolded landscape, the right pane side by
 * side -- `useSideColumn`), the same <nav> becomes an icon-only vertical
 * capsule at that column's bottom, 40px wide and centred in the column's
 * `env()` inset, so it covers nothing the page lays out. The form
 * is published as `data-dock="column-left|column-right"` on <html>, and
 * index.css switches the dock variables on it: no bottom band, and
 * `--dock-left`/`--dock-right`, which <main> applies as side padding, so
 * content ends at the column's edge. In that form Settings is the capsule's
 * sixth button, so the column holds every destination, and the header's gear
 * gives way to a spacer of its size that keeps the wordmark centred; the
 * bottom form keeps the gear and five dock buttons.
 *
 * Settings has no header at all: its own bar (`SettingsStack`) replaces it on
 * the top page and every subpage, so the gear is only ever shown where it can
 * be tapped and carries no active state.
 *
 * The header's left slot holds the Notifications bell (`NotificationsBell`) on
 * every surface: the website, the Home Screen web app and the native shell.
 *
 * A Settings page opened from Home (a date card, Add) keeps Home lit: while
 * `settingsFromHome` is set, the active destination is `home` in both forms,
 * and the column's Settings button is not active. The header stays hidden,
 * because it follows the view, not the highlight.
 *
 * The Daily button's icon shows the couple's streak: a filled `text-fire` flame
 * while today is done (`today_state` orange) and a filled `text-cold` flame while
 * the streak is frozen (blue), with `data-flame` on the button for tests. It reads
 * the store's `coupleStreak` through `dockDailyFlame` and nothing else; the
 * button's tint, label and badge are unchanged.
 *
 * Every colour is a style-kit token from index.css (`bg-glass`, `text-ink`,
 * `text-muted`, `bg-tint`/`text-accent`, `bg-fill`, `ring-line`,
 * `shadow-float`), matching the approved style kit. Each token switches with the
 * OS theme on its own, so nothing here carries a `dark:` variant; the kit's
 * light accent and muted are already deepened to hold 4.5:1 on its own tinted
 * fills and on the page ground seen through the glass.
 */
import {
  Camera,
  Flame,
  Heart,
  House,
  MessageCircle,
  Settings as SettingsIcon,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useLayoutEffect } from 'react';
import { useSideColumn } from '../../hooks/useSideColumn';
import { dockDailyFlame } from '../../stores/dockDailyFlame';
import type { ViewType } from '../../stores/slices/navigationSlice';
import { useAppStore } from '../../stores/useAppStore';
import { NotificationsBell } from './NotificationsBell';

interface Destination {
  view: ViewType;
  /** Doubles as the accessible name; the tray's labels are kept verbatim. */
  label: string;
  Icon: LucideIcon;
  /**
   * Fill the icon while active. No destination sets it now: House, Flame,
   * MessageCircle, Camera and Users lose their inner strokes to the fill.
   */
  fillWhenActive?: boolean;
}

/**
 * Settings is not here: it is the gear in the top bar, or `SETTINGS`, the
 * column capsule's sixth button.
 */
const DESTINATIONS: readonly Destination[] = [
  { view: 'home', label: 'Home', Icon: House },
  { view: 'daily', label: 'Daily', Icon: Flame },
  { view: 'notes', label: 'Love Notes', Icon: MessageCircle },
  { view: 'photos', label: 'Photos', Icon: Camera },
  { view: 'partner', label: 'Partner', Icon: Users },
];

const SETTINGS: Destination = { view: 'settings', label: 'Settings', Icon: SettingsIcon };

/**
 * Shared by the bar and the dock. The dock alone adds `backdrop-saturate-[1.4]`
 * on top of it, on purpose, as the approved style kit's dock does.
 */
const GLASS = 'bg-glass backdrop-blur-lg';

export interface AppNavigationProps {
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
  /**
   * The open Settings page was opened from Home (`navigationSlice.settingsFromHome`):
   * Home is the active destination instead of Settings.
   */
  settingsFromHome?: boolean;
  /**
   * The open page draws its own bar in place of the app header (Settings, and
   * the Partner view's Past questions page), so the header is left out.
   */
  hasOwnBar?: boolean;
  /**
   * Unseen counts per dock destination. Missing, zero or negative entries
   * render no badge, and `settings` is ignored in both forms: neither the gear
   * nor the column's Settings button carries a badge.
   */
  badgeCounts?: Partial<Record<ViewType, number>>;
}

function pluralisedBadgeLabel(count: number): string {
  return `${count} new item${count === 1 ? '' : 's'}`;
}

export function AppNavigation({
  currentView,
  onViewChange,
  settingsFromHome = false,
  hasOwnBar = false,
  badgeCounts,
}: AppNavigationProps) {
  const isSettings = currentView === 'settings';
  const activeView: ViewType = isSettings && settingsFromHome ? 'home' : currentView;
  const column = useSideColumn();
  const dailyFlame = useAppStore(dockDailyFlame);
  // The column holds every destination; the bottom dock leaves Settings to the gear.
  const buttons = column ? [...DESTINATIONS, SETTINGS] : DESTINATIONS;

  // Publishes the form to index.css, which moves the dock's space with it.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (column) root.setAttribute('data-dock', `column-${column}`);
    else root.removeAttribute('data-dock');
    return () => root.removeAttribute('data-dock');
  }, [column]);

  return (
    <>
      {!isSettings && !hasOwnBar && (
        <header className={`safe-top sticky top-0 z-40 ${GLASS}`} data-testid="app-header">
          <div className="flex h-16 items-center gap-2 px-3">
            {/* The Notifications bell, on every surface; it balances the gear
                so the wordmark stays optically centred. */}
            <NotificationsBell currentView={currentView} />

            {/* The app name rather than the active destination, and a span rather
                than a heading: Notes, Partner and Settings each render their own
                level-1 heading naming themselves (Daily's level-1 heading is
                its question), so a chrome heading would add a second one on
                screen and make a level-1-heading
                query ambiguous -- which is exactly what broke
                notes/love-notes.spec.ts:27 when this was an h1. */}
            <span
              className="flex min-w-0 flex-1 items-center justify-center gap-1.5"
              data-testid="app-wordmark"
            >
              <Heart className="h-3.5 w-3.5 shrink-0 fill-current text-accent" strokeWidth={0} />
              <span
                className="truncate font-lora text-[19px] font-semibold text-ink italic"
                data-testid="app-wordmark-text"
              >
                My Love
              </span>
            </span>

            {column ? (
              // Settings is in the column capsule; this keeps the gear's space so
              // the wordmark stays centred.
              <span aria-hidden="true" className="min-h-11 min-w-11" />
            ) : (
              <button
                type="button"
                onClick={() => onViewChange('settings')}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
                data-testid="nav-settings"
                aria-label="Settings"
              >
                <SettingsIcon className="h-5 w-5" />
              </button>
            )}
          </div>
        </header>
      )}

      <nav
        className={
          column
            ? // 40px wide, as Apple's and Instagram's side bars are: a 36px
              // button (h-9 w-9) and a 2px rim. Centred in the column (its
              // `env()` inset, never a literal) so it clears the screen edge;
              // its bottom where the bottom dock's sits.
              `fixed ${
                column === 'right'
                  ? 'right-[calc((env(safe-area-inset-right)_-_2.5rem)/2)]'
                  : 'left-[calc((env(safe-area-inset-left)_-_2.5rem)/2)]'
              } bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex w-10 flex-col items-center gap-2 rounded-full py-0.5 shadow-float ring-1 ring-line backdrop-saturate-[1.4] ${GLASS}`
            : `fixed inset-x-4 mx-auto max-w-md bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex h-15 items-center justify-between gap-1 rounded-full px-2 shadow-float ring-1 ring-line backdrop-saturate-[1.4] ${GLASS}`
        }
        aria-label="Primary"
        data-testid="nav-dock"
        data-form={column ? 'column' : 'bottom'}
      >
        {buttons.map(({ view, label, Icon, fillWhenActive }) => {
          const isActive = activeView === view;
          const count = view === 'settings' ? 0 : (badgeCounts?.[view] ?? 0);
          // The column is too narrow for the active label: icons only there.
          const showLabel = isActive && !column;
          const flame = view === 'daily' ? dailyFlame : null;

          return (
            <button
              key={view}
              type="button"
              onClick={() => onViewChange(view)}
              className={`relative flex items-center justify-center rounded-full transition-colors ${
                column
                  ? `h-9 w-9 shrink-0 ${isActive ? 'bg-tint text-accent' : 'text-muted hover:text-ink'}`
                  : isActive
                    ? 'h-11 min-w-0 shrink gap-1.5 bg-tint px-3.5 text-sm font-semibold text-accent'
                    : 'h-11 w-11 shrink-0 text-muted hover:text-ink'
              }`}
              data-testid={`nav-${view}`}
              data-flame={flame ?? undefined}
              // The label replaces the button's content as its accessible name,
              // so the badge count has to be folded in here to be announced.
              aria-label={count > 0 ? `${label}, ${pluralisedBadgeLabel(count)}` : label}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`shrink-0 ${showLabel ? 'h-5 w-5' : 'h-5.5 w-5.5'} ${
                  isActive && fillWhenActive ? 'fill-current' : ''
                } ${flame ? `fill-current ${flame === 'orange' ? 'text-fire' : 'text-cold'}` : ''}`}
              />
              {showLabel && <span className="truncate whitespace-nowrap">{label}</span>}
              {/* No click handler of its own: the badge sits inside the button,
                  so a tap on it bubbles to the button and selects the view. */}
              {count > 0 && (
                <span
                  className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-fill px-1 text-[11px] leading-none font-bold text-white"
                  data-testid={`nav-${view}-badge`}
                  aria-hidden="true"
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
