/**
 * Makes a page take itself for the iOS shell, with a fake of the shell's
 * `PushedStreak` plugin, so a spec can follow, frame by frame, what the web code
 * does with a streak a "You both answered" push left (story 16.5). Playwright
 * cannot run the shell's notification extension; the simulator proves that half
 * (`scripts/sim-driver/check-pushed-streak.zsh`).
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * `installFakeShell` adds an init script, so call it before the page's first
 * navigation. It sets what `@capacitor/core` reads when it loads:
 * `CapacitorCustomPlatform` (so `Capacitor.isNativePlatform()` is true) and a
 * `Capacitor` whose `PluginHeaders` name `PushedStreak` (so
 * `Capacitor.isPluginAvailable('PushedStreak')` is true and its calls go to
 * `nativePromise`). With `plugin: false` the header is left out: a shell
 * installed before the plugin.
 *
 * The fake is the plugin's two methods and nothing of the shell's own rules:
 * `take` hands over whatever a spec stored, once, whoever it is for, and
 * `clear` empties the store. What is stored and every call made are kept in
 * `sessionStorage`, so both survive a reload of the page.
 *
 * Every other native branch stays quiet: no other plugin gets a header, so each
 * reports unavailable, and the one request the shell alone makes, the live
 * update check (`services/nativeUpdates.ts`), is answered here with an empty
 * `latest.json`, which the app treats as "no update" (one console warning, no
 * console error, no failed request).
 */
import type { Page } from '@playwright/test';
import { expect } from '../merged-fixtures';

const PUSHED_KEY = 'e2e-fake-shell-pushed';
const CALLS_KEY = 'e2e-fake-shell-calls';

/** One call the web code made to the fake plugin. */
export interface FakeShellCall {
  method: string;
  options: unknown;
}

export async function installFakeShell(page: Page, options: { plugin: boolean }): Promise<void> {
  // playwright-utils deviation: this route must answer before the page's first navigation and for every later load, with a fixed body; interceptNetworkCall registers its route inside a test.step the caller cannot await.
  await page.route('**/updates/latest.json', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  );
  await page.addInitScript(
    ({ plugin, pushedKey, callsKey }) => {
      const shell = window as unknown as {
        CapacitorCustomPlatform?: { name: string };
        Capacitor?: Record<string, unknown>;
      };
      if (shell.CapacitorCustomPlatform) return;
      shell.CapacitorCustomPlatform = { name: 'ios' };
      shell.Capacitor = {
        PluginHeaders: plugin
          ? [
              {
                name: 'PushedStreak',
                methods: [
                  { name: 'take', rtype: 'promise' },
                  { name: 'clear', rtype: 'promise' },
                ],
              },
            ]
          : [],
        nativePromise: (name: string, method: string, callOptions: unknown) => {
          if (name !== 'PushedStreak') {
            return Promise.reject(new Error(`the fake shell has no ${name} plugin`));
          }
          const calls = JSON.parse(sessionStorage.getItem(callsKey) ?? '[]') as unknown[];
          calls.push({ method, options: callOptions ?? null });
          sessionStorage.setItem(callsKey, JSON.stringify(calls));
          const stored = sessionStorage.getItem(pushedKey);
          if (method === 'take') {
            sessionStorage.removeItem(pushedKey);
            return Promise.resolve(stored === null ? {} : { pushed: JSON.parse(stored) });
          }
          if (method === 'clear') {
            sessionStorage.removeItem(pushedKey);
            return Promise.resolve();
          }
          return Promise.reject(new Error(`the fake PushedStreak has no ${method}`));
        },
      };
    },
    { plugin: options.plugin, pushedKey: PUSHED_KEY, callsKey: CALLS_KEY }
  );
}

/** The page took itself for the shell: `<html>` carries `data-native` (`utils/nativeShell.ts`). */
export async function expectFakeShell(page: Page): Promise<void> {
  await expect(page.locator('html'), 'premise: the page runs as the shell').toHaveAttribute(
    'data-native',
    ''
  );
}

/** Leave `pushed` waiting in the fake's store, as the notification extension would. */
export async function storePushedStreak(page: Page, pushed: unknown): Promise<void> {
  await page.evaluate(
    ({ key, value }) => sessionStorage.setItem(key, JSON.stringify(value)),
    { key: PUSHED_KEY, value: pushed }
  );
}

/** What waits in the fake's store, or null when it is empty. */
export async function waitingPushedStreak(page: Page): Promise<unknown> {
  return page.evaluate((key) => {
    const stored = sessionStorage.getItem(key);
    return stored === null ? null : (JSON.parse(stored) as unknown);
  }, PUSHED_KEY);
}

/** Every call the web code has made to the fake plugin, oldest first, across reloads. */
export async function fakeShellCalls(page: Page): Promise<FakeShellCall[]> {
  return page.evaluate(
    (key) => JSON.parse(sessionStorage.getItem(key) ?? '[]') as FakeShellCall[],
    CALLS_KEY
  );
}
