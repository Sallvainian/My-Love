/**
 * App wiring for the shared per-account local copies: `refreshLocalCopies()`
 * runs on every signed-in start (including an in-place account switch) and on
 * the window `online` event, but only while someone is signed in.
 *
 * Harness copied from App.eventsSession.test.tsx; services/localCopy is mocked
 * so the calls themselves are what is asserted.
 */
import type { Session } from '@supabase/supabase-js';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { eventsService } from '../../src/services/eventsService';
import { useAppStore } from '../../src/stores/useAppStore';
import { createAuthBootstrapSession } from '../support/factories/auth-bootstrap-notification-order';

const localCopy = vi.hoisted(() => ({
  refreshLocalCopies: vi.fn(async () => {}),
  refreshLocalCopy: vi.fn(async (_kind: string) => {}),
}));
vi.mock('../../src/services/localCopy', () => ({
  refreshLocalCopies: localCopy.refreshLocalCopies,
  refreshLocalCopy: localCopy.refreshLocalCopy,
  registerLocalCopy: vi.fn(() => () => {}),
  readLocalCopy: vi.fn(async () => null),
  // The bell's 30 second re-read (story 12.2) reads its kept visits through this.
  readLocalCopyStatus: vi.fn(async () => ({ status: 'absent' as const })),
  writeLocalCopy: vi.fn(async () => {}),
  deleteAccountCopies: vi.fn(async () => {}),
}));

const dateReminders = vi.hoisted(() => ({
  scheduleDateRemindersAtLaunch: vi.fn(
    async (_owner: { userId: string; authSessionVersion: number }, _refreshed?: Promise<unknown>) => {}
  ),
  replanDateReminders: vi.fn(async (_owner?: { userId: string; authSessionVersion: number }) => {}),
  stopTriggers: vi.fn(),
  startDateReminderTriggers: vi.fn(),
  listenForReminderTaps: vi.fn(async () => {}),
}));
dateReminders.startDateReminderTriggers.mockImplementation(() => dateReminders.stopTriggers);
vi.mock('../../src/services/dateRemindersAtLaunch', () => ({
  scheduleDateRemindersAtLaunch: dateReminders.scheduleDateRemindersAtLaunch,
  replanDateReminders: dateReminders.replanDateReminders,
  startDateReminderTriggers: dateReminders.startDateReminderTriggers,
}));
vi.mock('../../src/services/dateReminders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/dateReminders')>()),
  listenForReminderTaps: dateReminders.listenForReminderTaps,
}));

const push = vi.hoisted(() => ({
  startPushRegistration: vi.fn(async (): Promise<'unavailable' | 'denied' | 'registering'> => 'unavailable'),
}));
vi.mock('../../src/services/pushNotifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/pushNotifications')>()),
  startPushRegistration: push.startPushRegistration,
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
  supabase: {
    from: vi.fn(),
    auth: {},
    channel: vi.fn(),
    removeChannel: vi.fn(),
    // The bell's 30 second re-read (story 12.2) asks for its lines.
    rpc: vi.fn(async () => ({ data: [], error: null })),
  },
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
  dateReminders.startDateReminderTriggers.mockImplementation(() => dateReminders.stopTriggers);
  push.startPushRegistration.mockResolvedValue('unavailable');
  localStorage.clear();
  localStorage.setItem('lastWelcomeView', String(NOW.getTime()));
  window.history.replaceState({}, '', '/');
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

describe('App refreshes the local copies', () => {
  it('on signed-in start', async () => {
    await renderApp();

    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(1);
  });

  it('again on an in-place account switch', async () => {
    await renderApp();
    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(1);

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(useAppStore.getState().userId).toBe(OTHER_USER_ID);
    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(2);
  });

  it('on the window online event while signed in', async () => {
    await renderApp();
    localCopy.refreshLocalCopies.mockClear();

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(1);
  });

  it('not at all while signed out, including on the online event', async () => {
    auth.getSession.mockResolvedValue(null);
    await renderApp();
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(localCopy.refreshLocalCopies).not.toHaveBeenCalled();
  });
});

describe('App plans the date reminders at launch without waiting for the local copies', () => {
  /** Makes the next `refreshLocalCopies()` wait until `settle` is called; `promise` is what it returned. */
  function holdNextRefresh() {
    let settle: () => void = () => {};
    const promise = new Promise<void>((resolve) => {
      settle = resolve;
    });
    localCopy.refreshLocalCopies.mockImplementationOnce(() => promise);
    return { settle: () => settle(), promise };
  }

  it("at once, with the start's identity and the pending refresh", async () => {
    const held = holdNextRefresh();

    await renderApp();

    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(1);
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(1);
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledWith(
      { userId: USER_ID, authSessionVersion: useAppStore.getState().authSessionVersion },
      held.promise
    );

    // Settling the refresh does not start another launch step: the one call waits on it.
    await act(async () => held.settle());
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(1);
  });

  it('again, with the new identity, on an in-place account switch', async () => {
    await renderApp();
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(1);

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(2);
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenLastCalledWith(
      { userId: OTHER_USER_ID, authSessionVersion: useAppStore.getState().authSessionVersion },
      expect.any(Promise)
    );
  });

  it("gives each start its own identity and its own refresh when the first refresh is still pending", async () => {
    const held = holdNextRefresh();
    await renderApp();
    const first = { userId: USER_ID, authSessionVersion: useAppStore.getState().authSessionVersion };

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(2);
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenNthCalledWith(1, first, held.promise);
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenNthCalledWith(
      2,
      { userId: OTHER_USER_ID, authSessionVersion: useAppStore.getState().authSessionVersion },
      expect.any(Promise)
    );
    expect(dateReminders.scheduleDateRemindersAtLaunch.mock.calls[1][1]).not.toBe(held.promise);
  });

  it('not on the window online event: only a signed-in start plans', async () => {
    await renderApp();
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(1);

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(2);
    expect(dateReminders.scheduleDateRemindersAtLaunch).toHaveBeenCalledTimes(1);
  });

  it('not at all while signed out', async () => {
    auth.getSession.mockResolvedValue(null);
    await renderApp();

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(dateReminders.scheduleDateRemindersAtLaunch).not.toHaveBeenCalled();
  });
});

describe('App wires the date reminders beyond the launch plan', () => {
  it('starts the foreground and date-write triggers once on mount, and stops them on unmount', async () => {
    const { unmount } = render(<App />);
    await act(async () => {});

    expect(dateReminders.startDateReminderTriggers).toHaveBeenCalledTimes(1);
    expect(dateReminders.stopTriggers).not.toHaveBeenCalled();

    unmount();

    expect(dateReminders.stopTriggers).toHaveBeenCalledTimes(1);
  });

  it('does not restart the triggers on an account switch', async () => {
    await renderApp();

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(dateReminders.startDateReminderTriggers).toHaveBeenCalledTimes(1);
  });

  it('listens for reminder taps once on mount', async () => {
    await renderApp();
    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(dateReminders.listenForReminderTaps).toHaveBeenCalledTimes(1);
  });

  it("re-plans with the start's identity when the push registration starts", async () => {
    push.startPushRegistration.mockResolvedValue('registering');

    await renderApp();

    expect(dateReminders.replanDateReminders).toHaveBeenCalledTimes(1);
    expect(dateReminders.replanDateReminders).toHaveBeenCalledWith({
      userId: USER_ID,
      authSessionVersion: useAppStore.getState().authSessionVersion,
    });
  });

  it('re-plans again, with the new identity, on an in-place account switch', async () => {
    push.startPushRegistration.mockResolvedValue('registering');
    await renderApp();

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(dateReminders.replanDateReminders).toHaveBeenCalledTimes(2);
    expect(dateReminders.replanDateReminders).toHaveBeenLastCalledWith({
      userId: OTHER_USER_ID,
      authSessionVersion: useAppStore.getState().authSessionVersion,
    });
  });

  it.each(['denied', 'unavailable'] as const)('does not re-plan when the push registration is %s', async (outcome) => {
    push.startPushRegistration.mockResolvedValue(outcome);

    await renderApp();

    expect(dateReminders.replanDateReminders).not.toHaveBeenCalled();
  });

  it('does not start a push registration or a re-plan while signed out', async () => {
    auth.getSession.mockResolvedValue(null);
    push.startPushRegistration.mockResolvedValue('registering');

    await renderApp();

    expect(push.startPushRegistration).not.toHaveBeenCalled();
    expect(dateReminders.replanDateReminders).not.toHaveBeenCalled();
  });
});

describe('App triggers the message-data refresh once the bundled rows are seeded', () => {
  const seeded = [
    { id: 1, text: 'Shared daily', category: 'reason' as const, isCustom: false, createdAt: new Date() },
  ];

  it('when seeding lands for a signed-in user, and not before', async () => {
    await renderApp();
    expect(localCopy.refreshLocalCopy).not.toHaveBeenCalled();

    await act(async () => useAppStore.setState({ messages: seeded }));

    expect(localCopy.refreshLocalCopy).toHaveBeenCalledTimes(1);
    expect(localCopy.refreshLocalCopy).toHaveBeenCalledWith('message-data');
  });

  it('not again on an account switch, which refreshLocalCopies already covers', async () => {
    await renderApp();
    await act(async () => useAppStore.setState({ messages: seeded }));
    localCopy.refreshLocalCopy.mockClear();

    await act(async () => auth.listener!(session(OTHER_USER_ID)));

    expect(localCopy.refreshLocalCopy).not.toHaveBeenCalled();
    expect(localCopy.refreshLocalCopies).toHaveBeenCalledTimes(2);
  });
});

describe('App refreshes the profile copy after the first-run name gate', () => {
  it('completing the display-name setup refreshes the profile copy', async () => {
    profile.lookupOwnDisplayName.mockResolvedValue({ status: 'unset' });
    const user = userEvent.setup();
    await renderApp();
    // The gate is resolved from the auth listener, as on a real sign-in.
    await act(async () => auth.listener!(session()));
    const gate = await screen.findByRole('button', { name: 'Set your display name' });
    localCopy.refreshLocalCopy.mockClear();

    await user.click(gate);

    expect(localCopy.refreshLocalCopy).toHaveBeenCalledWith('profile');
  });
});

describe('App drains the love-note send queue', () => {
  const drain = () => vi.mocked(useAppStore.getState().drainQueuedNotes);

  it('on signed-in start', async () => {
    await renderApp();

    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(drain()).toHaveBeenCalled();
  });

  it('on the window online event while signed in', async () => {
    await renderApp();
    drain().mockClear();

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(drain()).toHaveBeenCalledTimes(1);
  });

  it('on the 5-minute interval while signed in', async () => {
    // 'Date' too: faking timers without it would un-pin the clock.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      await renderApp();
      drain().mockClear();

      await act(async () => {
        vi.advanceTimersByTime(5 * 60 * 1000);
      });

      expect(drain()).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('not at all while signed out, including on the online event and the interval', async () => {
    // 'Date' too: faking timers without it would un-pin the clock.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      auth.getSession.mockResolvedValue(null);
      await renderApp();
      expect(screen.getByTestId('login-screen')).toBeInTheDocument();

      await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action
      await act(async () => {
        vi.advanceTimersByTime(5 * 60 * 1000);
      });

      expect(drain()).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('App drains the daily-question pick queue', () => {
  const drain = () => vi.mocked(useAppStore.getState().drainQueuedPicks);

  it('on signed-in start', async () => {
    await renderApp();

    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(drain()).toHaveBeenCalled();
  });

  it('on the window online event while signed in', async () => {
    await renderApp();
    drain().mockClear();

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(drain()).toHaveBeenCalledTimes(1);
  });

  it('not on a start while offline', async () => {
    useAppStore.setState({ syncStatus: { ...useAppStore.getState().syncStatus, isOnline: false } });

    await renderApp();

    expect(screen.getByTestId('app-container')).toBeInTheDocument();
    expect(drain()).not.toHaveBeenCalled();
  });

  it('not on the 5-minute interval', async () => {
    // 'Date' too: faking timers without it would un-pin the clock.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      await renderApp();
      drain().mockClear();

      await act(async () => {
        vi.advanceTimersByTime(5 * 60 * 1000);
      });

      expect(drain()).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('not at all while signed out, including on the online event', async () => {
    auth.getSession.mockResolvedValue(null);
    await renderApp();
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();

    await act(async () => window.dispatchEvent(new Event('online'))); // raw online: connectivity change, not a user action

    expect(drain()).not.toHaveBeenCalled();
  });
});
