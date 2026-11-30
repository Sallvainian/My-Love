/**
 * Service worker take-over: a waiting worker replaces the running one only when
 * a page of its own build asks and that page is the one open window.
 *
 * Taking over deletes the previous build's files from the shared precache, so a
 * second window or a page served from the saved copy (an older build) must
 * leave the worker waiting. The worker never calls skipWaiting() by itself.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ownBuild = 'https://unit-tests.invalid/assets/index-B.js';

vi.mock('workbox-cacheable-response', () => ({ CacheableResponsePlugin: class {} }));
vi.mock('workbox-core', () => ({ clientsClaim: vi.fn() }));
vi.mock('workbox-expiration', () => ({ ExpirationPlugin: class {} }));
vi.mock('workbox-precaching', () => ({
  cleanupOutdatedCaches: vi.fn(),
  // The worker's own precache list holds only its own build's main script.
  getCacheKeyForURL: vi.fn((url: string) =>
    url === ownBuild ? `${url}?__WB_REVISION__=1` : undefined
  ),
  matchPrecache: vi.fn(),
  precacheAndRoute: vi.fn(),
}));
vi.mock('workbox-routing', () => ({ NavigationRoute: class {}, registerRoute: vi.fn() }));
vi.mock('workbox-strategies', () => ({ CacheFirst: class {} }));
vi.mock('@/sw-db', () => ({
  getAuthToken: vi.fn(),
  getPendingMoods: vi.fn(),
  markMoodSynced: vi.fn(),
}));

import { clientsClaim } from 'workbox-core';

const globalScope = globalThis as unknown as Record<string, unknown>;
const skipWaiting = vi.fn(async () => {});
const matchAll = vi.fn();
let claimedClients = 0;

/** Deliver a message to the worker and await the work it hands to waitUntil. */
async function send(data: unknown, origin: string = self.location.origin): Promise<void> {
  const event = new Event('message') as Event & {
    data: unknown;
    origin: string;
    waitUntil: (promise: Promise<unknown>) => void;
  };
  event.data = data;
  event.origin = origin;
  let work: Promise<unknown> = Promise.resolve();
  event.waitUntil = (promise) => {
    work = promise;
  };
  self.dispatchEvent(event);
  await work;
}

const windows = (count: number) => Array.from({ length: count }, () => ({}));

describe('service worker take-over', () => {
  beforeAll(async () => {
    globalScope.skipWaiting = skipWaiting;
    globalScope.clients = { matchAll };
    // Import-time effects must be read before beforeEach clears the mocks.
    await import('@/sw');
    claimedClients = vi.mocked(clientsClaim).mock.calls.length;
  });

  beforeEach(() => {
    skipWaiting.mockClear();
    matchAll.mockReset();
    matchAll.mockResolvedValue(windows(1));
  });

  it('[install] does not skip waiting on its own, and still claims a first install', () => {
    expect(skipWaiting).not.toHaveBeenCalled();
    expect(claimedClients).toBe(1);
  });

  it('[the one open window runs this build] takes over', async () => {
    await send({ type: 'TAKE_OVER', script: ownBuild });

    expect(matchAll).toHaveBeenCalledWith({ type: 'window', includeUncontrolled: true });
    expect(skipWaiting).toHaveBeenCalledTimes(1);
  });

  it('[the page is another build] keeps waiting', async () => {
    await send({ type: 'TAKE_OVER', script: 'https://unit-tests.invalid/assets/index-A.js' });

    expect(skipWaiting).not.toHaveBeenCalled();
  });

  it('[a second window is open] keeps waiting', async () => {
    matchAll.mockResolvedValue(windows(2));

    await send({ type: 'TAKE_OVER', script: ownBuild });

    expect(skipWaiting).not.toHaveBeenCalled();
  });

  it('[a message from another origin] is ignored', async () => {
    await send({ type: 'TAKE_OVER', script: ownBuild }, 'https://other-site.invalid');

    expect(matchAll).not.toHaveBeenCalled();
    expect(skipWaiting).not.toHaveBeenCalled();
  });

  it.each([
    ['no script address', { type: 'TAKE_OVER' }],
    ['an empty script address', { type: 'TAKE_OVER', script: '' }],
    ['a script that is not text', { type: 'TAKE_OVER', script: 42 }],
    ['another message type', { type: 'SKIP_WAITING', script: ownBuild }],
    ['no data', undefined],
    ['null data', null],
  ])('[malformed message: %s] is ignored', async (_name, data) => {
    await send(data);

    expect(matchAll).not.toHaveBeenCalled();
    expect(skipWaiting).not.toHaveBeenCalled();
  });
});
