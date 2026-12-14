/**
 * nativeUpdates — the native shell's self-hosted live updates: confirm the
 * running bundle, then download and queue a newer one from the update file.
 * __BUILD_ID__ is 'test-build' (vitest.config.ts).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const isNativePlatform = vi.fn();
const isPluginAvailable = vi.fn();
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform, isPluginAvailable } }));

const updater = {
  notifyAppReady: vi.fn(),
  list: vi.fn(),
  download: vi.fn(),
  next: vi.fn(),
  reload: vi.fn(),
  addListener: vi.fn(),
};
const removeListener = vi.fn();
/** The progress callback the last `addListener('updaterEvent', …)` registered. */
let emitUpdaterEvent: (event: { type: string; data: unknown }) => void = () => {};
const loadUpdater = vi.fn(() => ({ CapacitorUpdater: updater }));
vi.mock('@capgo/capacitor-updater', () => loadUpdater());

const LATEST = {
  version: 'new-build',
  url: 'https://example.invalid/updates/bundle-new-build.zip',
  checksum: 'abc123',
};

function stubFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function run() {
  const { startNativeUpdates } = await import('../../../src/services/nativeUpdates');
  await startNativeUpdates();
}

/** Runs one check and returns the module, to read its status afterwards. */
async function runAndLoad() {
  const updates = await import('../../../src/services/nativeUpdates');
  await updates.startNativeUpdates();
  return updates;
}

beforeEach(() => {
  // A fresh module graph per test, so the updater factory runs again and
  // loadUpdater's count says whether this test loaded it (CI shuffles order).
  vi.resetModules();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  isNativePlatform.mockReturnValue(true);
  isPluginAvailable.mockReturnValue(true);
  updater.notifyAppReady.mockResolvedValue({ bundle: { id: 'builtin' } });
  updater.list.mockResolvedValue({ bundles: [] });
  updater.download.mockResolvedValue({ id: 'dl-1', version: LATEST.version, status: 'success' });
  updater.next.mockResolvedValue({ id: 'dl-1' });
  updater.reload.mockResolvedValue(undefined);
  removeListener.mockResolvedValue(undefined);
  updater.addListener.mockImplementation(
    async (_name: string, listener: typeof emitUpdaterEvent) => {
      emitUpdaterEvent = listener;
      return { remove: removeListener };
    }
  );
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

describe('startNativeUpdates', () => {
  it('does nothing on the web and never loads the updater', async () => {
    isNativePlatform.mockReturnValue(false);
    const fetchMock = stubFetch(LATEST);

    await run();

    expect(loadUpdater).not.toHaveBeenCalled();
    expect(updater.notifyAppReady).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does nothing in a shell installed without the updater plugin', async () => {
    isPluginAvailable.mockImplementation((name: string) => name !== 'CapacitorUpdater');
    const fetchMock = stubFetch(LATEST);

    const updates = await runAndLoad();

    expect(isNativePlatform).toHaveBeenCalled();
    expect(isPluginAvailable).toHaveBeenCalledWith('CapacitorUpdater');
    expect(loadUpdater).not.toHaveBeenCalled();
    expect(updater.notifyAppReady).not.toHaveBeenCalled();
    expect(updater.list).not.toHaveBeenCalled();
    expect(updater.download).not.toHaveBeenCalled();
    expect(updater.next).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(updates.getUpdateStatus()).toEqual({ state: 'idle' });
  });

  it('confirms the running bundle before checking for an update', async () => {
    const fetchMock = stubFetch(LATEST);

    await run();

    expect(isPluginAvailable).toHaveBeenCalledWith('CapacitorUpdater');
    expect(updater.notifyAppReady).toHaveBeenCalledTimes(1);
    expect(updater.notifyAppReady.mock.invocationCallOrder[0]).toBeLessThan(
      fetchMock.mock.invocationCallOrder[0]
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://my-love.sallvain.workers.dev/updates/latest-capacitor-9.json',
      { cache: 'no-store' }
    );
  });

  it('downloads nothing when the update file names the running build', async () => {
    stubFetch({ ...LATEST, version: 'test-build' });

    await run();

    expect(updater.download).not.toHaveBeenCalled();
    expect(updater.next).not.toHaveBeenCalled();
  });

  it('downloads a newer build with its checksum and queues it for the next launch', async () => {
    stubFetch(LATEST);

    await run();

    expect(updater.download).toHaveBeenCalledWith(LATEST);
    expect(updater.next).toHaveBeenCalledWith({ id: 'dl-1' });
  });

  it('queues an already-downloaded copy instead of downloading it again', async () => {
    stubFetch(LATEST);
    updater.list.mockResolvedValue({
      bundles: [{ id: 'dl-0', version: LATEST.version, status: 'success' }],
    });

    await run();

    expect(updater.download).not.toHaveBeenCalled();
    expect(updater.next).toHaveBeenCalledWith({ id: 'dl-0' });
  });

  it('downloads again when the earlier copy of that version failed', async () => {
    stubFetch(LATEST);
    updater.list.mockResolvedValue({
      bundles: [{ id: 'dl-0', version: LATEST.version, status: 'error' }],
    });

    await run();

    expect(updater.download).toHaveBeenCalledWith(LATEST);
    expect(updater.next).toHaveBeenCalledWith({ id: 'dl-1' });
  });

  it('ignores an update file without a checksum', async () => {
    stubFetch({ version: LATEST.version, url: LATEST.url });

    await run();

    expect(updater.download).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('checksum'));
  });

  it('stays on the current build when the check answers an HTTP error', async () => {
    stubFetch({}, 503);

    await expect(run()).resolves.toBeUndefined();

    expect(updater.download).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('503'));
  });

  it('never throws when the network or the download fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
    await expect(run()).resolves.toBeUndefined();

    stubFetch(LATEST);
    updater.download.mockRejectedValue(new Error('checksum mismatch'));
    await expect(run()).resolves.toBeUndefined();

    expect(updater.next).not.toHaveBeenCalled();
  });
});

describe('update status', () => {
  it('reports the download progress, then ready once the build is queued', async () => {
    stubFetch(LATEST);
    const seen: unknown[] = [];
    updater.download.mockImplementation(async () => {
      emitUpdaterEvent({ type: 'download', data: { percent: 40, bundle: {} } });
      emitUpdaterEvent({ type: 'downloadComplete', data: { bundle: {} } });
      emitUpdaterEvent({ type: 'download', data: { percent: 100, bundle: {} } });
      return { id: 'dl-1', version: LATEST.version, status: 'success' };
    });
    const updates = await import('../../../src/services/nativeUpdates');
    updates.subscribeUpdateStatus(() => seen.push(updates.getUpdateStatus()));

    await updates.startNativeUpdates();

    expect(updater.addListener).toHaveBeenCalledWith('updaterEvent', expect.any(Function));
    expect(seen).toEqual([
      { state: 'downloading', percent: null },
      { state: 'downloading', percent: 40 },
      { state: 'downloading', percent: 100 },
      { state: 'ready' },
    ]);
    expect(removeListener).toHaveBeenCalledTimes(1);
    expect(removeListener.mock.invocationCallOrder[0]).toBeLessThan(
      updater.next.mock.invocationCallOrder[0]
    );
  });

  it('goes straight to ready for a copy an earlier launch downloaded', async () => {
    stubFetch(LATEST);
    updater.list.mockResolvedValue({
      bundles: [{ id: 'dl-0', version: LATEST.version, status: 'success' }],
    });
    const updates = await import('../../../src/services/nativeUpdates');
    const seen: unknown[] = [];
    updates.subscribeUpdateStatus(() => seen.push(updates.getUpdateStatus()));

    await updates.startNativeUpdates();

    expect(seen).toEqual([{ state: 'ready' }]);
    expect(updater.addListener).not.toHaveBeenCalled();
  });

  it('returns to idle and drops the listener when the download fails', async () => {
    stubFetch(LATEST);
    updater.download.mockRejectedValue(new Error('checksum mismatch'));

    const updates = await runAndLoad();

    expect(updates.getUpdateStatus()).toEqual({ state: 'idle' });
    expect(removeListener).toHaveBeenCalledTimes(1);
  });

  it('still downloads and queues when the progress listener cannot attach', async () => {
    stubFetch(LATEST);
    updater.addListener.mockRejectedValue(new Error('no such event'));

    const updates = await runAndLoad();

    expect(updater.next).toHaveBeenCalledWith({ id: 'dl-1' });
    expect(updates.getUpdateStatus()).toEqual({ state: 'ready' });
  });

  it('stays idle when the running build is the latest', async () => {
    stubFetch({ ...LATEST, version: 'test-build' });

    const updates = await runAndLoad();

    expect(updates.getUpdateStatus()).toEqual({ state: 'idle' });
  });

  it('stays idle on the web', async () => {
    isNativePlatform.mockReturnValue(false);
    stubFetch(LATEST);

    const updates = await runAndLoad();

    expect(updates.getUpdateStatus()).toEqual({ state: 'idle' });
  });
});

describe('applyUpdate', () => {
  it('reloads onto the queued build once it is ready', async () => {
    stubFetch(LATEST);
    const updates = await runAndLoad();

    await expect(updates.applyUpdate()).resolves.toBe(true);

    expect(updater.reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing and resolves false while no build is ready', async () => {
    stubFetch({ ...LATEST, version: 'test-build' });
    const updates = await runAndLoad();

    await expect(updates.applyUpdate()).resolves.toBe(false);

    expect(updater.reload).not.toHaveBeenCalled();
  });

  it('never throws, resolves false and stays ready when the reload fails', async () => {
    stubFetch(LATEST);
    const updates = await runAndLoad();
    updater.reload.mockRejectedValue(new Error('reload failed'));

    await expect(updates.applyUpdate()).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('Applying the update failed'),
      expect.any(Error)
    );
    // Still queued, so the bell keeps its dot and entry for the background swap.
    expect(updates.getUpdateStatus()).toEqual({ state: 'ready' });
  });
});

describe('update confirm store', () => {
  it('starts closed, opens and closes, and tells each subscriber once per change', async () => {
    const updates = await import('../../../src/services/nativeUpdates');
    const seen: boolean[] = [];
    const unsubscribe = updates.subscribeUpdateConfirm(() =>
      seen.push(updates.getUpdateConfirmOpen())
    );

    expect(updates.getUpdateConfirmOpen()).toBe(false);
    updates.openUpdateConfirm();
    updates.openUpdateConfirm();
    updates.closeUpdateConfirm();
    updates.closeUpdateConfirm();

    expect(seen).toEqual([true, false]);
    unsubscribe();
    updates.openUpdateConfirm();
    expect(seen).toEqual([true, false]);
    expect(updates.getUpdateConfirmOpen()).toBe(true);
  });

  it('never loads the updater', async () => {
    const updates = await import('../../../src/services/nativeUpdates');

    updates.openUpdateConfirm();
    updates.closeUpdateConfirm();

    expect(loadUpdater).not.toHaveBeenCalled();
  });
});

describe('checking again while the app is open', () => {
  /** Starts the updates and hands back this module's foreground handler and interval callback. */
  async function startAndCapture() {
    const addListener = vi.spyOn(document, 'addEventListener');
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    const updates = await import('../../../src/services/nativeUpdates');
    await updates.startNativeUpdates();
    const onVisibility = addListener.mock.calls.find(([type]) => type === 'visibilitychange')?.[1] as
      | (() => void)
      | undefined;
    const [tick, every] = setIntervalSpy.mock.calls.at(-1) ?? [];
    addListener.mockRestore();
    setIntervalSpy.mockRestore();
    if (!onVisibility || typeof tick !== 'function') throw new Error('no re-check was armed');
    return { updates, onVisibility, tick: tick as () => void, every };
  }

  /**
   * How many times `Date.now` (spied as `now`) was read. A check that starts
   * reads it before its first await, so a refused one is seen at once: only
   * the foreground handler's own gap test reads it then.
   */
  const reads = (now: { mock: { calls: unknown[] } }) => now.mock.calls.length;

  it('checks again on a return to the front, at most once a minute', async () => {
    const fetchMock = stubFetch({ ...LATEST, version: 'test-build' });
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const { onVisibility } = await startAndCapture();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Back within a minute of the launch check: no second request.
    now.mockReturnValue(1_000_000 + 30_000);
    const before = reads(now);
    onVisibility();
    expect(reads(now)).toBe(before + 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // A minute or more later: it asks again.
    now.mockReturnValue(1_000_000 + 61_000);
    onVisibility();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    now.mockRestore();
  });

  it('checks every 10 minutes while the app is in front', async () => {
    const fetchMock = stubFetch({ ...LATEST, version: 'test-build' });
    const { tick, every, updates } = await startAndCapture();
    expect(every).toBe(updates.CHECK_EVERY_MS);
    expect(updates.CHECK_EVERY_MS).toBe(10 * 60 * 1000);

    tick();

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('finds a deploy made after launch and queues it, so the app need not be reopened', async () => {
    const fetchMock = stubFetch({ ...LATEST, version: 'test-build' });
    const { tick, updates } = await startAndCapture();
    expect(updates.getUpdateStatus()).toEqual({ state: 'idle' });

    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(LATEST), { headers: { 'Content-Type': 'application/json' } })
    );
    tick();
    await vi.waitFor(() => expect(updates.getUpdateStatus()).toEqual({ state: 'ready' }));
    expect(updater.next).toHaveBeenCalledWith({ id: 'dl-1' });
  });

  it('asks nothing more once a build is queued', async () => {
    const fetchMock = stubFetch(LATEST);
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const { onVisibility, tick, updates } = await startAndCapture();
    expect(updates.getUpdateStatus()).toEqual({ state: 'ready' });

    now.mockReturnValue(1_000_000 + 5 * 60_000);
    const before = reads(now);
    onVisibility();
    tick();

    // Past the minute's gap, so only the queued build stops the check.
    expect(reads(now)).toBe(before + 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now.mockRestore();
  });
});
