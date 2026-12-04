/**
 * The streak's +1 screen (`daily-streak-up`, StreakUp.tsx) in a spec.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * Daily raises the screen full screen above the dock for whoever sees the held
 * total go up (second picker at once, first picker when Daily is next on
 * screen), and the write sheet waits behind it. A spec whose step follows a
 * day being finished on a page it keeps using dismisses it first.
 */
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect } from '../merged-fixtures';

/**
 * Wait for the +1 screen on `page` and close it with its button. Expects the
 * screen: where the held total does not go up there is nothing to dismiss, and
 * the wait fails rather than passing silently.
 */
export async function dismissStreakUp(page: Page): Promise<void> {
  const overlay = page.getByTestId('daily-streak-up');
  await expect(overlay).toBeVisible();
  await page.getByTestId('daily-streak-up-continue').click();
  await expect(overlay).toHaveCount(0);
}

/**
 * The local copy holding the held total and milestone count this device last
 * celebrated (`DAILY_CELEBRATED_KIND`, `src/services/dailyCelebrated.ts`).
 */
export const CELEBRATED_KIND = 'daily-celebrated';

/** This mount's claim of `held` has answered (the overlay, if any, is in the same commit). */
export async function expectClaimed(page: Page, held: number): Promise<void> {
  await expect(page.getByTestId('daily-question-view')).toHaveAttribute(
    'data-streak-claimed',
    String(held)
  );
}

/**
 * Daily on `page` holds back its claim of `held` until the day's own answer
 * (`data-streak-claim-waits`). The attribute is set in the very render that
 * decides to wait, so it never shows that a claim had time to run: before a
 * check that no +1 came and nothing was stored, drive and await a later event
 * (leave Daily and open it again) and wait for this once more.
 */
export async function expectClaimWaits(page: Page, held: number): Promise<void> {
  await expect(page.getByTestId('daily-question-view')).toHaveAttribute(
    'data-streak-claim-waits',
    String(held)
  );
}

/**
 * The +1 screen with the new held, the badge, the message and the button's
 * label. Its message names `held` days in a row: every caller's pair has never
 * missed a date, so its days in a row are its held total.
 */
export async function expectStreakUp(
  page: Page,
  { held, otherName, button }: { held: number; otherName: string; button: string }
): Promise<void> {
  await expect(page.getByTestId('daily-streak-up')).toBeVisible();
  await expect(page.getByTestId('daily-streak-up-held')).toHaveText(String(held));
  await expect(page.getByTestId('daily-streak-up-plus')).toHaveText('+1');
  await expect(page.getByTestId('daily-streak-up-message')).toContainText(
    `You and ${otherName} both answered.`
  );
  await expect(page.getByTestId('daily-streak-up-message')).toContainText(
    `${held} days in a row!`
  );
  await expect(page.getByTestId('daily-streak-up-continue')).toHaveText(button);
}

/** The phone size the streak screens' buttons are measured at (story 16.2). */
export const PHONE_VIEWPORT = { width: 390, height: 844 };

/**
 * `target` sits inside a screen of `screen`'s size and clear of the dock: its
 * box lies within the screen and does not overlap the dock's (`nav-dock`).
 * Returns both boxes, for a caller with a stricter rule of its own (above the
 * dock, {@link expectBarButton}). Call it once `target` is where it is checked:
 * nothing is scrolled.
 */
export async function expectOnScreenClearOfDock(
  page: Page,
  target: Locator,
  screen: { width: number; height: number } = PHONE_VIEWPORT
) {
  const box = await target.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(screen.width);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(screen.height);
  const dock = await page.getByTestId('nav-dock').boundingBox();
  expect(dock, 'premise: the dock is on the page').not.toBeNull();
  const apart =
    box!.y + box!.height <= dock!.y ||
    dock!.y + dock!.height <= box!.y ||
    box!.x + box!.width <= dock!.x ||
    dock!.x + dock!.width <= box!.x;
  expect(apart).toBe(true);
  return { box: box!, dock: dock! };
}

/**
 * The button on a full-screen streak screen (`screen`, the +1 or the
 * milestone) is a 48 px bar like Daily's, not the tall oval the shared pill's
 * `flex-1` drew in a column (story 16.2): 48 px tall, as wide as the column it
 * sits in, inside the screen and above the dock. Then, once the screen's
 * message has faded in (the +1's last step), saves a screenshot of the screen
 * as `shotName` under the test's output folder, for the review to open. Call it
 * with `page` at {@link PHONE_VIEWPORT}; a browser's safe-area insets are 0, so
 * inside the viewport is clear of them.
 */
export async function expectBarButton(
  page: Page,
  screen: 'daily-streak-up' | 'daily-milestone',
  shotName: string,
  testInfo: TestInfo
): Promise<void> {
  const buttonTestId = `${screen}-continue`;
  const button = page.getByTestId(buttonTestId);
  await expect(button).toBeVisible();
  const size = await button.evaluate((element) => {
    let column = element.parentElement;
    while (column && getComputedStyle(column).flexDirection !== 'column') {
      column = column.parentElement;
    }
    const box = element.getBoundingClientRect();
    return {
      height: box.height,
      width: box.width,
      columnWidth: column?.getBoundingClientRect().width ?? -1,
      viewWidth: window.innerWidth,
      viewHeight: window.innerHeight,
    };
  });
  expect(size.viewWidth, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.width);
  expect(size.viewHeight, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.height);
  expect(Math.abs(size.height - 48), `${buttonTestId} height ${size.height}`).toBeLessThan(0.5);
  expect(
    Math.abs(size.width - size.columnWidth),
    `${buttonTestId} width ${size.width}, column ${size.columnWidth}`
  ).toBeLessThan(0.5);
  // The page is at phone size (the premise above), so inside it is inside the viewport
  const { box, dock } = await expectOnScreenClearOfDock(page, button);
  expect(box.y + box.height, `${buttonTestId} bottom above the dock`).toBeLessThanOrEqual(dock.y);
  await expect(page.getByTestId(`${screen}-message`)).toHaveCSS('opacity', '1');
  await page.screenshot({ path: testInfo.outputPath(shotName) });
}

/** The side, in px, of a date's dot in the +1 screen's week row (`WeekDot`, StreakWeek.tsx). */
const WEEK_DOT_SIDE = 26;

/**
 * A date not yet done in the +1 screen's week row is a ring the size of the
 * dots beside it: a box `WEEK_DOT_SIDE` px wide and tall, on the same line as the
 * done and missed dates' dots. The ring was a bare inline `<span>`, which takes
 * no width or height, so it drew as a dashed bar 4 px wide (seen only on a
 * screenshot of the screen). Expects an open date, and a done or missed date
 * other than the newest done one, whose dot scales in. Call it once the screen
 * has settled, as after {@link expectBarButton}.
 */
export async function expectOpenDatesRinged(page: Page): Promise<void> {
  const dots = await page.getByTestId('daily-streak-up-day').evaluateAll((slots) =>
    slots.map((slot) => {
      // The dot is the only child of the slot's first child, or of the wrapper that fills it in.
      const inner = slot.firstElementChild?.firstElementChild ?? null;
      const filling = inner?.getAttribute('data-testid') === 'daily-streak-up-day-fill';
      const box = (filling ? inner?.firstElementChild : inner)?.getBoundingClientRect();
      return {
        state: slot.getAttribute('data-state'),
        filling,
        width: box?.width ?? -1,
        height: box?.height ?? -1,
        top: box?.top ?? -1,
      };
    })
  );
  const rings = dots.filter((dot) => dot.state === 'open');
  const filled = dots.filter((dot) => dot.state !== 'open' && !dot.filling);
  expect(rings.length, 'premise: the week row holds an open date').toBeGreaterThan(0);
  expect(
    filled.length,
    'premise: the week row holds a done or missed date whose dot is not moving'
  ).toBeGreaterThan(0);
  for (const dot of [...filled, ...rings]) {
    const name = `a date that is ${dot.state}`;
    expect(Math.abs(dot.width - WEEK_DOT_SIDE), `${name}: width ${dot.width}`).toBeLessThan(0.5);
    expect(Math.abs(dot.height - WEEK_DOT_SIDE), `${name}: height ${dot.height}`).toBeLessThan(0.5);
    expect(
      Math.abs(dot.top - filled[0].top),
      `${name}: top ${dot.top}, a filled dot's ${filled[0].top}`
    ).toBeLessThan(0.5);
  }
}
