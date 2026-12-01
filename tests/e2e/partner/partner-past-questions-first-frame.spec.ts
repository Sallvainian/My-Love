/**
 * E2E: Partner's Past questions card and the Past questions page show the saved
 * answered days on their first frame (epic 15, story 6).
 *
 * The worker pair's 3 done days are seeded and loaded online once, so the
 * `daily-days` copy holds them. Each way in is then recorded frame by frame
 * (`tests/support/helpers/first-frames.ts`), once with the history read held
 * (the server is slow) and once aborted (the server fails):
 *  - a dock tap to Partner;
 *  - See all from the card;
 *  - a reload on `/partner`;
 *  - a reload on `/partner/history`.
 * From the action (for a reload, the first frame with the dock) every frame is
 * the previous screen or the card / the page with the saved rows: never
 * "Loading your past questions...", the empty card, or Partner without its card.
 * Each way saves a screenshot of the first frame showing the card or the page.
 *
 * Also: the server's answer replaces the saved rows and is saved in their place
 * (a new date and a date re-seeded under a new `day_id`); a pair the account is
 * no longer in never shows (a relink, recorded over reloads); and with nothing
 * saved the page keeps its loading card until the server answers.
 *
 * Accounts: all but the relink test use this worker's pooled pair, whose days
 * are cleared before and after; the relink test makes throwaway accounts.
 */
import type { Page, TestInfo } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIdsByDate,
  readPairQuestionsByDay,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { abortReads } from '../../support/helpers/abort-reads';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
  type Frame,
  type Recording,
} from '../../support/helpers/first-frames';
import {
  forgetSavedCopy,
  savedDailyDays,
  savedDoneDayCount,
  savedLocalCopy,
} from '../../support/helpers/local-copy';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { DAILY_DAY_READ, DAILY_HISTORY_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { createThrowaway, linkThrowaways, signIn } from '../../support/helpers/throwaway-account';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The test ids each frame reports on. */
const WATCHED = [
  'partner-past-questions',
  'partner-history-row',
  'partner-history-loading',
  'partner-history-empty',
  'partner-view',
  'home-view',
] as const;

/** The history read, held until `release()` (the server is slow) or aborted (it fails). */
interface HistoryRead {
  /** How many history requests the route has taken */
  count: () => number;
  /** Let held requests through; nothing for an aborted read */
  release: () => void;
}

type Mode = 'held' | 'aborted';

async function interceptHistory(page: Page, mode: Mode): Promise<HistoryRead> {
  if (mode === 'aborted') {
    return { ...(await abortReads(page, DAILY_HISTORY_READ)), release: () => {} };
  }
  let taken = 0;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(DAILY_HISTORY_READ, async (route) => {
    taken += 1;
    await gate;
    // The page may be gone when the gate opens at teardown
    await route.continue().catch(() => {});
  });
  return { count: () => taken, release };
}

/** The route took more requests than `before`: the read really was held or aborted. */
async function readsPast(read: HistoryRead, before: number) {
  await recurseUntil(
    async () => read.count(),
    (count) => {
      expect(count).toBeGreaterThan(before);
    }
  );
}

const WAYS = ['dock tap', 'See all', 'reload on Partner', 'reload on Past questions'] as const;
type Way = (typeof WAYS)[number];

/** What is wrong with a frame from the action on, or null. */
function faultOf(frame: Frame, way: Way): string | null {
  const has = (id: string) => frame.present.includes(id);
  if (has('partner-history-loading')) return 'the Past questions loading card shows';
  if (has('partner-history-empty')) return 'the "No past questions yet" card shows';
  switch (way) {
    case 'dock tap':
      return has('home-view') || (has('partner-view') && has('partner-past-questions'))
        ? null
        : 'neither Home nor Partner with its Past questions card is drawn';
    case 'See all':
      return has('partner-past-questions') || has('partner-history-row')
        ? null
        : 'neither the card nor the page rows are drawn';
    case 'reload on Partner':
      return has('partner-view') && has('partner-past-questions')
        ? null
        : 'Partner is drawn without its Past questions card';
    case 'reload on Past questions':
      return has('partner-history-row') ? null : 'the Past questions page has no rows';
  }
}

/** Every frame from the action on shows the previous screen or the saved days. */
function expectSavedDaysAtOnce(recording: Recording, way: Way) {
  const { frames, actionAt } = recording;
  const reload = way.startsWith('reload');
  let first: number;
  if (reload) {
    first = frames.findIndex((frame) => frame.dock);
  } else {
    expect(actionAt, 'premise: the action was recorded').not.toBeNull();
    first = frames.findIndex((frame) => frame.t > actionAt!);
  }
  expect(first, 'a frame after the action is recorded').toBeGreaterThanOrEqual(0);
  const faults: string[] = [];
  frames.forEach((frame, index) => {
    if (index < first) return;
    const fault = faultOf(frame, way);
    if (fault) faults.push(`frame ${index} (${Math.round(frame.t - frames[0].t)} ms): ${fault}`);
  });
  expect(faults, `every frame after the ${way} shows the saved days`).toEqual([]);
}

/** A screenshot of the card or the page as it first shows, for the review. */
async function firstFrameShot(page: Page, testInfo: TestInfo, name: string) {
  await expect(page.getByTestId('home-view')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath(`first-frame-${name}.png`) });
}

/** The 3 saved days show on the card (`rows`) or on the page, with no loading card. */
async function expectThreeRows(page: Page, way: Way) {
  const onPage = way === 'See all' || way === 'reload on Past questions';
  const rowId = onPage ? 'partner-history-row' : 'partner-past-question';
  await expect(page.getByTestId(rowId)).toHaveCount(3);
  await expect(page.getByTestId('partner-history-loading')).toHaveCount(0);
}

/** The worker pair's 3 done days are saved in the copy. */
async function threeDaysSaved(page: Page, partnerId: string) {
  await recurseUntil(
    () => savedDoneDayCount(page, partnerId),
    (count) => {
      expect(count).toBe(3);
    }
  );
}

const test = base.extend<{ seeded: { partnerId: string; userId: string } }>({
  seeded: [
    async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
      await waitClearOfDailyTurns(testInfo);
      const pair = await resolveWorkerPairIds(supabaseAdmin);
      await clearPairDays(supabaseAdmin, pair);
      cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
      await seedPairDays(
        supabaseAdmin,
        pair,
        [1, 2, 3].map((daysAgo) => ({ daysAgo, picks: 'both' as const }))
      );
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: [...WATCHED] });
      // Visit Partner online once, so the copy holds the 3 days
      await page.goto('/partner');
      await expect(page.getByTestId('partner-past-question')).toHaveCount(3);
      await threeDaysSaved(page, pair.partnerId);
      await use({ partnerId: pair.partnerId, userId: pair.userId });
    },
    { auto: true },
  ],
});

test.describe('Past questions open on the saved days', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const mode of ['held', 'aborted'] as const) {
    for (const way of WAYS) {
      test(`[P0] ${way}, history read ${mode}`, async ({ page }, testInfo) => {
        const read = await interceptHistory(page, mode);
        let before = read.count();
        const recorded = async (action: () => Promise<void>, reload = false) => {
          if (reload) await startFramesOnNextLoad(page);
          else await startFrames(page);
          before = read.count();
          await action();
        };

        if (way === 'dock tap') {
          await page.goto('/');
          await homeShown(page);
          await recorded(() => navigateTo(page, 'partner'));
        } else if (way === 'See all') {
          // Partner's own load is recorded too: the card is up from the first frame
          await startFramesOnNextLoad(page);
          await page.goto('/partner');
          await expect(page.getByTestId('partner-past-question')).toHaveCount(3);
          await readsPast(read, 0);
          await letFramesPass(page, 60);
          expectSavedDaysAtOnce(await stopRecording(page), 'reload on Partner');
          await recorded(() => page.getByTestId('partner-past-questions-see-all').click());
          // The click starts no read: the one the page's load started is the held one
          before = 0;
        } else if (way === 'reload on Partner') {
          await page.goto('/partner');
          await expect(page.getByTestId('partner-past-question')).toHaveCount(3);
          await recorded(() => page.reload().then(() => undefined), true);
        } else {
          await page.goto('/partner/history');
          await expect(page.getByTestId('partner-history-row')).toHaveCount(3);
          await recorded(() => page.reload().then(() => undefined), true);
        }

        await expectThreeRows(page, way);
        await firstFrameShot(page, testInfo, `${way.replaceAll(' ', '-')}-${mode}`);
        // The read was really held or aborted, so the rows came from the copy
        await readsPast(read, before);
        // Late frames, and the screen's own refresh, are in the recording
        await letFramesPass(page, 60);
        expectSavedDaysAtOnce(await stopRecording(page), way);

        read.release();
        await expectThreeRows(page, way);
      });
    }
  }

  test("[P0] the server's new and re-seeded dates replace the saved rows and are saved", async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const read = await interceptHistory(page, 'held');
    // Today's day is assigned by Daily's read, which would race the clear and re-seed below
    await abortReads(page, DAILY_DAY_READ);

    await page.goto('/partner/history');
    await expect(page.getByTestId('partner-history-row')).toHaveCount(3);
    await readsPast(read, 0);
    const oldIds = await readPairDayIdsByDate(supabaseAdmin, pair);

    // The server now has a fourth date, and every date under a new day_id
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(
      supabaseAdmin,
      pair,
      [1, 2, 3, 4].map((daysAgo) => ({ daysAgo, picks: 'both' as const }))
    );
    const newIds = await readPairDayIdsByDate(supabaseAdmin, pair);
    const doneDates = [1, 2, 3, 4].map((daysAgo) => isoDateDaysFromNow(-daysAgo, new Date()));
    // The app may have assigned today's day too; only the seeded dates are done days
    const questions = (await readPairQuestionsByDay(supabaseAdmin, pair)).filter((question) =>
      doneDates.includes(question.day)
    );
    expect(questions).toHaveLength(4);
    for (const date of Object.keys(oldIds)) {
      if (!(date in newIds)) continue;
      expect(newIds[date], `premise: ${date} has a new day_id`).not.toBe(oldIds[date]);
    }

    // Still the saved rows while the server has not answered
    await expect(page.getByTestId('partner-history-row')).toHaveCount(3);
    read.release();

    const rows = page.getByTestId('partner-history-row');
    await expect(rows).toHaveCount(4);
    for (const [index, question] of questions.entries()) {
      await expect(rows.nth(index).getByTestId('partner-history-question')).toHaveText(
        `${question.this} or ${question.that}?`
      );
    }
    await recurseUntil(
      async () => (await savedDailyDays(page)).map((entry) => entry.day_id),
      (ids) => {
        for (const date of doneDates) {
          expect(ids, `the copy holds ${date}'s new day_id`).toContain(newIds[date]);
        }
        for (const [date, id] of Object.entries(oldIds)) {
          if (!(date in newIds)) continue;
          expect(ids, `the copy dropped ${date}'s old day_id`).not.toContain(id);
        }
      }
    );
  });

  test('[P1] with nothing saved the page shows the loading card until the server answers', async ({
    page,
  }) => {
    // Home reads no history, and Daily's read is aborted, so nothing in the new
    // document writes the `daily-days` copy again after it is forgotten
    await abortReads(page, DAILY_DAY_READ);
    await page.goto('/');
    await homeShown(page);
    await forgetSavedCopy(page, 'daily-days');
    expect(await savedLocalCopy(page, 'daily-days'), 'premise: nothing is saved').toBeNull();
    const read = await interceptHistory(page, 'held');
    await page.goto('/partner/history');
    await readsPast(read, 0);

    await expect(page.getByTestId('partner-history-loading')).toBeVisible();
    await expect(page.getByTestId('partner-history-row')).toHaveCount(0);

    read.release();
    await expect(page.getByTestId('partner-history-row')).toHaveCount(3);
    await expect(page.getByTestId('partner-history-loading')).toHaveCount(0);
  });
});

base.describe('Past questions after a relink', () => {
  // Signs in as its own throwaway accounts, not the worker's pool account.
  base.use({ authSessionEnabled: false });
  base.describe.configure({ timeout: 180_000 });

  base('[P1] no frame shows a day of the earlier pairing', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const a = await createThrowaway(supabaseAdmin, cleanup, 'a');
    const b = await createThrowaway(supabaseAdmin, cleanup, 'b');
    const c = await createThrowaway(supabaseAdmin, cleanup, 'c');
    await linkThrowaways(supabaseAdmin, a.userId, b.userId);
    await seedPairDays(
      supabaseAdmin,
      { userId: a.userId, partnerId: b.userId },
      [1, 2, 3].map((daysAgo) => ({ daysAgo, picks: 'both' as const }))
    );

    await dismissWelcomeSplash(page);
    await installFirstFrames(page, { watch: [...WATCHED] });
    await signIn(page, a);
    await navigateTo(page, 'partner');
    await expect(page.getByTestId('partner-past-question')).toHaveCount(3);
    await recurseUntil(
      () => savedDoneDayCount(page, b.userId),
      (count) => {
        expect(count).toBe(3);
      }
    );

    // The pair changes: A is now linked to C, and A sees C on Partner online once
    for (const id of [a.userId, b.userId, c.userId]) {
      const { error } = await supabaseAdmin.from('users').update({ partner_id: null }).eq('id', id);
      if (error) throw new Error(`unlink: ${error.message}`);
    }
    await linkThrowaways(supabaseAdmin, a.userId, c.userId);
    await navigateTo(page, 'home');
    await navigateTo(page, 'partner');
    await expect(page.getByRole('heading', { level: 1, name: c.name })).toBeVisible();
    await recurseUntil(
      async () =>
        (await savedLocalCopy<{ partner?: { id: string } }>(page, 'partner'))?.partner?.id,
      (id) => {
        expect(id).toBe(c.userId);
      }
    );

    const read = await interceptHistory(page, 'held');
    for (const path of ['/partner', '/partner/history']) {
      await page.goto(path);
      await expect(
        path === '/partner'
          ? page.getByRole('heading', { level: 1, name: c.name })
          : page.getByTestId('partner-history')
      ).toBeVisible();
      await startFramesOnNextLoad(page);
      const before = read.count();
      await page.reload();
      await readsPast(read, before);
      await letFramesPass(page, 60);
      const { frames } = await stopRecording(page);
      const shown = frames.filter(
        (frame) =>
          frame.present.includes('partner-past-questions') ||
          frame.present.includes('partner-history-row')
      );
      expect(shown, `no frame after a reload on ${path} shows a day of A and B`).toEqual([]);
    }
    read.release();
    // The copy still holds the earlier pairing, hidden by the filter
    expect(await savedDoneDayCount(page, b.userId)).toBe(3);
  });
});
