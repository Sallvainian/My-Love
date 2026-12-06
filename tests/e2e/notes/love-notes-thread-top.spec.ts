/**
 * E2E: the top of the Love Notes thread, above the oldest note (DW-624).
 *
 * Above the oldest note the list keeps one box, 120px tall, whatever it shows:
 * a spinner while an older page loads, or a heart and "This is the beginning
 * of your love story" once every note is loaded. Before the thread ran on a
 * list that measures its rows the box was 80px around the spinner and 120px
 * around the sentence. Nothing had measured it or looked at it since, so this does both,
 * at a phone's size and at the iPhone Duo's two sizes with its side column:
 *
 * 1. With the older page held, the spinner ends above the first note, and
 *    that note starts 120px below the top of the list.
 * 2. With every page loaded, the sentence ends above the first note, and that
 *    note still starts 120px below the top of the list.
 *
 * Each state saves a screenshot under the test's output folder, for a person
 * to open.
 *
 * Test data: 60 notes of THIS worker's pair, deleted at teardown. The pair's
 * thread may hold older notes other specs left, so the reader scrolls up until
 * the server has no older page to give.
 *
 * playwright-utils deviation: `interceptNetworkCall` cannot hold a request until
 * the test releases it, so the held read uses `page.route`.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  DUO,
  expectNear,
  frames,
  notesInStore,
  openAt,
  seedThread,
  threadScroller,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { isOlderNotesRead, LOVE_NOTES_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The box above the oldest note, `HEADER_HEIGHT` in MessageList. */
const THREAD_HEADER_HEIGHT = 120;
const BEGINNING = 'This is the beginning of your love story';

const SCREENS = [
  { name: 'phone', size: { width: 390, height: 844 }, sideColumn: false },
  { name: 'duo-folded', size: DUO.folded, sideColumn: true },
  { name: 'duo-unfolded', size: DUO.unfolded, sideColumn: true },
] as const;

/**
 * With the thread scrolled to its top: where the list starts, where the first
 * note's row starts, and where `part` (the spinner's box, or the sentence)
 * ends. The row is the box the list places.
 */
async function topOfThread(page: Page, part: 'spinner' | 'sentence') {
  const list = threadScroller(page);
  expect(await list.evaluate((el) => el.scrollTop), 'premise: the thread is at its top').toBe(0);
  const listTop = (await list.boundingBox())!.y;
  const firstNoteTop = await list.evaluate((scroller) =>
    Math.min(
      ...[...scroller.querySelectorAll<HTMLElement>('[data-item-index]')]
        .filter((row) => row.querySelector('[data-testid="love-note-text"]'))
        .map((row) => row.getBoundingClientRect().top)
    )
  );
  const shown =
    part === 'spinner'
      ? list.getByTestId('loading-spinner')
      : list.getByTestId('beginning-of-conversation').getByText(BEGINNING, { exact: true });
  await expect(shown).toBeVisible();
  const box = (await shown.boundingBox())!;
  return { listTop, firstNoteTop, partTop: box.y, partBottom: box.y + box.height };
}

test.describe('The top of the Love Notes thread', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  for (const screen of SCREENS) {
    test(`[P1] DW-624 ${screen.name}: the spinner and the beginning sentence end above the first note, 120px down`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }, testInfo) => {
      const stamp = randomUUID().slice(0, 8);
      // More than one page (50), so the thread opens with an older page to ask for
      const seeds: Seed[] = Array.from({ length: 60 }, (_, index) => ({
        content: `${stamp} note ${index}`,
        mine: index % 2 === 0,
      }));
      const newest = seeds[59].content;
      await seedThread(supabaseAdmin, cleanup, seeds);

      // GIVEN: the first older page is held
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      let asked = false;
      await page.route(LOVE_NOTES_READ, async (route) => {
        if (!isOlderNotesRead(route.request().url())) return route.continue();
        asked = true;
        await released;
        return route.continue();
      });
      cleanup.defer('release the held older page', async () => release());

      if (screen.sideColumn) {
        await openAt(page, screen.size, newest);
      } else {
        await page.setViewportSize(screen.size);
        await page.goto('/notes');
        await expect(page.getByTestId('love-note-text').filter({ hasText: newest })).toBeVisible();
      }

      // WHEN: the reader scrolls to the top and the list asks for the older page
      const list = threadScroller(page);
      await list.hover();
      await page.mouse.wheel(0, -100_000);
      await expect.poll(() => asked, { message: 'the older page is asked for' }).toBe(true);
      await expect(list.getByTestId('loading-spinner')).toBeVisible();
      await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0);
      await frames(page);

      // THEN: the spinner ends above the first note, which starts 120px down the list
      const loading = await topOfThread(page, 'spinner');
      expect(loading.partTop).toBeGreaterThanOrEqual(loading.listTop);
      expect(loading.partBottom).toBeLessThanOrEqual(loading.firstNoteTop);
      expectNear(loading.firstNoteTop - loading.listTop, THREAD_HEADER_HEIGHT);
      await expect(list.getByTestId('beginning-of-conversation')).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath(`thread-top-${screen.name}-spinner.png`) });

      // WHEN: the older pages land, down to the last one the server has
      release();
      await expect.poll(() => notesInStore(page)).toBeGreaterThanOrEqual(seeds.length);
      await expect(async () => {
        await page.mouse.wheel(0, -100_000);
        await expect(list.getByTestId('beginning-of-conversation')).toBeVisible({ timeout: 2_000 });
        expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
      }).toPass({ timeout: 30_000 });
      await expect(list.getByTestId('loading-spinner')).toHaveCount(0);
      await frames(page);

      // THEN: the sentence ends above the first note, which still starts 120px down
      const beginning = await topOfThread(page, 'sentence');
      expect(beginning.partTop).toBeGreaterThanOrEqual(beginning.listTop);
      expect(beginning.partBottom).toBeLessThanOrEqual(beginning.firstNoteTop);
      expectNear(beginning.firstNoteTop - beginning.listTop, THREAD_HEADER_HEIGHT);
      await page.screenshot({
        path: testInfo.outputPath(`thread-top-${screen.name}-beginning.png`),
      });
    });
  }
});
