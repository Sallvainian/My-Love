/**
 * E2E: today's flame in the streak's week row (story 16.1).
 *
 * Both partners answered today: the flame is filled orange with an ink edge
 * (near-black in light, white in dark). Not yet: the grey outline (no fill, an
 * `ash-ink` stroke). Every other date is filled with no edge (stroke equals fill).
 * Read from computed styles on Daily's strip and the Partner page's streak card,
 * at a phone size, in light and dark, with the row measured: seven 26x26
 * flames inside the screen and clear of the dock. Each row is also saved as a
 * picture under the test's output folder, for the review to open.
 *
 * Every test runs on this worker's own pooled pair, unstubbed: the pair's days
 * are cleared and seeded with `seedPairDays` and cleared again at teardown.
 * Nothing here links, unlinks or resets an account.
 */
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import { navigateTo } from '../../support/helpers/navigation';
import { COUPLE_STREAK_READ } from '../../support/helpers/reads';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];

const FIRE = 'rgb(249, 115, 22)';
const INK: Record<Scheme, string> = { light: 'rgb(31, 36, 48)', dark: 'rgb(243, 244, 246)' };
const ASH_INK: Record<Scheme, string> = { light: 'rgb(91, 98, 112)', dark: 'rgb(154, 163, 178)' };

type Screen = 'daily' | 'partner';

interface Look {
  fill: string;
  stroke: string;
  width: number;
  height: number;
}

/** The computed colours and the box of every flame in the row, by slot, and today's slot. */
async function readRow(page: Page, screen: Screen): Promise<{ today: Look; others: Look[] }> {
  const slots = page.locator(`[data-testid="${screen}-streak-day"]`);
  await expect(slots).toHaveCount(7);
  const looks = await slots.evaluateAll((nodes) =>
    nodes.map((slot) => {
      const svg = slot.querySelector('svg.lucide-flame')!;
      const cs = getComputedStyle(svg);
      const box = svg.getBoundingClientRect();
      return {
        isToday: slot.getAttribute('data-today') === 'true',
        fill: cs.fill,
        stroke: cs.stroke,
        width: box.width,
        height: box.height,
      };
    })
  );
  const today = looks.filter((look) => look.isToday);
  expect(today).toHaveLength(1);
  return { today: today[0], others: looks.filter((look) => !look.isToday) };
}

/** The row sits inside the screen and clear of the dock. */
async function expectRowOnScreen(page: Page, row: Locator): Promise<void> {
  await row.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(PHONE_VIEWPORT.height);
  const dock = await page.getByTestId('nav-dock').boundingBox();
  expect(dock).not.toBeNull();
  const apart =
    box!.y + box!.height <= dock!.y ||
    dock!.y + dock!.height <= box!.y ||
    box!.x + box!.width <= dock!.x ||
    dock!.x + dock!.width <= box!.x;
  expect(apart).toBe(true);
}

function expectBox(look: Look): void {
  expect(Math.abs(look.width - 26)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(look.height - 26)).toBeLessThanOrEqual(0.5);
}

test.use({ viewport: PHONE_VIEWPORT });

test.describe("Today's flame in the streak week row", () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  for (const scheme of SCHEMES) {
    for (const done of [true, false]) {
      const name = done ? 'done' : 'open';
      test(`[P1] ${scheme}: today ${done ? 'is filled orange with an ink edge once both answer' : 'stays the grey outline until both answer'}`, async ({
        page,
        supabaseAdmin,
        interceptNetworkCall,
        cleanup,
      }, testInfo) => {
        await waitClearOfDailyTurns(testInfo);
        const pair = await resolveWorkerPairIds(supabaseAdmin);
        await clearPairDays(supabaseAdmin, pair);
        cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
        await seedPairDays(
          supabaseAdmin,
          pair,
          done
            ? [
                { daysAgo: 1, picks: 'both' },
                { daysAgo: 0, picks: 'both' },
              ]
            : [{ daysAgo: 0, picks: 'user' }]
        );
        const ownIsWriter =
          done &&
          (await readPairDayWriter(supabaseAdmin, pair, isoDateDaysFromNow(0, new Date()))) ===
            pair.userId;

        await page.emulateMedia({ colorScheme: scheme });
        const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
        await page.goto('/');
        expect((await ownStreak).status).toBe(200);
        if (done) {
          await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');
        }

        // Partner first, then Daily: with both answered Daily opens the write-a-question
        // card for the day's writer, which covers the strip until "No thanks".
        for (const screen of ['partner', 'daily'] as const) {
          await navigateTo(page, screen);
          if (screen === 'daily' && ownIsWriter) {
            await page.getByTestId('daily-write-decline').click();
            await expect(page.getByTestId('daily-write-decline')).toBeHidden();
          }
          const row = page.getByTestId(`${screen}-streak-week`);
          await expect(row).toBeVisible();
          await expect(
            page.locator(`[data-testid="${screen}-streak-day"][data-today="true"]`)
          ).toHaveAttribute('data-state', done ? 'done' : 'open');
          const { today, others } = await readRow(page, screen);

          if (done) {
            expect(today.fill).toBe(FIRE);
            expect(today.stroke).toBe(INK[scheme]);
          } else {
            expect(today.fill).toBe('none');
            expect(today.stroke).toBe(ASH_INK[scheme]);
          }
          for (const other of others) {
            expect(other.fill).not.toBe('none');
            expect(other.stroke).toBe(other.fill);
          }
          for (const look of [today, ...others]) expectBox(look);
          await expectRowOnScreen(page, row);

          await row.screenshot({
            path: testInfo.outputPath(`${screen}-week-today-${name}-${scheme}.png`),
          });
        }
      });
    }
  }
});
