import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { isOnline } from '../api/errorHandlers';
import { supabase } from '../api/supabaseClient';
import type { ViewType } from '../stores/slices/navigationSlice';

/**
 * Push registration for the native iOS shell.
 *
 * On a signed-in start the shell asks iOS for notification permission once,
 * asks APNs for a device token, and records the token with its APNs
 * environment in `push_devices` through `register_push_device`. The server
 * half is `supabase/functions/send-push`, called by the `love_notes` insert
 * trigger.
 *
 * Everything here is gated on `Capacitor.isNativePlatform()` and then
 * `Capacitor.isPluginAvailable()`: on the web the push plugin reports itself
 * available, and a shell installed before this plugin existed still receives
 * this bundle by live update and must show nothing new.
 *
 * Sign-out stops the device's pushes in two steps (story 3.2):
 * `removePushRegistration` deletes this device's row while the session still
 * exists (online only), then `stopDevicePushes` unregisters from APNs,
 * empties the app's delivered notifications (DW-352) and clears the badge on
 * every transition to signed out. Each native plugin is checked on its own: a
 * shell from story 3.1 has `PushNotifications` but no `AppBadge`, and one from
 * before story 4.1 has no `LocalNotifications`. An account switch without a
 * sign-out empties Notification Center and the badge alone, through
 * `clearDeliveredNotifications` (DW-408).
 *
 * The Settings switches (story 3.7) read the same gate through
 * `hasNativePush()` and ask iOS for the permission state through
 * `getPushPermission()`; their data is `pushPreferencesService`.
 *
 * Story 3.8 adds `clearAppBadge()` (the badge half of sign-out, reused by Love
 * Notes when it marks notes read) and `onForegroundPush(handler)`, which the
 * `pushNotificationReceived` listener fans out to: a push that arrives while
 * the app is in front. An older shell shows it badge-only (`capacitor.config.ts`).
 *
 * Story 3.9 adds tap routing. The sender puts the push's kind in a top-level
 * `kind` key; `viewForPush(data)` maps a tapped payload to a `ViewType`, and the
 * `pushNotificationActionPerformed` listener hands it to `onPushTap`'s handlers
 * (App subscribes and calls `setView`). The plugin keeps a tap until a listener
 * exists, so a cold-start tap arrives once `listenOnce` runs on the signed-in
 * start. This module must not import the store: `authSlice` imports it.
 *
 * Story 4.6 reuses the same fan-out for a tapped date reminder:
 * `routeNotificationTap(view)` delivers a view to `onPushTap`'s handlers, or
 * holds it until one subscribes. `dateReminders.ts` calls it with `'home'`.
 *
 * Story 13.2: a shell with the `PushPresentation` plugin decides each foreground
 * push's options itself (banner, list, sound and badge, or sound and badge only
 * for a love note while Love Notes is on screen, or badge only for mood and
 * interaction; `ios/App/App/PushPresentationRule.swift`). `setLoveNotesOnScreen`
 * tells it which screen is up; App calls it whenever `currentView` enters or
 * leaves `notes`.
 */

type ApnsEnvironment = 'sandbox' | 'production';

/** `ios/App/App/PushEnvironment.swift`: which APNs host this build's token belongs to. */
interface PushEnvironmentPlugin {
  get(): Promise<{ environment: ApnsEnvironment }>;
}

const PushEnvironment = registerPlugin<PushEnvironmentPlugin>('PushEnvironment');

/** `ios/App/App/AppBadge.swift`: the app icon's badge. */
interface AppBadgePlugin {
  clear(): Promise<void>;
}

const AppBadge = registerPlugin<AppBadgePlugin>('AppBadge');

/** `ios/App/App/PushPresentation.swift`: how a push shows while the app is in front. */
interface PushPresentationPlugin {
  setLoveNotesOnScreen(options: { on: boolean }): Promise<void>;
}

const PushPresentation = registerPlugin<PushPresentationPlugin>('PushPresentation');

/**
 * localStorage key holding the APNs token this device last registered with.
 * Device state, not account state: sign-out reads it to remove this device's
 * row and then drops it; an account switch keeps it, because the incoming
 * account's registration moves the same token's row.
 */
export const PUSH_TOKEN_STORAGE_KEY = 'my-love-push-token';

/** Sign-out waits at most this long for the server to drop the registration. */
const UNREGISTER_TIMEOUT_MS = 3_000;

function rememberToken(token: string): void {
  try {
    localStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
  } catch (error) {
    console.error('[Push] Could not remember the device token:', error);
  }
}

function storedToken(): string | null {
  try {
    return localStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function forgetToken(): void {
  try {
    localStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
  } catch (error) {
    console.error('[Push] Could not forget the device token:', error);
  }
}

/** What `startPushRegistration` did, for tests and logs. */
export type PushRegistrationOutcome = 'unavailable' | 'denied' | 'registering';

let listening: Promise<void> | null = null;

/**
 * localStorage key set by an account switch's Notification Center clear and
 * kept until this device's token is next recorded, which moves its server row
 * to the incoming account (DW-413). Until then the outgoing account's pushes
 * still reach this device, so a successful record clears again. Kept on disk,
 * not in memory, so a refused record followed by a restart still clears on
 * the next start's record. Each switch saves its own id, so a record started
 * under one switch cannot take a later switch's clear. Device state, like the
 * token: any other clear, sign-out's included, drops it.
 */
export const PUSH_CLEAR_AFTER_RECORD_STORAGE_KEY = 'my-love-push-clear-after-record';

/** The pending switch's id, or null when no switch is waiting for a record. */
function clearAfterNextRecord(): string | null {
  try {
    return localStorage.getItem(PUSH_CLEAR_AFTER_RECORD_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setClearAfterNextRecord(on: boolean): void {
  try {
    if (on) localStorage.setItem(PUSH_CLEAR_AFTER_RECORD_STORAGE_KEY, crypto.randomUUID());
    else localStorage.removeItem(PUSH_CLEAR_AFTER_RECORD_STORAGE_KEY);
  } catch (error) {
    console.error('[Push] Could not save the account switch clear:', error);
  }
}

const foregroundPushHandlers = new Set<() => void>();

/**
 * Calls `handler` for every push the shell reports while the app is in front.
 * Returns the function that stops it. Handlers may be added before the
 * listener exists; they hear pushes once registration has started.
 */
export function onForegroundPush(handler: () => void): () => void {
  foregroundPushHandlers.add(handler);
  return () => {
    foregroundPushHandlers.delete(handler);
  };
}

/** The view each `kind` the sender stamps on a payload opens (`send-push/payload.ts`, `withKind`). */
const VIEW_FOR_KIND: Readonly<Record<string, ViewType>> = {
  love_note: 'notes',
  // A mood push opens Daily, which took Mood's dock slot (story 6.9).
  mood: 'daily',
  interaction: 'partner',
  partner_request: 'partner',
  partner_accept: 'partner',
  photo: 'photos',
  // An added event or anniversary opens Home, which re-reads both.
  event: 'home',
  anniversary: 'home',
  // The three Daily pushes open Daily (story 8.4). `daily_question` and `daily_partner_picked`
  // are no longer sent (story 11.2) but stay: a push of either delivered before the deploy and
  // tapped after still opens Daily.
  daily_question: 'daily',
  daily_partner_picked: 'daily',
  daily_nudge: 'daily',
  daily_reminder: 'daily',
  daily_both_answered: 'daily',
};

/** `aps.thread-id` of a love note; a push sent before `kind` existed is told apart by it alone. */
const LOVE_NOTES_THREAD_ID = 'love-notes';

/**
 * The view a tapped push opens, from the payload the plugin reports as
 * `notification.data`. A known `kind` decides; with none, thread id
 * `love-notes` opens Love Notes (a push sent before the sender added `kind`).
 * Anything else, including junk, answers null and the tap navigates nowhere.
 * Never throws.
 */
export function viewForPush(data: unknown): ViewType | null {
  if (typeof data !== 'object' || data === null) return null;
  const { kind, aps } = data as { kind?: unknown; aps?: unknown };
  if (typeof kind === 'string' && Object.hasOwn(VIEW_FOR_KIND, kind)) return VIEW_FOR_KIND[kind];
  if (typeof aps === 'object' && aps !== null) {
    if ((aps as { 'thread-id'?: unknown })['thread-id'] === LOVE_NOTES_THREAD_ID) return 'notes';
  }
  return null;
}

const pushTapHandlers = new Set<(view: ViewType) => void>();

/** The latest tap that arrived while no handler was subscribed; at most one. */
let pendingTapView: ViewType | null = null;

function deliverTap(handler: (view: ViewType) => void, view: ViewType): void {
  try {
    handler(view);
  } catch (error) {
    console.error('[Push] A push tap handler failed:', error);
  }
}

/**
 * Calls `handler` with the view of every push the person taps. Returns the
 * function that stops it. A tap that arrived while nobody was subscribed (the
 * latest one only) is delivered to the first handler that subscribes, once.
 */
export function onPushTap(handler: (view: ViewType) => void): () => void {
  pushTapHandlers.add(handler);
  if (pendingTapView !== null) {
    const view = pendingTapView;
    pendingTapView = null;
    deliverTap(handler, view);
  }
  return () => {
    pushTapHandlers.delete(handler);
  };
}

/**
 * Opens `view` for a tapped notification: every `onPushTap` handler hears it,
 * or, with none subscribed, the latest one is held for the first to subscribe.
 * Shared by the push listener and the date-reminder tap listener.
 */
export function routeNotificationTap(view: ViewType): void {
  if (pushTapHandlers.size === 0) {
    pendingTapView = view;
    return;
  }
  for (const handler of [...pushTapHandlers]) deliverTap(handler, view);
}

/**
 * Whether this shell carries both native pieces push needs. False on the
 * website, in the Home Screen web app and in a shell installed before the
 * push plugins existed.
 */
export function hasNativePush(): boolean {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.isPluginAvailable('PushNotifications') &&
    Capacitor.isPluginAvailable('PushEnvironment')
  );
}

async function recordDevice(token: string): Promise<void> {
  // Read before the request and compared after it: a record sent before a
  // switch, answering after it, must not take that switch's clear (DW-413).
  const switchId = clearAfterNextRecord();
  const { environment } = await PushEnvironment.get();
  const { error } = await supabase.rpc('register_push_device', {
    p_token: token,
    p_environment: environment,
  });
  if (error) {
    console.error('[Push] Could not record the device:', error.message);
    return;
  }
  if (switchId !== null && clearAfterNextRecord() === switchId) {
    await clearDeliveredNotifications();
  }
}

/** Listens once per page load; every `register()` answers through these. */
function listenOnce(): Promise<void> {
  listening ??= (async () => {
    await PushNotifications.addListener('registration', (token) => {
      rememberToken(token.value);
      void recordDevice(token.value).catch((error: unknown) =>
        console.error('[Push] Could not record the device:', error)
      );
    });
    await PushNotifications.addListener('registrationError', (error) => {
      console.error('[Push] APNs registration failed:', error.error);
    });
    await PushNotifications.addListener('pushNotificationReceived', () => {
      for (const handler of [...foregroundPushHandlers]) {
        try {
          handler();
        } catch (error) {
          console.error('[Push] A foreground push handler failed:', error);
        }
      }
    });
    await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      try {
        if (action.actionId !== 'tap') return;
        const view = viewForPush(action.notification?.data);
        if (view === null) return;
        routeNotificationTap(view);
      } catch (error) {
        console.error('[Push] Could not route a push tap:', error);
      }
    });
  })().catch((error: unknown) => {
    // A failed setup must not stay cached: the next start tries again.
    listening = null;
    throw error;
  });
  return listening;
}

/** What iOS says about notification permission; `unavailable` when this shell cannot say. */
export type PushPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';

/**
 * iOS's notification permission for this app, without asking for it. Never
 * throws: a shell with no push plugins, or a plugin that fails, answers
 * `unavailable`.
 */
export async function getPushPermission(): Promise<PushPermission> {
  if (!hasNativePush()) return 'unavailable';
  try {
    const { receive } = await PushNotifications.checkPermissions();
    if (receive === 'granted' || receive === 'denied') return receive;
    return 'prompt';
  } catch (error) {
    console.error('[Push] Could not read the notification permission:', error);
    return 'unavailable';
  }
}

/**
 * Registers this device for pushes under the signed-in account. Call after
 * sign-in, on every signed-in start and account switch: APNs may hand out a
 * new token, and a device that changed account must move to it.
 *
 * Permission is asked only when iOS says it has not been asked (`prompt`);
 * iOS shows the alert once per install whatever is called. A person who
 * declined is left alone, with no registration.
 */
export async function startPushRegistration(): Promise<PushRegistrationOutcome> {
  if (!hasNativePush()) return 'unavailable';

  try {
    let { receive } = await PushNotifications.checkPermissions();
    if (receive === 'prompt' || receive === 'prompt-with-rationale') {
      ({ receive } = await PushNotifications.requestPermissions());
    }
    if (receive !== 'granted') return 'denied';

    await listenOnce();
    await PushNotifications.register();
    return 'registering';
  } catch (error) {
    // Push is a non-critical extra: a failure here must never break sign-in.
    console.error('[Push] Registration did not start:', error);
    return 'unavailable';
  }
}

/** How often a return to the foreground may renew the registration. */
export const PUSH_RENEWAL_INTERVAL_MS = 12 * 60 * 60 * 1000;

/**
 * Keeps this device's registration fresh while the app is in use. The sender
 * drops a device whose registration has not been renewed for 30 days, and a
 * signed-in start is the only other renewal, so a shell that is only ever
 * brought back from the background would otherwise age out. On a return to
 * the foreground while online, with permission granted and a token stored,
 * this re-records the stored token, at most once every 12 hours (the start
 * that set this up has just registered), but on every return while an
 * account switch's record has not yet succeeded: until then the outgoing
 * account's pushes still reach this device (DW-413). Call while signed in;
 * returns the function that stops it. A no-op on the web and in a shell
 * without push.
 */
export function startPushRenewalOnForeground(): () => void {
  if (!hasNativePush()) return () => {};
  let lastRenewal = Date.now();
  const onVisibility = () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    const switchWaiting = clearAfterNextRecord() !== null;
    if (!switchWaiting && Date.now() - lastRenewal < PUSH_RENEWAL_INTERVAL_MS) return;
    const token = storedToken();
    if (!token) return;
    lastRenewal = Date.now();
    void (async () => {
      const { receive } = await PushNotifications.checkPermissions();
      if (receive !== 'granted') return;
      await recordDevice(token);
    })().catch((error: unknown) => console.error('[Push] Could not renew the device:', error));
  };
  document.addEventListener('visibilitychange', onVisibility);
  return () => document.removeEventListener('visibilitychange', onVisibility);
}

/**
 * Deletes this device's registration under the signed-in account, so its
 * pushes stop reaching the device. Call before `supabase.auth.signOut()`: the
 * RPC needs the session.
 *
 * Online only: offline it sends nothing, and the row stays until APNs reports
 * the token gone (the sender deletes it on a 410) or another account
 * registers the same token. Waits at most ~3 s and never throws: sign-out
 * must not fail or hang on a push.
 */
export async function removePushRegistration(): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('PushNotifications')) return;
  if (!isOnline()) return;
  const token = storedToken();
  if (!token) return;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timedOut = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), UNREGISTER_TIMEOUT_MS);
    });
    const outcome = await Promise.race([
      Promise.resolve(supabase.rpc('unregister_push_device', { p_token: token })),
      timedOut,
    ]);
    if (outcome === 'timeout') {
      console.error('[Push] Removing the device registration timed out; signing out anyway');
    } else if (outcome.error) {
      console.error('[Push] Could not remove the device registration:', outcome.error.message);
    }
  } catch (error) {
    console.error('[Push] Could not remove the device registration:', error);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deletes every push registration the account owns, on every device, for
 * "Log out of all devices" (DW-353). Called after the global
 * `supabase.auth.signOut()` with the access token read before it (DW-412):
 * the sign-out removes the session from the client, but the token stays valid
 * until it expires, and the RPC reads only `auth.uid()`. With no token there
 * is nothing to send it with, so it resolves false.
 *
 * No native or token gate, unlike `removePushRegistration`: the other devices'
 * rows are removed from wherever the person signs out, the web included.
 * Waits at most ~3 s and never throws. Resolves true only when the server
 * answered without an error; false on an error, a throw or the timeout, so the
 * caller can tell the person the other devices may still get pushes.
 */
export async function removeAllPushRegistrations(
  accessToken: string | undefined
): Promise<boolean> {
  if (!accessToken) {
    console.error('[Push] No access token to remove every device registration with');
    return false;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timedOut = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), UNREGISTER_TIMEOUT_MS);
    });
    const outcome = await Promise.race([
      Promise.resolve(
        supabase
          .rpc('unregister_all_push_devices')
          .setHeader('Authorization', `Bearer ${accessToken}`)
      ),
      timedOut,
    ]);
    if (outcome === 'timeout') {
      console.error('[Push] Removing every device registration timed out; signing out anyway');
      return false;
    }
    if (outcome.error) {
      console.error('[Push] Could not remove every device registration:', outcome.error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[Push] Could not remove every device registration:', error);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Stops this device's pushes natively: unregisters from APNs, removes every
 * notification of the app still in Notification Center (love-note pushes and
 * date reminders alike, so the next person on the device cannot read them),
 * clears the app icon's badge and forgets the stored token. Called on every
 * transition to signed out (sign-out online or offline, and a boot that finds
 * the session gone), never on sign-in or an account switch, so it cannot race
 * `startPushRegistration`; a switch runs `clearDeliveredNotifications` alone.
 *
 * Never throws; logs only failures.
 */
export async function stopDevicePushes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  if (Capacitor.isPluginAvailable('PushNotifications')) {
    try {
      await PushNotifications.unregister();
    } catch (error) {
      console.error('[Push] Could not unregister from APNs:', error);
    }
  }
  await clearDeliveredNotifications();
  forgetToken();
}

/**
 * Removes every notification of the app still in Notification Center (pushes
 * and date reminders alike) and clears the app icon's badge, without touching
 * the APNs registration or the stored token. `stopDevicePushes` runs it on
 * sign-out (DW-352); an account switch runs it alone (DW-408), because an
 * unregister there would race `startPushRegistration` for the incoming account.
 * Does nothing outside the native shell, and skips the removal in a shell with
 * no `LocalNotifications` plugin (one installed before story 4.1).
 *
 * `untilReregistered` is the account switch's: until this device's token is
 * recorded for the incoming account, its server row still belongs to the
 * outgoing one, whose pushes keep arriving, so the next successful record
 * clears once more (DW-413). Any other call, sign-out's included, drops that.
 *
 * Never throws; logs only failures.
 */
export async function clearDeliveredNotifications({
  untilReregistered = false,
}: { untilReregistered?: boolean } = {}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  setClearAfterNextRecord(untilReregistered);

  // The local-notifications plugin's removal, not the push plugin's: that one
  // rejects unless register() ran this launch. Both empty the app's whole
  // Notification Center group, pushes included (DW-352).
  if (Capacitor.isPluginAvailable('LocalNotifications')) {
    try {
      await LocalNotifications.removeAllDeliveredNotifications();
    } catch (error) {
      console.error('[Push] Could not remove the delivered notifications:', error);
    }
  }
  await clearAppBadge();
}

/**
 * Clears the app icon's badge. Does nothing outside the native shell or in a
 * shell with no `AppBadge` plugin (one installed before story 3.2). Never
 * throws; logs only failures. Delivered notifications stay in Notification
 * Center.
 */
export async function clearAppBadge(): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('AppBadge')) return;
  try {
    await AppBadge.clear();
  } catch (error) {
    console.error('[Push] Could not clear the badge:', error);
  }
}

/**
 * Tells the shell whether Love Notes is on screen, which decides if a love-note
 * push shows a banner while the app is in front. Does nothing outside the native
 * shell or in a shell with no `PushPresentation` plugin (one installed before
 * story 13.2). Never throws; logs only failures.
 */
export async function setLoveNotesOnScreen(on: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('PushPresentation')) return;
  try {
    await PushPresentation.setLoveNotesOnScreen({ on });
  } catch (error) {
    console.error('[Push] Could not tell the shell which screen is up:', error);
  }
}
