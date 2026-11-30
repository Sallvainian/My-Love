/**
 * E2E: a half-written love note survives leaving Love Notes (epic
 * backlog-fixes, story 13.4).
 *
 * The composer's text and picture live in the store, not in the composer, so
 * tapping a reply's question box (Daily, or Past questions), going Back, or
 * leaving Love Notes through the dock and returning finds the note as it was.
 *
 * One signed-in user on this worker's own pooled pair. Today and the day before
 * are seeded with both picks (`seedPairDays`, cleared before and after), and
 * two `love_notes` rows naming those days are inserted with the admin client,
 * each stamped per run and deleted by the stamp at teardown. Nothing here
 * links, unlinks or resets an account.
 *
 * 1. Today's box opens Daily; Back shows the same text and picture preview.
 * 2. Day 1's box opens Past questions; Back shows the same text and preview.
 * 3. Another dock view and back shows the same text and preview.
 * 4. The kept note sends once, with its text and picture, and the composer
 *    empties; the partner's own context shows it once. It is sent with the reply bar
 *    from Daily's reveal, so it also names today's day and carries its box.
 *
 * Sign-out is proven at the store and component level
 * (`signOutClearsAccountState.test.ts`, `MessageInput.keptDraft.test.tsx`): a
 * pooled worker account signing out revokes the session its storage state holds.
 *
 * The upload Edge Function runs only in the `api` project's CI leg, so its call
 * is answered with `fakeUpload`, as in `love-notes-picture-only.spec.ts`.
 *
 * playwright-utils deviation: the library has no two-context helper, so the
 * receiving context is opened with `browser.newContext`.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { test as base, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIdsByDate,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { closeContext } from '../../support/fixtures/cleanup';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  attachPicture,
  boxOn,
  deleteNoteAndObject,
  fakeUpload,
  notesAtPath,
  openNotes,
} from '../../support/helpers/love-notes';
import { navigateTo } from '../../support/helpers/navigation';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

interface Thread {
  stamp: string;
  today: { content: string; dayId: string };
  yesterday: { content: string; dayId: string };
}

const test = base.extend<{ thread: Thread }>({
  thread: async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
    // Seeds and taps today and yesterday by the host date, so stay clear of a turn.
    await waitClearOfDailyTurns(testInfo);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const stamp = `E2E-KEPT-DRAFT-${Date.now()}-${randomUUID().slice(0, 8)}`;
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    cleanup.defer('delete the notes this run inserted or sent', async () => {
      // Closed first: the page can still be reading the thread.
      await page.context().close();
      const { error } = await supabaseAdmin
        .from('love_notes')
        .delete()
        .like('content', `%${stamp}%`)
        .in('from_user_id', [pair.userId, pair.partnerId]);
      if (error) throw error;
    });
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 0, picks: 'both' as const },
      { daysAgo: 1, picks: 'both' as const },
    ]);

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
      yesterday: { content: `${stamp} yesterday`, dayId: dayId(1) },
    };
    for (const note of [thread.yesterday, thread.today]) {
      const { error } = await supabaseAdmin.from('love_notes').insert({
        from_user_id: pair.partnerId,
        to_user_id: pair.userId,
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

const composerInput = (page: Page) => page.getByLabel('Love note message input');

/** Write a note and attach a picture. */
async function writeDraft(page: Page, text: string): Promise<void> {
  await composerInput(page).fill(text);
  await attachPicture(page);
}

/** Love Notes is showing again with the draft as it was left. */
async function expectDraftKept(page: Page, text: string): Promise<void> {
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await expect(composerInput(page)).toHaveValue(text);
  await expect(page.getByAltText('Selected image preview')).toBeVisible();
}

test.describe('Love Notes: a half-written note is kept', () => {
  test.describe.configure({ timeout: 120_000 });

  test("[P0] today's box opens Daily, and Back finds the same text and picture", async ({
    page,
    thread,
  }) => {
    const text = `${thread.stamp} kept via daily`;
    await openNotes(page, thread.today.content);
    await writeDraft(page, text);

    await boxOn(page, thread.today.content).click();
    await expect(page).toHaveURL(/\/daily$/);
    const streakUp = page.getByTestId('daily-streak-up');
    await expect(page.getByTestId('daily-reveal').or(streakUp)).toBeVisible();
    if (await streakUp.isVisible()) {
      await page.getByTestId('daily-streak-up-continue').click();
    }
    await expect(page.getByTestId('daily-reveal')).toBeVisible();

    await page.goBack();

    await expectDraftKept(page, text);
  });

  test("[P0] an earlier day's box opens Past questions, and Back finds the same text and picture", async ({
    page,
    thread,
  }) => {
    const text = `${thread.stamp} kept via history`;
    await openNotes(page, thread.yesterday.content);
    await writeDraft(page, text);

    await boxOn(page, thread.yesterday.content).click();
    await expect(page).toHaveURL(/\/partner\/history$/);
    await expect(page.locator(`[data-day-id="${thread.yesterday.dayId}"]`)).toBeVisible();

    await page.goBack();

    await expectDraftKept(page, text);
  });

  test('[P0] leaving through the dock and returning finds the same text and picture', async ({
    page,
    thread,
  }) => {
    const text = `${thread.stamp} kept via dock`;
    await openNotes(page, thread.today.content);
    await writeDraft(page, text);

    await navigateTo(page, 'partner');
    await expect(page.getByTestId('partner-view')).toBeVisible();
    await navigateTo(page, 'notes');

    await expectDraftKept(page, text);
  });

  test("[P0] the kept note sends once with its text and picture, and shows once, with the reply's box, in the partner's thread", async ({
    page,
    browser,
    baseURL,
    supabaseAdmin,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    thread,
    cleanup,
  }) => {
    // Depended on for its side effect: it writes the partner's storage state.
    expect(partnerAuthToken).not.toBe('');
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const path = `${pair.userId}/e2e-kept-draft-${randomUUID()}.jpg`;
    const text = `${thread.stamp} kept and sent`;
    cleanup.defer('delete the kept note and its object', () =>
      deleteNoteAndObject(supabaseAdmin, path)
    );
    await fakeUpload(page, supabaseAdmin, path);

    await openNotes(page, thread.today.content);
    await writeDraft(page, text);
    await boxOn(page, thread.today.content).click();
    await expect(page).toHaveURL(/\/daily$/);
    const streakUp = page.getByTestId('daily-streak-up');
    await expect(page.getByTestId('daily-reveal').or(streakUp)).toBeVisible();
    if (await streakUp.isVisible()) {
      await page.getByTestId('daily-streak-up-continue').click();
    }
    await expect(page.getByTestId('daily-reveal')).toBeVisible();
    // Today's writer gets the write-a-question sheet over the reveal once Daily's
    // own read answers; Escape hides it for this visit and saves nothing.
    const ownIsWriter =
      (await readPairDayWriter(supabaseAdmin, pair, isoDateDaysFromNow(0, new Date()))) ===
      pair.userId;
    if (ownIsWriter) {
      const writeSheet = page.getByTestId('daily-write-sheet');
      await expect(writeSheet).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(writeSheet).toHaveCount(0);
    }

    // Reply from the reveal: Love Notes opens with the reply bar, and the kept
    // note is still in the composer.
    await page.getByTestId('daily-reply').click();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(page.getByTestId('note-reply-bar')).toBeVisible();
    await expectDraftKept(page, text);

    await page.getByLabel('Send message', { exact: true }).click();

    // The composer empties only once the send settled; the row has the text
    // and the picture's path, exactly once.
    await expect(page.getByAltText('Selected image preview')).toHaveCount(0);
    await expect(composerInput(page)).toHaveValue('');
    await recurseUntil(
      () => notesAtPath(supabaseAdmin, path),
      (rows) => {
        expect(rows).toEqual([
          expect.objectContaining({
            from_user_id: pair.userId,
            to_user_id: pair.partnerId,
            content: text,
            image_url: path,
            couple_day_id: thread.today.dayId,
          }),
        ]);
      }
    );

    // The partner's own context loads Love Notes and shows it once.
    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(partnerPage);
    await partnerPage.goto('/notes');
    await expect(partnerPage.getByTestId('love-notes-view')).toBeVisible();
    await expect(
      partnerPage.getByTestId('love-note-message').filter({ hasText: text })
    ).toHaveCount(1);
    await expect(
      partnerPage
        .getByTestId('love-note-message')
        .filter({ hasText: text })
        .getByTestId('note-reply-box')
    ).toBeVisible();
  });
});
