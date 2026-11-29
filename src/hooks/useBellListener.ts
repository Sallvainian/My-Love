/**
 * useBellListener — re-read the bell's lines the moment the partner's love note
 * adds one, on any screen.
 *
 * The partner's device sends NOTIFICATIONS_CHANGED_EVENT on this account's own
 * `mood-updates:<id>` topic after each love note it sends (moodSyncService). App
 * mounts this once. While the account is signed in, online and linked, it holds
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
 * return of the app to the front also re-reads (at most once per
 * `FOREGROUND_REREAD_GAP_MS`, whenever signed in).
 */

import { useEffect, useRef } from 'react';
import { listenToPartnerEvents } from '../api/listenToPartnerEvents';
import { useAppStore } from '../stores/useAppStore';
import { FOREGROUND_REREAD_GAP_MS } from './useDatesChangedListener';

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
  const lastForegroundReread = useRef(0);

  // Back to the front: a poke missed while the app was away shows now.
  useEffect(() => {
    if (!signedIn) return;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastForegroundReread.current < FOREGROUND_REREAD_GAP_MS) return;
      lastForegroundReread.current = now;
      void loadBellLines();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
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
      },
      { failureMessage: '[useBellListener] Could not listen for new notifications:' }
    );

    return () => {
      active = false;
      stop();
    };
  }, [listening, session, loadBellLines]);
}
