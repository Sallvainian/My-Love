/**
 * A stand-in for the iOS on-screen keyboard, for the Love Notes specs.
 *
 * A browser here has no on-screen keyboard, so the visual viewport is replaced
 * by one the test can shrink, as iOS shrinks it under a keyboard. iOS leaves
 * the layout viewport (what the screen's `fixed inset-0` shell fills) at full
 * height, which is what `useKeyboardInset` reads the keyboard from.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';

type KeyboardWindow = { setKeyboard: (height: number) => void };

/** Install the stand-in; call before the page loads. */
export async function installFakeKeyboard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let covered = 0;
    const viewport = Object.assign(new EventTarget(), {
      offsetLeft: 0,
      offsetTop: 0,
      pageLeft: 0,
      pageTop: 0,
      scale: 1,
    });
    Object.defineProperties(viewport, {
      width: { get: () => document.documentElement.clientWidth },
      height: { get: () => document.documentElement.clientHeight - covered },
    });
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => viewport });
    (window as unknown as KeyboardWindow).setKeyboard = (height) => {
      covered = height;
      viewport.dispatchEvent(new Event('resize'));
    };
  });
}

/** Open the stand-in keyboard `height` px tall, or close it with 0. */
export async function setKeyboard(page: Page, height: number): Promise<void> {
  await page.evaluate((h) => (window as unknown as KeyboardWindow).setKeyboard(h), height);
}
