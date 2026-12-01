/**
 * Take the browser context off or on the network, as the app sees it.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * `setOffline` alone flips `navigator.onLine` and fails requests, but the app
 * reacts to the window's `offline`/`online` events, so the matching event is
 * dispatched too — the app then runs its offline or reconnect path at once
 * instead of whenever the browser next reports the change.
 */
import type { Page } from '@playwright/test';

/**
 * Start this before a reload and await it before going offline: it settles once the
 * last code start-up fetches has arrived, the closed photo-upload sheet that `App.tsx`
 * mounts lazily when start-up ends. The dev server has no offline copy of the code, so
 * offline before that answer the failed import replaces the whole app with the error
 * screen.
 */
export function startUpCodeLoaded(page: Page): Promise<void> {
  return page
    .waitForResponse((response) => /\/PhotoUpload[^/]*\.(tsx|js)(\?|$)/.test(response.url()))
    .then(async (response) => {
      if (response.status() >= 400 || (await response.finished()) !== null) {
        throw new Error(`start-up code: ${response.status()} ${response.url()}`);
      }
    });
}

export async function goOffline(page: Page, offline: boolean): Promise<void> {
  await page.context().setOffline(offline);
  await page.evaluate(
    (event) => window.dispatchEvent(new Event(event)),
    offline ? 'offline' : 'online'
  );
}
