/**
 * useDailyPickListener — show the partner's pick, the couple's streak, and
 * today's day once a partner request is accepted, on an open Daily without a
 * reload (architecture AD-11).
 *
 * `App` mounts this with no callback (story 13.3), so a partner's pick re-reads
 * the day and the streak on every view and the dock's Daily flame follows.
 * `DailyQuestion` mounts it once more with `onPartnerPick` and
 * `callbackOnly` (DW-600): that mount subscribes to `daily_pick` for the
 * callback and leaves the re-reads to a full mount while one holds a
 * subscription, because two full mounts read the same day twice for one signal.
 * `App`'s mount is rendered whenever Daily is on screen (Daily renders only
 * inside `App`, and both listen on the same condition), but its subscription
 * is not always held: while `listenToPartnerEvents` retries refused
 * subscribes (every `RETRY_CONFIG.maxDelay` once its backoff is spent), `App`'s
 * mount holds none, and Daily's own mount may hold one sooner, since each
 * opening of Daily starts a fresh listener. So a `callbackOnly` mount that hears a
 * `daily_pick` while no full mount holds a subscription does that pick's
 * re-reads itself (`fullMountsSubscribed`). While the account is signed in and
 * online each mount holds one subscriber on the shared partner channel (the
 * refcounted registry in moodSyncService, never a channel of its own). The full
 * form:
 *
 *   - `daily_pick { day_id }` re-reads that one day (`refreshDailyDay`) and the
 *     streak (`loadCoupleStreak`): a partner's pick can finish a day. The
 *     event carries no choice and is trusted for nothing else. It also calls
 *     the optional `onPartnerPick(day_id)` (`DailyQuestion` closes the nudge
 *     offer for that day); no other event does. The callback is held in a ref,
 *     so a new one never re-subscribes.
 *   - `daily_nudge { day_id }` re-reads that one day (`refreshDailyDay`) only,
 *     with no streak read: a nudge changes no streak.
 *   - `partner_linked` re-reads today's day (`loadDailyDay`) and the streak: the device that
 *     accepted this account's partner request sends it, and the topic is the
 *     account's own, so it arrives while Daily shows the invitation to link.
 *     Without it the invitation stays until Daily is opened again (DW-490).
 *   - Every `SUBSCRIBED` — the join, each Realtime re-join, and the replay a
 *     subscriber gets when it attaches to an already-open channel — re-reads
 *     today's day (`loadDailyDay`) and the streak, because a broadcast is
 *     ephemeral and never replayed: one that lands while the channel joins or
 *     re-joins is lost.
 *
 * There is no `new_mood` or `dates_changed` handler: Daily shows neither.
 *
 * The `callbackOnly` form has the `daily_pick` handler alone: it calls
 * `onPartnerPick(day_id)`, and re-reads the day and the streak only while no
 * full mount holds a subscription. It has no `daily_nudge`, `partner_linked`
 * or status handler.
 *
 * `session` is a dependency so an account switch re-subscribes: the topic is
 * the signed-in user's, read once at subscribe.
 */

import { useEffect, useRef } from 'react';
import { listenToPartnerEvents } from '../api/listenToPartnerEvents';
import type { PartnerEventHandlers } from '../api/moodSyncService';
import { useAppStore } from '../stores/useAppStore';

/**
 * How many full mounts hold a subscription on a joined channel. A full mount
 * counts from the first `SUBSCRIBED` its status handler hears until its effect
 * is torn down: the registry hands every status to each subscriber it holds and
 * replays the last one to a subscriber that attaches later, so a mount that can
 * hear a broadcast has heard `SUBSCRIBED` first. Zero while `App`'s listener
 * has been refused, is between retries or has given up.
 */
let fullMountsSubscribed = 0;

export function useDailyPickListener(
  onPartnerPick?: (dayId: string) => void,
  { callbackOnly = false }: { callbackOnly?: boolean } = {}
): void {
  const userId = useAppStore((state) => state.userId);
  const authSessionVersion = useAppStore((state) => state.authSessionVersion);
  const isOnline = useAppStore((state) => state.syncStatus.isOnline);
  const loadDailyDay = useAppStore((state) => state.loadDailyDay);
  const refreshDailyDay = useAppStore((state) => state.refreshDailyDay);
  const loadCoupleStreak = useAppStore((state) => state.loadCoupleStreak);

  const onPartnerPickRef = useRef(onPartnerPick);
  useEffect(() => {
    onPartnerPickRef.current = onPartnerPick;
  }, [onPartnerPick]);

  const session = userId ? `${userId}:${authSessionVersion}` : null;
  const listening = userId !== null && isOnline;

  useEffect(() => {
    if (!listening) return;

    // `listenToPartnerEvents` retries a rejected subscribe at a capped delay
    // and releases a subscription that arrives after the effect is torn down.
    let active = true;
    // Whether this run, as a full mount, is counted in `fullMountsSubscribed`.
    let counted = false;

    const handlers: PartnerEventHandlers = callbackOnly
      ? {
          // The re-reads belong to the full mount (`App`'s) while it holds a
          // subscription, and to this one while none does: see the file comment.
          daily_pick: ({ day_id }) => {
            if (!active) return;
            if (fullMountsSubscribed === 0) {
              void refreshDailyDay(day_id);
              void loadCoupleStreak();
            }
            onPartnerPickRef.current?.(day_id);
          },
        }
      : {
          daily_pick: ({ day_id }) => {
            if (!active) return;
            void refreshDailyDay(day_id);
            void loadCoupleStreak();
            onPartnerPickRef.current?.(day_id);
          },
          daily_nudge: ({ day_id }) => {
            if (!active) return;
            void refreshDailyDay(day_id);
          },
          partner_linked: () => {
            if (!active) return;
            void loadDailyDay();
            void loadCoupleStreak();
          },
          onStatus: (status) => {
            if (!active || status !== 'SUBSCRIBED') return;
            if (!counted) {
              counted = true;
              fullMountsSubscribed++;
            }
            void loadDailyDay();
            void loadCoupleStreak();
          },
        };

    const stop = listenToPartnerEvents(handlers, {
      failureMessage: '[useDailyPickListener] Could not listen for a partner pick:',
    });

    return () => {
      active = false;
      if (counted) {
        counted = false;
        fullMountsSubscribed--;
      }
      stop();
    };
  }, [listening, session, callbackOnly, loadDailyDay, refreshDailyDay, loadCoupleStreak]);
}
