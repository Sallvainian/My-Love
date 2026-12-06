/**
 * What the Love Notes first-frame specs share: their thread fixture (today and
 * three days ago both picked, a thread of 60 notes with a reply to each day)
 * and the small steps each way into Love Notes takes.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel. Shared by
 * `love-notes-first-frame.spec.ts` (the notes) and
 * `love-notes-saved-pictures.spec.ts` (their pictures); the edit's first-frame
 * spec (`love-notes-edit-first-frame.spec.ts`) uses its small steps. The steps
 * every screen's first-frame spec shares, `homeShown` and `reviewShot`, are in
 * `first-frame-steps.ts`.
 */
import { randomUUID } from 'node:crypto';
import type { Page, TestInfo } from '@playwright/test';
import { expect } from '../merged-fixtures';
import {
  clearPairDays,
  readPairDayIdsByDate,
  seedPairDays,
} from '../factories/daily-question';
import { resolveWorkerPairIds } from '../factories/events';
import type { TypedSupabaseClient } from '../factories';
import type { Cleanup } from '../fixtures/cleanup';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from './events';
import { reviewShot } from './first-frame-steps';
import { installFirstFrames, letFramesPass } from './first-frames';
import { boxOn, uploadPicture } from './love-notes';
import { frames, seedThread, threadScroller, type Seed } from './love-notes-thread';
import { dismissWelcomeSplash } from './welcome-splash';

/** Notes in the thread: the newest page (50) is notes 10-59, notes 0-9 are an older page. */
export const TOTAL = 60;
/** The reply to today's question, and to the question three days ago (on screen at open). */
export const TODAY_REPLY = 56;
export const EARLIER_REPLY = 57;

export interface Fixture {
  stamp: string;
  userId: string;
  partnerId: string;
  oldest: string;
  newest: string;
  today: string;
  earlier: string;
  /** The picture notes by label: the note's text and the Storage path of its picture */
  pictures: Record<string, { content: string; path: string }>;
}

/**
 * Seed today and three days ago with both picks, and a thread of `TOTAL`
 * notes (replies at `TODAY_REPLY` and `EARLIER_REPLY`), all cleared at
 * teardown. `pictures` maps a note's index to a label: that note gets a
 * picture (the test PNG, uploaded to `love-notes-images` under its sender's
 * folder and removed at teardown) and the text `<stamp> <label>`.
 *
 * Also dismisses the welcome splash and installs the frame recorder, so call
 * it before the page's first navigation.
 */
export async function seedFirstFrameThread(
  page: Page,
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  testInfo: TestInfo,
  options: { stampPrefix: string; pictures?: Record<number, string> }
): Promise<Fixture> {
  await waitClearOfDailyTurns(testInfo);
  const pair = await resolveWorkerPairIds(supabaseAdmin);
  await clearPairDays(supabaseAdmin, pair);
  cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
  await seedPairDays(
    supabaseAdmin,
    pair,
    [0, 3].map((daysAgo) => ({ daysAgo, picks: 'both' as const }))
  );
  const now = new Date();
  const ids = await readPairDayIdsByDate(supabaseAdmin, pair);
  const dayId = (daysAgo: number): string => {
    const id = ids[isoDateDaysFromNow(-daysAgo, now)];
    expect(id, `premise: day ${daysAgo} is seeded`).toBeTruthy();
    return id;
  };

  const stamp = `${options.stampPrefix}-${randomUUID().slice(0, 8)}`;
  // The notes a test adds (an arrival, a send) carry the stamp too. Closed
  // first: the page can still be reading or sending.
  cleanup.defer('delete the notes this test added', async () => {
    await page.context().close();
    const { error } = await supabaseAdmin
      .from('love_notes')
      .delete()
      .like('content', `%${stamp}%`)
      .in('from_user_id', [pair.userId, pair.partnerId]);
    if (error) throw error;
  });

  const pictures: Fixture['pictures'] = {};
  const seeds: Seed[] = [];
  for (let index = 0; index < TOTAL; index++) {
    const mine = index % 2 === 0;
    const label = options.pictures?.[index];
    if (index === TODAY_REPLY) {
      seeds.push({ content: `${stamp} reply-today`, mine: false, dayId: dayId(0) });
    } else if (index === EARLIER_REPLY) {
      seeds.push({ content: `${stamp} reply-earlier`, mine: true, dayId: dayId(3) });
    } else if (label) {
      const content = `${stamp} ${label}`;
      const path = await uploadPicture(supabaseAdmin, cleanup, {
        folder: mine ? pair.userId : pair.partnerId,
        name: `${stamp}-${label}.png`,
      });
      pictures[label] = { content, path };
      seeds.push({ content, mine, imagePath: path });
    } else {
      seeds.push({ content: `${stamp} note ${index}`, mine });
    }
  }
  await seedThread(supabaseAdmin, cleanup, seeds);
  await dismissWelcomeSplash(page);
  await installFirstFrames(page);
  return {
    stamp,
    userId: pair.userId,
    partnerId: pair.partnerId,
    oldest: seeds[0].content,
    newest: seeds[TOTAL - 1].content,
    today: `${stamp} reply-today`,
    earlier: `${stamp} reply-earlier`,
    pictures,
  };
}

/** The text of the note carrying `content`. */
export const noteText = (page: Page, content: string) =>
  page.getByTestId('love-note-text').filter({ hasText: content });

/** A screenshot of Love Notes as it first shows, for the review. */
export async function firstFrameShot(page: Page, testInfo: TestInfo, way: string) {
  await reviewShot(page, testInfo, `first-frame-${way}`, {
    shows: [page.getByTestId('love-notes-view')],
  });
}

/**
 * The opening has finished: `shows` is in view, the opening's refresh has
 * settled, the feed line shows (`offline`: the partner's name, since the feed
 * cannot connect), and late frames are in.
 */
export async function openingSettled(
  page: Page,
  shows: string,
  options: { offline?: boolean } = {}
) {
  await expect(noteText(page, shows)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
    .toBe(false);
  if (options.offline) {
    await expect(page.getByTestId('notes-partner-name')).not.toBeEmpty();
  } else {
    await expect(page.getByTestId('notes-partner-connected')).toBeVisible();
  }
  await letFramesPass(page, 30);
}

/** The partner's name in the partner row, once the opening has finished. */
export async function partnerNameShown(page: Page): Promise<string> {
  return (await page.getByTestId('notes-partner-name').textContent()) ?? '';
}

/**
 * Scroll the thread up a little, so the reply's box stays in view but the
 * newest note does not: Back then restores a place that is not the end.
 */
export async function scrollOffNewest(page: Page, fixture: { newest: string }, reply: string) {
  await threadScroller(page).hover();
  await page.mouse.wheel(0, -200);
  await letFramesPass(page, 10);
  await expect(noteText(page, fixture.newest)).not.toBeInViewport();
  await expect(boxOn(page, reply)).toBeInViewport({ ratio: 1 });
}

/** Scroll the thread by `delta` px steps until `done`, a frame after each; at most 300 steps. */
export async function scrollUntil(
  page: Page,
  delta: number,
  done: () => Promise<boolean>
): Promise<void> {
  for (let step = 0; step < 300 && !(await done()); step++) {
    await page.mouse.wheel(0, delta);
    await frames(page);
  }
}
