/**
 * E2E: a new website build never reloads an open page, and a refresh lands on
 * the new build with its service worker in charge.
 *
 * The service worker used to skip waiting and the register code then reloaded
 * the page, dropping a half-typed love note. Now a new worker waits, and takes
 * over only when a page of its own build asks and is the one open window.
 *
 * Needs a real service worker, which the dev server does not run, so the spec
 * builds two copies of the site (A, B) and serves one at a time from a small
 * Node server on a free `localhost` port. Which worker is in charge shows
 * offline: every build names its lazy views differently, so a view the page has
 * not opened yet loads only from the precache of the worker that controls it.
 *
 * Test data: this worker's own pool user signs in through the form. Nothing
 * shared is written; the typed note is never sent.
 */
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { basename, extname, join, normalize, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import type { BrowserContext, Page } from '@playwright/test';
import { getWorkerPairEmails } from '../../support/auth/worker-pool';
import { test, expect } from '../../support/merged-fixtures';
import { goOffline } from '../../support/helpers/offline';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import { TEST_USER_PASSWORD } from '../../support/test-credentials';

const run = promisify(execFile);

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
test.use({ authSessionEnabled: false, trace: 'off', video: 'off' });

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

/** A static server for one built copy at a time that can be stopped and restarted. */
class CopyServer {
  private server: Server | null = null;
  private root = '';
  private port = 0;

  get origin(): string {
    return `http://localhost:${this.port}`;
  }

  serve(root: string): void {
    this.root = root;
  }

  async start(): Promise<void> {
    const server = createServer((req, res) => {
      const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
      const candidate = normalize(join(this.root, pathname));
      const inside = candidate === this.root || candidate.startsWith(this.root + sep);
      const file =
        inside && existsSync(candidate) && statSync(candidate).isFile()
          ? candidate
          : join(this.root, 'index.html');
      res.writeHead(200, {
        'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
        // The worker's own update check must always see the served copy.
        'Cache-Control': 'no-cache',
      });
      createReadStream(file).pipe(res);
    });
    server.listen(this.port, 'localhost');
    await once(server, 'listening');
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('no server address');
    this.port = address.port;
    this.server = server;
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (!server) return;
    server.closeAllConnections();
    server.close();
    await once(server, 'close');
  }
}

/**
 * Builds the site into `dir` under its own build id, so every file name differs.
 *
 * The id comes from GITHUB_SHA (vite.config.ts), which CI sets once for the
 * whole job, so each copy is given its own value; otherwise A and B come out
 * identical in CI and no newer worker is ever found.
 *
 * Vite refuses to run while another build of this project is running, and each
 * Playwright worker builds its own pair, so a refused build waits and tries again.
 */
async function buildCopy(dir: string): Promise<void> {
  await expect(async () => {
    await run('npx', ['vite', 'build', '--mode', 'test', '--outDir', dir, '--emptyOutDir'], {
      cwd: process.cwd(),
      env: { ...process.env, GITHUB_SHA: `web-update-${basename(dir)}-${Date.now()}` },
      maxBuffer: 32 * 1024 * 1024,
    });
  }).toPass({ timeout: 120_000, intervals: [500, 1000] });
}

const server = new CopyServer();
let copyA = '';
let copyB = '';

test.beforeAll(async ({}, workerInfo) => {
  test.setTimeout(300_000);
  const base = resolve('test-results', `web-update-w${workerInfo.parallelIndex}`);
  copyA = join(base, 'a');
  copyB = join(base, 'b');
  await buildCopy(copyA);
  await buildCopy(copyB);
  await server.start();
});

test.afterAll(async () => {
  await server.stop();
});

test.beforeEach(async () => {
  if (!server['server']) await server.start();
  server.serve(copyA);
});

/** Counts the service worker's control changes and the page's own document loads. */
async function watch(page: Page): Promise<{ navigations: () => number }> {
  await page.addInitScript(() => {
    const scope = window as unknown as {
      __controlChanges: number;
      __takeOverAsks: number;
      __watched?: boolean;
    };
    if (scope.__watched) return;
    scope.__watched = true;
    scope.__controlChanges = 0;
    scope.__takeOverAsks = 0;
    // Counts the page's own TAKE_OVER requests: the positive signal that it asked.
    const post = ServiceWorker.prototype.postMessage;
    ServiceWorker.prototype.postMessage = function (this: ServiceWorker, ...args: unknown[]) {
      const message = args[0] as { type?: string } | undefined;
      if (message?.type === 'TAKE_OVER') scope.__takeOverAsks += 1;
      return (post as (...a: unknown[]) => void).apply(this, args);
    } as typeof post;
    navigator.serviceWorker?.addEventListener('controllerchange', () => {
      scope.__controlChanges += 1;
    });
  });
  let navigations = 0;
  // Only a document load counts: opening a view pushes history without loading.
  page.on('load', () => {
    navigations += 1;
  });
  return { navigations: () => navigations };
}

const controlChanges = (page: Page) =>
  page.evaluate(() => (window as unknown as { __controlChanges: number }).__controlChanges);

const takeOverAsks = (page: Page) =>
  page.evaluate(() => (window as unknown as { __takeOverAsks: number }).__takeOverAsks);

/** True while a new worker is installed and waiting to take over. */
const hasWaitingWorker = (page: Page) =>
  page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));

async function signIn(page: Page): Promise<void> {
  const pair = getWorkerPairEmails();
  if (!pair) throw new Error('This test requires its worker-owned account pair');
  await dismissWelcomeSplash(page);
  await page.goto(server.origin + '/');
  await expect(page.getByTestId('login-screen')).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(pair.user1Email);
  await page.getByTestId('password-input').fill(TEST_USER_PASSWORD);
  await page.getByTestId('submit-button').click();
  await expect(page.getByTestId('app-container')).toBeVisible();
}

/** Open page on build A, signed in, with the first worker (A) in control. */
async function openOnA(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await watch(page);
  await signIn(page);
  await expect.poll(() => controlChanges(page)).toBeGreaterThan(0);
  return page;
}

const composer = (page: Page) => page.getByLabel('Love note message input');

async function openLoveNotes(page: Page): Promise<void> {
  await page.getByTestId('nav-notes').click();
  await expect(composer(page)).toBeVisible();
}

/** Types an unsent note and marks the window, so a reload shows as a lost marker. */
async function typeNote(page: Page, text: string): Promise<void> {
  await composer(page).fill(text);
  await page.evaluate(() => {
    (window as unknown as { __marker: string }).__marker = 'same-window';
  });
}

async function expectKept(page: Page, text: string): Promise<void> {
  await expect(composer(page)).toHaveValue(text);
  expect(await page.evaluate(() => (window as unknown as { __marker?: string }).__marker)).toBe(
    'same-window'
  );
}

/** Makes the browser look for a newer worker script against whichever copy is served. */
async function checkForUpdate(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update();
  });
}

/**
 * Resolves once the page has loaded nothing for `quietMs`, a signal and not a fixed pause.
 * The page asks the waiting worker to take over `QUIET_MS` (1 s) after its own last
 * load, so a longer quiet stretch means the ask has been made and answered.
 */
async function waitUntilPageQuiet(page: Page, quietMs: number): Promise<void> {
  await page.waitForFunction((ms) => {
    const scope = window as unknown as { __lastLoad?: number };
    if (scope.__lastLoad === undefined) {
      // The first poll starts the clock; every later load moves it.
      scope.__lastLoad = performance.now();
      new PerformanceObserver(() => {
        scope.__lastLoad = performance.now();
      }).observe({ type: 'resource' });
    }
    return performance.now() - scope.__lastLoad > ms;
  }, quietMs);
}

/** Opens a view the page has not opened yet and expects it, not the error screen. */
async function expectUnopenedViewsLoad(page: Page): Promise<void> {
  await page.getByTestId('nav-settings').click();
  await expect(page.getByTestId('settings-version')).toBeVisible();
  await page.getByTestId('nav-photos').click();
  await expect(
    page
      .getByTestId('photo-gallery')
      .or(page.getByTestId('photo-gallery-empty-state'))
      .or(page.getByTestId('photo-gallery-error-state'))
  ).toBeVisible();
  await expect(page.getByTestId('error-boundary-fallback')).toHaveCount(0);
}

/** With the server stopped and the device offline, a view not opened yet still loads. */
async function expectOfflineViewLoads(page: Page): Promise<void> {
  await server.stop();
  await goOffline(page, true);
  await page.getByTestId('nav-photos').click();
  await expect(
    page
      .getByTestId('photo-gallery')
      .or(page.getByTestId('photo-gallery-empty-state'))
      .or(page.getByTestId('photo-gallery-error-state'))
  ).toBeVisible();
  await expect(page.getByTestId('error-boundary-fallback')).toHaveCount(0);
}

// Longer than the page's own quiet wait before it asks (QUIET_MS, 1 s) with margin to be answered.
const QUIET_BEYOND_ASK_MS = 2500;

const NOTE = 'A half-typed note that must survive an update';

test.describe('web update without a reload', () => {
  test('[P0] a build found mid-session waits, and the open page keeps its typed note', async ({
    context,
  }) => {
    // GIVEN: a page on build A with a half-typed note.
    const page = await openOnA(context);
    await openLoveNotes(page);
    await typeNote(page, NOTE);
    const seen = await watch(page);
    const before = seen.navigations();

    // WHEN: build B is deployed and the browser finds it.
    server.serve(copyB);
    await checkForUpdate(page);

    // THEN: B installs and waits; the page does not move and says nothing.
    await expect.poll(() => hasWaitingWorker(page)).toBe(true);
    expect(seen.navigations()).toBe(before);
    await expectKept(page, NOTE);
    await expect(page.getByTestId('update-toast')).toHaveCount(0);
    await expect(page.getByTestId('update-confirm-layer')).toHaveCount(0);
    await expect(page.getByText(/new version|update available|reloading/i)).toHaveCount(0);

    // AND: after the page's own take-over ask (it came from A's page, which B
    // does not carry), B is still waiting: it did not take over another build's page.
    await expect.poll(() => takeOverAsks(page)).toBeGreaterThan(0);
    await waitUntilPageQuiet(page, QUIET_BEYOND_ASK_MS);
    expect(await hasWaitingWorker(page)).toBe(true);
    expect(seen.navigations()).toBe(before);
    await expectKept(page, NOTE);

    // AND: A still serves the views this page has not opened.
    await expectUnopenedViewsLoad(page);
    expect(seen.navigations()).toBe(before);
    // (The note's own field is off screen now; the marker shows the window was never reloaded.)
    expect(await page.evaluate(() => (window as unknown as { __marker?: string }).__marker)).toBe(
      'same-window'
    );
  });

  test('[P0] one refresh lands on the new build with its worker in charge', async ({ context }) => {
    // GIVEN: build B installed and waiting behind a page on A.
    const page = await openOnA(context);
    server.serve(copyB);
    await checkForUpdate(page);
    await expect.poll(() => hasWaitingWorker(page)).toBe(true);

    // WHEN: the person refreshes once.
    await page.reload();
    await expect(page.getByTestId('app-container')).toBeVisible();
    const seen = await watch(page);
    const before = seen.navigations();

    // THEN: B's page asks and B takes over with no second load. (The browser
    // may also hand the reloaded page to B by itself, with no control change
    // to see, so the signal is that nothing is waiting any more.)
    await expect.poll(() => hasWaitingWorker(page)).toBe(false);
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    // AND: no reload follows the take-over, even after the page has settled.
    await page.evaluate(() => {
      (window as unknown as { __marker: string }).__marker = 'same-window';
    });
    await waitUntilPageQuiet(page, QUIET_BEYOND_ASK_MS);
    expect(seen.navigations()).toBe(before);
    expect(await page.evaluate(() => (window as unknown as { __marker?: string }).__marker)).toBe(
      'same-window'
    );

    // AND: B's worker serves a view not opened yet, offline.
    await expectOfflineViewLoads(page);
  });

  test('[P1] after every page closes the new worker is in charge on the next open', async ({
    context,
  }) => {
    // GIVEN: build B installed and waiting behind a page on A.
    const page = await openOnA(context);
    server.serve(copyB);
    await checkForUpdate(page);
    await expect.poll(() => hasWaitingWorker(page)).toBe(true);

    // WHEN: every page closes and a new one opens.
    await page.close();
    const next = await context.newPage();
    await watch(next);
    await dismissWelcomeSplash(next);
    await next.goto(server.origin + '/');
    await expect(next.getByTestId('app-container')).toBeVisible();

    // THEN: B is in charge and serves an unopened view offline.
    await expect.poll(() => hasWaitingWorker(next)).toBe(false);
    await expectOfflineViewLoads(next);
  });

  test('[P1] an offline refresh of a window left on the older worker starts the app', async ({
    context,
  }) => {
    // GIVEN: two windows on A, build B installed and waiting behind them.
    const first = await openOnA(context);
    const second = await context.newPage();
    await watch(second);
    await dismissWelcomeSplash(second);
    await second.goto(server.origin + '/');
    await expect(second.getByTestId('app-container')).toBeVisible();
    server.serve(copyB);
    await checkForUpdate(first);
    await expect.poll(() => hasWaitingWorker(first)).toBe(true);

    // WHEN: the second window is refreshed online onto B's page (B refuses to
    // take over with two windows open, so A stays in charge of a B page).
    await second.reload();
    await expect(second.getByTestId('app-container')).toBeVisible();
    await expect.poll(() => takeOverAsks(second)).toBeGreaterThan(0);
    await waitUntilPageQuiet(second, QUIET_BEYOND_ASK_MS);
    expect(await hasWaitingWorker(second)).toBe(true);

    // AND: that window is refreshed again with the device offline.
    await server.stop();
    await goOffline(second, true);
    await second.reload();

    // THEN: the saved page is A's own, so the app starts and A serves a view not opened yet.
    await expect(second.getByTestId('app-container')).toBeVisible();
    await second.getByTestId('nav-photos').click();
    await expect(
      second
        .getByTestId('photo-gallery')
        .or(second.getByTestId('photo-gallery-empty-state'))
        .or(second.getByTestId('photo-gallery-error-state'))
    ).toBeVisible();
    await expect(second.getByTestId('error-boundary-fallback')).toHaveCount(0);
  });

  test('[P0] a launch straight after a deploy is taken over without a reload', async ({
    context,
  }) => {
    // GIVEN: the app was used on build A, then every page closed.
    const first = await openOnA(context);
    await first.close();

    // WHEN: build B is deployed, the app opens on B's page under worker A, and
    // the person starts typing before B has finished installing.
    server.serve(copyB);
    const page = await context.newPage();
    const seen = await watch(page);
    await dismissWelcomeSplash(page);
    await page.goto(server.origin + '/');
    await expect(page.getByTestId('app-container')).toBeVisible();
    await openLoveNotes(page);
    await typeNote(page, NOTE);

    // THEN: B takes that page over with no reload and the note stays. The one
    // load is the launch itself, so a reload before the typing counts too.
    await expect.poll(() => controlChanges(page)).toBeGreaterThan(0);
    await expect.poll(() => hasWaitingWorker(page)).toBe(false);
    expect(seen.navigations()).toBe(1);
    await expectKept(page, NOTE);

    // AND: B's worker serves a view not opened yet, offline.
    await expectOfflineViewLoads(page);
  });
});
