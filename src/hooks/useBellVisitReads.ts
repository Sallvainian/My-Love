/**
 * useBellVisitReads — a visit to Photos, Partner or Daily, by any route (the
 * dock, a push, the bell), reads the bell's lines of the kinds that place
 * answers (story 12.2, requirement R3):
 *
 * - Photos reads `photo`;
 * - Partner reads `partner_request` and `partner_accept`;
 * - Daily reads `daily_nudge` and `daily_both_answered`;
 * - Past questions (Partner's `history` page) reads `daily_late_answer` as well,
 *   because that page is where its tap opens (story 12.4). Partner's top page
 *   reads only the two partner kinds.
 *
 * Other kinds stay unread, and so does every date line: Home is not in the
 * table, because only a tap reads an event, an anniversary or a date reminder.
 * (Love Notes marks its own kind in `useLoveNotesReadMarker`.)
 *
 * While the view is current and the page visible it marks: on entering the
 * view, on a return to visible, on `online`, and when an unread line key of
 * those kinds appears that this visit has not accounted for. Marking never
 * throws and shows nothing: `markBellKindRead` keeps an offline visit with its
 * own time. App mounts this once.
 */

import { useEffect, useRef } from 'react';
import type { NotificationKind } from '../services/notificationHistoryService';
import type { ViewType } from '../stores/slices/navigationSlice';
import { useAppStore } from '../stores/useAppStore';

/** The kinds a visit to each view reads. A view that is not here reads none. */
export const VISIT_KINDS: Partial<Record<ViewType, readonly NotificationKind[]>> = {
  photos: ['photo'],
  partner: ['partner_request', 'partner_accept'],
  daily: ['daily_nudge', 'daily_both_answered'],
};

/** Past questions reads its own kind with the partner kinds (module constants keep the effect dependencies stable). */
const PARTNER_HISTORY_KINDS: readonly NotificationKind[] = [
  'partner_request',
  'partner_accept',
  'daily_late_answer',
];

function isVisible(): boolean {
  return document.visibilityState === 'visible';
}

/** The sorted keys of the unread lines of `kinds`, joined; empty when there are none. */
function unreadKeysOf(
  lines: ReturnType<typeof useAppStore.getState>['bellLines'],
  kinds: readonly NotificationKind[] | undefined
): string {
  if (!kinds) return '';
  return lines
    .filter((line) => !line.isRead && kinds.includes(line.kind))
    .map((line) => line.key)
    .sort()
    .join('|');
}

export function useBellVisitReads(): void {
  const currentView = useAppStore((state) => state.currentView);
  const markBellKindRead = useAppStore((state) => state.markBellKindRead);
  const signedIn = useAppStore((state) => state.userId !== null);
  const partnerPath = useAppStore((state) => state.partnerPath);
  const kinds =
    currentView === 'partner' && partnerPath === 'history'
      ? PARTNER_HISTORY_KINDS
      : VISIT_KINDS[currentView];
  const unreadKeys = useAppStore((state) => unreadKeysOf(state.bellLines, kinds));
  // The unread keys this visit has already marked for, and the latest ones.
  const accountedRef = useRef('');
  const latestKeysRef = useRef(unreadKeys);

  useEffect(() => {
    latestKeysRef.current = unreadKeys;
  }, [unreadKeys]);

  useEffect(() => {
    if (!signedIn || !kinds) return;
    const markVisit = () => {
      for (const kind of kinds) void markBellKindRead(kind);
    };
    const markIfVisible = () => {
      if (isVisible()) markVisit();
    };

    // Entering the view marks once; the unread lines it shows now are covered.
    accountedRef.current = latestKeysRef.current;
    markIfVisible();
    window.addEventListener('online', markIfVisible);
    document.addEventListener('visibilitychange', markIfVisible);
    return () => {
      window.removeEventListener('online', markIfVisible);
      document.removeEventListener('visibilitychange', markIfVisible);
    };
  }, [signedIn, kinds, markBellKindRead]);

  useEffect(() => {
    if (!signedIn || !kinds || unreadKeys === accountedRef.current) return;
    accountedRef.current = unreadKeys;
    // Nothing unread is left to read: only an arrival marks.
    if (unreadKeys !== '' && isVisible()) {
      for (const kind of kinds) void markBellKindRead(kind);
    }
  }, [signedIn, kinds, unreadKeys, markBellKindRead]);
}
