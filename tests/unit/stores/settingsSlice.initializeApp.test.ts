import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import type { SettingsSlice } from '../../../src/stores/slices/settingsSlice';
import { projectMessageFavorites } from '../../../src/services/messageFavorites';
import type { Anniversary, Message } from '../../../src/types';
import { serialized } from './serializedState';

const mockStorageService = {
  init: vi.fn(),
  getAllMessages: vi.fn(),
  addMessages: vi.fn(),
};

const mockLoadDefaultMessages = vi.fn();
const mockReadMessageData = vi.fn();

vi.mock('../../../src/services/storage', () => ({
  storageService: mockStorageService,
}));

vi.mock('../../../src/data/defaultMessagesLoader', () => ({
  loadDefaultMessages: mockLoadDefaultMessages,
}));

// The account's own custom messages and favorites: its message-data copy.
vi.mock('../../../src/services/customMessageService', () => ({
  readMessageData: mockReadMessageData,
}));

const SIGNED_IN_USER = 'USER-A-ID';
const USER_C = 'USER-C-ID';

type TestState = SettingsSlice & {
  __isHydrated: boolean;
  userId: string | null;
  authSessionVersion: number;
  isLoading: boolean;
  error: string | null;
  messages: Message[];
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  updateCurrentMessage: () => void;
  loadMessages: () => Promise<void>;
  /** Stands in for the notes slice's action; `notes` is what it puts in the store. */
  showSavedNotes: () => Promise<void>;
  notes: string[];
  /** Stand in for the partner and profile slices' actions. */
  showSavedPartner: () => Promise<void>;
  showSavedOwnProfile: () => Promise<void>;
  /** Stand in for the Daily day and streak slices' actions. */
  showSavedDailyDay: () => Promise<void>;
  showSavedStreak: () => Promise<void>;
  /** Stands in for the history slice's action (Partner's past questions). */
  showSavedDailyHistory: () => Promise<void>;
  /** Stands in for the photos slice's action (the saved list, its first page held). */
  showSavedPhotos: () => Promise<void>;
  /** Stands in for the events slice's action (Home's empty events line). */
  showSavedEvents: () => Promise<void>;
  /** Stands in for the dates slice's action (the anniversaries in Home's Upcoming list). */
  showSavedAnniversaries: () => Promise<void>;
  /** Stands in for the notifications slice's action; `bellUnread` is what it puts in the store. */
  showSavedBellLines: () => Promise<void>;
  bellUnread: number;
};

/** A promise this test resolves by hand, so the account switch can land mid-flight */
function deferred<T>() {
  let settle: (value: T) => void = () => {};
  let fail: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  // Nothing else attaches a handler until the loader does, and an unhandled
  // rejection between construction and that point fails the whole file.
  promise.catch(() => {});
  return { promise, settle, fail };
}

/** A bundled daily message unless `overrides` say otherwise. */
function message(id: number, text: string, overrides: Partial<Message> = {}): Message {
  return { id, text, category: 'reason', isCustom: false, createdAt: new Date(), ...overrides };
}

function aOutgoingPool(): Message[] {
  return [message(7, 'A-OUTGOING-CUSTOM', { category: 'custom', isCustom: true })];
}

function cIncomingPool(): Message[] {
  return [message(1, 'C-INCOMING-DAILY')];
}

function sharedDailyPool(): Message[] {
  return [message(1, 'SHARED-DAILY')];
}

const buildTestStore = async () => {
  vi.resetModules();

  const { createSettingsSlice } = await import('../../../src/stores/slices/settingsSlice');
  const updateCurrentMessage = vi.fn();
  const loadMessagesRequestedBy: Array<string | null> = [];
  /**
   * Every `loadMessages` run, as the promise its caller got. The handoff chains
   * its completion onto that promise before a test can, so awaiting the run
   * resumes the test only after the handoff has acted on it.
   */
  const loadMessagesRuns: Array<Promise<void>> = [];
  const showSavedNotes = vi.fn(async () => {});
  const showSavedPartner = vi.fn(async () => {});
  const showSavedOwnProfile = vi.fn(async () => {});
  const showSavedDailyDay = vi.fn(async () => {});
  const showSavedStreak = vi.fn(async () => {});
  const showSavedDailyHistory = vi.fn(async () => {});
  const showSavedPhotos = vi.fn(async () => {});
  const showSavedEvents = vi.fn(async () => {});
  const showSavedAnniversaries = vi.fn(async () => {});
  const showSavedBellLines = vi.fn(async () => {});

  const store = create<TestState>()((set, get, api) => ({
    __isHydrated: true,
    // `initializeApp` reads this to scope its message load. Without it the
    // slice's `get().userId` is undefined and every assertion below passes
    // whether the argument is the signed-in user or a hardcoded null — which
    // would empty every user's rotation pool of their own custom rows.
    userId: SIGNED_IN_USER,
    authSessionVersion: 1,
    isLoading: false,
    error: null,
    messages: [],
    notes: [],
    showSavedNotes,
    showSavedPartner,
    showSavedOwnProfile,
    showSavedDailyDay,
    showSavedStreak,
    showSavedDailyHistory,
    showSavedPhotos,
    showSavedEvents,
    showSavedAnniversaries,
    showSavedBellLines,
    bellUnread: 0,
    setLoading: (loading) => {
      set({ isLoading: loading });
    },
    setError: (error) => {
      set({ error });
    },
    updateCurrentMessage,
    /**
     * Faithful to `messagesSlice.loadMessages`, including the try/catch.
     *
     * The catch is not decoration. Production swallows its own read failure
     * (`src/stores/slices/messagesSlice.ts:104-107`), which is precisely why
     * `initializeApp`'s handoff chain attaches a `.catch()` for
     * `updateCurrentMessage` instead: nothing else in that chain can reject.
     * A double that rethrows here would give the chain a rejection route
     * production does not have, and the case asserting that `.catch()` would
     * then be green for the wrong reason (DW-137).
     */
    loadMessages: () => {
      const run = (async () => {
        const { userId: requestedBy, authSessionVersion: requestedInSession } = get();
        loadMessagesRequestedBy.push(requestedBy);
        try {
          // Same reads as production: the shared bundled rows, plus the copy of
          // the account that raised the load.
          const [bundled, copy] = await Promise.all([
            mockStorageService.getAllMessages(),
            requestedBy ? mockReadMessageData(requestedBy) : Promise.resolve(null),
          ]);
          if (get().userId !== requestedBy || get().authSessionVersion !== requestedInSession) {
            return;
          }
          set({ messages: projectMessageFavorites(bundled, copy) });
        } catch (error) {
          console.error('[MessagesSlice] Failed to load messages:', error);
        }
      })();
      loadMessagesRuns.push(run);
      return run;
    },
    ...createSettingsSlice(
      set as unknown as Parameters<typeof createSettingsSlice>[0],
      get as unknown as Parameters<typeof createSettingsSlice>[1],
      api as unknown as Parameters<typeof createSettingsSlice>[2]
    ),
  }));

  /**
   * Resolves once the most recent `loadMessages` run, and the handoff chained on
   * it, are done. Throws when no run was recorded, rather than resuming at once.
   */
  const lastLoadSettled = () => {
    const run = loadMessagesRuns.at(-1);
    if (!run) throw new Error('lastLoadSettled: no loadMessages run was recorded');
    return run;
  };

  return {
    store,
    updateCurrentMessage,
    loadMessagesRequestedBy,
    lastLoadSettled,
    showSavedNotes,
    showSavedPartner,
    showSavedOwnProfile,
    showSavedDailyDay,
    showSavedStreak,
    showSavedDailyHistory,
    showSavedPhotos,
    showSavedEvents,
    showSavedAnniversaries,
    showSavedBellLines,
  };
};

/** The pool as the rotation sees it: no copy, so no favorites. */
function unfavorited(pool: Message[]): Message[] {
  return pool.map((message) => ({ ...message, isFavorite: false }));
}

describe('createSettingsSlice initializeApp', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReadMessageData.mockResolvedValue(null);
  });

  /** Initializes against an empty IndexedDB, so the bundled defaults are seeded and re-read. */
  async function initializeEmptyDb() {
    const seededMessages = [message(1, 'Seeded', { category: 'memory' })];

    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(seededMessages);
    mockStorageService.addMessages.mockResolvedValue(undefined);
    mockLoadDefaultMessages.mockResolvedValue([{ text: 'Seeded', category: 'memory' }]);

    const { store, updateCurrentMessage } = await buildTestStore();
    await store.getState().initializeApp();
    return { store, updateCurrentMessage, seededMessages };
  }

  it('seeds the bundled defaults when IndexedDB has no messages', async () => {
    await initializeEmptyDb();

    expect(mockLoadDefaultMessages).toHaveBeenCalledTimes(1);
    expect(mockStorageService.addMessages).toHaveBeenCalledTimes(1);
    expect(mockStorageService.addMessages).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          text: 'Seeded',
          category: 'memory',
          isCustom: false,
          createdAt: expect.any(Date),
        }),
      ])
    );
  });

  it("re-reads the shared bundled rows after seeding and reads the account's rows from its copy", async () => {
    await initializeEmptyDb();

    expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(2);
    // Both reads — the "is this database seeded?" check and the re-read for
    // auto-generated ids — are of the shared bundled rows; the signed-in
    // account's own rows come from its copy.
    expect(mockStorageService.getAllMessages).toHaveBeenNthCalledWith(1);
    expect(mockStorageService.getAllMessages).toHaveBeenNthCalledWith(2);
    expect(mockReadMessageData).toHaveBeenCalledWith(SIGNED_IN_USER);
  });

  it('publishes the seeded pool and picks a current message', async () => {
    const { store, updateCurrentMessage, seededMessages } = await initializeEmptyDb();

    expect(store.getState().messages).toEqual(unfavorited(seededMessages));
    expect(updateCurrentMessage).toHaveBeenCalledTimes(1);
  });

  /** Initializes against an IndexedDB that already holds messages, so nothing is seeded. */
  async function initializeStoredDb() {
    const existingMessages = [message(42, 'Already stored')];

    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockResolvedValue(existingMessages);

    const { store, updateCurrentMessage } = await buildTestStore();
    await store.getState().initializeApp();
    return { store, updateCurrentMessage, existingMessages };
  }

  it('does not reseed the bundled defaults when IndexedDB already has messages', async () => {
    await initializeStoredDb();

    expect(mockLoadDefaultMessages).not.toHaveBeenCalled();
    expect(mockStorageService.addMessages).not.toHaveBeenCalled();
  });

  it('reads the stored bundled rows once when IndexedDB already has messages', async () => {
    await initializeStoredDb();

    expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(1);
  });

  it('keeps the stored pool and picks a current message when IndexedDB already has messages', async () => {
    const { store, updateCurrentMessage, existingMessages } = await initializeStoredDb();

    expect(store.getState().messages).toEqual(unfavorited(existingMessages));
    expect(updateCurrentMessage).toHaveBeenCalledTimes(1);
  });

  it('adds the signed-in account’s saved custom messages and favorites to the pool', async () => {
    const bundled = message(42, 'Daily');
    const custom = message(400, 'Mine', {
      category: 'custom', isCustom: true, userId: SIGNED_IN_USER,
      serverId: 'srv-mine', active: true, isFavorite: true,
    });
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockResolvedValue([bundled]);
    mockReadMessageData.mockResolvedValue({ custom: [custom], bundledFavoriteIds: [42], nextCustomId: 401 });

    const { store } = await buildTestStore();
    await store.getState().initializeApp();

    expect(store.getState().messages).toEqual([{ ...bundled, isFavorite: true }, custom]);
    expect((store.getState() as unknown as { messageHistory?: { favoriteIds: number[] } }).messageHistory?.favoriteIds)
      .toEqual([42, 400]);
  });

  it('holds the start-up screen until the saved Love Notes thread is in the store', async () => {
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockResolvedValue([message(42, 'Daily')]);
    const { store, showSavedNotes } = await buildTestStore();
    const savedRead = deferred<void>();
    showSavedNotes.mockImplementation(async () => {
      await savedRead.promise;
      store.setState({ notes: ['saved note'] });
    });
    // The thread in the store at the moment the start-up screen clears
    let notesWhenLoaded: string[] | null = null;
    store.subscribe((state, previous) => {
      if (previous.isLoading && !state.isLoading) notesWhenLoaded = state.notes;
    });

    const inFlight = store.getState().initializeApp();
    await vi.waitFor(() => expect(showSavedNotes).toHaveBeenCalledTimes(1));
    // The message-data read beside it has answered; the screen still waits
    await vi.waitFor(() => expect(mockReadMessageData).toHaveBeenCalledWith(SIGNED_IN_USER));
    expect(store.getState().isLoading).toBe(true);

    savedRead.settle();
    await inFlight;

    expect(notesWhenLoaded).toEqual(['saved note']);
    expect(store.getState().isLoading).toBe(false);
  });

  it.each([
    'partner',
    'own profile',
    'daily day',
    'streak',
    'past questions',
    'photos',
    'events',
    'anniversaries',
    'bell lines',
  ] as const)(
    'holds the start-up screen while the saved %s read alone is still held',
    async (held) => {
      mockStorageService.init.mockResolvedValue(undefined);
      mockStorageService.getAllMessages.mockResolvedValue([message(42, 'Daily')]);
      const built = await buildTestStore();
      const { store } = built;
      const reads = {
        partner: built.showSavedPartner,
        'own profile': built.showSavedOwnProfile,
        'daily day': built.showSavedDailyDay,
        streak: built.showSavedStreak,
        'past questions': built.showSavedDailyHistory,
        photos: built.showSavedPhotos,
        events: built.showSavedEvents,
        anniversaries: built.showSavedAnniversaries,
        'bell lines': built.showSavedBellLines,
      };
      const heldRead = deferred<void>();
      // The other reads have already answered; only the held one is pending
      const heldShow = reads[held];
      heldShow.mockReturnValue(heldRead.promise);

      const inFlight = store.getState().initializeApp();
      // Called only once the IndexedDB reads before it have answered, so this
      // resumes on a later poll, after every read but the held one has settled
      await vi.waitFor(() => expect(heldShow).toHaveBeenCalledTimes(1));
      for (const other of Object.values(reads)) {
        if (other !== heldShow) expect(other).toHaveBeenCalledTimes(1);
      }
      expect(mockReadMessageData).toHaveBeenCalledWith(SIGNED_IN_USER);
      expect(store.getState().isLoading).toBe(true);

      heldRead.settle();
      await inFlight;
      expect(store.getState().isLoading).toBe(false);
    }
  );

  it('holds the start-up screen until the saved anniversaries are on the settings mirror', async () => {
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockResolvedValue([message(42, 'Daily')]);
    const { store, showSavedAnniversaries } = await buildTestStore();
    const saved: Anniversary[] = [{ id: 1, date: '2024-02-14', label: 'First date' }];
    const savedRead = deferred<void>();
    showSavedAnniversaries.mockImplementation(async () => {
      await savedRead.promise;
      store.setState({ settings: { relationship: { anniversaries: saved } } });
    });
    // The anniversaries on the mirror at the moment the start-up screen clears
    let anniversariesWhenLoaded: Anniversary[] | null = null;
    store.subscribe((state, previous) => {
      if (previous.isLoading && !state.isLoading) {
        anniversariesWhenLoaded = state.settings?.relationship.anniversaries ?? null;
      }
    });

    const inFlight = store.getState().initializeApp();
    await vi.waitFor(() => expect(showSavedAnniversaries).toHaveBeenCalledTimes(1));
    // The message-data read beside it has answered; the screen still waits
    await vi.waitFor(() => expect(mockReadMessageData).toHaveBeenCalledWith(SIGNED_IN_USER));
    expect(store.getState().isLoading).toBe(true);
    expect(store.getState().settings?.relationship.anniversaries).toEqual([]);

    savedRead.settle();
    await inFlight;

    expect(anniversariesWhenLoaded).toEqual(saved);
    expect(store.getState().isLoading).toBe(false);
  });

  it("holds the start-up screen until the bell's saved lines are in the store", async () => {
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockResolvedValue([message(42, 'Daily')]);
    const { store, showSavedBellLines } = await buildTestStore();
    const savedRead = deferred<void>();
    showSavedBellLines.mockImplementation(async () => {
      await savedRead.promise;
      store.setState({ bellUnread: 1 });
    });
    // The bell's unread lines at the moment the start-up screen clears: the dot's source
    let unreadWhenLoaded: number | null = null;
    store.subscribe((state, previous) => {
      if (previous.isLoading && !state.isLoading) unreadWhenLoaded = state.bellUnread;
    });

    const inFlight = store.getState().initializeApp();
    await vi.waitFor(() => expect(showSavedBellLines).toHaveBeenCalledTimes(1));
    // The message-data read beside it has answered; the screen still waits
    await vi.waitFor(() => expect(mockReadMessageData).toHaveBeenCalledWith(SIGNED_IN_USER));
    expect(store.getState().isLoading).toBe(true);
    expect(store.getState().bellUnread).toBe(0);

    savedRead.settle();
    await inFlight;

    expect(unreadWhenLoaded).toBe(1);
    expect(store.getState().isLoading).toBe(false);
  });

  it("does not read the outgoing account's saved thread after a mid-flight switch", async () => {
    const { store, showSavedNotes } = await switchToCDuringSeededInit();

    expect(showSavedNotes).not.toHaveBeenCalled();
    expect(store.getState().notes).toEqual([]);
  });

  /**
   * Starts initialization on a seeded database and switches to C while the
   * first read is held. Stops at `await inFlight`, with the handoff read under
   * C still pending.
   */
  async function switchToCDuringSeededInit() {
    const initRead = deferred<Message[]>();
    const handoffRead = deferred<Message[]>();
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages
      .mockReturnValueOnce(initRead.promise)
      .mockReturnValueOnce(handoffRead.promise);

    const {
      store,
      updateCurrentMessage,
      loadMessagesRequestedBy,
      lastLoadSettled,
      showSavedNotes,
    } = await buildTestStore();
    const inFlight = store.getState().initializeApp();
    // Parked on the held read, so the switch lands mid-flight.
    await vi.waitFor(() => expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(1));

    store.setState({
      userId: USER_C,
      authSessionVersion: store.getState().authSessionVersion + 1,
    });
    initRead.settle(aOutgoingPool());
    await inFlight;
    return {
      store,
      updateCurrentMessage,
      loadMessagesRequestedBy,
      lastLoadSettled,
      handoffRead,
      showSavedNotes,
    };
  }

  it('withholds the stale pool when the account changes mid-flight (seeded)', async () => {
    const { store, updateCurrentMessage } = await switchToCDuringSeededInit();

    // Stale `set({ messages })` did not land — cold-boot `messages` is still
    // empty, and the outgoing account's rows are not on screen.
    expect(store.getState().messages).toEqual([]);
    expect(serialized(store.getState().messages)).not.toContain('A-OUTGOING-CUSTOM');
    expect(updateCurrentMessage).not.toHaveBeenCalled();
    expect(store.getState().isLoading).toBe(false);
  });

  it("hands off a re-read under C and never reads the outgoing account's copy (seeded)", async () => {
    const { loadMessagesRequestedBy } = await switchToCDuringSeededInit();

    // Handoff was issued under C, but its write has not landed yet.
    expect(loadMessagesRequestedBy).toEqual([USER_C]);
    expect(mockStorageService.getAllMessages).toHaveBeenNthCalledWith(1);
    expect(mockStorageService.getAllMessages).toHaveBeenNthCalledWith(2);
    // The handoff reads C's copy; the outgoing account's is never read once
    // the session has moved on.
    expect(mockReadMessageData).toHaveBeenCalledWith(USER_C);
    expect(mockReadMessageData).not.toHaveBeenCalledWith(SIGNED_IN_USER);
  });

  it("publishes C's pool once the handoff read lands (seeded)", async () => {
    const { store, updateCurrentMessage, lastLoadSettled, handoffRead } =
      await switchToCDuringSeededInit();

    const incoming = cIncomingPool();
    handoffRead.settle(incoming);
    await lastLoadSettled();

    expect(store.getState().messages).toEqual(unfavorited(incoming));
    expect(store.getState().messages).not.toEqual([]);
    expect(updateCurrentMessage).toHaveBeenCalledTimes(1);
  });

  it('latches initialization after the handoff, so a second initializeApp reads nothing (seeded)', async () => {
    const { store, lastLoadSettled, handoffRead } = await switchToCDuringSeededInit();
    handoffRead.settle(cIncomingPool());
    await lastLoadSettled();

    // The handoff, not a re-init, recovered the pool: `isInitialized` latches.
    mockStorageService.getAllMessages.mockClear();
    await store.getState().initializeApp();
    expect(mockStorageService.getAllMessages).not.toHaveBeenCalled();
  });

  /**
   * Starts initialization on an empty database and switches to C while the
   * re-read after seeding is held. Stops at `await inFlight`, with the handoff
   * read under C still pending.
   */
  async function switchToCDuringEmptyDbInit() {
    const secondRead = deferred<Message[]>();
    const handoffRead = deferred<Message[]>();
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages
      .mockResolvedValueOnce([])
      .mockReturnValueOnce(secondRead.promise)
      .mockReturnValueOnce(handoffRead.promise);
    mockStorageService.addMessages.mockResolvedValue(undefined);
    mockLoadDefaultMessages.mockResolvedValue([{ text: 'Seeded', category: 'memory' }]);

    const { store, updateCurrentMessage, loadMessagesRequestedBy, lastLoadSettled } =
      await buildTestStore();
    const inFlight = store.getState().initializeApp();

    // First read returned `[]`, so the seeding branch is in flight on the
    // re-read. Switching now is what makes a deleted guard on THAT `set()` fail.
    await vi.waitFor(() => expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(2));

    store.setState({
      userId: USER_C,
      authSessionVersion: store.getState().authSessionVersion + 1,
    });
    secondRead.settle(aOutgoingPool());
    await inFlight;
    return { store, updateCurrentMessage, loadMessagesRequestedBy, lastLoadSettled, handoffRead };
  }

  it('still seeds the shared defaults when the account changes mid-flight (empty DB)', async () => {
    await switchToCDuringEmptyDbInit();

    expect(mockStorageService.addMessages).toHaveBeenCalledTimes(1);
  });

  it('withholds the stale re-read when the account changes mid-flight (empty DB)', async () => {
    const { store, updateCurrentMessage } = await switchToCDuringEmptyDbInit();

    expect(store.getState().messages).toEqual([]);
    expect(serialized(store.getState().messages)).not.toContain('A-OUTGOING-CUSTOM');
    expect(updateCurrentMessage).not.toHaveBeenCalled();
    expect(store.getState().isLoading).toBe(false);
  });

  it('hands off a re-read under C when the account changes mid-flight (empty DB)', async () => {
    const { loadMessagesRequestedBy } = await switchToCDuringEmptyDbInit();

    expect(loadMessagesRequestedBy).toEqual([USER_C]);
  });

  it("publishes C's pool once the handoff read lands (empty DB)", async () => {
    const { store, updateCurrentMessage, lastLoadSettled, handoffRead } =
      await switchToCDuringEmptyDbInit();

    const incoming = cIncomingPool();
    handoffRead.settle(incoming);
    await lastLoadSettled();

    expect(store.getState().messages).toEqual(unfavorited(incoming));
    expect(store.getState().messages).not.toEqual([]);
    expect(updateCurrentMessage).toHaveBeenCalledTimes(1);
  });

  /**
   * Starts initialization on a seeded database and signs out while the first
   * read is held. Stops at `await inFlight`, with the handoff read still pending.
   */
  async function signOutDuringInit() {
    const initRead = deferred<Message[]>();
    const handoffRead = deferred<Message[]>();
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages
      .mockReturnValueOnce(initRead.promise)
      .mockReturnValueOnce(handoffRead.promise);

    const { store, updateCurrentMessage, loadMessagesRequestedBy, lastLoadSettled } =
      await buildTestStore();
    const inFlight = store.getState().initializeApp();
    // Parked on the held read, so the sign-out lands mid-flight.
    await vi.waitFor(() => expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(1));

    store.setState({
      userId: null,
      authSessionVersion: store.getState().authSessionVersion + 1,
    });
    initRead.settle(aOutgoingPool());
    await inFlight;
    return { store, updateCurrentMessage, loadMessagesRequestedBy, lastLoadSettled, handoffRead };
  }

  it('withholds the stale pool when sign-out lands mid-flight', async () => {
    const { store, updateCurrentMessage } = await signOutDuringInit();

    expect(store.getState().messages).toEqual([]);
    expect(serialized(store.getState().messages)).not.toContain('A-OUTGOING-CUSTOM');
    expect(updateCurrentMessage).not.toHaveBeenCalled();
    expect(store.getState().isLoading).toBe(false);
  });

  it("hands off a re-read that reads no account's copy when sign-out lands mid-flight", async () => {
    const { loadMessagesRequestedBy } = await signOutDuringInit();

    expect(loadMessagesRequestedBy).toEqual([null]);
    expect(mockStorageService.getAllMessages).toHaveBeenNthCalledWith(2);
    // Signed out, the handoff reads no account's copy at all.
    expect(mockReadMessageData).not.toHaveBeenCalled();
  });

  it('publishes the shared-daily pool once the handoff read lands after sign-out', async () => {
    const { store, updateCurrentMessage, lastLoadSettled, handoffRead } = await signOutDuringInit();

    const shared = sharedDailyPool();
    handoffRead.settle(shared);
    await lastLoadSettled();

    expect(store.getState().messages).toEqual(unfavorited(shared));
    expect(store.getState().messages).not.toEqual([]);
    expect(serialized(store.getState().messages)).not.toContain('A-OUTGOING-CUSTOM');
    expect(updateCurrentMessage).toHaveBeenCalledTimes(1);
  });

  it('rejects a version-only stale initialization and hands off to the new session', async () => {
    const pending = deferred<Message[]>();
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(sharedDailyPool());
    const { store, updateCurrentMessage, loadMessagesRequestedBy, lastLoadSettled } =
      await buildTestStore();
    const run = store.getState().initializeApp();
    await vi.waitFor(() => expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(1));
    store.setState({ authSessionVersion: 2 });
    pending.settle(aOutgoingPool());
    await run;
    await lastLoadSettled();
    expect(store.getState().messages.map((row) => row.text)).toEqual(['SHARED-DAILY']);
    expect(loadMessagesRequestedBy).toEqual([SIGNED_IN_USER]);
    expect(updateCurrentMessage).toHaveBeenCalledTimes(1);
  });

  it('withholds the handoff completion when a second version-only change lands', async () => {
    const pending = deferred<Message[]>();
    const handoff = deferred<Message[]>();
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockReturnValueOnce(pending.promise).mockReturnValueOnce(handoff.promise);
    const { store, updateCurrentMessage, loadMessagesRequestedBy, lastLoadSettled } =
      await buildTestStore();
    const run = store.getState().initializeApp();
    await vi.waitFor(() => expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(1));
    store.setState({ authSessionVersion: 2 });
    pending.settle(aOutgoingPool());
    await run;
    store.setState({ authSessionVersion: 3 });
    handoff.settle(sharedDailyPool());
    // The handoff checks the session as soon as its load settles.
    await lastLoadSettled();
    expect(loadMessagesRequestedBy).toEqual([SIGNED_IN_USER]);
    expect(updateCurrentMessage).not.toHaveBeenCalled();
  });

  it('handles a thrown handoff completion without an unhandled rejection', async () => {
    const pending = deferred<Message[]>();
    mockStorageService.init.mockResolvedValue(undefined);
    mockStorageService.getAllMessages.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(sharedDailyPool());
    const { store, updateCurrentMessage } = await buildTestStore();
    const failure = new Error('rotation failed');
    updateCurrentMessage.mockImplementation(() => { throw failure; });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const run = store.getState().initializeApp();
    await vi.waitFor(() => expect(mockStorageService.getAllMessages).toHaveBeenCalledTimes(1));
    store.setState({ authSessionVersion: 2 });
    pending.settle(aOutgoingPool());
    await run;
    await vi.waitFor(() =>
      expect(log).toHaveBeenCalledWith('[App Init] Failed to reload the rotation pool:', failure)
    );
    expect(store.getState().isLoading).toBe(false);
    log.mockRestore();
  });

});
