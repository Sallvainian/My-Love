/**
 * When the first screen after a sign-in from the login screen is ready to show
 * (story 16.3, R3).
 *
 * A sign-in with nothing saved on the device used to open the app at once: the
 * dock drew the plain fire and Settings drew empty Profile and Partner values
 * until the server answered. The wait here keeps the login screen up until the
 * three reads that fill those places have answered or failed, or until the cap
 * (the owner's decision, 2026-12-02: 1.5 s) has passed.
 *
 * The wait only watches the store. The reads are the ones the signed-in start's
 * `refreshLocalCopies()` already sends, so nothing here sends a read twice, and
 * the streak is the server's, never counted on the device.
 */

import { useAppStore } from './useAppStore';
import type { AppState } from './types';

/** The longest the login screen holds, counted from the session's arrival. */
export const SIGN_IN_WAIT_MS = 1500;

export type FirstScreenState = Pick<
  AppState,
  | 'coupleStreak'
  | 'coupleStreakError'
  | 'ownProfile'
  | 'ownProfileLoadFailed'
  | 'partner'
  | 'partnerKnown'
  | 'partnerLoadError'
>;

/**
 * True once the streak, the own profile and the partner have each answered or
 * failed. A failed read counts as answered: the app then opens with what it
 * shows today, without waiting for the cap.
 */
export function firstScreenReady(state: FirstScreenState): boolean {
  const streakAnswered = state.coupleStreak !== null || state.coupleStreakError !== null;
  const profileAnswered = state.ownProfile !== null || state.ownProfileLoadFailed;
  const partnerAnswered =
    state.partner !== null || state.partnerKnown || state.partnerLoadError;
  return streakAnswered && profileAnswered && partnerAnswered;
}

/**
 * Resolves when `initializeApp()` has settled and `firstScreenReady` holds, or
 * when `SIGN_IN_WAIT_MS` has passed, whichever comes first. Always resolves,
 * clearing its timer and its store subscription either way.
 */
export function waitForFirstScreen(): Promise<void> {
  return new Promise<void>((resolve) => {
    let initSettled = false;
    let done = false;
    let unsubscribe: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (done) return;
      done = true;
      if (timer !== null) clearTimeout(timer);
      if (unsubscribe) unsubscribe();
      resolve();
    };

    const check = () => {
      if (initSettled && firstScreenReady(useAppStore.getState())) finish();
    };

    timer = setTimeout(finish, SIGN_IN_WAIT_MS);
    unsubscribe = useAppStore.subscribe(check);

    // initializeApp is guarded (a no-op once it has run), so on a signed-out
    // start after a log-out it returns at once and the predicate decides.
    void useAppStore
      .getState()
      .initializeApp()
      .catch(() => undefined)
      .then(() => {
        initSettled = true;
        check();
      });
  });
}
