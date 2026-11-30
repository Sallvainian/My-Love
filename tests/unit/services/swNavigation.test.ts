/**
 * Service worker navigations: the network first, and this worker's own
 * precached index.html when the network fails or is slower than 3 s.
 *
 * The saved page must never come from a runtime cache: one cache shared by every
 * worker can hold another build's page, whose main script the worker in charge
 * cannot serve, so the app would not start offline.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

type NavigationHandler = (options: { request: Request }) => Promise<Response>;

const handlers = vi.hoisted(() => ({ navigation: undefined as undefined | NavigationHandler }));

vi.mock('workbox-cacheable-response', () => ({ CacheableResponsePlugin: class {} }));
vi.mock('workbox-core', () => ({ clientsClaim: vi.fn() }));
vi.mock('workbox-expiration', () => ({ ExpirationPlugin: class {} }));
vi.mock('workbox-precaching', () => ({
  cleanupOutdatedCaches: vi.fn(),
  getCacheKeyForURL: vi.fn(),
  matchPrecache: vi.fn(),
  precacheAndRoute: vi.fn(),
}));
vi.mock('workbox-routing', () => ({
  NavigationRoute: class {
    constructor(handler: NavigationHandler) {
      handlers.navigation = handler;
    }
  },
  registerRoute: vi.fn(),
}));
vi.mock('workbox-strategies', () => ({ CacheFirst: class {} }));
vi.mock('@/sw-db', () => ({
  getAuthToken: vi.fn(),
  getPendingMoods: vi.fn(),
  markMoodSynced: vi.fn(),
}));

import { matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

const globalScope = globalThis as unknown as Record<string, unknown>;
const fetchMock = vi.fn();
const cachesDelete = vi.fn(async () => true);
const mockedMatchPrecache = vi.mocked(matchPrecache);

const request = { url: 'https://unit-tests.invalid/', mode: 'navigate' } as unknown as Request;
const networkPage = { name: 'network page' } as unknown as Response;
const ownPage = { name: 'precached index.html of this worker' } as unknown as Response;

let routeOrder: { navigation: number; precache: number };

/** `fetch` that answers only when the test says so. */
function pendingFetch(): { resolve: (response: Response) => void } {
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
  return { resolve: (response) => resolve(response) };
}

describe('service worker navigations', () => {
  beforeAll(async () => {
    globalScope.skipWaiting = vi.fn();
    globalScope.clients = { matchAll: vi.fn(async () => []) };
    globalScope.fetch = fetchMock;
    globalScope.caches = { delete: cachesDelete };
    await import('@/sw');
    // Import-time effects must be read before beforeEach clears the mocks.
    const registered = vi.mocked(registerRoute).mock.invocationCallOrder;
    const navigationRoutes = vi.mocked(registerRoute).mock.calls.findIndex(
      ([route]) => route instanceof NavigationRoute
    );
    routeOrder = {
      navigation: registered[navigationRoutes] ?? Number.POSITIVE_INFINITY,
      precache: vi.mocked(precacheAndRoute).mock.invocationCallOrder[0] ?? 0,
    };
  });

  beforeEach(() => {
    fetchMock.mockReset();
    mockedMatchPrecache.mockReset();
    mockedMatchPrecache.mockResolvedValue(ownPage);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const navigate = () => handlers.navigation!({ request });

  it('[order] the navigation route is registered before the precache route', () => {
    // The first matching route answers; otherwise the precache route would
    // answer an online navigation to "/" with the saved page.
    expect(routeOrder.navigation).toBeLessThan(routeOrder.precache);
  });

  it('[online] answers from the network and never reads the saved page', async () => {
    fetchMock.mockResolvedValue(networkPage);

    await expect(navigate()).resolves.toBe(networkPage);

    expect(fetchMock).toHaveBeenCalledWith(request);
    expect(mockedMatchPrecache).not.toHaveBeenCalled();
  });

  it("[offline] answers with this worker's precached index.html", async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(navigate()).resolves.toBe(ownPage);

    expect(mockedMatchPrecache).toHaveBeenCalledWith('index.html');
  });

  it('[offline, nothing precached] rethrows the network error', async () => {
    const failure = new TypeError('Failed to fetch');
    fetchMock.mockRejectedValue(failure);
    mockedMatchPrecache.mockResolvedValue(undefined);

    await expect(navigate()).rejects.toBe(failure);
  });

  it('[network slower than 3 s] answers with the precached index.html', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const late = pendingFetch();

    const answer = navigate();
    await vi.advanceTimersByTimeAsync(2999);
    expect(mockedMatchPrecache).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    await expect(answer).resolves.toBe(ownPage);
    late.resolve(networkPage);
  });

  it('[network slower than 3 s, nothing precached] waits for the network', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    mockedMatchPrecache.mockResolvedValue(undefined);
    const late = pendingFetch();

    const answer = navigate();
    await vi.advanceTimersByTimeAsync(3000);
    late.resolve(networkPage);

    await expect(answer).resolves.toBe(networkPage);
  });

  it('[activate] deletes the shared runtime navigation cache earlier workers wrote', async () => {
    const event = new Event('activate') as Event & { waitUntil: (work: Promise<unknown>) => void };
    let work: Promise<unknown> = Promise.resolve();
    event.waitUntil = (promise) => {
      work = promise;
    };

    self.dispatchEvent(event);
    await work;

    expect(cachesDelete).toHaveBeenCalledWith('navigation-cache');
  });
});
