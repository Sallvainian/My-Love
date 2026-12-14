/**
 * Live updates for the native iOS shell (Capacitor), with no Capgo account.
 *
 * Every deploy publishes the built site as a zip next to
 * `updates/latest-capacitor-9.json` (scripts/package-live-update.sh). The shell
 * compares that file's version
 * with the build it is running (`__BUILD_ID__`) on launch, each time the app
 * comes back to the front, and every `CHECK_EVERY_MS` while it stays open, so
 * a deploy is found without reopening the app. A newer bundle is downloaded
 * and queued with `next()`, which swaps it in when the app is next backgrounded
 * or relaunched, never mid-use. A bundle that fails to start rolls back to the
 * last good one by itself.
 *
 * The check also publishes its progress (`getUpdateStatus`), which the shell's
 * update UI reads: UpdateToast shows the download's percent, then a ready
 * toast, and the header's NotificationsBell carries a dot and an "Update now"
 * entry while the status is `ready`. A tap on either opens the one confirm
 * dialog through the store below (`openUpdateConfirm`), and its Yes applies the
 * queued build at once (`applyUpdate`) instead of waiting for the next
 * background; No leaves the background swap to apply it.
 *
 * On the web this does nothing, and the updater plugin is never loaded; nor in
 * an installed shell that lacks the plugin (`Capacitor.isPluginAvailable`).
 */
import { Capacitor } from '@capacitor/core';
import { logger } from '../utils/logger';

/**
 * The file a deploy publishes its build under, named for the Capacitor major
 * this web code is built against. A live update swaps only the web code, and
 * web code built against one Capacitor major must not land in a shell whose
 * native code is another. A shell asks for the file its own web code names, so
 * an installed shell with an older Capacitor keeps asking for a file no deploy
 * publishes any more and stays on the build it has until it is reinstalled.
 * scripts/package-live-update.sh, deploy.yml's health check and
 * scripts/sim-driver/sim name the same file
 * (tests/unit/services/liveUpdateFile.test.ts).
 */
export const LIVE_UPDATE_FILE = 'latest-capacitor-9.json';

const DEFAULT_UPDATE_URL = `https://my-love.sallvain.workers.dev/updates/${LIVE_UPDATE_FILE}`;

/** What the update check is doing, for UpdateToast and NotificationsBell. */
export type UpdateStatus =
  | { state: 'idle' }
  /** `percent` is null until the plugin reports the first progress. */
  | { state: 'downloading'; percent: number | null }
  | { state: 'ready' };

const IDLE: UpdateStatus = { state: 'idle' };
let status: UpdateStatus = IDLE;
const listeners = new Set<() => void>();

function setStatus(next: UpdateStatus): void {
  status = next;
  listeners.forEach((listener) => listener());
}

/** For `useSyncExternalStore`: the current status, the same object until it changes. */
export function getUpdateStatus(): UpdateStatus {
  return status;
}

/** For `useSyncExternalStore`: calls `onChange` whenever the status changes. */
export function subscribeUpdateStatus(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/**
 * Restarts the app on the queued build now. `next()` already queued it, so the
 * plugin's reload swaps it in; nothing after a successful reload runs. Resolves
 * `false`, and never throws, when no build is ready or the reload fails, which
 * leaves the build queued for the background swap.
 */
export async function applyUpdate(): Promise<boolean> {
  if (status.state !== 'ready') return false;
  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    await CapacitorUpdater.reload();
    return true;
  } catch (error) {
    console.warn('[NativeUpdates] Applying the update failed:', error);
    return false;
  }
}

// Whether the update confirm dialog is open. The ready toast and the bell's
// "Update now" entry both open it, and UpdateConfirmDialog, mounted once beside
// UpdateToast, renders it.
let confirmOpen = false;
const confirmListeners = new Set<() => void>();

function setConfirmOpen(next: boolean): void {
  if (confirmOpen === next) return;
  confirmOpen = next;
  confirmListeners.forEach((listener) => listener());
}

/** Opens the update confirm dialog. */
export function openUpdateConfirm(): void {
  setConfirmOpen(true);
}

/** Closes the update confirm dialog. */
export function closeUpdateConfirm(): void {
  setConfirmOpen(false);
}

/** For `useSyncExternalStore`: whether the update confirm dialog is open. */
export function getUpdateConfirmOpen(): boolean {
  return confirmOpen;
}

/** For `useSyncExternalStore`: calls `onChange` whenever the dialog opens or closes. */
export function subscribeUpdateConfirm(onChange: () => void): () => void {
  confirmListeners.add(onChange);
  return () => {
    confirmListeners.delete(onChange);
  };
}

interface LatestBundle {
  version: string;
  url: string;
  checksum: string;
}

function isLatestBundle(value: unknown): value is LatestBundle {
  if (typeof value !== 'object' || value === null) return false;
  const { version, url, checksum } = value as Record<string, unknown>;
  return (
    typeof version === 'string' &&
    version !== '' &&
    typeof url === 'string' &&
    url !== '' &&
    typeof checksum === 'string' &&
    checksum !== ''
  );
}

/** How often an app left open checks for a deploy. */
export const CHECK_EVERY_MS = 10 * 60 * 1000;
/** A return to the front checks again only this long after the last check began. */
export const FOREGROUND_CHECK_GAP_MS = 60 * 1000;

let checking: Promise<void> | null = null;
let lastCheckAt = 0;

/**
 * Confirms this bundle started, checks for a newer one, and keeps checking:
 * when the app comes back to the front (at most once a minute) and every
 * `CHECK_EVERY_MS` while it is in front. Never throws: a failed check leaves
 * the app on the build it has.
 */
export async function startNativeUpdates(): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('CapacitorUpdater')) return;

  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    // First, before any request: without it the plugin treats this bundle as
    // broken after its timeout and rolls back.
    await CapacitorUpdater.notifyAppReady();
  } catch (error) {
    console.warn('[NativeUpdates] Update check failed:', error);
    return;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastCheckAt < FOREGROUND_CHECK_GAP_MS) return;
    void checkForNativeUpdate();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') void checkForNativeUpdate();
  }, CHECK_EVERY_MS);

  await checkForNativeUpdate();
}

/**
 * Fetches the update file and downloads and queues a newer build. One check at a
 * time; a build already downloading or queued is not asked about again this
 * launch. Never throws.
 */
export function checkForNativeUpdate(): Promise<void> {
  if (status.state !== 'idle') return Promise.resolve();
  checking ??= runCheck().finally(() => {
    checking = null;
  });
  return checking;
}

async function runCheck(): Promise<void> {
  lastCheckAt = Date.now();
  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');

    const updateUrl = import.meta.env.VITE_LIVE_UPDATE_URL || DEFAULT_UPDATE_URL;
    const response = await fetch(updateUrl, { cache: 'no-store' });
    if (!response.ok) {
      console.warn(`[NativeUpdates] Update check answered HTTP ${response.status}`);
      return;
    }

    const latest: unknown = await response.json();
    if (!isLatestBundle(latest)) {
      console.warn('[NativeUpdates] The update file is missing version, url or checksum');
      return;
    }
    if (latest.version === __BUILD_ID__) return;

    // An earlier launch may already have downloaded ('success') or queued
    // ('pending') this version; download it again only if neither.
    const { bundles } = await CapacitorUpdater.list();
    const existing = bundles.find(
      (bundle) =>
        bundle.version === latest.version &&
        (bundle.status === 'success' || bundle.status === 'pending')
    );
    let bundle = existing;
    if (!bundle) {
      setStatus({ state: 'downloading', percent: null });
      // Progress only feeds the toast: a listener that cannot attach leaves
      // the bar indeterminate and never stops the download.
      const progress = await CapacitorUpdater.addListener('updaterEvent', (event) => {
        if (event.type === 'download' && Number.isFinite(event.data.percent)) {
          setStatus({ state: 'downloading', percent: event.data.percent });
        }
      }).catch(() => null);
      try {
        bundle = await CapacitorUpdater.download({
          version: latest.version,
          url: latest.url,
          checksum: latest.checksum,
        });
      } finally {
        await progress?.remove().catch(() => undefined);
      }
    }

    await CapacitorUpdater.next({ id: bundle.id });
    setStatus({ state: 'ready' });
    logger.info(`[NativeUpdates] Build ${latest.version} queued for the next launch`);
  } catch (error) {
    setStatus(IDLE);
    console.warn('[NativeUpdates] Update check failed:', error);
  }
}
