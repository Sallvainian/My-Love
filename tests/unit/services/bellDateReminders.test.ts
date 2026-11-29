/**
 * The bell's date-reminder writer (src/services/bellDateReminders.ts, story
 * 12.2): which reminders it sends (the ones that fell due today on the device's
 * clock, planned from the saved copies by the same planner as the local
 * notifications), when it sends nothing (a copy missing, no partner, offline, a
 * session that changed), that the push switch is ignored, its single flight, and
 * its triggers (start, return to visible, `online`, the next local 9:00). Real
 * local copies in fake-indexeddb; the history service mocked. Vitest runs with
 * TZ=America/New_York, so the dates here are local.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const addDateReminderNotifications = vi.hoisted(() => vi.fn());
const fetchRemindersOff = vi.hoisted(() => vi.fn());

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../src/services/notificationHistoryService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/notificationHistoryService')>()),
  addDateReminderNotifications: (...args: unknown[]) => addDateReminderNotifications(...args),
}));

vi.mock('../../../src/services/countdownMarksService', () => ({
  countdownMarksService: { fetchRemindersOff: (...args: unknown[]) => fetchRemindersOff(...args) },
}));

import {
  bellDateReminderWorkSettled,
  dueDateReminders,
  msUntilNextReminderHour,
  sendDueDateReminders,
  startBellDateReminders,
} from '../../../src/services/bellDateReminders';
import { EVENTS_COPY_KIND } from '../../../src/stores/slices/eventsSlice';
import { PARTNER_COPY_KIND } from '../../../src/stores/slices/partnerSlice';
import { PUSH_PREFERENCES_COPY_KIND } from '../../../src/stores/slices/notificationsSlice';
import { REMINDERS_OFF_COPY_KIND } from '../../../src/stores/slices/datesSlice';
import { readLocalCopy } from '../../../src/services/localCopy';
import { ALL_PUSH_PREFERENCES_ON } from '../../../src/services/pushPreferencesService';
import { useAppStore } from '../../../src/stores/useAppStore';
import { deferred, setOnline } from '../stores/accountDataFixtures';
import {
  A,
  B,
  NOW,
  clearCopies,
  owner,
  savedEvent,
  seedCopies,
  state,
} from '../stores/dateRemindersAtLaunchFixture';

// NOW is Sun 1 Nov 2026, 10:00. The default copies hold one reminder due today
// at 9:00: the own birthday on 8 Nov ("In a week", with no own name).
const NINE = new Date(2026, 10, 1, 9, 0).toISOString();
const DEFAULT_DUE = [{ text: 'In a week: You turn 30', dueAt: NINE }];

const loadBellLines = vi.fn(() => Promise.resolve());

beforeEach(async () => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  addDateReminderNotifications.mockResolvedValue(1);
  fetchRemindersOff.mockResolvedValue([]);
  setOnline(true);
  state().clearAuth();
  state().setAuthUser(A);
  await clearCopies();
  useAppStore.setState({ loadBellLines });
});

afterEach(async () => {
  await bellDateReminderWorkSettled();
  vi.useRealTimers();
  vi.restoreAllMocks();
  await clearCopies();
});

describe('dueDateReminders', () => {
  it('keeps the reminders that fell due today, from the local midnight up to now', async () => {
    await seedCopies();

    await expect(dueDateReminders(A, NOW)).resolves.toEqual(DEFAULT_DUE);
  });

  it('adds an event whose "Tomorrow" reminder fired at 9:00 today, and leaves yesterday\'s and tomorrow\'s out', async () => {
    await seedCopies({
      [EVENTS_COPY_KIND]: [
        savedEvent('Trip', '2026-11-02'), // Tomorrow: 9:00 today
        savedEvent('Gone', '2026-11-01'), // its "Tomorrow" fired yesterday
        savedEvent('Later', '2026-11-03'), // its "Tomorrow" is 9:00 tomorrow
      ],
    });

    const due = await dueDateReminders(A, NOW);

    expect(due?.map((item) => item.text)).toEqual(['Tomorrow: Trip', 'In a week: You turn 30']);
    expect(due?.every((item) => item.dueAt === NINE)).toBe(true);
  });

  it('finds nothing before 9:00, and the same reminder from 9:00 to midnight', async () => {
    await seedCopies();

    await expect(dueDateReminders(A, new Date(2026, 10, 1, 8, 59))).resolves.toEqual([]);
    await expect(dueDateReminders(A, new Date(2026, 10, 1, 9, 0))).resolves.toEqual(DEFAULT_DUE);
    await expect(dueDateReminders(A, new Date(2026, 10, 1, 23, 59))).resolves.toEqual(DEFAULT_DUE);
  });

  it("plans the next day over again: yesterday's reminder is gone, that day's is due", async () => {
    await seedCopies();

    // On 2 Nov the partner's birthday (9 Nov) has its "In a week" at 9:00; the
    // own birthday's from 1 Nov is not carried over.
    await expect(dueDateReminders(A, new Date(2026, 10, 2, 9, 30))).resolves.toEqual([
      { text: 'In a week: Jessie turns 31', dueAt: new Date(2026, 10, 2, 9, 0).toISOString() },
    ]);
  });

  it('ignores the push switch: a line shows whatever the switch says', async () => {
    await seedCopies({ [PUSH_PREFERENCES_COPY_KIND]: { ...ALL_PUSH_PREFERENCES_ON, dateReminders: false } });
    await expect(dueDateReminders(A, NOW)).resolves.toEqual(DEFAULT_DUE);

    // It does not even read the switch's copy.
    await clearCopies();
    await seedCopies({}, [PUSH_PREFERENCES_COPY_KIND]);
    await expect(dueDateReminders(A, NOW)).resolves.toEqual(DEFAULT_DUE);
  });

  it('honours a date whose Remind me is off (no month or week reminder)', async () => {
    await seedCopies({ [REMINDERS_OFF_COPY_KIND]: ['own-birthday'] });

    await expect(dueDateReminders(A, NOW)).resolves.toEqual([]);
  });

  it('reads the Remind me switches from the server where the copy is missing (the web), and never saves them', async () => {
    await seedCopies({}, [REMINDERS_OFF_COPY_KIND]);
    fetchRemindersOff.mockResolvedValue(['own-birthday']);

    await expect(dueDateReminders(A, NOW)).resolves.toEqual([]);
    expect(fetchRemindersOff).toHaveBeenCalledWith(A);

    fetchRemindersOff.mockResolvedValue([]);
    await expect(dueDateReminders(A, NOW)).resolves.toEqual(DEFAULT_DUE);
    expect(await readLocalCopy(A, REMINDERS_OFF_COPY_KIND)).toBeNull();
  });

  it('reads nothing from the server where the copy is missing and nothing is due', async () => {
    await seedCopies({}, [REMINDERS_OFF_COPY_KIND]);

    await expect(dueDateReminders(A, new Date(2026, 10, 1, 8, 0))).resolves.toEqual([]);

    expect(fetchRemindersOff).not.toHaveBeenCalled();
  });

  it('reads nothing from the server where the saved copy is there', async () => {
    await seedCopies();

    await dueDateReminders(A, NOW);

    expect(fetchRemindersOff).not.toHaveBeenCalled();
  });

  it.each([
    ['events', EVENTS_COPY_KIND],
    ['the partner', PARTNER_COPY_KIND],
  ])('answers nothing to send while the copy of %s is missing', async (_name, kind) => {
    await seedCopies({}, [kind]);

    await expect(dueDateReminders(A, NOW)).resolves.toBeNull();
  });

  it('answers nothing to send while no partner is linked', async () => {
    await seedCopies({ [PARTNER_COPY_KIND]: { status: 'unlinked' } });

    await expect(dueDateReminders(A, NOW)).resolves.toBeNull();
  });
});

describe('sendDueDateReminders', () => {
  it('sends the due reminders as text and due time, then re-reads the lines it added to', async () => {
    await seedCopies();

    await sendDueDateReminders(owner());

    expect(addDateReminderNotifications).toHaveBeenCalledTimes(1);
    expect(addDateReminderNotifications).toHaveBeenCalledWith(DEFAULT_DUE);
    expect(loadBellLines).toHaveBeenCalledTimes(1);
  });

  it('does not re-read when another device had already stored them', async () => {
    await seedCopies();
    addDateReminderNotifications.mockResolvedValue(0);

    await sendDueDateReminders(owner());

    expect(addDateReminderNotifications).toHaveBeenCalledTimes(1);
    expect(loadBellLines).not.toHaveBeenCalled();
  });

  it('sends nothing with a copy missing, no partner, no connection, or nothing due yet', async () => {
    await seedCopies({}, [EVENTS_COPY_KIND]);
    await sendDueDateReminders(owner());

    await clearCopies();
    await seedCopies({ [PARTNER_COPY_KIND]: { status: 'unlinked' } });
    await sendDueDateReminders(owner());

    await clearCopies();
    await seedCopies();
    setOnline(false);
    await sendDueDateReminders(owner());
    setOnline(true);

    vi.setSystemTime(new Date(2026, 10, 1, 8, 0));
    await sendDueDateReminders(owner());

    expect(addDateReminderNotifications).not.toHaveBeenCalled();
  });

  it('sends nothing for a start that has been replaced by another account', async () => {
    await seedCopies();
    const stale = owner();
    state().clearAuth();
    state().setAuthUser(B);

    await sendDueDateReminders(stale);

    expect(addDateReminderNotifications).not.toHaveBeenCalled();
  });

  it('does not re-read the lines for an account that signed in while the call was out', async () => {
    await seedCopies();
    const call = deferred<number>();
    addDateReminderNotifications.mockReturnValue(call.promise);

    const sending = sendDueDateReminders(owner());
    await vi.waitFor(() => expect(addDateReminderNotifications).toHaveBeenCalled());
    state().clearAuth();
    state().setAuthUser(B);
    call.settle(1);
    await sending;

    expect(loadBellLines).not.toHaveBeenCalled();
  });

  it('never throws: a failed call is logged', async () => {
    await seedCopies();
    const failure = new Error('boom');
    addDateReminderNotifications.mockRejectedValue(failure);

    await expect(sendDueDateReminders(owner())).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(
      '[BellDateReminders] Could not send the due date reminders:',
      failure
    );
    expect(loadBellLines).not.toHaveBeenCalled();
  });

  it('sends nothing, and logs, when the Remind me switches had to be read and the read failed', async () => {
    await seedCopies({}, [REMINDERS_OFF_COPY_KIND]);
    const failure = new Error('offline-ish');
    fetchRemindersOff.mockRejectedValue(failure);

    await sendDueDateReminders(owner());

    expect(addDateReminderNotifications).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      '[BellDateReminders] Could not send the due date reminders:',
      failure
    );
  });

  it('is single-flight: requests made during a run collapse into one more run', async () => {
    await seedCopies();
    const call = deferred<number>();
    addDateReminderNotifications.mockReturnValueOnce(call.promise);

    const first = sendDueDateReminders(owner());
    await vi.waitFor(() => expect(addDateReminderNotifications).toHaveBeenCalledTimes(1));
    const second = sendDueDateReminders(owner());
    const third = sendDueDateReminders(owner());
    call.settle(1);
    await Promise.all([first, second, third]);

    expect(addDateReminderNotifications).toHaveBeenCalledTimes(2);
  });
});

describe('msUntilNextReminderHour', () => {
  it("counts to today's 9:00 while it is ahead, otherwise to tomorrow's", () => {
    const hour = 3_600_000;
    expect(msUntilNextReminderHour(new Date(2026, 10, 1, 8, 0))).toBe(hour);
    expect(msUntilNextReminderHour(new Date(2026, 10, 1, 9, 0))).toBe(24 * hour);
    expect(msUntilNextReminderHour(new Date(2026, 10, 1, 10, 0))).toBe(23 * hour);
  });
});

describe('startBellDateReminders', () => {
  const stops: (() => void)[] = [];
  const start = (launchRefresh: Promise<unknown> = Promise.resolve()) => {
    const stop = startBellDateReminders(owner(), launchRefresh);
    stops.push(stop);
    return stop;
  };
  const sent = () => vi.waitFor(() => expect(addDateReminderNotifications).toHaveBeenCalled());
  const setVisibility = (value: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('sends once the launch refresh has settled, not before', async () => {
    await seedCopies();
    const refresh = deferred<void>();

    start(refresh.promise);
    await bellDateReminderWorkSettled();
    expect(addDateReminderNotifications).not.toHaveBeenCalled();

    refresh.settle();
    await sent();
    expect(addDateReminderNotifications).toHaveBeenCalledTimes(1);
  });

  it('sends after a refresh that failed too', async () => {
    await seedCopies();

    start(Promise.reject(new Error('refresh failed')));

    await sent();
  });

  it('sends on a return to visible and on online, and not while hidden', async () => {
    await seedCopies();
    start();
    await sent();
    await bellDateReminderWorkSettled();
    addDateReminderNotifications.mockClear();

    setVisibility('hidden');
    await bellDateReminderWorkSettled();
    expect(addDateReminderNotifications).not.toHaveBeenCalled();

    setVisibility('visible');
    await sent();
    await bellDateReminderWorkSettled();
    expect(addDateReminderNotifications).toHaveBeenCalledTimes(1);

    addDateReminderNotifications.mockClear();
    window.dispatchEvent(new Event('online'));
    await sent();
    await bellDateReminderWorkSettled();
    expect(addDateReminderNotifications).toHaveBeenCalledTimes(1);
  });

  it('stops listening once its stop function is called', async () => {
    await seedCopies();
    const stop = start();
    await sent();
    await bellDateReminderWorkSettled();
    addDateReminderNotifications.mockClear();

    stop();
    window.dispatchEvent(new Event('online'));
    setVisibility('visible');
    await bellDateReminderWorkSettled();

    expect(addDateReminderNotifications).not.toHaveBeenCalled();
  });

  describe('the 9:00 timer', () => {
    it('is armed for the next local 9:00 (a second after), and re-armed after it fires', async () => {
      await seedCopies();
      vi.setSystemTime(new Date(2026, 10, 1, 8, 59, 50));
      const spy = vi.spyOn(globalThis, 'setTimeout');

      start();
      const armed = spy.mock.calls.find(([, delay]) => delay === 10_000 + 1_000);
      expect(armed).toBeDefined();
      await bellDateReminderWorkSettled();
      addDateReminderNotifications.mockClear();

      // Fire it by hand at 9:00:01, as the browser would.
      vi.setSystemTime(new Date(2026, 10, 1, 9, 0, 1));
      (armed![0] as () => void)();
      await sent();

      // From 9:00:01 the next 9:00 is a day less a second away, plus the slack.
      expect(spy.mock.calls.filter(([, delay]) => delay === 24 * 3_600_000)).toHaveLength(1);
    });

    it('does not send or re-arm once stopped', async () => {
      await seedCopies();
      vi.setSystemTime(new Date(2026, 10, 1, 8, 59, 50));
      const spy = vi.spyOn(globalThis, 'setTimeout');
      const stop = start();
      const armed = spy.mock.calls.find(([, delay]) => delay === 10_000 + 1_000);
      await bellDateReminderWorkSettled();
      addDateReminderNotifications.mockClear();
      const callsBefore = spy.mock.calls.length;

      stop();
      (armed![0] as () => void)();
      await bellDateReminderWorkSettled();

      expect(addDateReminderNotifications).not.toHaveBeenCalled();
      expect(spy.mock.calls.length).toBe(callsBefore);
    });
  });
});
