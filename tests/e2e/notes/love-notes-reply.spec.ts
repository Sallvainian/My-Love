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
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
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
import { isoDateDaysFromNow } from '../../support/helpers/events';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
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
    use
  ) => {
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

/** The note on `page` whose text carries `content`. */
function noteOn(page: Page, content: string) {
  return page.getByTestId('love-note-message').filter({ hasText: content });
}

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
  note: ReturnType<typeof noteOn>,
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
    await expect(noteOn(own, plain)).toBeVisible();
    await expect(noteOn(partner, plain)).toBeVisible();
    await expect(noteOn(own, plain).getByTestId('note-reply-box')).toHaveCount(0);
    await expect(noteOn(partner, plain).getByTestId('note-reply-box')).toHaveCount(0);

    await log.step('A reply shows the box to the sender at once and the partner live');
    await navigateTo(own, 'daily');
    await startReply(own);
    await compose(own, first);
    await expect(own.getByTestId('note-reply-bar')).toHaveCount(0);
    await expectBox(noteOn(own, first), ownSide);
    await expectBox(noteOn(partner, first), partnerSide);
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
    await expectBox(noteOn(own, second), ownSide);
    await expectBox(noteOn(partner, second), partnerSide);
    await expectBox(noteOn(own, first), ownSide);

    await log.step('After a reload both still see the boxes, from their own side');
    await own.reload();
    await partner.reload();
    for (const [page, side] of [
      [own, ownSide],
      [partner, partnerSide],
    ] as const) {
      await expectBox(noteOn(page, first), side);
      await expectBox(noteOn(page, second), side);
      await expect(noteOn(page, plain).getByTestId('note-reply-box')).toHaveCount(0);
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
    await expectBox(noteOn(own, sent), ownSide);
    await openNotesJoined(partner);
    await expectBox(noteOn(partner, sent), partnerSide);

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
    await expectBox(noteOn(partner, sent), partnerSide);
    await partner.unroute('**/rest/v1/love_notes*');
    await partner.unroute('**/rest/v1/rpc/get_daily_day_by_id*');
    await goOffline(partner, false);
    await navigateTo(partner, 'home');
    await openNotesJoined(partner);

    await log.step('Offline, reopening Love Notes still shows the box');
    await goOffline(own, true);
    await navigateTo(own, 'home');
    await navigateTo(own, 'notes');
    await expectBox(noteOn(own, sent), ownSide);

    await log.step('A reply written offline shows waiting to send, with its box');
    await navigateTo(own, 'daily');
    await expect(own.getByTestId('daily-reveal')).toBeVisible();
    await startReply(own);
    await compose(own, queued);
    await expect(noteOn(own, queued)).toContainText('Waiting to send');
    await expectBox(noteOn(own, queued), ownSide);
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
    await expectBox(noteOn(own, sent), ownSide);
    await expect(noteOn(own, queued)).toContainText('Waiting to send');
    await expectBox(noteOn(own, queued), ownSide);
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
    await expect(noteOn(own, queued)).not.toContainText('Waiting to send');
    await expectBox(noteOn(own, queued), ownSide);
    await expectBox(noteOn(partner, queued), partnerSide);
  });
});
