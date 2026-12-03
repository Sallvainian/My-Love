/**
 * A stricter stand-in for the merged fixtures' network-error monitor, for a
 * test that ends the session on the page.
 *
 * Once the session ends, a read that starts afterwards (Daily's, a startup
 * refresher's, the partner channel's re-read) goes out with no user token and
 * the server answers 401, which the app throws away. The monitor cannot tell
 * that 401 from a real one and only offers a whole-test opt-out, so such a test
 * carries `skipNetworkMonitoring` and this watcher instead: it records every
 * response of 400 or more except
 *
 * - the auth server's token and user calls, which the monitor skips too
 *   (`tests/support/merged-fixtures.ts`), and
 * - a 401 to a request that carried no user token (no bearer, or a bearer with
 *   no `sub`: the publishable key).
 *
 * Attach it before `page.goto`, and at the end assert that the function it returns
 * gives an empty list.
 */
import type { Page, Request } from '@playwright/test';

const MONITOR_EXCLUDED = [/\/auth\/v1\/token/, /\/auth\/v1\/user(?:\?|$)/];

/** Whether `request` carried a signed-in user's token (a JWT with a `sub`). */
function hasUserToken(request: Request): boolean {
  const bearer = /^Bearer (.+)$/.exec(request.headers()['authorization'] ?? '')?.[1];
  const payload = bearer?.split('.')[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
    };
    return typeof claims.sub === 'string' && claims.sub.length > 0;
  } catch {
    return false;
  }
}

export function watchFailedRequests(page: Page): () => string[] {
  const failures: string[] = [];
  page.on('response', (response) => {
    const status = response.status();
    const url = response.url();
    if (status < 400 || MONITOR_EXCLUDED.some((pattern) => pattern.test(url))) return;
    const request = response.request();
    if (status === 401 && !hasUserToken(request)) return;
    failures.push(`${request.method()} ${status} ${url}`);
  });
  return () => [...failures];
}
