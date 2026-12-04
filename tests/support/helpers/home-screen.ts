/**
 * Open Home for a spec that reads its date cards.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { expect } from '../merged-fixtures';
import { COUPLE_SETTINGS_READ, UPCOMING_EVENTS_READ } from './reads';

/**
 * Home with the reads behind its cards answered: the events and the couple
 * settings, both armed before the page loads. Returns the two answers, for a
 * spec that checks what the server sent.
 */
export async function openHome(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  const reads = [UPCOMING_EVENTS_READ, COUPLE_SETTINGS_READ].map((url) =>
    interceptNetworkCall({ method: 'GET', url })
  );
  await page.goto('/');
  const [events, couple] = await Promise.all(reads);
  for (const { status } of [events, couple]) expect(status).toBe(200);
  await expect(page.getByTestId('time-together')).toBeVisible();
  return { events, couple };
}
