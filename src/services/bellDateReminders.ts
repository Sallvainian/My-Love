/**
 * Bell date reminders (story 12.2): the lines for the 9:00 date reminders.
 *
 * A date reminder is planned on the device (`planDateReminders`, the local
 * notifications), so the server holds no row for one. Every device, the website
 * included, therefore plans from the saved date copies, keeps the reminders
 * that fell due today, and sends them to `add_date_reminder_notifications`:
 * each device sends the same (text, 9:00) pair, so the history holds one row
 * however many send it, and a device with no local reminder (the website) still
 * gives the person's other devices the line. The text comes from the planner
 * itself, never a second copy of its wording.
 *
 * What is sent: `planDateReminders` from the six saved copies (events,
 * anniversaries, couple-settings, profile, partner, reminders-off) with
 * `remindersOn: true`, whatever the push switch says (a line shows whatever the
 * switch says), planned as of the device's local midnight today (a reminder due
 * at 9:00 is "pending" then), and kept when its `fireAt` is no later than now.
 * Nothing is sent when one of the first five copies is missing (not yet loaded)
 * or no partner is linked, and nothing for a reminder that never fired (an event
 * added after its reminder's moment) or for a day on which no device opened the
 * app.
 *
 * The `reminders-off` copy exists only in a shell with the local-notifications
 * plugin (the web never reads the table for its own sake). Where it is missing,
 * the writer plans once with every Remind me on, and only when that finds a
 * reminder due it reads the switches from the server (one small read, never
 * saved) and plans again, so the website writes the same lines as the shell
 * does and a start with nothing due reads nothing.
 *
 * Triggers (`startBellDateReminders`): the signed-in start once the launch
 * refresh has settled, a return to visible, `online`, and a timer at the next
 * local 9:00 (re-armed after it fires). A run is single-flight: requests that
 * arrive while one runs collapse into one more run after it. Every step is
 * checked against the identity the start belongs to, and nothing throws.
 *
 * @module services/bellDateReminders
 */

import { isOnline } from '../api/errorHandlers';
import { countdownMarksService } from './countdownMarksService';
import {
  readSavedAnniversaries,
  readSavedCoupleSettings,
  readSavedRemindersOff,
} from '../stores/slices/datesSlice';
import { readSavedEvents } from '../stores/slices/eventsSlice';
import { readSavedPartner } from '../stores/slices/partnerSlice';
import { readSavedOwnProfile } from '../stores/slices/profileSlice';
import { useAppStore } from '../stores/useAppStore';
import {
  planDateReminders,
  reminderDatesFrom,
  remindedKeys,
  REMINDER_HOUR,
  type ReminderDates,
} from './dateReminders';
import type { LaunchOwner } from './dateRemindersAtLaunch';
import { addDateReminderNotifications, type DateReminderItem } from './notificationHistoryService';

/** A little after 9:00, so a timer that fires a moment early still finds the reminder due. */
const TIMER_SLACK_MS = 1_000;

function isCurrent({ userId, authSessionVersion }: LaunchOwner): boolean {
  const state = useAppStore.getState();
  return state.userId === userId && state.authSessionVersion === authSessionVersion;
}

/**
 * The date reminders that fell due today on this device as of `now`: planned
 * from the saved copies at the local midnight and kept when `fireAt <= now`.
 * `null` when a copy is missing or no partner is linked (nothing to send).
 * Throws when the Remind me switches had to be read from the server and the
 * read failed.
 */
export async function dueDateReminders(
  userId: string,
  now: Date
): Promise<DateReminderItem[] | null> {
  const [events, anniversaries, coupleSettings, ownProfile, partner, off] = await Promise.all([
    readSavedEvents(userId),
    readSavedAnniversaries(userId),
    readSavedCoupleSettings(userId),
    readSavedOwnProfile(userId),
    readSavedPartner(userId),
    readSavedRemindersOff(userId),
  ]);
  // A copy that is missing is not yet loaded, and an unlinked account has no
  // partner to show the line to.
  if (!events || !anniversaries || !coupleSettings || !ownProfile || !partner) return null;
  if (partner.status !== 'linked') return null;

  const sources = reminderDatesFrom({
    events,
    anniversaries,
    coupleSettings,
    ownProfile,
    partner: partner.partner,
  });
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueWith = (remindersOff: readonly string[]): DateReminderItem[] => {
    const dates: ReminderDates = {
      ...sources,
      marks: remindedKeys(sources, remindersOff),
      remindersOn: true,
    };
    return planDateReminders(dates, midnight)
      .filter((reminder) => reminder.fireAt.getTime() <= now.getTime())
      .map((reminder) => ({ text: reminder.text, dueAt: reminder.fireAt.toISOString() }));
  };

  if (off) return dueWith(off);

  // No saved switches (the web): with every Remind me on the plan is a superset
  // of any other, so nothing due there means nothing due.
  const allOn = dueWith([]);
  if (allOn.length === 0) return allOn;
  return dueWith(await countdownMarksService.fetchRemindersOff(userId));
}

/** One send for `owner`. Never rejects. */
async function sendOnce(owner: LaunchOwner): Promise<void> {
  if (!isCurrent(owner) || !isOnline()) return;

  try {
    const due = await dueDateReminders(owner.userId, new Date());
    if (!due || due.length === 0 || !isCurrent(owner)) return;

    const inserted = await addDateReminderNotifications(due);
    // A reminder another device already stored adds nothing; one this device
    // added is read back, so its line shows here at once.
    if (inserted > 0 && isCurrent(owner)) await useAppStore.getState().loadBellLines();
  } catch (error) {
    console.error('[BellDateReminders] Could not send the due date reminders:', error);
  }
}

let running: Promise<void> | null = null;
let again: LaunchOwner | null = null;

/**
 * Send the date reminders that fell due today, for `owner`. Single-flight:
 * while a send runs, further requests collapse into one more run after it.
 * Resolves when the run that covers this request has finished. Never rejects.
 */
export function sendDueDateReminders(owner: LaunchOwner): Promise<void> {
  if (running) {
    again = owner;
    return running;
  }
  const run: Promise<void> = (async () => {
    let next: LaunchOwner | null = owner;
    while (next) {
      again = null;
      await sendOnce(next);
      next = again;
    }
  })().finally(() => {
    if (running === run) running = null;
  });
  running = run;
  return run;
}

/**
 * Resolves once no send is running or queued. The triggers start their sends
 * without returning them, so this is how a test knows the work has ended before
 * it checks that something did not happen.
 */
export async function bellDateReminderWorkSettled(): Promise<void> {
  while (running) await running;
}

/** Milliseconds from `now` to the next local 9:00 (today's while it is ahead, else tomorrow's). */
export function msUntilNextReminderHour(now: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), REMINDER_HOUR, 0);
  const next =
    today.getTime() > now.getTime()
      ? today
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, REMINDER_HOUR, 0);
  return next.getTime() - now.getTime();
}

/**
 * Start the writer's triggers for `owner`: a send once `launchRefresh` has
 * settled (the saved copies are as fresh as this start makes them), then on
 * every return to visible and every `online`, and at each local 9:00 while the
 * page is open. Returns the function that removes them all.
 */
export function startBellDateReminders(owner: LaunchOwner, launchRefresh: Promise<unknown>): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const send = () => {
    if (!stopped) void sendDueDateReminders(owner);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') send();
  };

  const armTimer = () => {
    if (stopped) return;
    timer = setTimeout(() => {
      timer = null;
      send();
      armTimer();
    }, msUntilNextReminderHour(new Date()) + TIMER_SLACK_MS);
  };

  void Promise.resolve(launchRefresh).then(send, send);
  window.addEventListener('online', send);
  document.addEventListener('visibilitychange', onVisible);
  armTimer();

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    window.removeEventListener('online', send);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
