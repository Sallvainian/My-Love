/**
 * useBellListener — re-read the bell's lines the moment something adds one, on
 * any screen.
 *
 * The partner's device sends NOTIFICATIONS_CHANGED_EVENT on this account's own
 * `mood-updates:<id>` topic after each love note or photo it sends
 * (moodSyncService). The partner's other events re-read too, as each one comes
 * with a line (story 12.2): `dates_changed` (an event or an anniversary),
 * `daily_pick` (both answered) and `daily_nudge` (a nudge). App mounts this once. While the account is signed in, online and linked, it holds
 * one subscriber on the shared mood channel (the refcounted registry, never a
 * channel of its own); the event re-reads the lines from the server, so the
 * line and the bell's dot appear without a reload. The poke carries nothing and
 * is trusted for nothing: the server's `get_notification_lines` is the answer.
 *
 * The broadcast is ephemeral and never replayed, so one sent while the channel
 * was down never arrives. The start and the `online` event re-read through the
 * `bell-lines` local copy's refresher (App's `refreshLocalCopies`), and every
 * SUBSCRIBED re-reads here: a re-join may have missed a poke while the channel
 * was down, and the first join covers a note sent between the start's read and
 * the join, or while a partner linked during the session was being joined.
 * A phone suspends the socket in the background without a re-join, so every
 * return of the app to the front also re-reads, whenever signed in.
 *
 * Three more lines have no sender who may poke this account's topic (the
 * partner-only broadcast rule): a request from someone who is not yet a
 * partner, a held nudge's release (the server's cron) and a date reminder (the
 * server's date-reminder-lines job). A push that arrives while the app is in
 * front re-reads (the shell reports it), and a `BELL_REREAD_INTERVAL_MS` timer
 * re-reads while the page is visible and the account is signed in, linked or
 * not.
 */

import { useEffect } from 'react';
import { listenToPartnerEvents } from '../api/listenToPartnerEvents';
import { onForegroundPush } from '../services/pushNotifications';
import { useAppStore } from '../stores/useAppStore';

/** While the page is visible and the account signed in, the bell re-reads this often. */
export const BELL_REREAD_INTERVAL_MS = 30 * 1000;

export function useBellListener(): void {
  const userId = useAppStore((state) => state.userId);
  const authSessionVersion = useAppStore((state) => state.authSessionVersion);
  const isOnline = useAppStore((state) => state.syncStatus.isOnline);
  const hasPartner = useAppStore((state) => state.partner !== null);
  const loadBellLines = useAppStore((state) => state.loadBellLines);

  const listening = userId !== null && isOnline && hasPartner;
  // An account switch re-subscribes: the topic is the signed-in user's.
  const session = userId ? `${userId}:${authSessionVersion}` : null;
  const signedIn = userId !== null;

  // Back to the front: a poke missed while the app was away shows now.
  useEffect(() => {
    if (!signedIn) return;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      void loadBellLines();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [signedIn, session, loadBellLines]);

  // A push that arrives while the app is in front, and a timer while it is
  // visible: the lines no partner poke reaches (works unlinked, too).
  useEffect(() => {
    if (!signedIn) return;
    const reread = () => void loadBellLines();
    const stopForegroundPush = onForegroundPush(reread);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reread();
    }, BELL_REREAD_INTERVAL_MS);
    return () => {
      stopForegroundPush();
      clearInterval(timer);
    };
  }, [signedIn, session, loadBellLines]);

  useEffect(() => {
    if (!listening) return;

    let active = true;

    const stop = listenToPartnerEvents(
      {
        onStatus: (status) => {
          // Every join, the first included: a poke sent before it never arrives.
          if (active && status === 'SUBSCRIBED') void loadBellLines();
        },
        notifications_changed: () => {
          if (active) void loadBellLines();
        },
        // An event or anniversary the partner added, a second answer, a nudge:
        // each came with a line.
        dates_changed: () => {
          if (active) void loadBellLines();
        },
        daily_pick: () => {
          if (active) void loadBellLines();
        },
        daily_nudge: () => {
          if (active) void loadBellLines();
        },
      },
      { failureMessage: '[useBellListener] Could not listen for new notifications:' }
    );

    return () => {
      active = false;
      stop();
    };
  }, [listening, session, loadBellLines]);
}
