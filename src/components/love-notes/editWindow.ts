/**
 * The 15 minutes a note's sender may edit it, as the device sees them (epic
 * 18, stories 1 and 3).
 *
 * The server decides (`edit_love_note`, from `created_at` on its own clock);
 * the device only stops offering Edit, and stops keeping the system's text
 * selection off the note's bubble, read from its own clock, so both end on
 * screen with no reload. One rule for both: a note whose stored time is ahead
 * of the device's clock counts as inside, and one exactly 15 minutes old still
 * is, as on the server.
 */
import { useEffect, useState } from 'react';

/** The longest delay `setTimeout` keeps (2^31 - 1 ms, about 24.8 days); a longer one fires at once. */
const MAX_TIMER_MS = 2_147_483_647;

/** How long after the server stored a note its sender may edit it. */
export const EDIT_WINDOW_MS = 15 * 60_000;

/** Whether a note stored at `createdAt` is inside its 15 minutes at `now` (ms since the epoch). */
export function editWindowOpen(createdAt: string, now: number): boolean {
  return now - Date.parse(createdAt) <= EDIT_WINDOW_MS;
}

/**
 * Whether the note stored at `createdAt` is inside its 15 minutes, kept
 * current: true while it is, and the component renders once more as the
 * window ends (one timer, cleared on unmount). Always false while `enabled`
 * is false, with no timer.
 */
export function useEditWindowOpen(createdAt: string, enabled: boolean): boolean {
  // The instant the window ends, as the device counts it; NaN for a time it cannot read
  const endsAt = Date.parse(createdAt) + EDIT_WINDOW_MS;
  const [now, setNow] = useState(() => Date.now());
  const open = enabled && editWindowOpen(createdAt, now);

  useEffect(() => {
    if (!open) return;
    // Past the last millisecond that still counts as inside, at most the
    // longest delay a timer keeps; a timer that fires early (that cap, for a
    // stored time far ahead of the device's clock) reads the clock again and
    // waits once more (`now` changed)
    const wait = Math.min(MAX_TIMER_MS, Math.max(0, endsAt - Date.now() + 1));
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [open, endsAt, now]);

  return open;
}
