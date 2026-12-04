/**
 * Observe the read a navigation's own document sends.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * `interceptNetworkCall`'s observe mode latches onto the first matching request,
 * whichever document sent it, and throws when that request gets no response. A
 * spec that signs in and then navigates to the screen it asserts on has a
 * request from the page it is leaving in flight: sign-in starts the refreshers
 * (Home's anniversaries read, `datesSlice.ts`), Daily re-reads when its Realtime
 * channel joins, and the navigation cuts that request off unanswered, so the
 * observer fails with "No response received" or waits for a response that never
 * settles (DW-524, DW-280, 535fc097).
 *
 * Start {@link observeReadAfterNavigation} before the `goto`, `reload` or click
 * that navigates, and await it after: it ignores every request sent before the
 * main frame commits a navigation that fetched a new document and accepts only
 * the loaded document's own. A same-document change (`pushState`, `replaceState`,
 * a hash change) fires `framenavigated` too but sends no document request, so it
 * does not count as the navigation.
 *
 * A request that fails with no response throws a plain `Error` on purpose: there
 * is no status to assert, so the failure is the message. A body that is not JSON
 * gives `responseJson: null`, as `interceptNetworkCall` does, so the caller's
 * `status` assertion reports it.
 *
 * A read a route aborts or holds gets no response to observe, and the route
 * counts the left page's requests with the loaded page's:
 * {@link countAtNextDocument} gives the count to start from.
 */
import type { Frame, Page, Request } from '@playwright/test';
import { SECOND_CONTEXT_READ_TIMEOUT } from './reads';

/** A wait of {@link observeReadAfterNavigation} ran out; `stage` says which one. */
export class ReadAfterNavigationTimeoutError extends Error {
  constructor(
    readonly method: string,
    readonly url: string,
    readonly stage: 'request' | 'response',
    readonly timeout: number
  ) {
    super(
      stage === 'request'
        ? `${method} ${url}: the loaded page sent no such request within ${timeout} ms of the observer starting`
        : `${method} ${url}: the loaded page's own request got no response within ${timeout} ms of being sent`
    );
    this.name = 'ReadAfterNavigationTimeoutError';
  }
}

/**
 * Whether a request URL is the read a glob from `reads.ts` names. The glob is
 * `**`, a path, then an optional glob for the query string, which starts at the
 * first `*` or `?`. The path must end the URL's path, so a sibling RPC or table
 * whose name only starts the same way is not the read. The query glob matches
 * the whole query string, its leading `?` included, as the intercept utility's
 * picomatch does ({@link matchesQueryGlob}): `*` is any run of characters, `?`
 * any one character, and the rest is literal. So `table*` takes any query string or none, `table?*` requires
 * one, and `table?select=name*` or `table*id=eq.*` takes only the read that
 * carries those parameters. A glob with no query part (an RPC's) takes any.
 *
 * A glob with a bracket, a brace, a group or an escape, or with a `/` after its
 * first wildcard, is refused: picomatch gives those a meaning this does not copy.
 */
function matcherOfRead(glob: string): (candidate: URL) => boolean {
  const named = glob.replace(/^\*\*/, '');
  const queryStart = named.search(/[*?]/);
  const path = queryStart === -1 ? named : named.slice(0, queryStart);
  const queryGlob = queryStart === -1 ? '' : named.slice(queryStart);
  if (
    !glob.startsWith('**/') ||
    path === '/' ||
    queryGlob.includes('/') ||
    /[[\]{}()\\]/.test(named)
  ) {
    throw new Error(
      `${glob}: observeReadAfterNavigation matches a read glob like '**/rest/v1/table?select=name*'`
    );
  }
  if (queryGlob === '') return (candidate) => candidate.pathname.endsWith(path);
  return (candidate) =>
    candidate.pathname.endsWith(path) && matchesQueryGlob(queryGlob, candidate.search);
}

/**
 * Whether `text` (a URL's query string) matches `glob` whole: `*` is any run of
 * characters and `?` any one character, neither ever a `/`, and every other
 * character of the glob is itself. The glob is walked character by character
 * and never turned into a regular expression, so nothing in it needs escaping.
 * A `*` first takes nothing; when the text stops matching, the last `*` takes
 * one character more and the walk goes on from there.
 */
function matchesQueryGlob(glob: string, text: string): boolean {
  if (text.includes('/')) return false;
  let globAt = 0;
  let textAt = 0;
  let starAt = -1;
  let starTextAt = 0;
  while (textAt < text.length) {
    if (glob[globAt] === '*') {
      starAt = globAt;
      starTextAt = textAt;
      globAt += 1;
    } else if (glob[globAt] === '?' || glob[globAt] === text[textAt]) {
      globAt += 1;
      textAt += 1;
    } else if (starAt !== -1) {
      starTextAt += 1;
      globAt = starAt + 1;
      textAt = starTextAt;
    } else {
      return false;
    }
  }
  while (glob[globAt] === '*') globAt += 1;
  return globAt === glob.length;
}

/**
 * Observe the first `method` request to `url` (a read glob from `reads.ts`, one
 * that pins query parameters included) sent by the document the next navigation
 * of `page` loads, and its response.
 */
export async function observeReadAfterNavigation(
  page: Page,
  {
    method,
    url,
    timeout = SECOND_CONTEXT_READ_TIMEOUT,
  }: { method: 'GET' | 'POST'; url: string; timeout?: number }
): Promise<{ status: number; responseJson: unknown }> {
  const isRead = matcherOfRead(url);
  let documentRequested = false;
  let navigated = false;
  const onRequest = (candidate: Request) => {
    if (candidate.isNavigationRequest() && candidate.frame() === page.mainFrame()) {
      documentRequested = true;
    }
  };
  const onNavigated = (frame: Frame) => {
    if (frame === page.mainFrame() && documentRequested) navigated = true;
  };
  page.on('request', onRequest);
  page.on('framenavigated', onNavigated);
  try {
    // playwright-utils deviation: interceptNetworkCall's observe mode latches onto the first matching request, whichever document sent it, and throws when that one gets no response.
    const request = await page
      .waitForRequest(
        (candidate) =>
          navigated && candidate.method() === method && isRead(new URL(candidate.url())),
        { timeout }
      )
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'TimeoutError') {
          throw new ReadAfterNavigationTimeoutError(method, url, 'request', timeout);
        }
        throw error;
      });
    let timer: NodeJS.Timeout | undefined;
    const response = await Promise.race([
      request.response(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new ReadAfterNavigationTimeoutError(method, url, 'response', timeout)),
          timeout
        );
      }),
    ]).finally(() => clearTimeout(timer));
    if (!response) throw new Error(`${method} ${url}: the loaded page's own read got no response`);
    const responseJson: unknown = await response.json().catch(() => null);
    return { status: response.status(), responseJson };
  } finally {
    page.off('request', onRequest);
    page.off('framenavigated', onNavigated);
  }
}

/**
 * The count `read` stands at when the main frame of `page` next commits a navigation
 * that fetched a new document. `read` counts the requests a route took, as `abortReads`
 * and `holdReads` (`abort-reads.ts`) answer it.
 *
 * A route counts every request it takes, whichever document sent it, and the page a
 * `reload` or `goto` leaves can still send one (Daily re-reads the day when its Realtime
 * channel joins). Start this before the navigation and pass what it resolves to
 * `readsPast` after it: the count then passes only on a request the loaded document
 * sent. A same-document change is not the navigation, as in
 * {@link observeReadAfterNavigation}.
 */
export function countAtNextDocument(page: Page, read: { count: () => number }): Promise<number> {
  return new Promise((resolve) => {
    let documentRequested = false;
    const onRequest = (candidate: Request) => {
      if (candidate.isNavigationRequest() && candidate.frame() === page.mainFrame()) {
        documentRequested = true;
      }
    };
    const onNavigated = (frame: Frame) => {
      if (frame !== page.mainFrame() || !documentRequested) return;
      page.off('request', onRequest);
      page.off('framenavigated', onNavigated);
      resolve(read.count());
    };
    page.on('request', onRequest);
    page.on('framenavigated', onNavigated);
  });
}
