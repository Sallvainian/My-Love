/**
 * E2E: tapping a reply's question box opens that day's reveal (epic
 * reply-in-love-notes, story 9.3; R5).
 *
 * One signed-in user on this worker's own pooled pair. Today and 35 earlier
 * days are seeded with both picks (`seedPairDays`, cleared before and after),
 * and three `love_notes` rows naming chosen days are inserted with the admin
 * client: today's sent by the user (an own note) and two earlier ones sent by
 * the partner (received notes), so both sides of the thread are tapped. The
 * earlier days are day 20 (inside the first 30 loaded, far enough down to start
 * below the fold) and day 33 (older than the first 30). Every note carries a
 * per-run stamp and is deleted by it at teardown; nothing here links, unlinks
 * or resets an account.
 *
 * 1. Today's box opens Daily showing the reveal; Back shows Love Notes.
 * 2. Day 20's box opens /partner/history with its row on screen; Back shows
 *    Love Notes.
 * 3. Day 33's box opens /partner/history, older days load until its row exists,
 *    and the row is on screen.
 * 4. Offline, with the day saved: the row is on screen.
 * 5. Offline, with the day not saved: the page opens at its top.
 * 6. See all still opens Past questions at its top.
 * 7. PR #595 retrospective R4: while today's own reply has its edit field open,
 *    a tap on its box does nothing (still Love Notes, the typed words kept, no
 *    place kept for Back); once the field is cancelled the same box opens the
 *    day and Back returns the reply where it was. At 390x844, with the page
 *    clock installed (a hold ends on it) at `clockAnchor()`, so the box opens
 *    Daily when that is today and Past questions when it is yesterday.
 *
 * Dev mode has no service worker, so a reload cannot happen while the context
 * is offline. The offline tests reload online with the thread and box reads
 * aborted, so the page runs from its saved copy, and then go offline.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { log } from '@seontechnologies/playwright-utils';
import { test as base, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIdsByDate,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { abortReads } from '../../support/helpers/abort-reads';
import {
  clockAnchor,
  isoDateDaysFromNow,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { boxOn, openNotes, tapBox } from '../../support/helpers/love-notes';
import {
  cancelEdit,
  editField,
  editingBubble,
  FRAME_MS,
  openEdit,
} from '../../support/helpers/love-notes-edit';
import {
  expectAtField,
  expectNear,
  goBackToNotes,
  topOf,
} from '../../support/helpers/love-notes-thread';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import {
  COUPLE_STREAK_READ,
  DAILY_DAY_BY_ID_READ,
  DAILY_HISTORY_READ,
  LOVE_NOTES_READ,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { PHONE_VIEWPORT } from '../../support/helpers/viewports';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

const DAYS = 35;
const NEAR = 20;
const FAR = 33;

interface Thread {
  stamp: string;
  today: { content: string; dayId: string };
  near: { content: string; dayId: string };
  far: { content: string; dayId: string };
}

const test = base.extend<{ thread: Thread }>({
  thread: async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const stamp = `E2E-REPLY-OPEN-${Date.now()}-${randomUUID().slice(0, 8)}`;
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    cleanup.defer('delete the notes this run inserted', async () => {
      // Closed first: the page can still be reading the thread.
      await page.context().close();
      const { error } = await supabaseAdmin
        .from('love_notes')
        .delete()
        .like('content', `%${stamp}%`)
        .in('from_user_id', [pair.userId, pair.partnerId]);
      if (error) throw error;
    });
    await seedPairDays(
      supabaseAdmin,
      pair,
      Array.from({ length: DAYS + 1 }, (_, daysAgo) => ({ daysAgo, picks: 'both' as const }))
    );

    const now = new Date();
    const ids = await readPairDayIdsByDate(supabaseAdmin, pair);
    const dayId = (daysAgo: number): string => {
      const id = ids[isoDateDaysFromNow(-daysAgo, now)];
      expect(id, `premise: day ${daysAgo} is seeded`).toBeTruthy();
      return id;
    };
    const thread: Thread = {
      stamp,
      today: { content: `${stamp} today`, dayId: dayId(0) },
      near: { content: `${stamp} near`, dayId: dayId(NEAR) },
      far: { content: `${stamp} far`, dayId: dayId(FAR) },
    };

    // Oldest day first, so the thread reads far, near, today.
    const rows = [
      { note: thread.far, from: pair.partnerId, to: pair.userId },
      { note: thread.near, from: pair.partnerId, to: pair.userId },
      { note: thread.today, from: pair.userId, to: pair.partnerId },
    ];
    for (const { note, from, to } of rows) {
      const { error } = await supabaseAdmin.from('love_notes').insert({
        from_user_id: from,
        to_user_id: to,
        content: note.content,
        couple_day_id: note.dayId,
        idempotency_key: randomUUID(),
      });
      expect(error).toBeNull();
    }

    await dismissWelcomeSplash(page);
    await use(thread);
  },
});

const rowOf = (page: Page, dayId: string) => page.locator(`[data-day-id="${dayId}"]`);

/** The saved `daily-days` entry ids. */
async function savedDayIds(page: Page): Promise<string[]> {
  return Object.values(
    (await savedLocalCopy<Record<string, { day_id: string }>>(page, 'daily-days')) ?? {}
  ).map((entry) => entry.day_id);
}

/** Reload online with the thread and box reads aborted, visit the Partner view, then go offline. */
async function reloadFromCopyThenOffline(page: Page): Promise<void> {
  const notes = await abortReads(page, LOVE_NOTES_READ);
  await abortReads(page, DAILY_DAY_BY_ID_READ);
  // The Partner view visited below must not save the history: its read never
  // answers, so the list holds only the saved days start-up laid on it (story
  // 15.6) when the offline tap opens the box's day.
  // playwright-utils deviation: a read held open has no interceptNetworkCall form; the route must be in place before the reload.
  await page.route(DAILY_HISTORY_READ, () => {});
  await abortReads(page, COUPLE_STREAK_READ);
  await page.reload();
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await recurseUntil(
    async () => notes.count(),
    (count) => {
      expect(count).toBeGreaterThan(0);
    }
  );
  // Open the Partner view while still online, as the offline Past questions specs
  // do, then return to Love Notes (the visit no longer loads code: Partner ships
  // with the app since epic 15 story 3).
  await navigateTo(page, 'partner');
  await expect(page.getByTestId('partner-view')).toBeVisible();
  await navigateTo(page, 'notes');
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await goOffline(page, true);
}

test.describe('Love Notes: tapping a reply question box', () => {
  test.describe.configure({ timeout: 120_000 });

  test("[P0] today's box opens Daily with the reveal, and Back shows Love Notes", async ({
    page,
    thread,
  }) => {
    await openNotes(page, thread.today.content);

    await log.step("Tapping today's box opens Daily");
    await boxOn(page, thread.today.content).click();
    await expect(page).toHaveURL(/\/daily$/);
    const streakUp = page.getByTestId('daily-streak-up');
    await expect(page.getByTestId('daily-reveal').or(streakUp)).toBeVisible();
    if (await streakUp.isVisible()) {
      await page.getByTestId('daily-streak-up-continue').click();
    }
    await expect(page.getByTestId('daily-reveal')).toBeVisible();

    await log.step('Back shows Love Notes');
    await page.goBack();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(page.getByTestId('love-notes-view')).toBeVisible();
    await expect(boxOn(page, thread.today.content)).toBeVisible();
  });

  test("[P0] an earlier day's box inside the first page opens Past questions at its row, and Back shows Love Notes", async ({
    page,
    thread,
  }) => {
    await openNotes(page, thread.near.content);

    await boxOn(page, thread.near.content).click();

    await expect(page).toHaveURL(/\/partner\/history$/);
    const row = rowOf(page, thread.near.dayId);
    await expect(row).toBeVisible();
    await expect(row).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY), 'the row was below the fold').toBeGreaterThan(0);

    await page.goBack();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(page.getByTestId('love-notes-view')).toBeVisible();
  });

  test('[P0] a box older than the first 30 days loads more days until its row is on screen', async ({
    page,
    thread,
  }) => {
    await openNotes(page, thread.far.content);

    await boxOn(page, thread.far.content).click();

    await expect(page).toHaveURL(/\/partner\/history$/);
    const row = rowOf(page, thread.far.dayId);
    await expect(row).toBeVisible();
    await expect(row).toBeInViewport();
    expect(
      await page.getByTestId('partner-history-row').count(),
      'older days were loaded past the first page'
    ).toBeGreaterThan(30);
  });

  test("[P1] offline, a saved day's box opens Past questions at its row", async ({
    page,
    thread,
  }) => {
    await log.step('Past questions is visited online once, so the day is saved');
    await page.goto('/partner/history');
    await expect(rowOf(page, thread.near.dayId)).toBeVisible();
    await recurseUntil(
      () => savedDayIds(page),
      (ids) => {
        expect(ids).toContain(thread.near.dayId);
      }
    );

    await log.step('Love Notes loads online and saves its boxes, then the page reloads offline');
    await navigateTo(page, 'notes');
    await expect(boxOn(page, thread.near.content)).toBeVisible();
    await recurseUntil(
      async () =>
        (
          await savedLocalCopy<Array<{ content: string; reply_day?: unknown }>>(page, 'love-notes')
        )?.find((note) => note.content === thread.near.content)?.reply_day ?? null,
      (replyDay) => {
        expect(replyDay).not.toBeNull();
      }
    );
    await reloadFromCopyThenOffline(page);
    await expect(boxOn(page, thread.near.content)).toBeVisible();
    // Start-up lays the saved done days on the list (story 15.6), so the box opens a
    // page that already holds its day; the offline read has nothing left to fill.
    expect(
      await page.evaluate(
        () => window.__APP_STORE__?.getState().dailyHistory?.map((row) => row.day_id) ?? null
      ),
      "premise: the list holds the saved days, the box's day among them"
    ).toContain(thread.near.dayId);

    await log.step("The day's box opens its row from the saved history");
    await boxOn(page, thread.near.content).click();
    await expect(page).toHaveURL(/\/partner\/history$/);
    const row = rowOf(page, thread.near.dayId);
    await expect(row).toBeVisible();
    await expect(row).toBeInViewport();
  });

  test("[P1] offline, a day that is not saved opens Past questions at its top", async ({
    page,
    thread,
  }) => {
    await log.step('Love Notes alone loads online: the box is saved, the day is not');
    await openNotes(page, thread.near.content);
    await recurseUntil(
      async () =>
        (
          await savedLocalCopy<Array<{ content: string; reply_day?: unknown }>>(page, 'love-notes')
        )?.find((note) => note.content === thread.near.content)?.reply_day ?? null,
      (replyDay) => {
        expect(replyDay).not.toBeNull();
      }
    );
    expect(await savedDayIds(page), 'premise: the day is not in the daily-days copy').not.toContain(
      thread.near.dayId
    );
    await reloadFromCopyThenOffline(page);
    await expect(boxOn(page, thread.near.content)).toBeVisible();

    await log.step('The box opens the page, which stays at its top');
    await boxOn(page, thread.near.content).click();
    await expect(page).toHaveURL(/\/partner\/history$/);
    await expect(page.getByTestId('partner-history-title')).toBeVisible();
    // Settled: the offline first read was refused and the saved days (none, or
    // only ones the app saved on its own) are on screen.
    await expect(page.getByTestId('partner-history-loading')).toHaveCount(0);
    await expect(rowOf(page, thread.near.dayId)).toHaveCount(0);
    // Gave up, rather than still waiting to jump to the row later.
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().partnerHistoryTarget))
      .toBeNull();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("[P0] PR #595 retrospective R4: while a reply's edit field is open its box does nothing, and Back is unaffected", async ({
    page,
    thread,
  }, testInfo) => {
    const anchor = clockAnchor();
    await page.clock.install({ time: anchor });
    await page.setViewportSize(PHONE_VIEWPORT);
    const reply = thread.today.content;
    // The box opens the day it names in Daily when that is the page's date, else in Past questions
    const opens = isoDateDaysFromNow(0, anchor) === isoDateDaysFromNow(0, new Date()) ? 'daily' : 'history';
    await openNotes(page, reply);
    // The boxes fill in after the notes and each grows its row: the hold below is
    // made at the bubble's place, so the thread is at its newest note first
    await expectAtField(page, reply);
    const keptPlace = () =>
      page.evaluate(() => window.__APP_STORE__?.getState().noteThreadPlace ?? null);

    // GIVEN: the reply's edit field is open, with words typed
    await openEdit(page, reply);
    const typed = `${thread.stamp} typed while open`;
    await editField(page).fill(typed);
    // The row is found by its open field: its words are in the field, not its text
    const box = page
      .getByTestId('love-note-message')
      .filter({ has: editingBubble(page) })
      .getByTestId('note-reply-box');
    await expect(box).toBeVisible();
    await expect(box, 'the box does nothing while the field is open').toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath('reply-box-while-editing-390x844.png') });

    // WHEN: the box is tapped, as a finger does, in its middle
    const area = (await box.boundingBox())!;
    await page.mouse.click(area.x + area.width / 2, area.y + area.height / 2);
    // Frames for anything the tap started to draw
    await page.clock.runFor(FRAME_MS * 3);

    // THEN: still Love Notes, the field open with the typed words, and no place kept for Back
    await expect(page).toHaveURL(/\/notes$/);
    await expect(editField(page)).toHaveValue(typed);
    expect(await keptPlace(), 'no place kept for Back').toBeNull();

    // WHEN: the field is cancelled and the box tapped again (the positive control)
    await cancelEdit(page).click();
    await expect(editField(page)).toHaveCount(0);
    await expect(boxOn(page, reply)).toBeEnabled();
    // Cancel shrinks the row a moment before the list moves to its new end: the
    // place Back returns to is read once the list is there
    await expectAtField(page, reply);
    const before = await topOf(page, reply);
    await tapBox(page, reply, opens);

    // THEN: it opened the day, and Back returns the reply where it was
    expect(await keptPlace(), 'the place was kept at the tap').not.toBeNull();
    await goBackToNotes(page, reply);
    await expect(async () => expectNear(await topOf(page, reply), before)).toPass();
    await expect(page.getByTestId('love-note-text').filter({ hasText: reply })).toHaveText(reply);
  });

  test('[P1] See all still opens Past questions at its top', async ({ page, thread }) => {
    expect(thread.stamp).toBeTruthy();
    await page.goto('/partner');
    await page.getByTestId('partner-past-questions-see-all').click();

    await expect(page).toHaveURL(/\/partner\/history$/);
    await expect(page.getByTestId('partner-history-row').first()).toBeVisible();
    await expect(page.getByTestId('partner-history-row')).toHaveCount(30);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(
      await page.evaluate(() => window.__APP_STORE__?.getState().partnerHistoryTarget)
    ).toBeNull();
  });
});
