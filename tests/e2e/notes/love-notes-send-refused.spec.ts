/**
 * E2E: a love note whose send fails before it reaches the thread stays in the
 * box (epic 17, story 17.7; E17-REQ-33, 34, 35, 42).
 *
 * `sendNote` used to store the reason and return, so the composer emptied and
 * the typed words and picture were lost; a picture note also said "Partner not
 * configured" for a partner read that merely failed. Now the reason goes in the
 * page banner, the composer keeps the note and shows no message of its own, and
 * only an account that really has no partner reads "Partner not configured".
 * A send or a thread load whose partner read got no answer from the server
 * reads the app's connection sentence, not the browser's own error text.
 *
 * 1. A picture send while the partner read fails: this worker's own pooled,
 *    linked account. The read fails only from the tap on Send.
 * 2. A text send with no partner loaded while the partner read fails: the same
 *    account in a browser where every partner read has failed since the page
 *    opened, so the store never learned the partner. The thread load's own
 *    banner (the same failed read, in the same sentence) is pictured, then
 *    closed, so the send is what raises the banner again.
 * 3. A picture send whose partner read the server answers with an error: the
 *    banner reads the send's own sentence, never the database's message.
 * 4. An account with no partner: a throwaway account, never the pool. The
 *    thread load's own "Partner not configured" is closed first, so each send
 *    is what raises the banner again.
 * 5. The refused text note of test 2, sent again with the banner left up once
 *    the partner read answers (DW-668): the banner stays while the note is
 *    sending and goes when the note is sent. This one does send a note, to this
 *    worker's own partner, deleted by its content afterwards.
 *
 * The partner read fails as a request that errors (`route.abort()`), or in
 * test 3 is answered with PostgREST's statement-timeout error, in this
 * browser only; the pooled couple stays linked in the database. In tests 1 to
 * 4 nothing is sent, so there is no row to delete: each checks that no
 * `love_notes` insert and no picture upload went out. Each test saves a
 * 390x844 screenshot of its end state under the test's output folder.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { holdReads, readsPast } from '../../support/helpers/abort-reads';
import {
  attachPicture,
  composerInput,
  deleteSentNote,
  noteBubble,
  solidPngFile,
  UPLOAD_FUNCTION,
} from '../../support/helpers/love-notes';
import { navigateTo } from '../../support/helpers/navigation';
import {
  LOVE_NOTE_SEND,
  LOVE_NOTES_PATH,
  LOVE_NOTES_READ,
  PARTNER_ID_READS,
  USERS_PATH,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { trackReads, type ReadTracker } from '../../support/helpers/request-tracker';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { createThrowaway, signIn } from '../../support/helpers/throwaway-account';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import {
  COMPOSER_MESSAGE,
  SEND_FAILED,
  SERVER_UNREACHABLE,
} from '../../support/love-note-sentences';

/** What PostgREST answers, with status 500, when Postgres ends a query that ran too long. */
const STATEMENT_TIMEOUT = {
  code: '57014',
  details: null,
  hint: null,
  message: 'canceling statement due to statement timeout',
};
const NO_PARTNER = 'Partner not configured';

/** Big enough for the composer's thumbnail to show in the screenshot. */
const PICTURE = solidPngFile(160, 120, [219, 39, 119]);
/** The thumbnail is the picture at its own size, so this is what "kept" looks like. */
const THUMBNAIL_MIN = { width: 100, height: 80 };

test.use({ viewport: PHONE_VIEWPORT });

const sendButton = (page: Page) => page.getByLabel('Send message', { exact: true });
const thumbnail = (page: Page) => page.getByAltText('Selected image preview');
/** The page banner, which holds the send's reason. */
const banner = (page: Page) => page.getByTestId('notes-error-banner');

interface Sends {
  inserts: ReadTracker;
  uploads: ReadTracker;
}

/**
 * Counts every `love_notes` insert and picture upload the page starts. Attach
 * before the page loads.
 */
function watchSends(page: Page): Sends {
  return {
    inserts: trackReads(page, LOVE_NOTES_PATH, 'POST'),
    uploads: trackReads(page, UPLOAD_FUNCTION.replace('**', ''), 'POST'),
  };
}

/**
 * Route every partner read of this page: let through until `failFromNow`, then
 * failed as a request that errors, or with `'answered'` answered by the server
 * with a statement timeout, until `passFromNow` lets them through again.
 * `failed` counts the reads failed so far, and
 * `begun` the lookups among them: the client retries a read that errors three
 * times, after 1, 2 and 4 seconds, and marks each retry (postgrest-js
 * `X-Retry-Count`), so a failed read without the mark is a lookup's first try.
 */
async function routePartnerReads(page: Page, how: 'errors' | 'answered' = 'errors') {
  let failing = false;
  let failed = 0;
  let begun = 0;
  // playwright-utils deviation: every partner read after the switch must fail, and as a request that errors; interceptNetworkCall answers one call and cannot abort a request.
  await page.route(PARTNER_ID_READS, (route) => {
    if (!failing) return route.continue();
    failed += 1;
    if (!route.request().headers()['x-retry-count']) begun += 1;
    if (how === 'answered') return route.fulfill({ status: 500, json: STATEMENT_TIMEOUT });
    return route.abort();
  });
  return {
    failFromNow: () => {
      failing = true;
    },
    passFromNow: () => {
      failing = false;
    },
    failed: () => failed,
    begun: () => begun,
  };
}

/**
 * What a partner lookup logs once its last retry has failed and it answers its
 * caller: `lookupPartnerId` (`supabaseClient`) and `partnerService.getPartner`.
 */
const LOOKUP_GAVE_UP =
  /\[Supabase\] Failed to get partner ID|\[PartnerService\] Error fetching user record/;

/**
 * Counts the partner lookups that have given up. Between a lookup's tries no
 * request is in flight, so only its log says it is over. Attach before the page
 * loads.
 */
function countLookupsGivenUp(page: Page): () => number {
  let givenUp = 0;
  // playwright-utils deviation: counts every lookup that gives up; the utilities observe requests, and a lookup waiting between retries has none.
  page.on('console', (message) => {
    if (message.type() === 'error' && LOOKUP_GAVE_UP.test(message.text())) givenUp += 1;
  });
  return () => givenUp;
}

/**
 * Open Love Notes in a browser where every partner read has failed since the
 * page opened, so the store holds no partner and the thread load says the
 * server could not be reached. Returns with that banner still up, once it can
 * be closed for good: the page starts more than one thread load, and each
 * writes the banner as its own lookup gives up, about 7 seconds after it began.
 * A load still between retries would put a closed banner back, so every lookup
 * begun by then has to give up first. Call it before the page loads.
 */
async function openWithNoPartnerLoaded(page: Page) {
  const usersReads = trackReads(page, USERS_PATH);
  const partnerReads = await routePartnerReads(page);
  const lookupsGivenUp = countLookupsGivenUp(page);

  partnerReads.failFromNow();
  await page.goto('/notes');
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await expect(banner(page)).toHaveText(SERVER_UNREACHABLE);
  const lookupsBegun = partnerReads.begun();
  await recurseUntil(
    async () => lookupsGivenUp(),
    (v) => {
      expect(v, 'every partner lookup begun before the banner has given up').toBeGreaterThanOrEqual(
        lookupsBegun
      );
    }
  );
  await recurseUntil(
    async () => usersReads.inFlight(),
    (v) => {
      expect(v, 'every users read the page started has settled').toBe(0);
    }
  );
  expect(
    await page.evaluate(() => window.__APP_STORE__?.getState().partner ?? null),
    'premise: no partner is loaded'
  ).toBeNull();
  return partnerReads;
}

/** Close the banner, so the next send is what raises it. */
async function closeBanner(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(banner(page)).toHaveCount(0);
}

/**
 * The send was refused and the note is still in the box. The banner's text is
 * the signal that the send settled; every absence check comes after it.
 */
async function expectKeptInBox(
  page: Page,
  sends: Sends,
  kept: { text: string; picture: boolean; reason: string }
): Promise<void> {
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toHaveText(kept.reason);
  // The banner fades in; it is read, and pictured, once fully drawn.
  await expect(banner(page).locator('xpath=..')).toHaveCSS('opacity', '1');
  // The composer is idle again, with the note as it was written.
  await expect(composerInput(page)).toBeEnabled();
  await expect(composerInput(page)).toHaveValue(kept.text);
  if (kept.picture) {
    await expect(thumbnail(page)).toBeVisible();
    const box = await thumbnail(page).boundingBox();
    expect(box?.width, 'the thumbnail is drawn at a size a person can see').toBeGreaterThanOrEqual(
      THUMBNAIL_MIN.width
    );
    expect(box?.height).toBeGreaterThanOrEqual(THUMBNAIL_MIN.height);
  }
  await expect(sendButton(page)).toBeEnabled();
  // One message: the banner's. The composer shows none of its own.
  await expect(page.getByText(COMPOSER_MESSAGE)).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(1);
  // Nothing was sent: no note in the thread, no insert, no upload.
  await expect(page.getByTestId('love-note-message').filter({ hasText: kept.text })).toHaveCount(0);
  await expect(page.getByLabel('Retry sending message')).toHaveCount(0);
  expect(sends.inserts.started(), 'no love_notes insert went out').toBe(0);
  expect(sends.uploads.started(), 'no picture upload went out').toBe(0);
}

test.beforeEach(async ({ page }) => {
  await dismissWelcomeSplash(page);
});

test.describe('Love Notes: a send refused before the note reaches the thread', () => {
  test('[P1] a picture note stays in the box when the partner read fails, with the reason in the banner', async ({
    page,
    interceptNetworkCall,
  }, testInfo) => {
    const text = `E2E-REFUSED-PICTURE-${Date.now()}`;
    const sends = watchSends(page);
    const partnerReads = await routePartnerReads(page);

    // GIVEN: Love Notes with its thread loaded, and a note with a picture written.
    const threadRead = interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ });
    await page.goto('/notes');
    expect((await threadRead).status).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
    await composerInput(page).fill(text);
    await attachPicture(page, PICTURE);

    // WHEN: the partner read fails from the tap on Send.
    partnerReads.failFromNow();
    await sendButton(page).click();

    // THEN: the banner says the server could not be reached, never "Partner not
    // configured", and the words and picture are still in the box.
    await expectKeptInBox(page, sends, { text, picture: true, reason: SERVER_UNREACHABLE });
    expect(
      partnerReads.failed(),
      "the send's partner read was the one that failed"
    ).toBeGreaterThan(0);
    await page.screenshot({ path: testInfo.outputPath('picture-lookup-failed.png') });
  });

  test('[P1] a text note stays in the box when no partner is loaded and the partner read fails', async ({
    page,
  }, testInfo) => {
    const text = `E2E-REFUSED-TEXT-${Date.now()}`;
    const sends = watchSends(page);

    // GIVEN: every partner read has failed since the page opened, so the store
    // holds no partner and the thread load says the server could not be reached.
    const partnerReads = await openWithNoPartnerLoaded(page);
    // The thread load's banner, pictured once fully drawn.
    await expect(banner(page).locator('xpath=..')).toHaveCSS('opacity', '1');
    await page.screenshot({ path: testInfo.outputPath('open-lookup-failed.png') });
    await closeBanner(page);
    const failedBeforeSend = partnerReads.failed();
    await composerInput(page).fill(text);

    // WHEN: the note is sent.
    await sendButton(page).click();

    // THEN: the send's own partner read failed, the banner says the server
    // could not be reached, and the words are still in the box.
    await expectKeptInBox(page, sends, { text, picture: false, reason: SERVER_UNREACHABLE });
    expect(partnerReads.failed(), "the send's partner read failed").toBeGreaterThan(
      failedBeforeSend
    );
    await page.screenshot({ path: testInfo.outputPath('text-lookup-failed.png') });
  });
});

test.describe('Love Notes: a refused note sent again with the banner left up', () => {
  /**
   * The note the test puts on the server, recorded before the second tap on
   * Send, and whether its insert answered 2xx. Deleted from `test.afterEach`,
   * so a failure mid-test cannot leave it in this worker pair's thread.
   */
  let sentNote: string | null = null;
  let committed = false;

  test.afterEach(async ({ supabaseAdmin }) => {
    const content = sentNote;
    const wasCommitted = committed;
    sentNote = null;
    committed = false;
    if (content) await deleteSentNote(supabaseAdmin, content, wasCommitted);
  });

  test('[P1] DW-668 the banner of a refused send stays while the note sends again, and goes once it is sent', async ({
    page,
    interceptNetworkCall,
  }, testInfo) => {
    const text = `E2E-REFUSED-THEN-SENT-${Date.now()}`;
    const sends = watchSends(page);

    // GIVEN: no partner is loaded, the thread load's banner is closed, and a
    // text note was refused because its own partner read failed: the reason is
    // in the banner and the words are still in the box.
    const partnerReads = await openWithNoPartnerLoaded(page);
    await closeBanner(page);
    await composerInput(page).fill(text);
    await sendButton(page).click();
    await expectKeptInBox(page, sends, { text, picture: false, reason: SERVER_UNREACHABLE });

    // WHEN: the partner read answers again and Send is tapped a second time,
    // with the banner left up. The note's insert is held on its way out.
    partnerReads.passFromNow();
    const insert = await holdReads(page, LOVE_NOTE_SEND);
    const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_SEND });
    sentNote = text;
    await sendButton(page).click();

    // THEN: the note is in the thread, still sending, and the banner still up.
    await readsPast(insert, 0);
    await expect(noteBubble(page, text).getByTestId('love-note-status')).toHaveText('Sending...');
    await expect(banner(page)).toBeVisible();
    await expect(banner(page)).toHaveText(SERVER_UNREACHABLE);
    await page.screenshot({ path: testInfo.outputPath('refused-then-sending.png') });

    // WHEN: the insert answers.
    insert.release();
    const { status } = await saved;
    committed = status >= 200 && status < 300;
    expect(committed, `the note was saved (status ${status})`).toBe(true);

    // THEN: the store holds the saved note, the thread shows it as sent, the
    // box is empty, and only then is the banner gone.
    await recurseUntil(
      () =>
        page.evaluate(
          (content) =>
            (window.__APP_STORE__?.getState().notes ?? [])
              .filter((note) => note.content === content)
              .map((note) => ({ confirmed: !note.tempId, sending: note.sending ?? false })),
          text
        ),
      (v) => {
        expect(v, 'the store holds the note once, confirmed').toEqual([
          { confirmed: true, sending: false },
        ]);
      }
    );
    await expect(noteBubble(page, text)).toBeVisible();
    await expect(noteBubble(page, text).getByTestId('love-note-status')).toHaveCount(0);
    await expect(noteBubble(page, text).getByLabel('Retry sending message')).toHaveCount(0);
    await expect(composerInput(page)).toHaveValue('');
    await expect(banner(page)).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('refused-then-sent.png') });
  });
});

test.describe('Love Notes: a send whose partner read the server answers with an error', () => {
  test(
    '[P1] a picture note stays in the box, and the banner never shows the database message',
    // The stubbed 500 is the subject; without this the network monitor fails
    // the test on the very response it was told to inject.
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page, interceptNetworkCall }, testInfo) => {
      const text = `E2E-REFUSED-ANSWERED-${Date.now()}`;
      const sends = watchSends(page);
      const partnerReads = await routePartnerReads(page, 'answered');

      // GIVEN: Love Notes with its thread loaded, and a note with a picture written.
      const threadRead = interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ });
      await page.goto('/notes');
      expect((await threadRead).status).toBe(200);
      await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();
      await expect(banner(page)).toHaveCount(0);
      await composerInput(page).fill(text);
      await attachPicture(page, PICTURE);

      // WHEN: the server answers the partner read with an error from the tap on Send.
      partnerReads.failFromNow();
      await sendButton(page).click();

      // THEN: the banner reads the send's own sentence, and the words and picture
      // are still in the box.
      await expectKeptInBox(page, sends, { text, picture: true, reason: SEND_FAILED });
      expect(
        partnerReads.failed(),
        "the send's partner read was the one the server answered with an error"
      ).toBeGreaterThan(0);
      await expect(page.getByRole('main')).not.toContainText(STATEMENT_TIMEOUT.message);
      await page.screenshot({ path: testInfo.outputPath('picture-lookup-answered-error.png') });
    }
  );
});

test.describe('Love Notes: a send from an account with no partner', () => {
  // Signs in as its own throwaway account, not the worker's pool account.
  test.use({ authSessionEnabled: false });

  test('[P1] a text note, then a picture note, stays in the box with "Partner not configured" in the banner', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    const account = await createThrowaway(supabaseAdmin, cleanup, 'refused');
    const text = `E2E-REFUSED-UNLINKED-${Date.now()}`;
    const sends = watchSends(page);
    const usersReads = trackReads(page, USERS_PATH);

    // GIVEN: the account, which has no partner, on Love Notes with the thread
    // load's own banner closed.
    await signIn(page, account);
    await navigateTo(page, 'notes');
    await expect(page.getByTestId('love-notes-view')).toBeVisible();
    await expect(banner(page)).toHaveText(NO_PARTNER);
    await recurseUntil(
      async () => usersReads.inFlight(),
      (v) => {
        expect(v, 'every users read the page started has settled').toBe(0);
      }
    );
    await closeBanner(page);
    await composerInput(page).fill(text);

    // WHEN: the words are sent.
    await sendButton(page).click();

    // THEN: the banner says there is no partner, and the words are still in the box.
    await expectKeptInBox(page, sends, { text, picture: false, reason: NO_PARTNER });

    // WHEN: a picture is added and the note is sent again.
    await closeBanner(page);
    await attachPicture(page, PICTURE);
    await sendButton(page).click();

    // THEN: the same, with the picture kept too.
    await expectKeptInBox(page, sends, { text, picture: true, reason: NO_PARTNER });
    await page.screenshot({ path: testInfo.outputPath('no-partner.png') });
  });
});
