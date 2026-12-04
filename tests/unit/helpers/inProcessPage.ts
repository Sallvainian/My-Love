/**
 * A Playwright `Page` for a unit test of a helper under `tests/support/helpers`:
 * the function the helper hands to the page runs here, in the test's own
 * process, where `window` is happy-dom's and `indexedDB` is `fake-indexeddb`
 * (loaded by tests/setup.ts).
 */
import type { Page } from '@playwright/test';

type PageFunction = (arg: unknown) => unknown;

/**
 * A `Page` whose `evaluate(fn, arg)` is `fn(arg)`, and whose
 * `addInitScript(fn, arg)` runs `fn(arg)` at once, as a document's start does.
 */
export const inProcessPage = {
  evaluate: (fn: PageFunction, arg: unknown) => Promise.resolve(fn(arg)),
  addInitScript: (fn: PageFunction, arg: unknown) => Promise.resolve(void fn(arg)),
} as unknown as Page;
