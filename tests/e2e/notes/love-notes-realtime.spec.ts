/**
 * DW-90: browser-level proof that a love note reaches the partner live, over the
 * private `love-notes:<uuid>` topic, driven by the app's own Realtime clients.
 *
 * `tests/api/couple-broadcast-authorization.spec.ts` measures the policies with
 * hand-built `createClient` identities; the mocked unit tests measure the hook.
 * Neither runs the composition that actually ships — `useLoveNotes` →
 * `useRealtimeMessages`' private join → `notesSlice.sendNote`'s
 * `sendEphemeralBroadcast` → `addNote` → `LoveNoteMessage`. This spec is the only
 * place where all of it runs in a browser against the real policies.
 *
 * Why two contexts rather than one: a broadcast is delivered to whoever is
 * joined at the moment it is sent, and the sender never receives its own. The
 * receiver therefore has to be a second, separately authenticated browser.
 *
 * Why the console is the join signal: a broadcast has no replay, so a send made
 * before the receiver's join is simply lost and the test would flake rather than
 * fail. `useRealtimeMessages` reports the status through `logger.info`, which
 * is unconditional (`src/utils/logger.ts`), so the join is a real signal
 * already present in the shipped code — no app change, and no sleep. The
 * partner's context, its thread-read counters and that wait are
 * `openPartnerNotes` (`tests/support/helpers/love-notes-partner.ts`).
 *
 * Identities are this worker's own pooled pair, linked once by
 * `tests/support/auth/global-setup.ts:151`. Nothing here links, unlinks or resets
 * an account, and teardown deletes only rows carrying this test's own uuid.
 *
 * playwright-utils deviation: the library has no two-context helper, so the
 * receiving context is opened with `browser.newContext` (in `openPartnerNotes`)
 * and the partner page is taken from that context.
 */
import { randomUUID } from 'node:crypto';
import { log } from '@seontechnologies/playwright-utils';
import { interceptNetworkCall } from '@seontechnologies/playwright-utils/intercept-network-call';
import { test, expect } from '../../support/merged-fixtures';
import { resolveOwnPair } from '../../support/helpers/events';
import { noteBubble } from '../../support/helpers/love-notes';
import { openPartnerNotes } from '../../support/helpers/love-notes-partner';

/**
 * The base of `httpSend`'s REST endpoint, as far as the path is shared by every
 * topic. The per-send remainder is built from this in the test body.
 *
 * `transformers.js:224-238` derives this base from the socket URL, but
 * `RealtimeChannel.js:454-458` then appends
 * `/${encodeURIComponent(topic)}/events/${encodeURIComponent(event)}` and a
 * `private=true` query, and the socket URL already carries `apikey`,
 * `eventsPerSecond` and `vsn`. So the real request is a much longer URL than the
 * base and matching the base as a suffix never fires — measured against
 * @supabase/realtime-js 2.116.0 on 2026-09-14. This constant is therefore never
 * matched on its own: `love-notes:` and `mood-updates:` sends share it, and a
 * mood sync landing mid-test would otherwise resolve the wait and hand the 202
 * assertion an unrelated request.
 *
 * 202 is the endpoint's only success status (`RealtimeChannel.js:465-466`).
 */
const BROADCAST_PATH = '/realtime/v1/api/broadcast/';

test.describe('Love notes realtime delivery', () => {
  // Every wait below is bounded on its own so that the wait which fails is the
  // one the report names. Their sequential worst case is 30s join (which
  // contains the partner goto) + 30s thread read + 30s sender goto + 15s input
  // + 15s settle + 30s broadcast + 15s delivery = 165s, so
  // `playwright.config.ts:119`'s 60s default would expire first and replace
  // the real failure with a generic test-timeout message. Raised to contain
  // them, not because the test is slow: it completes in under 3s, and this
  // bound is only ever reached on a hang.
  test.describe.configure({ timeout: 180_000 });

  test(
    '[P1] DW-90-E2E-001 delivers a sent note to the partner over the private couple topic',
    async ({
      page,
      browser,
      baseURL,
      supabaseAdmin,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    }) => {
      // `partnerAuthToken` is depended on for its side effect: it writes the
      // partner identity's storage-state file `openPartnerNotes` signs in with,
      // and that helper checks it is not empty.

      // The uuid is the whole teardown filter and the whole delivery assertion:
      // no other row in the table can carry it, on any worker, from any run.
      const noteText = `DW-90 realtime note ${randomUUID()}`;
      // Resolved once, up front, from `TEST_PARALLEL_INDEX` — the same pair the
      // two contexts below sign in as. Used to name the topic the broadcast has
      // to be addressed to, and to bound the teardown delete.
      const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
      // The exact path this send must take: `<base>/<encoded topic>/events/<event>`.
      // Built from the pair resolved above, so it names THIS worker's partner's
      // private topic and nothing else.
      const expectedBroadcastPath = `${BROADCAST_PATH}${encodeURIComponent(
        `love-notes:${partnerId}`
      )}/events/new_message`;
      // Whether a `love_notes` row exists for teardown to find. Raised only once
      // the broadcast request has been observed, which `notesSlice.ts:565` reaches
      // solely after `insertNoteOnce` returned a row — so this is true exactly
      // when a row was committed. Without it, every failure before the send would
      // add a misleading second failure from the row-count check below.
      let noteRowCommitted = false;
      cleanup.defer('delete the note row this test created', async () => {
        // The sender's page first: its queued-note drain could otherwise send
        // the note after the delete. Its context, not just the page, so a
        // failure's page snapshot is the sender's (see `closeContext`).
        await page.context().close();

        // Keyed on this test's own uuid AND on this worker's own pair, so a
        // mis-resolved identity deletes nothing rather than another worker's
        // rows. Partner linkage, passwords and every other shared row are
        // untouched.
        const { data: deleted, error } = await supabaseAdmin
          .from('love_notes')
          .delete()
          .eq('content', noteText)
          .in('from_user_id', [userId, partnerId])
          .select('id');
        if (error) throw error;

        // The row count, not just the absence of an error. A delete whose filter
        // matches nothing — the shape a mis-resolved `userId`/`partnerId` would
        // produce — also answers `error: null`, so without this the leak the
        // filter exists to prevent would pass silently. Checked only once a row
        // is known to exist, so a failure before the send does not add a second,
        // false teardown failure on top of the real one.
        if (noteRowCommitted) {
          expect
            .soft(deleted ?? [], 'Teardown must delete exactly the one row this test created')
            .toHaveLength(1);
        }
      });

      await log.step('Park the partner on /notes until its own hook reports SUBSCRIBED');
      // The partner's context, signed in as the partner and closed at teardown.
      // Its thread reads are counted from before its goto: the notes screen
      // reads the thread on mount, and the love-notes refresher reads it again
      // on every signed-in start. Delivery below is only proved live if every
      // one of them has settled before the send and none starts after. The
      // SUBSCRIBED wait is registered before the goto, and the first thread
      // read must answer 200.
      const { partnerPage, threadReads } = await openPartnerNotes({
        browser,
        baseURL,
        authOptions,
        partnerUserIdentifier,
        partnerAuthToken,
        cleanup,
      });

      // This page is not touched again until the assertion: no reload, no
      // second goto, no manual refetch. Its thread reads — the screen's own
      // mount read and the love-notes refresher's — must all have settled
      // just before the send, and the count is checked again after delivery,
      // so anything that appears from here on can only have arrived over the
      // broadcast.

      await log.step('Send a unique note from the sender through the real UI');
      await page.goto('/notes');
      const messageInput = page.getByLabel(/love note message input/i);
      await expect(messageInput).toBeVisible();
      await messageInput.fill(noteText);

      // The standalone form: the fixture drops `timeout`.
      const broadcast = interceptNetworkCall({
        page,
        method: 'POST',
        url: `**${expectedBroadcastPath}?*`,
        // Bounds only the wait for the POST to be sent: the utility then awaits
        // `request.response()` with no bound of its own. A send the app aborts
        // at `BROADCAST_TIMEOUT_MS` (15s, `src/api/ephemeralBroadcast.ts:77`)
        // therefore fails here as "No response received for the request", and
        // only a send that never starts runs into these 30s.
        timeout: 30_000,
      });
      // Checked here, after the whole sender setup, so every start-up thread
      // read on the partner's page has had that time to start and settle.
      await threadReads.allSettled(15_000);
      const threadReadsBeforeSend = threadReads.started();
      await page.getByLabel(/send message/i).click();

      await log.step('The private INSERT policy admits the app own client send');
      // Asserted before the UI: a send the policy refused answers non-202 and
      // `notesSlice.ts:567-571` swallows it as non-fatal, so checking the
      // partner's screen first would report a rejected broadcast as a missing
      // element and point at the wrong layer.
      const { status: broadcastStatus, request: broadcastRequest } = await broadcast;
      noteRowCommitted = true;
      expect(broadcastStatus).toBe(202);
      const broadcastUrl = broadcastRequest!.url();
      // Re-asserted rather than left to the glob, so that loosening the glob
      // later cannot silently widen what the 202 is taken to prove.
      // Compared against the raw URL: `decodeURIComponent` throws a URIError on
      // any stray percent sequence in a query value, which would replace a real
      // result with a decoding failure.
      expect(broadcastUrl).toContain(expectedBroadcastPath);
      // `private=true` is what makes this an authorization result rather than
      // merely a delivery one. Without it Realtime does not evaluate
      // `couple_broadcast_partner_can_send` at all, and the 202 would say
      // nothing about the policy this spec exists to exercise
      // (`RealtimeChannel.js:456-458`).
      expect(new URL(broadcastUrl).searchParams.get('private')).toBe('true');

      await log.step('The note reaches the partner live, with no reload and no re-navigation');
      await expect(noteBubble(partnerPage, noteText).getByText(noteText)).toBeVisible();
      expect(threadReads.started(), 'no thread read may deliver the note instead').toBe(
        threadReadsBeforeSend
      );
    }
  );
});
