/**
 * The partner's side of a two-session Love Notes spec: a second, separately
 * signed-in browser context for this worker's partner identity, its page, the
 * thread reads that page starts, and the wait until its own
 * `useRealtimeMessages` reports SUBSCRIBED.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel. Shared by
 * `love-notes-realtime.spec.ts` (a new note arriving live) and the partner
 * edit specs (`love-notes-partner-edit*.spec.ts`, epic 18, story 2).
 *
 * Why the console is the join signal: a broadcast has no replay, so a send made
 * before the receiver's join is simply lost and the test would flake rather
 * than fail. `useRealtimeMessages` reports the status through `logger.info`,
 * which is unconditional (`src/utils/logger.ts`), so the join is a real signal
 * already present in the shipped code — no app change, and no sleep.
 *
 * playwright-utils deviation: the library has no two-context helper, so the
 * receiving context is opened with `browser.newContext` and the partner page is
 * taken from that context. Its thread reads are counted with
 * `page.on('request')`, because `interceptNetworkCall`'s observe mode latches
 * onto the first matching request only.
 */
import type { AuthOptions } from '@seontechnologies/playwright-utils/auth-session';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { interceptNetworkCall } from '@seontechnologies/playwright-utils/intercept-network-call';
import type {
  Browser,
  BrowserContext,
  BrowserContextOptions,
  Page,
  Request,
} from '@playwright/test';
import { expect } from '../merged-fixtures';
import { closeContext, type Cleanup } from '../fixtures/cleanup';
import { editField, openEdit, saveEdit } from './love-notes-edit';
import { LOVE_NOTE_EDIT, LOVE_NOTES_READ } from './reads';
import { recurseUntil } from './recurse';
import { NOTES_SUBSCRIBED_LOG } from './request-tracker';

/** What opening the partner's context needs from the test's fixtures. */
export interface PartnerFixtures {
  browser: Browser;
  baseURL: string | undefined;
  authOptions: AuthOptions;
  partnerUserIdentifier: string;
  /**
   * Depended on for its side effect: the `partnerAuthToken` fixture is what
   * writes the partner identity's storage-state file read below. A failed
   * sign-in already throws inside it; checked not empty so the dependency is
   * an explicit precondition rather than a name a later edit could drop.
   */
  partnerAuthToken: string;
  cleanup: Cleanup;
}

/**
 * A new browser context signed in as this worker's partner, closed at
 * teardown, and a page in it. `options` adds to the context (a viewport, a
 * colour scheme).
 */
export async function openPartnerContext(
  fixtures: PartnerFixtures,
  options: BrowserContextOptions = {}
): Promise<{ partnerContext: BrowserContext; partnerPage: Page }> {
  const { browser, baseURL, authOptions, partnerUserIdentifier, partnerAuthToken, cleanup } =
    fixtures;
  expect(partnerAuthToken, "premise: the partner identity's sign-in ran").not.toBe('');
  const partnerContext = await browser.newContext({
    ...options,
    storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
    // Explicit: the storage state is scoped to this origin, and a context
    // built without it resolves relative gotos against nothing.
    baseURL,
  });
  cleanup.defer('close the partner context', () => closeContext(partnerContext));
  const partnerPage = await partnerContext.newPage();
  return { partnerContext, partnerPage };
}

/** The thread reads a page has started and settled since `countThreadReads` was attached. */
export interface ThreadReads {
  started: () => number;
  settled: () => number;
  /** Waits until every thread read the page started has answered or failed. */
  allSettled: (timeout?: number) => Promise<void>;
}

/**
 * Count `page`'s thread reads (`love_notes_visible`) from now on. Attach it
 * before the page's goto: the notes screen reads the thread on mount, and the
 * love-notes refresher reads it again on every signed-in start.
 */
export function countThreadReads(page: Page): ThreadReads {
  let started = 0;
  let settled = 0;
  const isThreadRead = (request: Request) =>
    request.method() === 'GET' &&
    new URL(request.url()).pathname.endsWith('/rest/v1/love_notes_visible');
  page.on('request', (request) => {
    if (isThreadRead(request)) started += 1;
  });
  const settle = (request: Request) => {
    if (isThreadRead(request)) settled += 1;
  };
  page.on('requestfinished', settle);
  page.on('requestfailed', settle);
  return {
    started: () => started,
    settled: () => settled,
    allSettled: async (timeout = 15_000) => {
      await recurseUntil(
        async () => started - settled,
        (inFlight) => {
          expect(inFlight, "every one of the page's thread reads has settled").toBe(0);
        },
        { timeout }
      );
    },
  };
}

/**
 * Open Love Notes on `page` and wait until its `useRealtimeMessages` reports
 * SUBSCRIBED, then for its first thread read. Returns that read's status. The
 * SUBSCRIBED wait is registered before the navigation that causes the log:
 * registering it after would race the join.
 */
export async function openNotesUntilSubscribed(page: Page, path = '/notes'): Promise<number> {
  const threadRead = interceptNetworkCall({
    page,
    method: 'GET',
    url: LOVE_NOTES_READ,
    timeout: 30_000,
  });
  const subscribed = page.waitForEvent('console', {
    predicate: (message) => NOTES_SUBSCRIBED_LOG.test(message.text()),
    timeout: 30_000,
  });
  await page.goto(path);
  try {
    await subscribed;
  } catch (cause) {
    // Playwright's own message names neither the hook nor the page. Sending
    // anyway is not an option: a broadcast has no replay.
    throw new Error(
      "The partner page's useRealtimeMessages never reported SUBSCRIBED within 30s of " +
        `landing on ${path}, so the receiver was never joined and no send could be measured.`,
      { cause }
    );
  }
  return (await threadRead).status;
}

/**
 * The partner's Love Notes, open and joined: a context signed in as the
 * partner, its page, and the page's thread reads counted from before its goto.
 * `prepare` runs on the page before its goto (a page clock, the frame
 * recorder, an init script). Asserts the first thread read answered 200.
 */
export async function openPartnerNotes(
  fixtures: PartnerFixtures,
  options: { context?: BrowserContextOptions; prepare?: (page: Page) => Promise<void> } = {}
): Promise<{ partnerContext: BrowserContext; partnerPage: Page; threadReads: ThreadReads }> {
  const { partnerContext, partnerPage } = await openPartnerContext(fixtures, options.context);
  const threadReads = countThreadReads(partnerPage);
  await options.prepare?.(partnerPage);
  expect(await openNotesUntilSubscribed(partnerPage)).toBe(200);
  return { partnerContext, partnerPage, threadReads };
}

/** The base of `httpSend`'s REST endpoint (see `love-notes-realtime.spec.ts`). */
const BROADCAST_PATH = '/realtime/v1/api/broadcast/';

/** The URL glob of the sender's broadcast of an edit to `partnerId`'s notes topic. */
export const editBroadcast = (partnerId: string) =>
  `**${BROADCAST_PATH}${encodeURIComponent(`love-notes:${partnerId}`)}/events/note_edited?*`;

/** The note text on `page` that is exactly `content` (not a longer text carrying it). */
export const exactNoteText = (page: Page, content: string) =>
  page.getByTestId('love-note-text').getByText(content, { exact: true });

/** The `interceptNetworkCall` fixture, as the helpers below call it. */
type Intercept = (options: { method: string; url: string }) => Promise<{ status: number }>;

/**
 * The sender, on `page`, edits the note carrying `from` to `to` through the UI
 * (hold, Edit, type, Save) and waits until the server accepted it (200). With
 * `broadcastTo`, it also waits until the edit's broadcast to that partner was
 * admitted (202).
 */
export async function senderEdits(
  page: Page,
  interceptNetworkCall: Intercept,
  from: string,
  to: string,
  options: { broadcastTo?: string } = {}
): Promise<void> {
  await openEdit(page, from);
  await editField(page).fill(to);
  const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
  const broadcast = options.broadcastTo
    ? interceptNetworkCall({ method: 'POST', url: editBroadcast(options.broadcastTo) })
    : null;
  await saveEdit(page).click();
  expect((await saved).status, "the server accepted the sender's edit").toBe(200);
  if (broadcast) {
    expect((await broadcast).status, 'the edit broadcast to the partner was admitted').toBe(202);
  }
}

/**
 * What would show an alert on the partner's device, counted over a test: the
 * read marks its page sends (love notes, the bell) and its vibrations, and its
 * bell lines as its store holds them. For the INV-4 checks (no alert for an
 * edit) of `love-notes-partner-edit.spec.ts` and `love-notes-edit-motion.spec.ts`.
 */
export interface PartnerAlerts {
  /** Read marks the partner's page has sent since `countPartnerAlerts`. */
  marks: { loveNotes: number; bell: number };
  /** The partner's bell lines once its store has loaded them, else null. */
  bellLines: () => Promise<unknown>;
  /** How many times the partner's page has vibrated. */
  vibrations: () => Promise<number>;
}

/**
 * Count `partner`'s vibrations and read marks from its first navigation on.
 * Call it on the page before its goto (`openPartnerNotes`' `prepare`).
 */
export async function countPartnerAlerts(partner: Page): Promise<PartnerAlerts> {
  await partner.addInitScript(() => {
    const counted = window as unknown as { __vibrations: number };
    counted.__vibrations = 0;
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: () => {
        counted.__vibrations += 1;
        return true;
      },
    });
  });
  const marks = { loveNotes: 0, bell: 0 };
  // playwright-utils deviation: counts every mark over the test; interceptNetworkCall latches onto the first matching request only.
  partner.on('requestfinished', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/rest/v1/rpc/mark_love_notes_read') marks.loveNotes += 1;
    if (path === '/rest/v1/rpc/mark_notifications_read') marks.bell += 1;
  });
  return {
    marks,
    bellLines: () =>
      partner.evaluate(() => {
        const state = window.__APP_STORE__?.getState();
        return state?.bellLinesLoaded ? state.bellLines : null;
      }),
    vibrations: () =>
      partner.evaluate(() => (window as unknown as { __vibrations: number }).__vibrations),
  };
}

/**
 * Wait until the partner's visit to Love Notes has sent its own marks (the love
 * notes, and the bell's love-note lines) and its bell lines read back the same
 * twice in a row; returns those lines, the "before" of an INV-4 check.
 */
export async function partnerAlertsSettled(alerts: PartnerAlerts): Promise<unknown> {
  await expect
    .poll(() => alerts.marks.loveNotes, { message: 'the visit marked the notes read' })
    .toBeGreaterThan(0);
  await expect
    .poll(() => alerts.marks.bell, { message: "the visit marked the bell's lines read" })
    .toBeGreaterThan(0);
  await expect
    .poll(alerts.bellLines, { message: "the partner's bell lines are loaded" })
    .not.toBeNull();
  let lines = await alerts.bellLines();
  await expect
    .poll(async () => {
      const now = await alerts.bellLines();
      const same = JSON.stringify(now) === JSON.stringify(lines);
      lines = now;
      return same;
    })
    .toBe(true);
  return lines;
}
