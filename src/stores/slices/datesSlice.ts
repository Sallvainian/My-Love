/**
 * Dates Slice
 *
 * The couple's dates: anniversaries, the shared couple settings (relationship
 * start and wedding date) and the marks behind the month and week reminders.
 * Each has its own per-account local copy (`services/localCopy.ts`); the code
 * moved here from `settingsSlice` unchanged (DW-399).
 *
 * Anniversaries: `public.anniversaries` is the source of truth, and
 * `settings.relationship.anniversaries` is its in-memory mirror. The mirror
 * stays inside the persisted `settings` object (owned by `settingsSlice`), and
 * this slice's actions write it through `set`. They are NOT persisted with
 * `settings` (`partialize` writes `[]`): the saved copy lives in
 * the shared per-account local copy (kind `anniversaries`), so Home still
 * renders the countdowns offline and no other account on the device can read
 * them. `loadAnniversariesFromServer` is the kind's refresher (signed-in start,
 * reconnect, on demand): it shows the saved copy at once, then replaces mirror
 * and copy with the server's rows. `showSavedAnniversaries` lays the saved copy
 * on the mirror alone, with the same rules; the app's start-up
 * (`initializeApp`) awaits it, so a saved anniversary is in Home's Upcoming
 * list before the start-up screen ends. Every write goes to the server first and to
 * the mirror and copy only after it succeeded, with the usual
 * `{ userId, authSessionVersion }` capture-and-recheck around the await. Writes
 * throw, so the Settings form can show the reason (offline included).
 *
 * Couple settings: `public.couple_settings` holds one row per linked couple
 * (today the relationship start date, a date and time). `coupleSettings` is its
 * in-memory state and is NOT persisted with `settings`: its saved copy is the
 * local copy of kind `couple-settings`, filled only from server reads and
 * confirmed writes, so Home's "Together for" card and the history limit work
 * offline. `loadCoupleSettings` is the kind's refresher; it resolves the
 * partner with `lookupPartnerId()` and treats a failed lookup as "keep what is
 * shown", never as unlinked. `setRelationshipStart` and `setWeddingDate` need
 * a connection and throw `AccountDataError('offline')` without one. Last write
 * wins. The wedding date (`YYYY-MM-DD` or `null`) rides on the same row and
 * copy; a copy saved before it existed reads it as not set.
 *
 * Remind me (story 4.2; on by default since 2026-11-05): `remindersOff` is the
 * list of date keys whose "In a month" and "In a week" reminders the account
 * switched off (`public.countdown_marks` rows with `reminds` false; key forms in
 * `dateReminders.ts`); every other date has them. `null` means not loaded, `[]`
 * means loaded with none off. It is NOT persisted: its saved copy is the local
 * copy of kind `reminders-off`, filled only from a successful read or a
 * confirmed write, which is what lets the date reminders' re-plan
 * (`dateRemindersAtLaunch.ts`) tell "not loaded" from "none off". (The
 * `countdown-marks` copy before it listed the dates switched on; it is no
 * longer read.) `loadCountdownMarks` is the kind's refresher and does nothing
 * unless the shell carries the local-notifications plugin, so the web never
 * reads the table. `setCountdownMark(key, on)` writes the server first, then
 * state and copy; a failed read keeps both. `signedOutState()` resets the state.
 */

import { ZodError } from 'zod/v4';
import { moodSyncService } from '../../api/moodSyncService';
import { lookupPartnerId } from '../../api/supabaseClient';
import { AccountDataError, requireOnline } from '../../services/accountDataError';
import { serializeAccountDataWrite } from '../../services/accountDataQueue';
import {
  anniversariesService,
  type AnniversaryInput,
  type ServerAnniversary,
} from '../../services/anniversariesService';
import { coupleSettingsService } from '../../services/coupleSettingsService';
import { countdownMarksService } from '../../services/countdownMarksService';
import { hasNativeReminders } from '../../services/dateReminders';
import { toDateOnlyOrNull } from '../../services/eventsService';
import { readLocalCopy, registerLocalCopy, writeLocalCopy } from '../../services/localCopy';
import type { Anniversary, Settings } from '../../types';
import { createValidationError, isZodError } from '../../validation/errorMessages';
import { AnniversarySchema } from '../../validation/schemas';
import type { AppStateCreator } from '../types';
import { isOnline } from '../../api/errorHandlers';

export interface DatesSlice {
  // State
  /**
   * The couple's shared settings, from `public.couple_settings` via its local
   * copy. `null` until the saved copy or the server has answered — screens
   * show nothing for it then, rather than a placeholder that may be wrong.
   */
  coupleSettings: CoupleSettings | null;
  /**
   * The date keys the account marked for the month and week reminders, from
   * `public.countdown_marks` via its local copy. `null` until the saved copy or
   * the server has answered; `[]` is a loaded "no marks".
   */
  /** The date keys whose Remind me is off; `null` until loaded. */
  remindersOff: string[] | null;

  // Anniversary actions — server first, then the settings mirror. Writes throw.
  /** `clientKey`: minted once per submit and reused on its retry (useSubmitKey). */
  addAnniversary: (anniversary: AnniversaryInput, clientKey?: string) => Promise<void>;
  updateAnniversary: (id: number, anniversary: AnniversaryInput) => Promise<void>;
  removeAnniversary: (id: number) => Promise<void>;
  /**
   * The anniversaries local-copy refresher: show the saved copy, then replace
   * the mirror and the copy with the server's rows. Never throws. Resolves
   * `true` when the mirror now holds an answer: the server's rows, or, offline,
   * a session that is already fresh or a saved copy that was applied. `false`
   * for no user, an account change, offline with no copy, or a failed read, so
   * a page can tell an anniversary that is absent from one not loaded yet.
   */
  loadAnniversariesFromServer: () => Promise<boolean>;
  /**
   * Lay the saved anniversaries copy on the settings mirror, with no server
   * read. Only over nothing newer: a session that already has a server answer
   * or a confirmed write keeps it. Only for the session that asked. Never
   * throws. Start-up awaits it (`initializeApp`).
   */
  showSavedAnniversaries: () => Promise<void>;

  /**
   * The couple-settings local-copy refresher: show the saved copy, then — when
   * online and the partner lookup answers — replace state and copy with the
   * server's. Never throws.
   */
  loadCoupleSettings: () => Promise<void>;
  /**
   * Set the couple's relationship start (an ISO timestamp). Server first, then
   * state and copy. Throws: `AccountDataError('offline')` without a connection,
   * and an error when no partner is linked or the lookup fails.
   */
  setRelationshipStart: (relationshipStart: string) => Promise<void>;
  /**
   * Set (`YYYY-MM-DD`) or clear (`null`) the couple's wedding date. Server
   * first, then state and copy. Throws like `setRelationshipStart`.
   */
  setWeddingDate: (weddingDate: string | null) => Promise<void>;

  /**
   * The countdown-marks local-copy refresher: show the saved copy while the
   * state is `null`, then — when online — replace state and copy with the
   * server's rows. Does nothing off the native shell. Never throws.
   */
  loadCountdownMarks: () => Promise<void>;
  /**
   * Mark (`true`) or unmark (`false`) one date key. Server first, then state
   * and copy. Throws: `AccountDataError('offline')` without a connection, an
   * error while the marks are not loaded, and the save's error.
   */
  /** Switches one date's Remind me on or off. */
  setCountdownMark: (key: string, on: boolean) => Promise<void>;
}

/**
 * What the couple-settings kind holds. Only a server answer is ever stored, so
 * `unlinked` means the partner lookup said so — never a failed read.
 */
export type CoupleSettings =
  | {
      status: 'linked';
      partnerId: string;
      relationshipStart: string | null;
      /** `YYYY-MM-DD`, or `null` when not set. */
      weddingDate: string | null;
    }
  | { status: 'unlinked' };

/** Local-copy kind for the couple's shared settings (`CoupleSettings`). */
export const COUPLE_SETTINGS_COPY_KIND = 'couple-settings';

/**
 * Same role as `anniversariesFreshFor`, for the couple-settings kind: once this
 * session has a server answer or a confirmed write, a late copy read is ignored.
 */
let coupleSettingsFreshFor: { userId: string; authSessionVersion: number } | null = null;

function isCoupleSettingsFresh(userId: string, authSessionVersion: number): boolean {
  return (
    coupleSettingsFreshFor?.userId === userId &&
    coupleSettingsFreshFor.authSessionVersion === authSessionVersion
  );
}

/** A saved copy in a shape the screens can use; anything else is ignored. */
function parseSavedCoupleSettings(value: unknown): CoupleSettings | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (v.status === 'unlinked') return { status: 'unlinked' };
  if (v.status !== 'linked' || typeof v.partnerId !== 'string') return null;
  const start = v.relationshipStart;
  if (start !== null && (typeof start !== 'string' || Number.isNaN(new Date(start).getTime()))) {
    return null;
  }
  // A copy saved before the wedding date existed has no field: not set.
  const wedding = v.weddingDate;
  if (wedding !== undefined && wedding !== null && typeof wedding !== 'string') return null;
  return {
    status: 'linked',
    partnerId: v.partnerId,
    relationshipStart: start,
    weddingDate: toDateOnlyOrNull(wedding),
  };
}

/** Local-copy kind for the account's anniversaries (`Anniversary[]`). */
export const ANNIVERSARIES_COPY_KIND = 'anniversaries';

/**
 * The auth lifetime whose anniversaries already came from the server or from a
 * confirmed write. The saved copy is applied only before that, so a copy read
 * that lands late can never replace a newer answer in the same session.
 * Keyed by `{ userId, authSessionVersion }`, so a new session starts unfresh.
 */
let anniversariesFreshFor: { userId: string; authSessionVersion: number } | null = null;

function isFresh(userId: string, authSessionVersion: number): boolean {
  return (
    anniversariesFreshFor?.userId === userId &&
    anniversariesFreshFor.authSessionVersion === authSessionVersion
  );
}

/** The saved copy's valid entries; anything malformed is dropped, not shown. */
function parseSavedAnniversaries(value: unknown): Anniversary[] | null {
  if (!Array.isArray(value)) return null;
  const valid: Anniversary[] = [];
  for (const item of value) {
    const result = AnniversarySchema.safeParse(item);
    if (result.success) valid.push(result.data);
  }
  return valid;
}

/**
 * The saved anniversaries copy for `userId`, or `null` when there is none, the
 * read failed or the copy is malformed. Reads only; the store is untouched.
 */
export async function readSavedAnniversaries(userId: string): Promise<Anniversary[] | null> {
  return parseSavedAnniversaries(await readLocalCopy<unknown>(userId, ANNIVERSARIES_COPY_KIND));
}

/** The saved couple-settings copy for `userId`, or `null` (absent, failed or malformed). */
export async function readSavedCoupleSettings(userId: string): Promise<CoupleSettings | null> {
  return parseSavedCoupleSettings(await readLocalCopy<unknown>(userId, COUPLE_SETTINGS_COPY_KIND));
}

/** Local-copy kind for the date keys whose Remind me is off (`string[]`). */
export const REMINDERS_OFF_COPY_KIND = 'reminders-off';

/** A saved reminders-off copy: a list of strings, otherwise `null`. */
function parseSavedRemindersOff(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) return null;
  return value as string[];
}

/** The saved reminders-off copy for `userId`, or `null` (absent, failed or malformed). */
export async function readSavedRemindersOff(userId: string): Promise<string[] | null> {
  return parseSavedRemindersOff(await readLocalCopy<unknown>(userId, REMINDERS_OFF_COPY_KIND));
}

const AnniversaryInputSchema = AnniversarySchema.omit({ id: true, serverId: true, userId: true });

/** Validate a form's anniversary before it is sent, with the form's error shape. */
function parseAnniversaryInput(input: AnniversaryInput): AnniversaryInput {
  try {
    return AnniversaryInputSchema.parse(input);
  } catch (error) {
    if (isZodError(error)) throw createValidationError(error as ZodError);
    throw error;
  }
}

function toMirrored(id: number, row: ServerAnniversary): Anniversary {
  return {
    id,
    date: row.date,
    label: row.label,
    ...(row.description ? { description: row.description } : {}),
    serverId: row.serverId,
    userId: row.userId,
  };
}

/**
 * The server's list in mirror form. An entry already mirrored keeps its local
 * id — an open edit form and the countdown keys refer to it — and a new one
 * takes the next free id.
 */
function mirrorAnniversaries(current: Anniversary[], rows: ServerAnniversary[]): Anniversary[] {
  const idByServerId = new Map(
    current.filter((a) => a.serverId).map((a) => [a.serverId as string, a.id])
  );
  let nextId = Math.max(0, ...current.map((a) => a.id));
  return rows.map((row) => toMirrored(idByServerId.get(row.serverId) ?? ++nextId, row));
}

function withAnniversaries(settings: Settings, anniversaries: Anniversary[]): Settings {
  return { ...settings, relationship: { ...settings.relationship, anniversaries } };
}

function notSynced(): AccountDataError {
  return new AccountDataError(
    'not-synced',
    'This anniversary has not been saved to your account yet. Try again in a moment.'
  );
}

export const createDatesSlice: AppStateCreator<DatesSlice> = (set, get, _api) => {
  // The kinds' refreshers for signed-in start, reconnect and on-demand
  // refreshes. Re-registering (a second store in tests) replaces it.
  registerLocalCopy(ANNIVERSARIES_COPY_KIND, async () => {
    await get().loadAnniversariesFromServer();
  });
  registerLocalCopy(COUPLE_SETTINGS_COPY_KIND, () => get().loadCoupleSettings());
  registerLocalCopy(REMINDERS_OFF_COPY_KIND, () => get().loadCountdownMarks());

  /** After a confirmed server answer for `userId`: save the keys switched off as the copy. A failed save is logged. */
  const saveRemindersOffCopy = async (userId: string, value: string[]) => {
    try {
      await writeLocalCopy(userId, REMINDERS_OFF_COPY_KIND, value);
    } catch (error) {
      console.error('[Settings] Failed to save the reminders-off copy:', error);
    }
  };

  /**
   * After a confirmed server answer for `userId` in `authSessionVersion` (the
   * caller has just re-checked both and set the state): mark the session fresh
   * and save the answer as the copy. A failed save is logged.
   */
  const saveCoupleSettingsCopy = async (
    userId: string,
    authSessionVersion: number,
    value: CoupleSettings
  ) => {
    coupleSettingsFreshFor = { userId, authSessionVersion };
    try {
      await writeLocalCopy(userId, COUPLE_SETTINGS_COPY_KIND, value);
    } catch (error) {
      console.error('[Settings] Failed to save the couple settings copy:', error);
    }
  };

  /**
   * After a confirmed server answer for `userId` in `authSessionVersion` (the
   * caller has just re-checked both): mark the session fresh and save the
   * mirror as the copy. A failed save is logged — the server write stands.
   */
  const saveAnniversariesCopy = async (userId: string, authSessionVersion: number) => {
    anniversariesFreshFor = { userId, authSessionVersion };
    const list = get().settings?.relationship.anniversaries;
    if (!list) return;
    try {
      await writeLocalCopy(userId, ANNIVERSARIES_COPY_KIND, list);
    } catch (error) {
      console.error('[Settings] Failed to save the anniversaries copy:', error);
    }
  };

  /**
   * Lays the saved copy on the mirror, unless this session already has a
   * server answer or a confirmed write, which is newer. Outside the
   * account-data queue, so a queued write cannot hold the countdowns back.
   * Answers whether the mirror now holds an answer (the copy just laid, or the
   * newer one), or `null` when the account or the session changed during the
   * read, and nothing was written.
   */
  const applySavedAnniversaries = async (
    requestedBy: string,
    requestedInSession: number
  ): Promise<boolean | null> => {
    if (isFresh(requestedBy, requestedInSession)) return true;
    const saved = parseSavedAnniversaries(
      await readLocalCopy<unknown>(requestedBy, ANNIVERSARIES_COPY_KIND)
    );
    if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) {
      return null;
    }
    // A server answer or a confirmed write landed while the copy was read.
    if (isFresh(requestedBy, requestedInSession)) return true;
    if (!saved) return false;
    set((state) => (state.settings ? { settings: withAnniversaries(state.settings, saved) } : {}));
    return true;
  };

  /**
   * Drops one anniversary from the mirror and the copy: after a confirmed
   * delete, or when an edit found no row because the partner deleted it. Only
   * for the session that asked.
   */
  const dropGoneAnniversary = async (
    requestedBy: string,
    requestedInSession: number,
    serverId: string
  ): Promise<void> => {
    if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) return;
    set((state) => {
      if (!state.settings) return {};
      return {
        settings: withAnniversaries(
          state.settings,
          state.settings.relationship.anniversaries.filter((a) => a.serverId !== serverId)
        ),
      };
    });
    await saveAnniversariesCopy(requestedBy, requestedInSession);
  };

  return {
    coupleSettings: null,
    remindersOff: null,

    // Anniversary actions. Each runs in the account-data queue, so the mirror
    // refresh cannot read the server before a write and replace the list after it.
    addAnniversary: async (anniversary, clientKey = crypto.randomUUID()) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to add an anniversary');
      const input = parseAnniversaryInput(anniversary);

      await serializeAccountDataWrite(async () => {
        const created = await anniversariesService.createAnniversary(requestedBy, input, clientKey);

        // The row is the requesting account's either way; only this session's
        // mirror is withheld once the account changed under the request.
        if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) return;
        set((state) => {
          if (!state.settings) return {};
          const current = state.settings.relationship.anniversaries;
          // A retried submit resolves to the row the first attempt stored, which
          // a refresh may already have mirrored: never list it twice.
          if (current.some((a) => a.serverId === created.serverId)) return {};
          const newId = Math.max(0, ...current.map((a) => a.id)) + 1;
          return {
            settings: withAnniversaries(state.settings, [...current, toMirrored(newId, created)]),
          };
        });
        await saveAnniversariesCopy(requestedBy, requestedInSession);
        await moodSyncService.announceDatesChanged(get().partner?.id);
      });
    },

    updateAnniversary: async (id, anniversary) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to edit an anniversary');
      const input = parseAnniversaryInput(anniversary);

      await serializeAccountDataWrite(async () => {
        // The queue may have held this task across an account switch; the local
        // id would then name the NEW account's row, under the new session.
        if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) return;
        const existing = get().settings?.relationship.anniversaries.find((a) => a.id === id);
        if (!existing) throw new AccountDataError('not-found', 'Anniversary not found');
        if (!existing.serverId) throw notSynced();

        let updated: ServerAnniversary;
        try {
          updated = await anniversariesService.updateAnniversary(existing.serverId, input);
        } catch (error) {
          // The row is gone (the partner deleted it): drop it here too, so the
          // list and the open page stop showing it, then report the failure.
          if (error instanceof AccountDataError && error.code === 'not-found') {
            await dropGoneAnniversary(requestedBy, requestedInSession, existing.serverId);
          }
          throw error;
        }

        if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) return;
        set((state) => {
          if (!state.settings) return {};
          return {
            settings: withAnniversaries(
              state.settings,
              state.settings.relationship.anniversaries.map((a) =>
                a.serverId === updated.serverId ? toMirrored(a.id, updated) : a
              )
            ),
          };
        });
        await saveAnniversariesCopy(requestedBy, requestedInSession);
        await moodSyncService.announceDatesChanged(get().partner?.id);
      });
    },

    removeAnniversary: async (id) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to delete an anniversary');

      await serializeAccountDataWrite(async () => {
        // Same re-check as updateAnniversary: a queued delete must not reach the
        // next account's row through a shared local id.
        if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) return;
        const existing = get().settings?.relationship.anniversaries.find((a) => a.id === id);
        if (!existing) return;
        if (!existing.serverId) throw notSynced();
        const { serverId } = existing;

        await anniversariesService.deleteAnniversary(serverId);

        await dropGoneAnniversary(requestedBy, requestedInSession, serverId);
        await moodSyncService.announceDatesChanged(get().partner?.id);
      });
    },

    loadAnniversariesFromServer: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return false;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // 1. The saved copy, at once — online or offline; skipped once this
      // session has a server answer or a confirmed write, which is newer.
      // Either one is an answer for the offline return below.
      const hasAnswer = await applySavedAnniversaries(requestedBy, requestedInSession);
      if (hasAnswer === null) return false;

      // 2. Offline there is nothing to ask; the copy (or nothing) stays shown.
      if (!isOnline()) return hasAnswer;

      // 3. The server's rows replace the mirror and the copy — only on success.
      try {
        let applied = false;
        await serializeAccountDataWrite(async () => {
          // The queue may have held this read past a sign-out: sent then, it
          // would go out with no user token and be refused (DW-750).
          if (!isCurrent()) return;
          const rows = await anniversariesService.fetchAnniversaries();
          if (!isCurrent()) return;
          set((state) => {
            if (!state.settings) return {};
            return {
              settings: withAnniversaries(
                state.settings,
                mirrorAnniversaries(state.settings.relationship.anniversaries, rows)
              ),
            };
          });
          applied = true;
          await saveAnniversariesCopy(requestedBy, requestedInSession);
        });
        return applied;
      } catch (error) {
        // The mirror and the copy stay as they were, so Home keeps its countdowns.
        console.error('[Settings] Failed to load anniversaries from the server:', error);
        return false;
      }
    },

    showSavedAnniversaries: async () => {
      const { userId, authSessionVersion } = get();
      if (!userId) return;
      try {
        await applySavedAnniversaries(userId, authSessionVersion);
      } catch (error) {
        console.error('[Settings] Could not read the saved anniversaries:', error);
      }
    },

    loadCoupleSettings: async () => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // 1. The saved copy, at once — online or offline. Skipped once this
      // session has a server answer or a confirmed write, which is newer.
      if (!isCoupleSettingsFresh(requestedBy, requestedInSession)) {
        const saved = parseSavedCoupleSettings(
          await readLocalCopy<unknown>(requestedBy, COUPLE_SETTINGS_COPY_KIND)
        );
        if (!isCurrent()) return;
        if (saved && !isCoupleSettingsFresh(requestedBy, requestedInSession)) {
          set({ coupleSettings: saved });
        }
      }

      // 2. Offline there is nothing to ask; the copy (or nothing) stays shown.
      if (!isOnline()) return;

      // 3. Who the partner is. A failed lookup is NOT "unlinked": what is shown
      // stays, and so does the copy. Outside the account-data queue because
      // the lookup has no request timeout and must not hold the queue.
      const lookup = await lookupPartnerId();
      if (!isCurrent()) return;
      if (lookup.status === 'error') {
        console.error('[Settings] Partner lookup failed; keeping couple settings:', lookup.reason);
        return;
      }
      if (lookup.status === 'unlinked') {
        const next: CoupleSettings = { status: 'unlinked' };
        set({ coupleSettings: next });
        await saveCoupleSettingsCopy(requestedBy, requestedInSession, next);
        return;
      }

      // 4. The server's row replaces state and copy — only on success. In the
      // account-data queue, so it cannot read before a start-date write and
      // land after it.
      try {
        await serializeAccountDataWrite(async () => {
          // The queue may have held this read past a sign-out (DW-750).
          if (!isCurrent()) return;
          const row = await coupleSettingsService.fetchCoupleSettings(
            requestedBy,
            lookup.partnerId
          );
          if (!isCurrent()) return;
          const next: CoupleSettings = {
            status: 'linked',
            partnerId: lookup.partnerId,
            relationshipStart: row.relationshipStart,
            weddingDate: row.weddingDate,
          };
          set({ coupleSettings: next });
          await saveCoupleSettingsCopy(requestedBy, requestedInSession, next);
        });
      } catch (error) {
        // State and copy stay as they were, so Home keeps its counter.
        console.error('[Settings] Failed to load couple settings from the server:', error);
      }
    },

    setRelationshipStart: async (relationshipStart) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to set your start date');
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // Refused before any request, so an offline edit changes nothing.
      requireOnline('Couple settings');

      const lookup = await lookupPartnerId();
      if (lookup.status === 'error') {
        throw new AccountDataError(
          'transport',
          'Could not reach your account to save the start date. Try again in a moment.'
        );
      }
      if (lookup.status === 'unlinked') {
        throw new Error('Link a partner first to set your start date');
      }
      if (!isCurrent()) return;

      await serializeAccountDataWrite(async () => {
        const saved = await coupleSettingsService.saveStartDate(
          requestedBy,
          lookup.partnerId,
          relationshipStart
        );
        if (!isCurrent()) return;
        const next: CoupleSettings = {
          status: 'linked',
          partnerId: lookup.partnerId,
          relationshipStart: saved.relationshipStart,
          weddingDate: saved.weddingDate,
        };
        set({ coupleSettings: next });
        await saveCoupleSettingsCopy(requestedBy, requestedInSession, next);
      });
    },

    setWeddingDate: async (weddingDate) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to set your wedding date');
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // Refused before any request, so an offline edit changes nothing.
      requireOnline('Couple settings');

      const lookup = await lookupPartnerId();
      if (lookup.status === 'error') {
        throw new AccountDataError(
          'transport',
          'Could not reach your account to save the wedding date. Try again in a moment.'
        );
      }
      if (lookup.status === 'unlinked') {
        throw new Error('Link a partner first to set your wedding date');
      }
      if (!isCurrent()) return;

      await serializeAccountDataWrite(async () => {
        const saved = await coupleSettingsService.saveWeddingDate(
          requestedBy,
          lookup.partnerId,
          weddingDate
        );
        if (!isCurrent()) return;
        const next: CoupleSettings = {
          status: 'linked',
          partnerId: lookup.partnerId,
          relationshipStart: saved.relationshipStart,
          weddingDate: saved.weddingDate,
        };
        set({ coupleSettings: next });
        await saveCoupleSettingsCopy(requestedBy, requestedInSession, next);
      });
    },

    loadCountdownMarks: async () => {
      // The web and a shell without the plugin never read the table.
      if (!hasNativeReminders()) return;
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) return;
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // 1. The saved copy, at once — online or offline. Only while the state is
      // not loaded: a server answer or a confirmed write is newer.
      if (get().remindersOff === null) {
        const saved = await readSavedRemindersOff(requestedBy);
        if (!isCurrent()) return;
        if (saved && get().remindersOff === null) set({ remindersOff: saved });
      }

      // 2. Offline there is nothing to ask; the copy (or nothing) stays shown.
      if (!isOnline()) return;

      // 3. The server's rows replace state and copy — only on success. In the
      // account-data queue, so it cannot read before a mark write and land
      // after it.
      try {
        await serializeAccountDataWrite(async () => {
          // The queue may have held this read past a sign-out (DW-750).
          if (!isCurrent()) return;
          const next = await countdownMarksService.fetchRemindersOff(requestedBy);
          if (!isCurrent()) return;
          set({ remindersOff: next });
          await saveRemindersOffCopy(requestedBy, next);
        });
      } catch (error) {
        // State and copy stay as they were, so the reminders keep their switches.
        console.error('[Settings] Failed to load the Remind me switches from the server:', error);
      }
    },

    setCountdownMark: async (key, on) => {
      const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
      if (!requestedBy) throw new Error('You must be signed in to change your reminders');
      const isCurrent = () =>
        get().userId === requestedBy && get().authSessionVersion === requestedInSession;

      // Refused before any request, so an offline edit changes nothing.
      requireOnline('Reminders');
      // A copy written from a list that was never loaded would claim "nothing else off".
      if (get().remindersOff === null) throw new Error('Your reminders have not loaded yet');

      await serializeAccountDataWrite(async () => {
        if (!isCurrent()) return;
        await countdownMarksService.setRemindMe(requestedBy, key, on);
        if (!isCurrent()) return;
        const current = get().remindersOff ?? [];
        const next = on
          ? current.filter((existing) => existing !== key)
          : current.includes(key)
            ? current
            : [...current, key];
        set({ remindersOff: next });
        await saveRemindersOffCopy(requestedBy, next);
      });
    },
  };
};
