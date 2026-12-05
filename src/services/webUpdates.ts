/**
 * Web updates: a new build never reloads an open page.
 *
 * The service worker (src/sw.ts) waits after installing instead of taking over
 * at once, because taking over deletes the previous build's files from the
 * shared precache and a page still running that build would hit an error
 * screen on its next unopened view. This module is the page's half: whenever a
 * worker is waiting (one found mid-session, or already waiting when the page
 * loads) it asks that worker to take over, naming this page's main script. The
 * worker agrees only when that script belongs to its own build and this is the
 * one open window, so a page served from the saved copy, or a second window,
 * leaves it waiting. A refresh by the person then fetches the new build's page
 * from the network, which asks and is accepted. The browser reports a waiting
 * worker only once, so the page also asks again whenever it comes back to the
 * front or gains focus while a worker still waits: closing the other window
 * brings this one forward, and this time it is the one open window.
 *
 * The ask waits for the page to go quiet first. A page that has just loaded
 * sends a burst of requests, each of which the running worker answers, and
 * Chromium does not hand over from a worker that is busy with them: measured
 * with Playwright's Chromium, a take-over asked during the burst stayed
 * waiting for good (the worker was then stopped by hand), and the same ask a
 * few seconds later took over at once.
 *
 * Nothing here reloads the page or shows a message: typed text stays.
 *
 * The native shell updates through nativeUpdates.ts instead.
 */
import { logger } from '../utils/logger';

/** The message the worker listens for; keep in step with src/sw.ts. */
const TAKE_OVER = 'TAKE_OVER';

/** How long the page must have loaded nothing before the worker is asked. */
export const QUIET_MS = 1000;

/** The longest the ask waits for a quiet moment on a page that never has one. */
export const MAX_WAIT_MS = 15000;

/**
 * Calls `then` once the page has loaded nothing for `QUIET_MS`, or after
 * `MAX_WAIT_MS` at the latest. Runs it at once where resource timing is missing.
 */
function whenQuiet(then: () => void): void {
  if (typeof PerformanceObserver === 'undefined') {
    then();
    return;
  }

  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let observer: PerformanceObserver | undefined;

  const finish = () => {
    clearTimeout(quietTimer);
    clearTimeout(capTimer);
    observer?.disconnect();
    then();
  };
  const restartQuietTimer = () => {
    clearTimeout(quietTimer);
    quietTimer = setTimeout(finish, QUIET_MS);
  };

  try {
    observer = new PerformanceObserver(restartQuietTimer);
    observer.observe({ type: 'resource' });
  } catch {
    then();
    return;
  }
  const capTimer = setTimeout(finish, MAX_WAIT_MS);
  restartQuietTimer();
}

/**
 * Registers the service worker and asks any waiting worker to take over.
 *
 * `script` is the address of the page's main bundle (`import.meta.url` of the
 * entry module): the worker finds it in its own precache list only when the
 * page is of its build.
 */
export function startWebUpdates(script: string): void {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    let registration: ServiceWorkerRegistration | undefined;
    let asking = false;

    // One pending ask covers every worker that starts waiting meanwhile, and
    // every return to the front: it reads `registration.waiting` when it fires.
    const ask = () => {
      if (asking) return;
      asking = true;
      whenQuiet(() => {
        asking = false;
        void offer(script, registration);
      });
    };

    // A worker that refused (another window was open) is never reported again,
    // so ask again each time this page comes forward while one still waits.
    const askAgainIfWaiting = () => {
      if (document.visibilityState !== 'visible') return;
      if (registration?.waiting) ask();
    };
    document.addEventListener('visibilitychange', askAgainIfWaiting);
    window.addEventListener('focus', askAgainIfWaiting);

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registered) {
        registration = registered;
      },
      onNeedRefresh: ask,
      // The page is already running the build the new worker carries, so
      // there is nothing to reload; the default here is a reload.
      onNeedReload() {},
      onOfflineReady() {
        logger.info('[SW] App ready to work offline');
      },
      onRegisterError(error) {
        console.error('[SW] Registration error:', error);
      },
    });
  });
}

/** Posts the take-over request to the waiting worker, if there is one. */
async function offer(script: string, known: ServiceWorkerRegistration | undefined): Promise<void> {
  try {
    const registration = known ?? (await navigator.serviceWorker.getRegistration());
    registration?.waiting?.postMessage({ type: TAKE_OVER, script });
  } catch (error) {
    console.error('[SW] Could not ask the new version to take over:', error);
  }
}
