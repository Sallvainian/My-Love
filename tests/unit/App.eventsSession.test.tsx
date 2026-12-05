/**
 * Home keeps its local load outcome across renders, so the event slice's own
 * identity guard is not enough: auth can change after a result is fulfilled
 * but before App's continuation runs. Keep the real Home slot and composed
 * store/auth actions, and control outcomes at that consumer boundary.
 */
import type { Session } from '@supabase/supabase-js';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { eventsService, type CoupleEvent } from '../../src/services/eventsService';
import type { EventLoadResult } from '../../src/stores/slices/eventsSlice';
import { useAppStore } from '../../src/stores/useAppStore';
import {
  createAuthBootstrapEvent,
  createAuthBootstrapSession,
} from '../support/factories/auth-bootstrap-notification-order';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  listener: null as ((session: Session | null) => void) | null,
}));

/**
 * The display-name gate reads `public.users`, not the session. Driving it means
 * controlling that read, and it settles a microtask after the notification
 * rather than inside it.
 */
const profile = vi.hoisted(() => ({ lookupOwnDisplayName: vi.fn() }));

vi.mock('../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupOwnDisplayName: profile.lookupOwnDisplayName,
  // App's bootstrap reads the callback outcome from this module too. Nothing
  // here drives a callback, so the ordinary answer is the only one needed --
  // but it must exist, or `checkAuth` throws before it settles the session.
  getAuthCallbackOutcome: vi.fn(async () => null),
}));
vi.mock('../../src/api/auth/sessionService', () => ({
  getSession: auth.getSession,
  onAuthStateChange: vi.fn((listener: (session: Session | null) => void) => {
    auth.listener = listener;
    return () => {
      auth.listener = null;
    };
  }),
}));
// Home's own load is what these tests control and count. The signed-in-start
// refresher (which also runs loadEvents) and the saved events copy are covered
// by eventsSlice.localCopy.test.ts; here there is no copy, and nothing saved in
// one test can reach the next through fake-indexeddb.
vi.mock('../../src/services/localCopy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/localCopy')>()),
  readLocalCopy: vi.fn(async () => null),
  writeLocalCopy: vi.fn(async () => {}),
  refreshLocalCopies: vi.fn(async () => {}),
}));
vi.mock('../../src/services/eventsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/services/eventsService')>();
  const eventsService = {
    getEvents: vi.fn(),
    getEventsPage: async () => ({
      events: await eventsService.getEvents(),
      pagination: {
        todayISO: '2026-09-12',
        upcoming: { cursor: null, hasMore: false },
        past: { cursor: null, hasMore: false },
      },
    }),
  };
  return { ...actual, eventsService };
});
vi.mock('../../src/components/DailyMessage/DailyMessage', () => ({
  DailyMessage: () => null,
}));
// App imports Love Notes and the other dock views eagerly (not lazy views); nothing here opens them
vi.mock('../../src/components/love-notes', () => ({ LoveNotes: () => null }));
vi.mock('../../src/components/DailyQuestion', () => ({ DailyQuestion: () => null }));
vi.mock('../../src/components/PartnerView/PartnerView', () => ({ PartnerView: () => null }));
vi.mock('../../src/components/PhotoGallery/PhotoGallery', () => ({ PhotoGallery: () => null }));
vi.mock('../../src/components/Settings/Settings', () => ({ Settings: () => null }));
vi.mock('../../src/components/Navigation/AppNavigation', () => ({
  AppNavigation: () => null,
}));
vi.mock('../../src/components/RelationshipTimers/BirthdayCountdown', () => ({
  BirthdayCountdown: () => null,
}));
vi.mock('../../src/components/RelationshipTimers/TimeTogether', () => ({
  TimeTogether: () => null,
}));
vi.mock('../../src/components/LoginScreen', () => ({
  LoginScreen: () => <p data-testid="login-screen">Sign in</p>,
}));
// A button, not a <p>: the setup gate's `onComplete` has to be reachable so a
// test can prove a read raised before the save does not re-open the modal.
vi.mock('../../src/components/DisplayNameSetup', () => ({
  DisplayNameSetup: ({ onComplete }: { onComplete: () => void }) => (
    <button onClick={onComplete}>Set your display name</button>
  ),
}));
vi.mock('../../src/components/PhotoUpload/PhotoUpload', () => ({ PhotoUpload: () => null }));
vi.mock('../../src/components/shared', () => ({
  NetworkStatusIndicator: () => null,
  SyncToast: () => null,
}));
vi.mock('../../src/utils/backgroundSync', () => ({ isServiceWorkerSupported: () => false }));
vi.mock('../../src/utils/storageMonitor', () => ({ logStorageQuota: vi.fn() }));
vi.mock('../../src/utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

type MotionDivProps = HTMLAttributes<HTMLDivElement> & {
  children?: ReactNode;
  initial?: unknown;
  animate?: unknown;
  whileHover?: unknown;
  transition?: unknown;
};

vi.mock('motion/react', () => ({
  // Home's anniversary cards wrap their celebration in AnimatePresence.
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  m: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      whileHover: _whileHover,
      transition: _transition,
      ...props
    }: MotionDivProps) => <div {...props}>{children}</div>,
  },
}));

/** The shape `lookupOwnDisplayName` answers with; see src/api/supabaseClient.ts. */
type OwnDisplayNameResult =
  | { status: 'chosen'; displayName: string }
  | { status: 'unset' }
  | { status: 'error'; reason: string };

const USER_ID = 'home-events-user';
const OTHER_USER_ID = 'other-home-user';
const success: EventLoadResult = { status: 'success' };
const failure: EventLoadResult = { status: 'failure', error: 'Prior request failed' };

function session(accessToken = 'initial-token', userId = USER_ID): Session {
  // No display name on purpose (`displayName: null` leaves user_metadata empty).
  // The setup gate used to be `!user_metadata.display_name` and every test here
  // rendered the app only because the session carried a name. It now comes from
  // the profile row, so these sessions carry none and the `profile` mock below
  // is what decides.
  return createAuthBootstrapSession({ userId, accessToken, email: 'home@example.com', displayName: null });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

// Pinned (noon EDT), so the welcome splash's "seen it recently" stamp below is
// measured against a fixed clock rather than the live one. Only `Date` is
// faked, so RTL's `waitFor` keeps its real timers.
const NOW = new Date('2026-09-15T16:00:00.000Z');

/** An upcoming event, a week after the pinned NOW. */
function event(label: string): CoupleEvent {
  return {
    ...createAuthBootstrapEvent({ userId: USER_ID, label, id: label, date: new Date(2026, 8, 22) }),
    createdAt: NOW,
  };
}

const initialState = useAppStore.getInitialState();

beforeEach(() => {
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('lastWelcomeView', String(NOW.getTime()));
  window.history.replaceState({}, '', '/');
  auth.getSession.mockResolvedValue(session());
  profile.lookupOwnDisplayName.mockResolvedValue({ status: 'chosen', displayName: 'Home User' });
  useAppStore.setState(
    {
      ...initialState,
      isLoading: false,
      initializeApp: vi.fn(async () => {}),
      syncPendingMoods: vi.fn(async () => ({ synced: 0, failed: 0, skipped: false })),
      updateSyncStatus: vi.fn(async () => {}),
      // Home re-reads anniversaries on arrival; no test here reads them.
      loadAnniversariesFromServer: vi.fn(async () => true),
    },
    true
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  vi.useRealTimers();
});

async function renderHome() {
  render(<App />);
  await act(async () => {});
  expect(screen.getByTestId('app-container')).toBeInTheDocument();
}

function expectUnsettled() {
  expect(screen.queryByTestId('events-empty-placeholder')).not.toBeInTheDocument();
  expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();
  // The Upcoming row does not wait for the slot below it.
  expect(screen.getByRole('heading', { name: 'Upcoming' })).toBeInTheDocument();
  expect(screen.getByTestId('home-add-event')).toHaveAccessibleName('Add event');
}

/** A slot placeholder is a kit card with muted text that announces itself. */
function expectKitPlaceholder(testId: 'events-empty-placeholder' | 'events-load-error') {
  const placeholder = screen.getByTestId(testId);
  expect(placeholder).toHaveAttribute('role', 'status');
  expect(placeholder).toHaveClass('bg-card', 'border-line', 'shadow-card');
  expect(within(placeholder).getByTestId(`${testId}-message`)).toHaveClass('text-muted');
}

/** The production auth listener calls the real clearAuth/setAuthUser actions. */
function reauthenticate() {
  expect(auth.listener).not.toBeNull();
  auth.listener!(null);
  expect(useAppStore.getState().userId).toBeNull();
  expect(useAppStore.getState().events).toEqual([]);
  auth.listener!(session('reauthenticated-token'));
  expect(useAppStore.getState().userId).toBe(USER_ID);
}

function controlHomeLoads() {
  type Request = ReturnType<typeof deferred<EventLoadResult>> & { deliveredAtLoadCount: number | null };
  const requests: Request[] = [];
  const loadEvents = vi.fn((): Promise<EventLoadResult> => {
    const request: Request = { ...deferred<EventLoadResult>(), deliveredAtLoadCount: null };
    const originalThen = request.promise.then.bind(request.promise);
    // Observe delivery to App, not the later test continuation: React can
    // flush its queued work between those two microtasks.
    request.promise.then = function <TResult1 = EventLoadResult, TResult2 = never>(
      onFulfilled?: ((result: EventLoadResult) => TResult1 | PromiseLike<TResult1>) | null,
      onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ): Promise<TResult1 | TResult2> {
      return originalThen((result) => {
        request.deliveredAtLoadCount ??= loadEvents.mock.calls.length;
        return onFulfilled ? onFulfilled(result) : (result as TResult1);
      }, onRejected);
    };
    requests.push(request);
    return request.promise;
  });
  useAppStore.setState({ loadEvents });
  return { requests, loadEvents };
}

describe('Auth bootstrap notification ownership', () => {
  /** Renders App with the initial session lookup still pending. */
  function renderPendingLookup() {
    const lookup = deferred<Session | null>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    const { requests, loadEvents } = controlHomeLoads();
    const ownership = useAppStore.getState().authSessionVersion;
    render(<App />);
    return { lookup, requests, loadEvents, ownership };
  }

  it('shows the kit heart, not an emoji, on the auth loader while the session lookup is pending', () => {
    renderPendingLookup();

    // The auth loader's heart is a kit-accent lucide icon, not an emoji.
    const loader = screen.getByTestId('auth-loading-screen');
    expect(loader).toBeInTheDocument();
    expect(within(loader).getByTestId('auth-loading-icon')).toHaveClass('text-accent');
    expect(loader.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('installs the initial authenticated session when no notification supersedes it', async () => {
    const { lookup, ownership } = renderPendingLookup();
    expect(screen.getByTestId('auth-loading-screen')).toBeInTheDocument();

    await act(async () => lookup.resolve(session()));
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(useAppStore.getState()).toMatchObject({
      userId: USER_ID,
      isAuthenticated: true,
      authSessionVersion: ownership + 1,
    });
  });

  it('loads Home events once for the installed session and shows the result', async () => {
    const { lookup, requests, loadEvents } = renderPendingLookup();

    await act(async () => lookup.resolve(session()));
    expect(loadEvents).toHaveBeenCalledTimes(1);
    await act(async () => requests[0].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();
  });

  it('clears store auth for an initial null session without a notification', async () => {
    const lookup = deferred<Session | null>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    controlHomeLoads();
    useAppStore.getState().setAuthUser(USER_ID, 'home@example.com');
    useAppStore.setState({ events: [event('Previous trip')] });
    const ownership = useAppStore.getState().authSessionVersion;
    render(<App />);

    await act(async () => lookup.resolve(null));
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(useAppStore.getState()).toMatchObject({
      userId: null,
      userEmail: null,
      isAuthenticated: false,
      authSessionVersion: ownership + 1,
      events: [],
    });
  });

  /**
   * The listener installs the session and starts its own event load, cached
   * events are on screen, and then the initial lookup settles late with a
   * stale snapshot. Returns what the cases below assert against.
   */
  async function settleStaleLookupAfterListener(snapshot: Session | null) {
    const lookup = deferred<Session | null>();
    const response = deferred<CoupleEvent[]>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    vi.mocked(eventsService.getEvents).mockReturnValueOnce(response.promise);
    const { syncPendingMoods } = useAppStore.getState();
    render(<App />);

    await act(async () => auth.listener!(session('listener-token')));
    expect(syncPendingMoods).toHaveBeenCalledTimes(1);
    const ownership = useAppStore.getState().authSessionVersion;
    const cachedEvents = [event('Cached current trip')];
    await act(async () => useAppStore.setState({ events: cachedEvents }));
    expect(useAppStore.getState().userId).toBe(USER_ID);
    expect(eventsService.getEvents).toHaveBeenCalledTimes(1);

    await act(async () => lookup.resolve(snapshot));
    return { response, ownership, cachedEvents, syncPendingMoods };
  }

  const STALE_LOOKUPS = [
    ['null', null],
    ['different-user', session('stale-token', OTHER_USER_ID)],
  ] as const;

  it.each(STALE_LOOKUPS)('discards a stale %s lookup, keeping the listener’s store auth and events', async (_name, snapshot) => {
    const { ownership, cachedEvents } = await settleStaleLookupAfterListener(snapshot);

    expect(useAppStore.getState()).toMatchObject({
      userId: USER_ID,
      isAuthenticated: true,
      authSessionVersion: ownership,
      events: cachedEvents,
      eventsIsLoading: true,
    });
  });

  it.each(STALE_LOOKUPS)('keeps the signed-in shell and its cached events on screen after a stale %s lookup', async (_name, snapshot) => {
    await settleStaleLookupAfterListener(snapshot);

    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(screen.queryByTestId('login-screen')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cached current trip' })).toBeInTheDocument();
  });

  it('opens an event card\'s page, and New event from Add, marked as from Home', async () => {
    const user = userEvent.setup();
    await settleStaleLookupAfterListener(null);

    await user.click(screen.getByTestId('event-countdown-cached-current-trip-open'));
    expect(useAppStore.getState()).toMatchObject({
      currentView: 'settings',
      settingsPath: 'dates/event/Cached current trip',
      settingsFromHome: true,
    });
    expect(window.history.state).toMatchObject({ from: 'home', inApp: true });

    act(() => useAppStore.getState().setView('home'));
    expect(useAppStore.getState().settingsFromHome).toBe(false);

    await user.click(screen.getByTestId('home-add-event'));
    expect(useAppStore.getState()).toMatchObject({
      currentView: 'settings',
      settingsPath: 'dates/new-event',
      settingsFromHome: true,
    });
    expect(window.location.pathname).toBe('/settings/dates/new-event');
  });

  it.each(STALE_LOOKUPS)('neither reloads events nor re-runs the bootstrap after a stale %s lookup', async (_name, snapshot) => {
    const { syncPendingMoods } = await settleStaleLookupAfterListener(snapshot);

    expect(eventsService.getEvents).toHaveBeenCalledTimes(1);
    expect(syncPendingMoods).toHaveBeenCalledTimes(1);
  });

  it.each(STALE_LOOKUPS)('lets the listener-owned event load settle after a stale %s lookup', async (_name, snapshot) => {
    const { response } = await settleStaleLookupAfterListener(snapshot);

    await act(async () => response.resolve([event('Current trip')]));
    expect(useAppStore.getState().eventsIsLoading).toBe(false);
    expect(screen.getByRole('heading', { name: 'Current trip' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cached current trip' })).not.toBeInTheDocument();
  });

  it('lets a first and only null notification supersede an authenticated lookup', async () => {
    const lookup = deferred<Session | null>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    const { loadEvents } = controlHomeLoads();
    const { initializeApp, syncPendingMoods } = useAppStore.getState();
    render(<App />);
    await act(async () => auth.listener!(null));
    const ownership = useAppStore.getState().authSessionVersion;
    expect(useAppStore.getState().userId).toBeNull();
    expect(screen.getByTestId('auth-loading-screen')).toBeInTheDocument();

    await act(async () => lookup.resolve(session('stale-token', OTHER_USER_ID)));
    expect(useAppStore.getState()).toMatchObject({
      userId: null,
      userEmail: null,
      isAuthenticated: false,
      authSessionVersion: ownership,
    });
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).not.toBeInTheDocument();
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(loadEvents).not.toHaveBeenCalled();
    expect(initializeApp).not.toHaveBeenCalled();
    expect(syncPendingMoods).not.toHaveBeenCalled();
  });

  it('preserves a newer sign-out when the initial lookup returns a user', async () => {
    const lookup = deferred<Session | null>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    const { requests, loadEvents } = controlHomeLoads();
    render(<App />);
    await act(async () => auth.listener!(session('listener-token')));
    await act(async () => auth.listener!(null));
    const ownership = useAppStore.getState().authSessionVersion;

    await act(async () => lookup.resolve(session('stale-token', OTHER_USER_ID)));
    expect(useAppStore.getState()).toMatchObject({
      userId: null,
      isAuthenticated: false,
      authSessionVersion: ownership,
      events: [],
    });
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).not.toBeInTheDocument();
    expect(loadEvents).toHaveBeenCalledTimes(1);
    await act(async () => requests[0].resolve(success));
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
  });

  // The session metadata is deliberately the OPPOSITE of what the profile says,
  // so a regression that reads the gate back off the session fails both cases
  // rather than passing one by luck.
  async function sameUserUpdate(
    metadata: Record<string, string>,
    profileResult: { status: 'chosen'; displayName: string } | { status: 'unset' }
  ) {
    const lookup = deferred<Session | null>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    const { requests, loadEvents } = controlHomeLoads();
    useAppStore.getState().setAuthUser(USER_ID, 'home@example.com');
    render(<App />);
    const ownership = useAppStore.getState().authSessionVersion;
    const updated = session('updated-token');
    updated.user.email = 'updated@example.com';
    updated.user.user_metadata = metadata;
    profile.lookupOwnDisplayName.mockResolvedValue(profileResult);

    await act(async () => {
      // Even a notification delivered after resolution but before the awaited
      // continuation runs must take ownership synchronously.
      lookup.resolve(session('stale-token'));
      auth.listener!(updated);
    });
    expect(useAppStore.getState()).toMatchObject({
      userId: USER_ID,
      userEmail: 'updated@example.com',
      authSessionVersion: ownership,
    });
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(loadEvents).toHaveBeenCalledTimes(1);
    return { requests };
  }

  it('preserves same-user updates and display-name handling (has name: true)', async () => {
    const { requests } = await sameUserUpdate({}, { status: 'chosen', displayName: 'Updated Name' });
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Set your display name' })).not.toBeInTheDocument();
    await act(async () => requests[0].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();
  });

  it('preserves same-user updates and display-name handling (has name: false)', async () => {
    const { requests } = await sameUserUpdate({ display_name: 'Metadata Name' }, { status: 'unset' });
    expect(screen.getByRole('button', { name: 'Set your display name' })).toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).not.toBeInTheDocument();
    await act(async () => requests[0].resolve(success));
    expect(screen.getByRole('button', { name: 'Set your display name' })).toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).not.toBeInTheDocument();
    expect(screen.queryByTestId('events-empty-placeholder')).not.toBeInTheDocument();
  });

  async function rejectedLookup(beforeRejection: () => Promise<void>) {
    const lookup = deferred<Session | null>();
    const error = new Error('Initial lookup failed');
    const reportError = vi.spyOn(console, 'error').mockImplementation(() => {});
    auth.getSession.mockReturnValueOnce(lookup.promise);
    controlHomeLoads();
    render(<App />);
    await beforeRejection();
    const ownership = useAppStore.getState().authSessionVersion;

    await act(async () => lookup.reject(error));
    expect(reportError).toHaveBeenCalledWith('[App] Auth check failed:', error);
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    return { ownership };
  }

  it('finishes a rejected lookup while preserving listener state (notified: true)', async () => {
    const { ownership } = await rejectedLookup(async () => {
      await act(async () => auth.listener!(session('listener-token')));
    });
    expect(useAppStore.getState()).toMatchObject({ userId: USER_ID, authSessionVersion: ownership });
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
  });

  it('finishes a rejected lookup while preserving listener state (notified: false)', async () => {
    const { ownership } = await rejectedLookup(async () => {});
    expect(useAppStore.getState()).toMatchObject({ userId: null, authSessionVersion: ownership });
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
  });

  it.each(['null', 'different-user', 'rejection'] as const)('ignores a cleaned-up effect when its lookup settles with %s', async (outcome) => {
    const lookup = deferred<Session | null>();
    auth.getSession.mockReturnValueOnce(lookup.promise);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { requests, loadEvents } = controlHomeLoads();
    const previousApp = render(<App />);
    const oldListener = auth.listener!;
    previousApp.unmount();
    expect(auth.listener).toBeNull();

    await renderHome();
    const ownership = useAppStore.getState().authSessionVersion;
    await act(async () => {
      oldListener(null);
      if (outcome === 'rejection') {
        lookup.reject(new Error('Old lookup failed'));
      } else {
        lookup.resolve(outcome === 'null' ? null : session('stale-token', OTHER_USER_ID));
      }
    });
    expect(useAppStore.getState()).toMatchObject({
      userId: USER_ID,
      isAuthenticated: true,
      authSessionVersion: ownership,
    });
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(loadEvents).toHaveBeenCalledTimes(1);
    await act(async () => requests[0].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();
  });
});

describe('App data loader', () => {
  it('shows the kit heart, not an emoji, while app data loads after auth resolves', async () => {
    controlHomeLoads();
    // `initializeApp` is a stub here, so nothing clears the flag once auth settles.
    useAppStore.setState({ isLoading: true });
    render(<App />);
    await act(async () => {});
    expect(useAppStore.getState()).toMatchObject({ userId: USER_ID, isAuthenticated: true });
    expect(screen.queryByTestId('auth-loading-screen')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).not.toBeInTheDocument();

    // Same kit mark as the auth loader: a kit-accent lucide icon, not an emoji.
    const loader = screen.getByTestId('app-data-loading-screen');
    expect(within(loader).getByTestId('app-data-loading-icon')).toHaveClass('text-accent');
    expect(loader.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe('Home event-load session ownership', () => {
  it.each([
    ['success', success],
    ['failure', failure],
  ] as const)('ignores prior-session %s and re-arms after same-account reauthentication', async (_name, outcome) => {
    const { requests, loadEvents } = controlHomeLoads();
    await renderHome();
    expect(loadEvents).toHaveBeenCalledTimes(1);
    expectUnsettled();

    await act(async () => reauthenticate());
    expect(loadEvents).toHaveBeenCalledTimes(2);
    expectUnsettled();

    await act(async () => requests[0].resolve(outcome));
    expectUnsettled();

    await act(async () => requests[1].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toHaveTextContent('No upcoming events yet.');
    expectKitPlaceholder('events-empty-placeholder');
    expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();
  });

  it.each([
    ['success', success],
    ['failure', failure],
  ] as const)('ignores queued %s after reauthentication and before effect cleanup', async (_name, outcome) => {
    const { requests, loadEvents } = controlHomeLoads();
    await renderHome();

    await act(async () => {
      // Fulfil the original promise first: App's .then is already queued.
      // Auth changes synchronously before that continuation can run, while
      // React has not rendered the auth transition or cleaned up the effect.
      requests[0].resolve(outcome);
      reauthenticate();
      await requests[0].promise;
      // The callback itself saw only the old load; the effect had not been
      // replaced when it received its result, even if React has flushed now.
      expect(requests[0].deliveredAtLoadCount).toBe(1);
    });

    expect(loadEvents).toHaveBeenCalledTimes(2);
    expectUnsettled();
    await act(async () => requests[1].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();
  });

  it('shows only current-session events with the real event slice after an old response arrives', async () => {
    const oldResponse = deferred<CoupleEvent[]>();
    const currentResponse = deferred<CoupleEvent[]>();
    vi.mocked(eventsService.getEvents)
      .mockReturnValueOnce(oldResponse.promise)
      .mockReturnValueOnce(currentResponse.promise);
    await renderHome();
    expect(eventsService.getEvents).toHaveBeenCalledTimes(1);

    await act(async () => reauthenticate());
    expect(eventsService.getEvents).toHaveBeenCalledTimes(2);
    await act(async () => oldResponse.resolve([event('Previous trip')]));
    expect(screen.queryByRole('heading', { name: 'Previous trip' })).not.toBeInTheDocument();
    expectUnsettled();
    expect(useAppStore.getState().eventsIsLoading).toBe(true);

    await act(async () => currentResponse.resolve([event('Current trip')]));
    expect(screen.getByRole('heading', { name: 'Current trip' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Previous trip' })).not.toBeInTheDocument();
    expectUnsettled();
    expect(useAppStore.getState().eventsIsLoading).toBe(false);
  });

  it('shows a current-session failure and recovers on reconnect', async () => {
    const { requests, loadEvents } = controlHomeLoads();
    await renderHome();
    await act(async () => reauthenticate());
    await act(async () => requests[1].resolve({ status: 'failure', error: 'Current request failed' }));
    expect(screen.getByTestId('events-load-error')).toHaveTextContent('Unable to load events');
    expectKitPlaceholder('events-load-error');
    expect(screen.queryByTestId('events-empty-placeholder')).not.toBeInTheDocument();

    await act(async () => requests[0].resolve(success));
    expect(screen.getByTestId('events-load-error')).toBeInTheDocument();

    await act(async () => {
      useAppStore.setState((state) => ({ syncStatus: { ...state.syncStatus, isOnline: false } }));
    });
    await act(async () => {
      useAppStore.setState((state) => ({ syncStatus: { ...state.syncStatus, isOnline: true } }));
    });
    // One load per run of Home's load effect: mount, the reauthentication, then
    // going offline and coming back online (isOnline is one of its deps).
    const LOADS_AFTER_RECONNECT = 4;
    expect(loadEvents).toHaveBeenCalledTimes(LOADS_AFTER_RECONNECT);
    // The reconnect's load is the last one issued.
    await act(async () => requests[LOADS_AFTER_RECONNECT - 1].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();
  });

  it('keeps the active load and settled state across token refresh and profile name updates', async () => {
    const { requests, loadEvents } = controlHomeLoads();
    await renderHome();
    const ownership = useAppStore.getState().authSessionVersion;

    await act(async () => auth.listener!(session('refreshed-token')));
    expect(useAppStore.getState().authSessionVersion).toBe(ownership);
    expect(loadEvents).toHaveBeenCalledTimes(1);
    expectUnsettled();

    await act(async () => requests[0].resolve(success));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();

    // Every refresh re-reads the profile, and a name that changed since must not
    // disturb a settled Home.
    profile.lookupOwnDisplayName.mockResolvedValue({ status: 'chosen', displayName: 'Updated Name' });
    await act(async () => auth.listener!(session('refreshed-token')));
    expect(useAppStore.getState().authSessionVersion).toBe(ownership);
    expect(loadEvents).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();
  });

  it('discards a profile read raised under the previous account', async () => {
    const staleRead = deferred<OwnDisplayNameResult>();
    controlHomeLoads();
    await renderHome();

    // A signs in and its profile read stays in flight.
    profile.lookupOwnDisplayName.mockReturnValueOnce(staleRead.promise);
    await act(async () => auth.listener!(session()));

    // B signs in over the live session before A's read answers.
    profile.lookupOwnDisplayName.mockResolvedValue({ status: 'chosen', displayName: 'B' });
    await act(async () => auth.listener!(session('b-token', OTHER_USER_ID)));
    expect(useAppStore.getState().userId).toBe(OTHER_USER_ID);

    // A's answer must not decide anything about B.
    await act(async () => staleRead.resolve({ status: 'unset' }));
    expect(screen.queryByRole('button', { name: 'Set your display name' })).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
  });

  it('discards a profile read raised before the same account signed back in', async () => {
    const staleRead = deferred<OwnDisplayNameResult>();
    controlHomeLoads();
    await renderHome();

    profile.lookupOwnDisplayName.mockReturnValueOnce(staleRead.promise);
    await act(async () => auth.listener!(session()));
    const firstLifetime = useAppStore.getState().authSessionVersion;

    // Sign out and back in as the SAME account: userId is identical either side,
    // so only authSessionVersion separates the two lifetimes.
    await act(async () => {
      auth.listener!(null);
      auth.listener!(session('second-token'));
    });
    expect(useAppStore.getState().userId).toBe(USER_ID);
    expect(useAppStore.getState().authSessionVersion).not.toBe(firstLifetime);

    await act(async () => staleRead.resolve({ status: 'unset' }));
    expect(screen.queryByRole('button', { name: 'Set your display name' })).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
  });

  it('does not re-open setup when a read raised before the name was saved lands after', async () => {
    const firstRead = deferred<OwnDisplayNameResult>();
    const user = userEvent.setup();
    controlHomeLoads();
    render(<App />);

    profile.lookupOwnDisplayName.mockReturnValueOnce(firstRead.promise);
    await act(async () => auth.listener!(session()));
    await act(async () => firstRead.resolve({ status: 'unset' }));
    expect(screen.getByRole('button', { name: 'Set your display name' })).toBeInTheDocument();

    // A token refresh while the modal is open raises a second read, which is
    // still in flight when the user submits their name. Auth never changes here,
    // so the identity guard cannot be what discards it.
    const staleRead = deferred<OwnDisplayNameResult>();
    profile.lookupOwnDisplayName.mockReturnValueOnce(staleRead.promise);
    const ownership = useAppStore.getState().authSessionVersion;
    await act(async () => auth.listener!(session('refreshed-token')));

    await user.click(screen.getByRole('button', { name: 'Set your display name' }));
    expect(
      screen.queryByRole('button', { name: 'Set your display name' })
    ).not.toBeInTheDocument();

    await act(async () => staleRead.resolve({ status: 'unset' }));
    expect(useAppStore.getState().authSessionVersion).toBe(ownership);
    expect(
      screen.queryByRole('button', { name: 'Set your display name' })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
  });

  it('leaves the gate alone when the profile read fails', async () => {
    const reportError = vi.spyOn(console, 'error').mockImplementation(() => {});
    profile.lookupOwnDisplayName.mockResolvedValue({ status: 'error', reason: 'Service unavailable' });
    controlHomeLoads();
    render(<App />);

    await act(async () => auth.listener!(session()));
    // Fail open on display: a 5xx is not evidence that the user has no name.
    expect(screen.queryByRole('button', { name: 'Set your display name' })).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(reportError).toHaveBeenCalledWith(
      '[App] Could not read the profile display name:',
      'Service unavailable'
    );
  });
});

describe('Home with a saved events copy known to be empty', () => {
  it('shows the empty line while the first load is pending, and nothing when the copy is not empty', async () => {
    controlHomeLoads();
    await renderHome();
    expectUnsettled();

    await act(async () => useAppStore.setState({ eventsSavedEmpty: true }));
    expect(screen.getByTestId('events-empty-placeholder')).toHaveTextContent('No upcoming events yet.');
    expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();

    await act(async () => useAppStore.setState({ eventsSavedEmpty: false }));
    expectUnsettled();
  });

  it('keeps the line, with no error line, when the load fails', async () => {
    const { requests } = controlHomeLoads();
    await renderHome();
    await act(async () => useAppStore.setState({ eventsSavedEmpty: true }));
    expect(screen.getByTestId('events-empty-placeholder')).toBeInTheDocument();

    await act(async () => requests[0].resolve(failure));

    // The failure reached App: the request was delivered to it.
    expect(requests[0].deliveredAtLoadCount).not.toBeNull();
    expect(screen.getByTestId('events-empty-placeholder')).toHaveTextContent('No upcoming events yet.');
    expectKitPlaceholder('events-empty-placeholder');
    expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();
  });
});

describe('Home lists anniversaries in Upcoming with the events', () => {
  it('shows an anniversary in Upcoming instead of the empty placeholder, and not below the daily message', async () => {
    const { requests } = controlHomeLoads();
    useAppStore.setState({
      settings: {
        relationship: {
          anniversaries: [{ id: 1, date: '2024-10-05', label: '2 year Anniversary', serverId: 'srv-1', userId: 'partner' }],
        },
      },
    } as Partial<ReturnType<typeof useAppStore.getState>>);
    await renderHome();
    await act(async () => requests[0].resolve(success));

    const card = screen.getByTestId('anniversary-countdown-1');
    expect(card).toHaveTextContent('2 year Anniversary');
    expect(screen.queryByTestId('events-empty-placeholder')).not.toBeInTheDocument();
    // It sits in the Upcoming grid, before the daily message, not after it.
    expect(screen.getByRole('heading', { name: 'Upcoming' }).compareDocumentPosition(card) &
      Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('countdown-timer')).not.toBeInTheDocument();
  });
});

describe('Home re-reads anniversaries as it does events', () => {
  it('asks on arrival, on every return to Home and on a connectivity change', async () => {
    controlHomeLoads();
    const loadAnniversariesFromServer = vi.fn(async () => true);
    useAppStore.setState({ loadAnniversariesFromServer });
    await renderHome();
    const arrived = loadAnniversariesFromServer.mock.calls.length;
    expect(arrived).toBeGreaterThan(0);

    await act(async () => useAppStore.getState().setView('settings'));
    await act(async () => useAppStore.getState().setView('home'));
    expect(loadAnniversariesFromServer.mock.calls.length).toBeGreaterThan(arrived);

    const returned = loadAnniversariesFromServer.mock.calls.length;
    await act(async () =>
      useAppStore.setState({ syncStatus: { ...useAppStore.getState().syncStatus, isOnline: false } })
    );
    expect(loadAnniversariesFromServer.mock.calls.length).toBeGreaterThan(returned);
  });
});

describe("Home's Upcoming area around a failed read", () => {
  /**
   * The real `loadEvents`, each call's promise kept. App attaches its `.then`
   * as it calls, so a test that awaits `loads[n]` afterwards resumes only once
   * App has taken that load's result.
   */
  function trackHomeLoads() {
    const loadEvents = useAppStore.getState().loadEvents;
    const loads: Promise<EventLoadResult>[] = [];
    useAppStore.setState({
      loadEvents: () => {
        const load = loadEvents();
        loads.push(load);
        return load;
      },
    });
    return loads;
  }

  it('keeps a card on screen, with no error or empty line, when the next read fails', async () => {
    const reportError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const refused = new Error('Refresh refused');
    vi.mocked(eventsService.getEvents)
      .mockResolvedValueOnce([event('Beach trip')])
      .mockRejectedValueOnce(refused);
    const loads = trackHomeLoads();
    await renderHome();
    await act(async () => {
      await loads[0];
    });
    const cardHeading = () =>
      within(screen.getByTestId('event-countdown-beach-trip')).getByRole('heading', { level: 3 });
    expect(cardHeading()).toHaveTextContent('Beach trip');

    // Leaving Home and coming back runs the load again; this one fails.
    await act(async () => useAppStore.getState().setView('settings'));
    expect(screen.queryByTestId('home-view')).not.toBeInTheDocument();
    await act(async () => useAppStore.getState().setView('home'));
    expect(loads).toHaveLength(2);
    await act(async () => {
      await loads[1];
    });

    // The failed refresh has settled, in the store and in App.
    expect(await loads[1]).toEqual({ status: 'failure', error: 'Refresh refused' });
    expect(eventsService.getEvents).toHaveBeenCalledTimes(2);
    expect(useAppStore.getState().eventsError).toBe('Refresh refused');
    expect(reportError).toHaveBeenCalledWith('[EventsSlice] Error loading events:', refused);

    expect(cardHeading()).toHaveTextContent('Beach trip');
    expect(screen.queryByTestId('events-load-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('events-empty-placeholder')).not.toBeInTheDocument();
  });

  it('reads the whole error sentence when the first read fails with nothing to show', async () => {
    const SENTENCE = 'Unable to load events — check your connection, then come back to Home.';
    const { requests } = controlHomeLoads();
    await renderHome();

    await act(async () => requests[0].resolve(failure));

    expect(screen.getByTestId('events-load-error-message').textContent).toBe(SENTENCE);
    expect(screen.getByTestId('events-load-error').textContent).toBe(SENTENCE);
  });
});
