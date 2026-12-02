/**
 * Story 16.3 (R3): a sign-in from the login screen keeps that screen up, its
 * button reading "Signing in...", until the streak, own-profile and partner
 * reads have answered or failed, or 1.5 s have passed; then the app opens.
 *
 * Real LoginScreen (the button text is what is asserted); the mock set is the
 * one `App.callbackNotice.test.tsx` uses. `waitForFirstScreen` itself is covered
 * apart from App by `tests/unit/stores/firstScreenReady.test.ts`.
 */
import type { Session } from '@supabase/supabase-js';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import type { AuthCallbackOutcome } from '../../src/api/supabaseClient';
import { useAppStore } from '../../src/stores/useAppStore';
import { FIRST_SCREEN_ANSWERED } from './stores/firstScreenFixture';
import { createAuthBootstrapSession } from '../support/factories/auth-bootstrap-notification-order';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getAuthCallbackOutcome: vi.fn(),
  listener: null as ((session: Session | null) => void) | null,
}));

const profile = vi.hoisted(() => ({ lookupOwnDisplayName: vi.fn() }));

vi.mock('../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupOwnDisplayName: profile.lookupOwnDisplayName,
  getAuthCallbackOutcome: auth.getAuthCallbackOutcome,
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
// The real LoginScreen reaches these when a sign-in attempt starts. Nothing
// here starts one, but the module imports the mocked client above, so the stub
// is only to keep the component's dependency honest.
vi.mock('../../src/api/auth/actionService', () => ({
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
}));
// Signing in starts App's unawaited refreshLocalCopies(), whose refreshers
// run against the mocked client through fake-indexeddb and log their failures
// after the last test, while the worker is closing. The notice never depends
// on them; App.localCopyRefresh.test.tsx covers that wiring.
vi.mock('../../src/services/localCopy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/localCopy')>()),
  refreshLocalCopies: vi.fn(async () => {}),
}));
vi.mock('../../src/services/eventsService', () => {
  const eventsService = {
    getEvents: vi.fn(async () => []),
    getEventsPage: async () => ({
      events: [],
      pagination: {
        todayISO: '2026-09-12',
        upcoming: { cursor: null, hasMore: false },
        past: { cursor: null, hasMore: false },
      },
    }),
  };
  return { eventsService };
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
vi.mock('../../src/components/DisplayNameSetup', () => ({
  DisplayNameSetup: () => null,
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

const USER_ID = 'sign-in-wait-user';

function session(): Session {
  return createAuthBootstrapSession({
    userId: USER_ID,
    accessToken: 'sign-in-wait-token',
    refreshToken: 'refresh-token',
    email: 'wait@example.com',
    displayName: null,
  });
}

const initialState = useAppStore.getInitialState();


const NOW = new Date('2026-09-15T16:00:00.000Z');

beforeEach(() => {
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('lastWelcomeView', String(NOW.getTime()));
  window.history.replaceState({}, '', '/');
  auth.getSession.mockResolvedValue(null);
  auth.getAuthCallbackOutcome.mockResolvedValue(null);
  profile.lookupOwnDisplayName.mockResolvedValue({ status: 'chosen', displayName: 'Wait User' });
  useAppStore.setState(
    {
      ...initialState,
      isLoading: false,
      initializeApp: vi.fn(async () => {}),
      syncPendingMoods: vi.fn(async () => ({ synced: 0, failed: 0, skipped: false })),
      updateSyncStatus: vi.fn(async () => {}),
      loadEvents: vi.fn(async () => ({ status: 'success' as const })),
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

async function renderSignedOut() {
  render(<App />);
  await act(async () => {});
  expect(screen.getByTestId('login-screen')).toBeInTheDocument();
}

/**
 * Fakes the timeout (the 1.5 s cap) and keeps the pinned date: installing fake
 * timers replaces the `vi.setSystemTime` clock, and a real date would show the
 * welcome splash over the app.
 */
function installFakeTimeout() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(NOW);
}

function expectSigningIn() {
  expect(screen.getByTestId('login-screen')).toBeInTheDocument();
  expect(screen.queryByTestId('app-container')).toBeNull();
  expect(screen.getByTestId('submit-button')).toHaveTextContent('Signing in...');
  expect(screen.getByTestId('submit-button-spinner')).toBeInTheDocument();
}

describe('App sign-in wait (story 16.3)', () => {
  it('keeps the login screen on "Signing in..." until the three reads settle, then opens the app', async () => {
    await renderSignedOut();
    expect(screen.getByTestId('submit-button')).toHaveTextContent('Sign in');

    await act(async () => auth.listener!(session()));
    // The store user is set at once, which is what starts the refreshers...
    expect(useAppStore.getState().userId).toBe(USER_ID);
    // ...but the app is not shown yet.
    expectSigningIn();

    // One read answering is not enough.
    await act(async () => useAppStore.setState({ coupleStreakError: 'failed' }));
    expectSigningIn();
    await act(async () => useAppStore.setState({ ownProfileLoadFailed: true }));
    expectSigningIn();

    await act(async () => useAppStore.setState({ partnerLoadError: true }));
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(screen.queryByTestId('login-screen')).toBeNull();
  });

  it('starts initializeApp only after the store holds the signed-in user', async () => {
    // `initializeApp` reads `userId` when it is called: with a null user it skips
    // the saved-data reads and takes the "auth moved on" branch.
    const userIdAtCall: Array<string | null> = [];
    useAppStore.setState({
      initializeApp: vi.fn(async () => {
        userIdAtCall.push(useAppStore.getState().userId);
      }),
    });
    await renderSignedOut();

    await act(async () => auth.listener!(session()));

    expect(userIdAtCall[0]).toBe(USER_ID);
  });

  it('opens the app after 1.5 s when a read never answers', async () => {
    installFakeTimeout();
    await renderSignedOut();

    await act(async () => auth.listener!(session()));
    expectSigningIn();

    await act(async () => vi.advanceTimersByTime(1499));
    expectSigningIn();

    await act(async () => vi.advanceTimersByTime(1));
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
  });

  it('shows the login screen on "Sign in" when a sign-out arrives during the wait, and opens nothing at its end', async () => {
    installFakeTimeout();
    await renderSignedOut();

    await act(async () => auth.listener!(session()));
    expectSigningIn();

    await act(async () => auth.listener!(null));
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(screen.getByTestId('submit-button')).toHaveTextContent('Sign in');

    // The wait's end (the cap, or the reads settling) shows nothing.
    await act(async () => useAppStore.setState(FIRST_SCREEN_ANSWERED));
    await act(async () => vi.advanceTimersByTime(2000));
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).toBeNull();
    expect(screen.getByTestId('submit-button')).toHaveTextContent('Sign in');
  });

  it('opens the app at once for a notification on the auth-loading screen (a boot)', async () => {
    // `checkAuth` holds the auth-loading screen until the outcome resolves.
    let resolveOutcome!: (value: AuthCallbackOutcome) => void;
    auth.getAuthCallbackOutcome.mockReturnValue(
      new Promise<AuthCallbackOutcome>((resolve) => {
        resolveOutcome = resolve;
      })
    );

    render(<App />);
    await act(async () => {});
    expect(screen.getByTestId('auth-loading-screen')).toBeInTheDocument();

    // No wait: nothing has answered, and the cap has not passed.
    await act(async () => auth.listener!(session()));
    await act(async () => resolveOutcome(null));
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(screen.queryByTestId('login-screen')).toBeNull();
  });
});
