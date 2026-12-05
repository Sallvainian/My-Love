/**
 * A read waiting in the account-data queue (`accountDataQueue.ts`) is sent only
 * while the session that asked for it is still signed in (DW-750).
 *
 * Start-up's refreshers queue their server reads one behind another. A sign-out
 * that landed while one of them waited used to send it anyway, after the SDK had
 * dropped the session, so it went out with no user token and the server answered
 * 401 (`couple_settings`, `anniversaries`, `custom_messages` and
 * `message_favorites` in a browser run). Each case holds the queue with a task of
 * its own, starts one loader, waits until the loader has queued its read, signs
 * out (or not, for the control) and only then opens the queue.
 *
 * The composed `useAppStore` runs against fake-indexeddb, with the services
 * that send the reads mocked and the queue wrapped to count what enters it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const server = vi.hoisted(() => ({
  lookupPartnerId: vi.fn(),
  fetchCoupleSettings: vi.fn(),
  fetchAnniversaries: vi.fn(),
  fetchCustomMessages: vi.fn(),
  fetchFavoriteKeys: vi.fn(),
  fetchPushPreferences: vi.fn(),
  fetchRemindersOff: vi.fn(),
}));
/** Tasks that entered the account-data queue, the cases' own included. */
const queued = vi.hoisted(() => ({ count: 0 }));
/** Whether the device reports the reminders plugin (the Remind me read is shell-only). */
const native = vi.hoisted(() => ({ reminders: false }));

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: () => server.lookupPartnerId(),
  isSeedFallbackName: () => false,
}));
vi.mock('../../../src/services/accountDataQueue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/accountDataQueue')>();
  return {
    ...actual,
    serializeAccountDataWrite: <T>(task: () => Promise<T>) => {
      queued.count += 1;
      return actual.serializeAccountDataWrite(task);
    },
  };
});
vi.mock('../../../src/services/coupleSettingsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/coupleSettingsService')>()),
  coupleSettingsService: { fetchCoupleSettings: server.fetchCoupleSettings },
}));
vi.mock('../../../src/services/anniversariesService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/anniversariesService')>()),
  anniversariesService: { fetchAnniversaries: server.fetchAnniversaries },
}));
vi.mock('../../../src/services/customMessagesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/customMessagesApi')>()),
  customMessagesApi: { fetchCustomMessages: server.fetchCustomMessages },
}));
vi.mock('../../../src/services/messageFavoritesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/messageFavoritesApi')>()),
  messageFavoritesApi: { fetchFavoriteKeys: server.fetchFavoriteKeys },
}));
vi.mock('../../../src/services/pushPreferencesService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/pushPreferencesService')>()),
  pushPreferencesService: { fetchPushPreferences: server.fetchPushPreferences },
}));
vi.mock('../../../src/services/countdownMarksService', () => ({
  countdownMarksService: { fetchRemindersOff: server.fetchRemindersOff },
}));
vi.mock('../../../src/services/dateReminders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/dateReminders')>()),
  hasNativeReminders: () => native.reminders,
  cancelDateReminders: vi.fn(() => Promise.resolve()),
}));
// Call-through spies on the sign-out deletes, so afterEach can wait for them.
vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return { ...actual, deleteAccountCopies: vi.fn(actual.deleteAccountCopies) };
});
vi.mock('../../../src/services/imageCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/imageCache')>();
  return { ...actual, deleteAccountImages: vi.fn(actual.deleteAccountImages) };
});

import { serializeAccountDataWrite } from '../../../src/services/accountDataQueue';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import { deleteAccountImages } from '../../../src/services/imageCache';
import { deleteAccountCopies } from '../../../src/services/localCopy';
import { moodService } from '../../../src/services/moodService';
import { ALL_PUSH_PREFERENCES_ON } from '../../../src/services/pushPreferencesService';
import { useAppStore } from '../../../src/stores/useAppStore';
import { accountDeletesSettled, deferred, setOnline } from './accountDataFixtures';

const A = 'USER-A-ID';
const P = 'PARTNER-ID';

function state() {
  return useAppStore.getState();
}

async function clearCopies(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

/** Each queued read, the loader that queues it and the request it sends. */
const READS = [
  {
    name: 'the couple settings',
    load: () => state().loadCoupleSettings(),
    sent: server.fetchCoupleSettings,
  },
  {
    name: 'the anniversaries',
    load: () => state().loadAnniversariesFromServer(),
    sent: server.fetchAnniversaries,
  },
  {
    name: 'the custom messages and favorites',
    load: () => state().loadMessageDataFromServer(),
    sent: server.fetchCustomMessages,
  },
  {
    name: 'the push settings',
    load: () => state().loadPushPreferences(),
    sent: server.fetchPushPreferences,
  },
  {
    name: 'the Remind me switches',
    load: () => state().loadCountdownMarks(),
    sent: server.fetchRemindersOff,
  },
];

/**
 * Start `load` with the queue held by a task of this test's, wait until the
 * loader has queued its read behind it, run `meanwhile`, then open the queue
 * and wait for both to finish.
 */
async function loadBehindHeldQueue(load: () => Promise<unknown>, meanwhile: () => void) {
  const gate = deferred<void>();
  const before = queued.count;
  const held = serializeAccountDataWrite(() => gate.promise);
  const run = load();
  await vi.waitFor(() => expect(queued.count).toBe(before + 2));
  meanwhile();
  gate.settle();
  await held;
  await run;
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(moodService, 'deleteSyncedForUser');
  native.reminders = true;
  setOnline(true);
  server.lookupPartnerId.mockResolvedValue({ status: 'linked', partnerId: P });
  server.fetchCoupleSettings.mockResolvedValue({ relationshipStart: null, weddingDate: null });
  server.fetchAnniversaries.mockResolvedValue([]);
  server.fetchCustomMessages.mockResolvedValue([]);
  server.fetchFavoriteKeys.mockResolvedValue([]);
  server.fetchPushPreferences.mockResolvedValue({ ...ALL_PUSH_PREFERENCES_ON });
  server.fetchRemindersOff.mockResolvedValue([]);
  state().clearAuth();
  state().setAuthUser(A);
  // After the identity setup: clearAuth's copy deletion is fire-and-forget.
  await clearCopies();
});

afterEach(async () => {
  // Lets the sign-out deletes a test started finish before the file can end.
  await accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser)
  );
  native.reminders = false;
  vi.restoreAllMocks();
  await clearCopies();
});

describe('a read held in the account-data queue (DW-750)', () => {
  for (const { name, load, sent } of READS) {
    it(`${name}: is sent once the queue opens while the account is still signed in`, async () => {
      await loadBehindHeldQueue(load, () => {});

      expect(sent).toHaveBeenCalledTimes(1);
    });

    it(`${name}: is never sent when the account signed out while it waited`, async () => {
      await loadBehindHeldQueue(load, () => {
        expect(sent, 'premise: the read is still waiting in the queue').not.toHaveBeenCalled();
        state().clearAuth();
      });

      expect(state().userId).toBeNull();
      expect(sent).not.toHaveBeenCalled();
    });
  }
});
