/**
 * E2E: a text reply sent from Daily's reveal shows with its question in both
 * partners' Love Notes (epic reply-in-love-notes, story 9.1; R1, R2, R3).
 *
 * Two pages on this worker's own pooled pair, with one earlier day seeded
 * (`seedPairDays`, cleared before and after) so today's day, picked through
 * the UI (own `this`, partner `that`), shows the reveal on both. Every note
 * carries a per-run stamp and is deleted by it at teardown; nothing here links,
 * unlinks or resets an account.
 *
 * 1. The reveal's Reply opens Love Notes with the bar (question, "You: X",
 *    "<partner>: Y"); X stops it; the bar survives a view change and is gone
 *    after a reload.
 * 2. A note sent after X has no box on either side.
 * 3. A reply stores the day id, shows the box live on the partner's side with
 *    the picks named from their side, and both boxes survive a reload; a second
 *    reply to the day shows the full box too.
 * 4. Offline, boxes still show after a load on both sides (the partner's from
 *    the saved copy alone), and a reply written offline waits with its box,
 *    then arrives with it.
 *
 * A picture reply (story 9.2) is a second describe on the same set-up. The
 * upload Edge Function runs only in the `api` project's CI leg, so its call is
 * answered by the shared `fakeUpload` (the body is stored in the bucket through
 * the service client under a per-test path), and teardown deletes the note and
 * object by that path.
 *
 * 5. Picture + text, and picture alone: the sender's note shows the box, the
 *    partner gets it live with the box from their side, both after a reload;
 *    the bar is gone and the next note has no box.
 * 6. Offline with the bar, a picture is refused with the standard message,
 *    nothing is stored and the bar stays.
 * 7. An upload that fails leaves a failed note with Retry; with the upload
 *    answered, Retry shows picture and box on both sides.
 */
import { randomUUID } from 'node:crypto';
import type { Page, Route } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { interceptNetworkCall as observeOn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { log } from '@seontechnologies/playwright-utils';
import { test as base, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIds,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import type { TypedSupabaseClient } from '../../support/factories';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { closeContext } from '../../support/fixtures/cleanup';
import { closeAfterPickSheet } from '../../support/helpers/after-pick-sheet';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  attachPicture,
  deleteNoteAndObject,
  fakeUpload,
  noteBubble,
  notesAtPath,
  UPLOAD_FUNCTION,
} from '../../support/helpers/love-notes';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { observeReadAfterNavigation } from '../../support/helpers/read-after-navigation';
import {
  DAILY_DAY_READ,
  DAILY_PICK_SEND,
  LOVE_NOTES_READ,
  SECOND_CONTEXT_READ_TIMEOUT,
} from '../../support/helpers/reads';
import { NOTES_SUBSCRIBED_LOG } from '../../support/helpers/request-tracker';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissStreakUp } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

interface ReplySetup {
  own: Page;
  partner: Page;
  ownName: string;
  partnerName: string;
  /** The id of today's `couple_days` row. */
  dayId: string;
  /** What the day's question and picks read as. */
  thisText: string;
  thatText: string;
  /** A per-run stamp every note this run sends carries. */
  stamp: string;
}

/** A picked option and the server's answer. */
async function pick(page: Page, option: 'this' | 'that'): Promise<void> {
  await page.getByTestId(`daily-option-${option}`).click();
  const sent = observeOn({
    page,
    method: 'POST',
    url: DAILY_PICK_SEND,
    timeout: SECOND_CONTEXT_READ_TIMEOUT,
  });
  await page.getByTestId('daily-send-pick').click();
  expect((await sent).status).toBe(200);
}

/** The notes this run sent, newest last, with the day each names. */
async function storedNotes(
  supabaseAdmin: TypedSupabaseClient,
  stamp: string
): Promise<{ content: string; couple_day_id: string | null }[]> {
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .select('content, couple_day_id')
    .like('content', `%${stamp}%`)
    .order('created_at', { ascending: true });
  expect(error).toBeNull();
  return data ?? [];
}

const test = base.extend<{ setup: ReplySetup }>({
  setup: async (
    {
      page,
      browser,
      baseURL,
      supabaseAdmin,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    },
    use,
    testInfo
  ) => {
    await waitClearOfDailyTurns(testInfo);
    // Side effect: writes the partner identity's storage-state file.
    expect(partnerAuthToken).not.toBe('');

    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const stamp = `E2E-REPLY-${Date.now()}-${randomUUID().slice(0, 8)}`;
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 1, picks: 'both' }]);

    const names: Record<string, string> = {};
    for (const id of [pair.userId, pair.partnerId]) {
      const { data, error } = await supabaseAdmin
        .from('users')
        .select('display_name')
        .eq('id', id)
        .single();
      expect(error).toBeNull();
      names[id] = data?.display_name?.trim() ?? '';
      expect(names[id], "premise: this worker's pool pair have names").toBeTruthy();
    }

    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    // Closed before the clears below run: either page can still be sending.
    cleanup.defer('delete the notes this run sent', async () => {
      await page.context().close();
      await closeContext(partnerContext);
      const { error } = await supabaseAdmin
        .from('love_notes')
        .delete()
        .like('content', `%${stamp}%`)
        .in('from_user_id', [pair.userId, pair.partnerId]);
      if (error) throw error;
      expect(await storedNotes(supabaseAdmin, stamp), 'no note from this run may remain').toEqual([]);
    });
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(page);
    await dismissWelcomeSplash(partnerPage);

    // Both open Daily on today's day, so each device has its own day saved.
    for (const target of [page, partnerPage]) {
      const read = observeOn({
        page: target,
        method: 'POST',
        url: DAILY_DAY_READ,
        timeout: SECOND_CONTEXT_READ_TIMEOUT,
      });
      await target.goto('/daily');
      expect((await read).status).toBe(200);
      await expect(target.getByTestId('daily-question')).toBeVisible();
    }
    const thisText = await page.getByTestId('daily-option-this').innerText();
    const thatText = await page.getByTestId('daily-option-that').innerText();
    const ownIsWriter =
      (await readPairDayWriter(supabaseAdmin, pair, isoDateDaysFromNow(0, new Date()))) ===
      pair.userId;

    await log.step('Both pick (the worker This, the partner That) and see the reveal');
    await pick(page, 'this');
    await expect(page.getByTestId('daily-waiting')).toBeVisible();
    await closeAfterPickSheet(page, ownIsWriter, 'decline');
    await pick(partnerPage, 'that');
    await dismissStreakUp(partnerPage);
    if (!ownIsWriter) await partnerPage.getByTestId('daily-write-decline').click();
    await dismissStreakUp(page);
    await expect(page.getByTestId('daily-reveal')).toBeVisible();
    await expect(partnerPage.getByTestId('daily-reveal')).toBeVisible();

    const dayIds = await readPairDayIds(supabaseAdmin, pair);
    const todays = (await supabaseAdmin
      .from('couple_days')
      .select('id')
      .eq('day', isoDateDaysFromNow(0, new Date()))
      .in('id', dayIds)
      .single()).data;
    expect(todays?.id).toBeTruthy();

    await use({
      own: page,
      partner: partnerPage,
      ownName: names[pair.userId],
      partnerName: names[pair.partnerId],
      dayId: todays!.id,
      thisText,
      thatText,
      stamp,
    });
  },
});

/** Tap Reply on the reveal and land in Love Notes with the bar showing. */
async function startReply(page: Page): Promise<void> {
  await page.getByTestId('daily-reply').click();
  await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();
  await expect(page.getByTestId('note-reply-bar')).toBeVisible();
}

/** Send `content` from the composer and wait until it is stored (or, offline, shown). */
async function compose(page: Page, content: string): Promise<void> {
  const input = page.getByLabel('Love note message input');
  await input.fill(content);
  await page.getByLabel('Send message', { exact: true }).click();
  await expect(input).toHaveValue('');
}

/** The box on `note`: date line present, the question and both chips as read from that side. */
async function expectBox(
  note: ReturnType<typeof noteBubble>,
  { question, mine, theirs, theirName }: { question: string; mine: string; theirs: string; theirName: string }
): Promise<void> {
  await expect(note.getByTestId('note-reply-box')).toBeVisible();
  await expect(note.getByTestId('note-reply-box-date')).toHaveText(/^Daily question · [A-Z][a-z]{2} \d{1,2}$/);
  await expect(note.getByTestId('note-reply-box-question')).toHaveText(question);
  await expect(note.getByTestId('note-reply-box-mine')).toHaveText(`You: ${mine}`);
  await expect(note.getByTestId('note-reply-box-partner')).toHaveText(`${theirName}: ${theirs}`);
}

/** The partner's page on Love Notes with its live feed joined. */
async function openNotesJoined(page: Page): Promise<void> {
  const subscribed = page.waitForEvent('console', {
    predicate: (message) => NOTES_SUBSCRIBED_LOG.test(message.text()),
    timeout: 30_000,
  });
  const read = observeOn({
    page,
    method: 'GET',
    url: LOVE_NOTES_READ,
    timeout: SECOND_CONTEXT_READ_TIMEOUT,
  });
  await navigateTo(page, 'notes');
  await subscribed;
  expect((await read).status).toBe(200);
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
}

/**
 * Reload `page` on Love Notes and wait for its own thread read: the saved
 * thread draws the notes and their boxes at once, so a check after a reload
 * means the server's thread only once the store holds that answer. Armed before
 * the reload.
 */
async function reloadThread(page: Page): Promise<void> {
  const read = observeReadAfterNavigation(page, { method: 'GET', url: LOVE_NOTES_READ });
  await page.reload();
  expect((await read).status).toBe(200);
  await expect
    .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
    .toBe(false);
}

test.describe('Love Notes: a text reply from the reveal', () => {
  test.describe.configure({ timeout: 180_000 });

  test('[P0] the reply bar shows the question and picks, X stops it, a view change keeps it and a reload drops it', async ({
    setup: { own, partnerName, thisText, thatText },
  }) => {
    const question = `${thisText} or ${thatText}?`;

    await log.step('Reply on the reveal is the card\'s one action, full width');
    const reveal = own.getByTestId('daily-reveal');
    await expect(reveal.getByRole('button')).toHaveCount(1);
    await expect(own.getByTestId('daily-reply')).toHaveText('Reply in Love Notes');
    const cardWidth = (await reveal.boundingBox())!.width;
    expect((await own.getByTestId('daily-reply').boundingBox())!.width).toBeGreaterThan(cardWidth * 0.95);

    await log.step('Tapping it opens Love Notes with the bar');
    await startReply(own);
    await expect(own.getByTestId('note-reply-bar-question')).toHaveText(question);
    await expect(own.getByTestId('note-reply-bar-mine')).toHaveText(`You: ${thisText}`);
    await expect(own.getByTestId('note-reply-bar-partner')).toHaveText(`${partnerName}: ${thatText}`);
    expect((await own.getByTestId('note-reply-stop').boundingBox())!.width).toBeGreaterThanOrEqual(44);

    await log.step('The bar stays through another screen, and is gone after a reload');
    await navigateTo(own, 'home');
    await navigateTo(own, 'notes');
    await expect(own.getByTestId('note-reply-bar')).toBeVisible();
    await own.reload();
    await expect(own.getByTestId('love-notes-view')).toBeVisible();
    await expect(own.getByTestId('note-reply-bar')).toHaveCount(0);

    await log.step('X stops replying');
    await navigateTo(own, 'daily');
    await startReply(own);
    await own.getByRole('button', { name: 'Stop replying to the question' }).click();
    await expect(own.getByTestId('note-reply-bar')).toHaveCount(0);
  });

  test('[P0] a note sent after X has no box in either thread; a reply shows its box live, by side, after a reload and twice', async ({
    setup: { own, partner, ownName, partnerName, dayId, thisText, thatText, stamp },
    supabaseAdmin,
  }) => {
    const plain = `${stamp} plain`;
    const first = `${stamp} reply one`;
    const second = `${stamp} reply two`;
    const question = `${thisText} or ${thatText}?`;
    // The worker picked This and the partner That: each sees their own first.
    const ownSide = { question, mine: thisText, theirs: thatText, theirName: partnerName };
    const partnerSide = { question, mine: thatText, theirs: thisText, theirName: ownName };

    await openNotesJoined(partner);

    await log.step('A note sent after X is an ordinary note on both sides');
    await startReply(own);
    await own.getByTestId('note-reply-stop').click();
    await compose(own, plain);
    await expect(noteBubble(own, plain)).toBeVisible();
    await expect(noteBubble(partner, plain)).toBeVisible();
    await expect(noteBubble(own, plain).getByTestId('note-reply-box')).toHaveCount(0);
    await expect(noteBubble(partner, plain).getByTestId('note-reply-box')).toHaveCount(0);

    await log.step('A reply shows the box to the sender at once and the partner live');
    await navigateTo(own, 'daily');
    await startReply(own);
    await compose(own, first);
    await expect(own.getByTestId('note-reply-bar')).toHaveCount(0);
    await expectBox(noteBubble(own, first), ownSide);
    await expectBox(noteBubble(partner, first), partnerSide);
    await recurseUntil(
      () => storedNotes(supabaseAdmin, stamp),
      (rows) => {
        expect(rows.map((r) => [r.content, r.couple_day_id])).toEqual([
          [plain, null],
          [first, dayId],
        ]);
      }
    );

    await log.step('A second reply to the day shows the full box too');
    await navigateTo(own, 'daily');
    await startReply(own);
    await compose(own, second);
    await expectBox(noteBubble(own, second), ownSide);
    await expectBox(noteBubble(partner, second), partnerSide);
    await expectBox(noteBubble(own, first), ownSide);

    await log.step('After a reload both still see the boxes, from their own side');
    await reloadThread(own);
    await reloadThread(partner);
    for (const [page, side] of [
      [own, ownSide],
      [partner, partnerSide],
    ] as const) {
      await expectBox(noteBubble(page, first), side);
      await expectBox(noteBubble(page, second), side);
      await expect(noteBubble(page, plain).getByTestId('note-reply-box')).toHaveCount(0);
    }
  });

  test('[P1] the saved thread keeps the boxes offline, and a reply written offline waits with its box and arrives with it', async ({
    setup: { own, partner, ownName, partnerName, dayId, thisText, thatText, stamp },
    supabaseAdmin,
  }) => {
    const sent = `${stamp} sent`;
    const queued = `${stamp} written offline`;
    const question = `${thisText} or ${thatText}?`;
    const ownSide = { question, mine: thisText, theirs: thatText, theirName: partnerName };
    const partnerSide = { question, mine: thatText, theirs: thisText, theirName: ownName };

    await log.step('One reply is stored and both threads have loaded it');
    await startReply(own);
    await compose(own, sent);
    await expectBox(noteBubble(own, sent), ownSide);
    await openNotesJoined(partner);
    await expectBox(noteBubble(partner, sent), partnerSide);

    await log.step("The partner's box, read from their side, is saved and shows after a reload with no server answer");
    await recurseUntil(
      async () =>
        (await savedLocalCopy<Array<{ content: string; reply_day?: unknown }>>(partner, 'love-notes'))?.find(
          (note) => note.content === sent
        )?.reply_day ?? null,
      (v) => {
        expect(v).not.toBeNull();
      }
    );
    // Neither the thread nor the day answers, so the box can only come from the saved copy
    let partnerAbortedReads = 0;
    // playwright-utils deviation: the route must be installed before the reload and count and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await partner.route('**/rest/v1/love_notes*', (route) => {
      partnerAbortedReads += 1;
      return route.abort();
    });
    await partner.route('**/rest/v1/rpc/get_daily_day_by_id*', (route) => route.abort());
    await partner.reload();
    await expect(partner.getByTestId('love-notes-view')).toBeVisible();
    await recurseUntil(async () => partnerAbortedReads, (v) => { expect(v).toBeGreaterThan(0); });
    await goOffline(partner, true);
    await expectBox(noteBubble(partner, sent), partnerSide);
    await partner.unroute('**/rest/v1/love_notes*');
    await partner.unroute('**/rest/v1/rpc/get_daily_day_by_id*');
    await goOffline(partner, false);
    await navigateTo(partner, 'home');
    await openNotesJoined(partner);

    await log.step('Offline, reopening Love Notes still shows the box');
    await goOffline(own, true);
    await navigateTo(own, 'home');
    await navigateTo(own, 'notes');
    await expectBox(noteBubble(own, sent), ownSide);

    await log.step('A reply written offline shows waiting to send, with its box');
    await navigateTo(own, 'daily');
    await expect(own.getByTestId('daily-reveal')).toBeVisible();
    await startReply(own);
    await compose(own, queued);
    await expect(noteBubble(own, queued)).toContainText('Waiting to send');
    await expectBox(noteBubble(own, queued), ownSide);
    expect(await storedNotes(supabaseAdmin, stamp)).toEqual([{ content: sent, couple_day_id: dayId }]);

    await log.step('A reload that gets no server answer keeps both boxes, from the saved copy and the queue');
    // Dev mode has no service worker, so the reload runs online with every
    // love_notes call (the thread read and the send) aborted, then goes offline again.
    let abortedCalls = 0;
    // playwright-utils deviation: the route must be installed before the reload and count and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await own.route('**/rest/v1/love_notes*', (route) => {
      abortedCalls += 1;
      return route.abort();
    });
    await own.context().setOffline(false);
    await own.reload();
    await expect(own.getByTestId('love-notes-view')).toBeVisible();
    await recurseUntil(async () => abortedCalls, (v) => { expect(v).toBeGreaterThan(0); });
    await goOffline(own, true);
    await expectBox(noteBubble(own, sent), ownSide);
    await expect(noteBubble(own, queued)).toContainText('Waiting to send');
    await expectBox(noteBubble(own, queued), ownSide);
    expect(await storedNotes(supabaseAdmin, stamp)).toEqual([{ content: sent, couple_day_id: dayId }]);
    await own.unroute('**/rest/v1/love_notes*');

    await log.step('Back online it is sent with its day and shows its box on both sides');
    await goOffline(own, false);
    await recurseUntil(
      () => storedNotes(supabaseAdmin, stamp),
      (rows) => {
        expect(rows).toEqual([
          { content: sent, couple_day_id: dayId },
          { content: queued, couple_day_id: dayId },
        ]);
      },
      { timeout: 15_000 }
    );
    await expect(noteBubble(own, queued)).not.toContainText('Waiting to send');
    await expectBox(noteBubble(own, queued), ownSide);
    await expectBox(noteBubble(partner, queued), partnerSide);
  });
});

/** The picture's alt text: "Image from <name>: <caption>", or "Photo shared by <name>" with no caption. */
const PICTURE_ALT = /^(Image from .+|Photo shared by .+)$/;

/** A picture note on `page` that carries a question box. */
function pictureReplyOn(page: Page) {
  return page
    .getByTestId('love-note-message')
    .filter({ has: page.getByTestId('note-reply-box') })
    .filter({ has: page.getByRole('img', { name: PICTURE_ALT }) });
}

/** Attach the picture, type `content` (if any) and send; the composer clears once the send settles. */
async function sendPicture(page: Page, content: string): Promise<void> {
  await attachPicture(page);
  if (content) await page.getByLabel('Love note message input').fill(content);
  await page.getByLabel('Send message', { exact: true }).click();
  await expect(page.getByAltText('Selected image preview')).toHaveCount(0);
}

test.describe('Love Notes: a picture reply from the reveal', () => {
  test.describe.configure({ timeout: 180_000 });

  /** A per-test storage path in this worker's own folder, and its teardown. */
  async function picturePath(
    {
      own,
      supabaseAdmin,
      cleanup,
    }: {
      own: Page;
      supabaseAdmin: TypedSupabaseClient;
      cleanup: { defer: (name: string, fn: () => Promise<void>) => void };
    },
    name: string
  ): Promise<string> {
    const { userId } = await resolveWorkerPairIds(supabaseAdmin);
    const path = `${userId}/e2e-picture-reply-${name}-${randomUUID()}.jpg`;
    cleanup.defer('delete the picture note and its object', async () => {
      // The sender's context first, so nothing it still sends lands after the delete.
      await own.context().close();
      await deleteNoteAndObject(supabaseAdmin, path);
    });
    await fakeUpload(own, supabaseAdmin, path);
    return path;
  }

  test('[P0] a picture with text shows its box on the sender and live on the partner, after a reload, and closes the bar', async ({
    setup: { own, partner, ownName, partnerName, dayId, thisText, thatText, stamp },
    supabaseAdmin,
    cleanup,
  }) => {
    const text = `${stamp} picture reply`;
    const next = `${stamp} after the picture`;
    const question = `${thisText} or ${thatText}?`;
    const ownSide = { question, mine: thisText, theirs: thatText, theirName: partnerName };
    const partnerSide = { question, mine: thatText, theirs: thisText, theirName: ownName };
    const path = await picturePath({ own, supabaseAdmin, cleanup }, 'text');

    await openNotesJoined(partner);

    await log.step('A picture reply shows the box on the sender, and the bar is gone');
    await startReply(own);
    await sendPicture(own, text);
    await expect(own.getByTestId('note-reply-bar')).toHaveCount(0);
    await expectBox(noteBubble(own, text), ownSide);
    await expect(noteBubble(own, text).getByRole('img', { name: PICTURE_ALT })).toBeVisible();

    await log.step('It arrives live in the partner thread with the box from their side');
    await expectBox(noteBubble(partner, text), partnerSide);
    await expect(noteBubble(partner, text).getByRole('img', { name: PICTURE_ALT })).toBeVisible();
    expect(await notesAtPath(supabaseAdmin, path)).toEqual([
      expect.objectContaining({ content: text, couple_day_id: dayId }),
    ]);

    await log.step('The next note has no box');
    await compose(own, next);
    await expect(noteBubble(own, next)).toBeVisible();
    await expect(noteBubble(own, next).getByTestId('note-reply-box')).toHaveCount(0);
    await expect(noteBubble(partner, next)).toBeVisible();
    await expect(noteBubble(partner, next).getByTestId('note-reply-box')).toHaveCount(0);

    await log.step('After a reload both still see the picture and the box');
    await reloadThread(own);
    await reloadThread(partner);
    for (const [page, side] of [
      [own, ownSide],
      [partner, partnerSide],
    ] as const) {
      await expectBox(noteBubble(page, text), side);
      await expect(noteBubble(page, text).getByRole('img', { name: PICTURE_ALT })).toBeVisible();
      await expect(noteBubble(page, next)).toBeVisible();
      await expect(noteBubble(page, next).getByTestId('note-reply-box')).toHaveCount(0);
    }
  });

  test('[P0] a picture with no text shows its box on both sides', async ({
    setup: { own, partner, ownName, partnerName, dayId, thisText, thatText },
    supabaseAdmin,
    cleanup,
  }) => {
    const question = `${thisText} or ${thatText}?`;
    const ownSide = { question, mine: thisText, theirs: thatText, theirName: partnerName };
    const partnerSide = { question, mine: thatText, theirs: thisText, theirName: ownName };
    const path = await picturePath({ own, supabaseAdmin, cleanup }, 'only');

    await openNotesJoined(partner);
    await startReply(own);
    await sendPicture(own, '');

    await expect(own.getByTestId('note-reply-bar')).toHaveCount(0);
    await expect(pictureReplyOn(own)).toHaveCount(1);
    await expectBox(pictureReplyOn(own), ownSide);
    await expect(pictureReplyOn(partner)).toHaveCount(1);
    await expectBox(pictureReplyOn(partner), partnerSide);
    expect(await notesAtPath(supabaseAdmin, path)).toEqual([
      expect.objectContaining({ content: '', couple_day_id: dayId }),
    ]);

    await reloadThread(own);
    await reloadThread(partner);
    await expectBox(pictureReplyOn(own), ownSide);
    await expect(pictureReplyOn(partner)).toHaveCount(1);
    await expectBox(pictureReplyOn(partner), partnerSide);
  });

  test('[P1] offline, a picture reply is refused with the standard message, nothing is stored and the bar stays', async ({
    setup: { own, stamp },
    supabaseAdmin,
    cleanup,
  }) => {
    const text = `${stamp} offline picture`;
    const path = await picturePath({ own, supabaseAdmin, cleanup }, 'offline');

    await startReply(own);
    try {
      await goOffline(own, true);
      await attachPicture(own);
      await own.getByLabel('Love note message input').fill(text);
      await own.getByLabel('Send message', { exact: true }).click();

      await expect(
        own
          .getByRole('alert')
          .filter({ hasText: 'You are offline. Notes with a picture need a connection to send.' })
      ).toBeVisible();
      await expect(own.getByTestId('note-reply-bar')).toBeVisible();
      await expect(own.getByLabel('Love note message input')).toHaveValue(text);
      await expect(own.getByAltText('Selected image preview')).toBeVisible();
      await expect(noteBubble(own, text)).toHaveCount(0);
    } finally {
      await goOffline(own, false);
    }
    expect(await storedNotes(supabaseAdmin, stamp)).toEqual([]);
    expect(await notesAtPath(supabaseAdmin, path)).toEqual([]);
  });

  test('[P1] a failed upload keeps its box, and Retry shows picture and box in both threads', async ({
    setup: { own, partner, ownName, partnerName, dayId, thisText, thatText, stamp },
    supabaseAdmin,
    cleanup,
  }) => {
    const text = `${stamp} retried picture`;
    const question = `${thisText} or ${thatText}?`;
    const ownSide = { question, mine: thisText, theirs: thatText, theirName: partnerName };
    const partnerSide = { question, mine: thatText, theirs: thisText, theirName: ownName };
    const path = await picturePath({ own, supabaseAdmin, cleanup }, 'retry');
    // Routes answer last-registered first: this abort sits above the fake until it is removed.
    // playwright-utils deviation: the route must be installed before the send that calls the function and abort every upload attempt; interceptNetworkCall cannot abort a request.
    const abortUpload = (route: Route) => route.abort();
    await own.route(UPLOAD_FUNCTION, abortUpload);

    await openNotesJoined(partner);
    await startReply(own);
    await sendPicture(own, text);

    await log.step('The note is failed with Retry, still showing its box');
    const failed = noteBubble(own, text);
    await expect(failed.getByLabel('Retry sending message')).toBeVisible();
    await expectBox(failed, ownSide);
    expect(await notesAtPath(supabaseAdmin, path)).toEqual([]);
    await expect(noteBubble(partner, text)).toHaveCount(0);

    await log.step('With the upload answered, Retry sends it with the day');
    await own.unroute(UPLOAD_FUNCTION, abortUpload);
    await failed.getByLabel('Retry sending message').click();
    await recurseUntil(
      () => notesAtPath(supabaseAdmin, path),
      (rows) => {
        expect(rows).toEqual([expect.objectContaining({ content: text, couple_day_id: dayId })]);
      }
    );
    await expect(failed.getByLabel('Retry sending message')).toHaveCount(0);
    await expectBox(noteBubble(own, text), ownSide);
    await expect(noteBubble(own, text).getByRole('img', { name: PICTURE_ALT })).toBeVisible();
    await expectBox(noteBubble(partner, text), partnerSide);
    await expect(noteBubble(partner, text).getByRole('img', { name: PICTURE_ALT })).toBeVisible();
  });
});
