/**
 * Abort or hold a read endpoint and count the requests it took, so a spec can
 * prove a screen came from its saved copy rather than from a server answer, or
 * show what the screen draws while a read is out and after it fails.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';
import { expect } from '../merged-fixtures';
import { recurseUntil } from './recurse';

/**
 * Route `url` to an abort and count the requests it took. Install it before
 * the navigation it serves.
 */
export async function abortReads(page: Page, url: string): Promise<{ count: () => number }> {
  let aborted = 0;
  // playwright-utils deviation: the route must be installed before the navigation it serves and count and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
  await page.route(url, (route) => {
    aborted += 1;
    return route.abort();
  });
  return { count: () => aborted };
}

/**
 * Hold every request to `url` until `release()` (the server is slow), then let
 * them through, and count the requests the route took. Install it before the
 * navigation it serves.
 */
export async function holdReads(
  page: Page,
  url: string
): Promise<{ count: () => number; release: () => void }> {
  let taken = 0;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  // playwright-utils deviation: the route must be installed before the navigation it serves and hold and count every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
  await page.route(url, async (route) => {
    taken += 1;
    await gate;
    // The page may be gone when the gate opens at teardown
    await route.continue().catch(() => {});
  });
  return { count: () => taken, release };
}

/**
 * Hold every `GET` to `url` until `fail()` (the server is slow), then abort each
 * one as a dropped connection, and every later one as it arrives, and count the
 * requests the route took. Other methods pass. Install it before the navigation
 * it serves.
 */
export async function holdReadsThenFail(
  page: Page,
  url: string
): Promise<{ count: () => number; fail: () => void }> {
  let taken = 0;
  let fail: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    fail = resolve;
  });
  // playwright-utils deviation: the route must be installed before the navigation it serves, hold every match and then abort it; interceptNetworkCall registers its route inside a test.step the caller cannot await, and can neither hold a request nor abort one.
  await page.route(url, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    taken += 1;
    await gate;
    // The page may be gone when the gate opens at teardown
    await route.abort('failed').catch(() => {});
  });
  return { count: () => taken, fail };
}

/** The route took more requests than `before`: the read really was held or aborted. */
export async function readsPast(read: { count: () => number }, before: number) {
  await recurseUntil(
    async () => read.count(),
    (count) => {
      expect(count).toBeGreaterThan(before);
    }
  );
}
