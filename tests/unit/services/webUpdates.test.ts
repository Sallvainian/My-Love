/**
 * webUpdates — the page's half of a web update: offer every waiting worker the
 * page's main script address once the page has gone quiet, again whenever the
 * page comes back to the front while a worker still waits, and never reload.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type RegisterOptions = {
  immediate?: boolean;
  onNeedRefresh?: () => void;
  onNeedReload?: () => void;
  onRegisteredSW?: (url: string, registration: ServiceWorkerRegistration | undefined) => void;
};

let options: RegisterOptions = {};
const registerSW = vi.fn((given: RegisterOptions) => {
  options = given;
  return vi.fn();
});
vi.mock('virtual:pwa-register', () => ({ registerSW }));

import { MAX_WAIT_MS, QUIET_MS, startWebUpdates } from '@/services/webUpdates';

const SCRIPT = 'https://unit-tests.invalid/assets/index-B.js';
const reload = vi.fn();
const getRegistration = vi.fn();

/** The callback of the last PerformanceObserver the page created, and whether it was cut off. */
let loadSomething: () => void = () => {};
let disconnected = false;

class FakeObserver {
  constructor(callback: () => void) {
    loadSomething = callback;
    disconnected = false;
  }
  observe = vi.fn();
  disconnect = () => {
    disconnected = true;
  };
}

/** Resolves once `registerSW` has been called (the module is imported lazily). */
async function started(): Promise<RegisterOptions> {
  startWebUpdates(SCRIPT);
  await vi.waitFor(() => expect(registerSW).toHaveBeenCalledTimes(1));
  return options;
}

/** The listeners `startWebUpdates` adds for coming back to the front, removed after each test. */
const PAGE_EVENTS = ['visibilitychange', 'focus'];
let pageListeners: Array<[EventTarget, string, EventListenerOrEventListenerObject]> = [];

function recordPageListeners(target: Document | Window) {
  const add = target.addEventListener.bind(target);
  vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, opts) => {
    if (PAGE_EVENTS.includes(type) && listener) pageListeners.push([target, type, listener]);
    add(type, listener, opts);
  });
}

function waitingWorker() {
  const postMessage = vi.fn();
  const registration = { waiting: { postMessage } } as unknown as ServiceWorkerRegistration;
  return { postMessage, registration };
}

describe('startWebUpdates', () => {
  beforeEach(() => {
    // Fake only the timers the quiet wait uses. `vi.waitFor` polls on timers Vitest
    // saved before faking, so it still runs while these two are faked.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    registerSW.mockClear();
    reload.mockClear();
    getRegistration.mockReset();
    disconnected = false;
    vi.stubGlobal('PerformanceObserver', FakeObserver);
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration } });
    vi.stubGlobal('location', { ...window.location, reload });
    recordPageListeners(document);
    recordPageListeners(window);
  });

  afterEach(() => {
    for (const [target, type, listener] of pageListeners) {
      target.removeEventListener(type, listener);
    }
    pageListeners = [];
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('[registration] registers at once and replaces the default reload with nothing', async () => {
    const given = await started();

    expect(given.immediate).toBe(true);
    expect(given.onNeedReload).toBeTypeOf('function');
    given.onNeedReload?.();
    expect(reload).not.toHaveBeenCalled();
  });

  it('[a worker is waiting] posts TAKE_OVER with the page script once quiet', async () => {
    const { postMessage, registration } = waitingWorker();
    const given = await started();
    given.onRegisteredSW?.('/sw.js', registration);

    given.onNeedRefresh?.();
    // Not while the page may still be loading: a busy old worker never hands over.
    expect(postMessage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(QUIET_MS);

    expect(postMessage).toHaveBeenCalledWith({ type: 'TAKE_OVER', script: SCRIPT });
    expect(disconnected).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it('[the page keeps loading] waits for a quiet stretch, then asks', async () => {
    const { postMessage, registration } = waitingWorker();
    const given = await started();
    given.onRegisteredSW?.('/sw.js', registration);

    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1);
    loadSomething();
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1);
    expect(postMessage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('[the page never goes quiet] asks anyway after the longest wait', async () => {
    const { postMessage, registration } = waitingWorker();
    const given = await started();
    given.onRegisteredSW?.('/sw.js', registration);

    given.onNeedRefresh?.();
    for (let waited = 0; waited < MAX_WAIT_MS - 1; waited += QUIET_MS - 1) {
      loadSomething();
      await vi.advanceTimersByTimeAsync(Math.min(QUIET_MS - 1, MAX_WAIT_MS - 1 - waited));
    }
    expect(postMessage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('[no resource timing] asks at once', async () => {
    vi.stubGlobal('PerformanceObserver', undefined);
    const { postMessage, registration } = waitingWorker();
    const given = await started();
    given.onRegisteredSW?.('/sw.js', registration);

    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(0);

    expect(postMessage).toHaveBeenCalledWith({ type: 'TAKE_OVER', script: SCRIPT });
  });

  it('[a worker was waiting at load] finds it before the registration is known', async () => {
    const { postMessage, registration } = waitingWorker();
    getRegistration.mockResolvedValue(registration);
    const given = await started();

    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(QUIET_MS);

    expect(postMessage).toHaveBeenCalledWith({ type: 'TAKE_OVER', script: SCRIPT });
  });

  it('[each waiting worker] is offered the take-over, one ask at a time', async () => {
    const { postMessage, registration } = waitingWorker();
    const given = await started();
    given.onRegisteredSW?.('/sw.js', registration);

    // Two found together share one pending ask; a later one asks again.
    given.onNeedRefresh?.();
    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(QUIET_MS);
    expect(postMessage).toHaveBeenCalledTimes(1);

    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(QUIET_MS);
    expect(postMessage).toHaveBeenCalledTimes(2);
  });

  it('[no worker is waiting any more] posts nothing and logs no failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const waitingRead = vi.fn(() => null);
    getRegistration.mockResolvedValue({
      get waiting() {
        return waitingRead();
      },
    });
    const given = await started();

    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(QUIET_MS);

    // The ask read the registration's waiting worker: it ran to the end.
    await vi.waitFor(() => expect(waitingRead).toHaveBeenCalledTimes(1));
    expect(errorSpy).not.toHaveBeenCalledWith(
      '[SW] Could not ask the new version to take over:',
      expect.anything()
    );
  });

  it('[the registration cannot be read] logs the failure and does not throw', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    getRegistration.mockRejectedValue(new Error('no registration'));
    const given = await started();

    given.onNeedRefresh?.();
    await vi.advanceTimersByTimeAsync(QUIET_MS);

    expect(errorSpy).toHaveBeenCalledWith(
      '[SW] Could not ask the new version to take over:',
      expect.any(Error)
    );
  });

  describe('a refused ask', () => {
    /** Starts with a waiting worker and lets the first ask go out, as the worker refuses it. */
    async function refusedOnce() {
      const { postMessage, registration } = waitingWorker();
      const given = await started();
      given.onRegisteredSW?.('/sw.js', registration);
      given.onNeedRefresh?.();
      await vi.advanceTimersByTimeAsync(QUIET_MS);
      expect(postMessage).toHaveBeenCalledTimes(1);
      return { postMessage, registration };
    }

    it('[back to the front] asks again once quiet while the worker still waits', async () => {
      const { postMessage } = await refusedOnce();

      document.dispatchEvent(new Event('visibilitychange'));
      expect(postMessage).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(QUIET_MS);

      expect(postMessage).toHaveBeenCalledTimes(2);
      expect(postMessage).toHaveBeenLastCalledWith({ type: 'TAKE_OVER', script: SCRIPT });
      expect(reload).not.toHaveBeenCalled();
    });

    it('[focus] asks again once quiet while the worker still waits', async () => {
      const { postMessage } = await refusedOnce();

      window.dispatchEvent(new Event('focus'));
      expect(postMessage).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(QUIET_MS);

      expect(postMessage).toHaveBeenCalledTimes(2);
      expect(postMessage).toHaveBeenLastCalledWith({ type: 'TAKE_OVER', script: SCRIPT });
    });

    it('[back to the front and focus together] share one ask', async () => {
      const { postMessage } = await refusedOnce();

      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
      await vi.advanceTimersByTimeAsync(QUIET_MS);

      expect(postMessage).toHaveBeenCalledTimes(2);
    });

    it('[no worker is waiting any more] does not ask again', async () => {
      const { postMessage, registration } = await refusedOnce();
      const waitingRead = vi.fn(() => null);
      Object.defineProperty(registration, 'waiting', { get: waitingRead });

      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
      // Both returns checked for a waiting worker before the absence is judged.
      expect(waitingRead).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(MAX_WAIT_MS);

      expect(postMessage).toHaveBeenCalledTimes(1);
    });

    it('[the page went to the back] does not ask again', async () => {
      const { postMessage } = await refusedOnce();
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      document.dispatchEvent(new Event('visibilitychange'));
      // The change was seen and judged hidden before the absence is judged.
      expect(visibility).toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(MAX_WAIT_MS);

      expect(postMessage).toHaveBeenCalledTimes(1);
    });
  });
});
