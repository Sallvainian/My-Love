/**
 * App wiring for push registration: `startPushRegistration()` runs on every
 * signed-in start and again on an in-place account switch (a new
 * authSessionVersion), and never while signed out.
 *
 * Harness copied from App.localCopyRefresh.test.tsx; the push service is
 * mocked so the calls themselves are what is asserted.
 */
import type { Session } from '@supabase/supabase-js';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { eventsService } from '../../src/services/eventsService';
import type { ViewType } from '../../src/stores/slices/navigationSlice';
import { useAppStore } from '../../src/stores/useAppStore';
import { createAuthBootstrapSession } from '../support/factories/auth-bootstrap-notification-order';

const push = vi.hoisted(() => ({
  startPushRegistration: vi.fn(async () => 'registering' as const),
  stopRenewal: vi.fn(),
  startPushRenewalOnForeground: vi.fn((): (() => void) => push.stopRenewal),
  setLoveNotesOnScreen: vi.fn(async (_on: boolean) => {}),
  tapHandler: null as ((view: ViewType) => void) | null,
  onPushTap: vi.fn((handler: (view: ViewType) => void) => {
    push.tapHandler = handler;
    return () => {
      if (push.tapHandler === handler) push.tapHandler = null;
    };
  }),
}));
vi.mock('../../src/services/pushNotifications', () => ({
  startPushRegistration: push.startPushRegistration,
  startPushRenewalOnForeground: push.startPushRenewalOnForeground,
  onPushTap: push.onPushTap,
  setLoveNotesOnScreen: push.setLoveNotesOnScreen,
  // The bell re-reads on a push that arrives in front.
  onForegroundPush: vi.fn(() => () => {}),
  // An account switch empties Notification Center (DW-408).
  clearDeliveredNotifications: vi.fn(async () => {}),
}));

vi.mock('../../src/services/localCopy', () => ({
  refreshLocalCopies: vi.fn(async () => {}),
  refreshLocalCopy: vi.fn(async (_kind: string) => {}),
  registerLocalCopy: vi.fn(() => () => {}),
  readLocalCopy: vi.fn(async () => null),
  writeLocalCopy: vi.fn(async () => {}),
  deleteAccountCopies: vi.fn(async () => {}),
}));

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
vi.mock('../../src/services/eventsService', () => {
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
// The real splash needs more of the motion mock than this file provides; a stub
// makes "the splash is showing" deterministic.
vi.mock('../../src/components/WelcomeSplash/WelcomeSplash', () => ({
  WelcomeSplash: () => <p data-testid="welcome-splash">Welcome</p>,
}));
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

const USER_ID = 'local-copy-user';
const OTHER_USER_ID = 'other-local-copy-user';

function session(userId = USER_ID): Session {
  return createAuthBootstrapSession({ userId, accessToken: 'token', email: 'copy@example.com', displayName: null });
}

const initialState = useAppStore.getInitialState();

// Pinned (noon EDT), so the welcome splash's "seen it recently" stamp below is
// measured against a fixed clock rather than the live one. Only `Date` is
// faked, so RTL's `waitFor` keeps its real timers.
const NOW = new Date('2026-09-15T16:00:00.000Z');

beforeEach(() => {
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('lastWelcomeView', String(NOW.getTime()));
  window.history.replaceState({}, '', '/');
  push.tapHandler = null;
  auth.getSession.mockResolvedValue(session());
  profile.lookupOwnDisplayName.mockResolvedValue({ status: 'chosen', displayName: 'Copy User' });
  vi.mocked(eventsService.getEvents).mockResolvedValue([]);
  useAppStore.setState(
    {
      ...initialState,
      isLoading: false,
      initializeApp: vi.fn(async () => {}),
      syncPendingMoods: vi.fn(async () => ({ synced: 0, failed: 0, skipped: false })),
      updateSyncStatus: vi.fn(async () => {}),
      drainQueuedNotes: vi.fn(async () => {}),
      drainQueuedPicks: vi.fn(async () => {}),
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

async function renderApp() {
  render(<App />);
  await act(async () => {});
}

describe('App registers for push', () => {
  it('once on signed-in start', async () => {
    await renderApp();

    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(push.startPushRegistration).toHaveBeenCalledTimes(1);
  });

  it('again after an in-place account switch changes authSessionVersion', async () => {
    await renderApp();
    const before = useAppStore.getState().authSessionVersion;

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(useAppStore.getState().authSessionVersion).not.toBe(before);
    expect(push.startPushRegistration).toHaveBeenCalledTimes(2);
  });

  it('not at all while signed out', async () => {
    auth.getSession.mockResolvedValue(null);
    await renderApp();

    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(push.startPushRegistration).not.toHaveBeenCalled();
  });
});

describe('App renews the push registration on foreground returns', () => {
  it('while signed in, restarting on an account switch', async () => {
    await renderApp();
    expect(push.startPushRenewalOnForeground).toHaveBeenCalledTimes(1);

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(push.stopRenewal).toHaveBeenCalledTimes(1);
    expect(push.startPushRenewalOnForeground).toHaveBeenCalledTimes(2);
  });

  it('not while signed out', async () => {
    auth.getSession.mockResolvedValue(null);
    await renderApp();

    expect(push.startPushRenewalOnForeground).not.toHaveBeenCalled();
  });
});

describe('App opens the view a tapped push is about', () => {
  it('sets currentView, and the URL with it, when a tap is reported', async () => {
    await renderApp();
    expect(useAppStore.getState().currentView).toBe('home');
    expect(push.tapHandler).not.toBeNull();

    await act(async () => push.tapHandler!('notes'));

    expect(useAppStore.getState().currentView).toBe('notes');
    expect(window.location.pathname).toBe('/notes');
  });

  it('dismisses the welcome splash a cold start would show, without stamping it as seen', async () => {
    const stale = String(NOW.getTime() - 61 * 60 * 1000);
    localStorage.setItem('lastWelcomeView', stale);
    render(<App />);
    await act(async () => {});
    expect(await screen.findByTestId('welcome-splash')).toBeInTheDocument();
    expect(screen.queryByTestId('app-container')).not.toBeInTheDocument();
    expect(push.tapHandler).not.toBeNull();

    await act(async () => push.tapHandler!('notes'));

    expect(screen.queryByTestId('welcome-splash')).not.toBeInTheDocument();
    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(useAppStore.getState().currentView).toBe('notes');
    expect(localStorage.getItem('lastWelcomeView')).toBe(stale);
  });

  it('stops listening when App unmounts', async () => {
    await renderApp();
    expect(push.tapHandler).not.toBeNull();

    cleanup();

    expect(push.tapHandler).toBeNull();
  });
});

describe('App tells the shell when Love Notes is on screen', () => {
  it('says off on start, on when Love Notes opens, and off again when it closes', async () => {
    await renderApp();
    expect(push.setLoveNotesOnScreen).toHaveBeenLastCalledWith(false);

    await act(async () => push.tapHandler!('notes'));
    expect(push.setLoveNotesOnScreen).toHaveBeenLastCalledWith(true);

    await act(async () => useAppStore.getState().setView('home'));
    expect(push.setLoveNotesOnScreen).toHaveBeenLastCalledWith(false);
  });
});
