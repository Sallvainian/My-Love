/**
 * `showSavedDailyHistory` and the saved-first start of `loadDailyHistory` on the
 * composed `useAppStore`: the current partner's saved done days laid on the store
 * before any server answer, so the Past questions card and page open on them. Real
 * fake-indexeddb; only the Supabase client and the API read are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const fetchDailyHistory = vi.fn();

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../src/api/dailyQuestionApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/api/dailyQuestionApi')>()),
  fetchDailyHistory: (...args: unknown[]) => fetchDailyHistory(...args),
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
vi.mock('../../../src/services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

import { DAILY_HISTORY_PAGE_SIZE } from '../../../src/api/dailyQuestionApi';
import { AccountDataError } from '../../../src/services/accountDataError';
import { DAILY_DAYS_COPY_KIND } from '../../../src/services/dailyDaysCopy';
import { deleteAccountCopies, writeLocalCopy } from '../../../src/services/localCopy';
import { useAppStore } from '../../../src/stores/useAppStore';
import { knownPartnerState, waitingSnapshot } from './dailyQuestionFixture';
import { A, PAGE, day, installDailyHistoryHooks, older, run, state } from './dailyHistoryFixture';
import { deferred } from './loaderIdentityGuardsFixture';

installDailyHistoryHooks(fetchDailyHistory);

const PARTNER_B = 'PARTNER-B';
const PARTNER_OLD = 'PARTNER-OLD';

/** A copy entry for `rows`, each tagged with `partner`. */
const copyOf = (rows: ReturnType<typeof day>[], partner: string | null) =>
  Object.fromEntries(rows.map((row) => [row.day_id, { ...row, partner_id: partner }]));

describe('showSavedDailyHistory', () => {
  beforeEach(async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    await deleteAccountCopies(A);
  });

  afterEach(() => {
    useAppStore.setState({ partner: null, partnerKnown: false });
  });

  it("lays the current partner's saved done days over nothing, with no server read", async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));

    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toEqual(PAGE);
    expect(state().dailyHistoryEnd).toBe(true);
    expect(state().dailyHistoryLoading).toBe(false);
    expect(fetchDailyHistory).not.toHaveBeenCalled();
  });

  it('keeps only the days both partners picked', async () => {
    const waiting = { ...waitingSnapshot('this'), day_id: 'w1', day: '2026-11-06' };
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, {
      ...copyOf(PAGE, PARTNER_B),
      ...copyOf([waiting as ReturnType<typeof day>], PARTNER_B),
    });

    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toEqual(PAGE);
  });

  it('shows nothing, and writes no field, when nothing is saved', async () => {
    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toBeNull();
    expect(state().dailyHistoryEnd).toBe(false);
  });

  it("hides another partner's and untagged days once a partner is known", async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, {
      ...copyOf(PAGE, PARTNER_OLD),
      ...copyOf([day('u1', '2026-11-06')], null),
    });

    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toBeNull();
  });

  it('writes nothing over a list a server answer already put there', async () => {
    const answered = [day('s1', '2026-11-07')];
    useAppStore.setState({ dailyHistory: answered, dailyHistoryEnd: true });
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));

    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toEqual(answered);
  });

  it('writes nothing over an empty server answer', async () => {
    useAppStore.setState({ dailyHistory: [], dailyHistoryEnd: true });
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));

    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toEqual([]);
  });

  it('writes nothing when the session ends mid-read', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));

    const inFlight = state().showSavedDailyHistory();
    // A same-account re-login: the version moves, the saved copy stays
    useAppStore.setState({ authSessionVersion: state().authSessionVersion + 1 });
    await inFlight;

    expect(state().dailyHistory).toBeNull();
  });

  it('writes nothing when the pair resets mid-read', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));

    const inFlight = state().showSavedDailyHistory();
    state().resetDailyHistoryForNewPair();
    await inFlight;

    expect(state().dailyHistory).toBeNull();
  });

  it('does nothing when signed out', async () => {
    state().clearAuth();

    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toBeNull();
  });
});

describe('loadDailyHistory with saved days', () => {
  beforeEach(async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    await deleteAccountCopies(A);
  });

  afterEach(() => {
    useAppStore.setState({ partner: null, partnerKnown: false });
  });

  it('shows the saved days before the server answers', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));
    const page = deferred<ReturnType<typeof day>[]>();
    fetchDailyHistory.mockReturnValue(page.promise);

    const inFlight = state().loadDailyHistory();
    await vi.waitFor(() => expect(state().dailyHistory).toEqual(PAGE));

    expect(fetchDailyHistory).toHaveBeenCalledTimes(1);
    expect(state().dailyHistoryLoading).toBe(true);

    page.settle(PAGE);
    await inFlight;
    expect(state().dailyHistory).toEqual(PAGE);
    expect(state().dailyHistoryLoading).toBe(false);
  });

  it('replaces the saved days with a full server page and pages on', async () => {
    // Saved days older than the page's oldest would be kept by a merge; a copy fill is replaced
    const saved = older(2);
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(saved, PARTNER_B));
    const full = run(DAILY_HISTORY_PAGE_SIZE);
    const page = deferred<ReturnType<typeof day>[]>();
    // The background fill asks for the next page after the first: none left
    fetchDailyHistory.mockReturnValueOnce(page.promise).mockResolvedValue([]);

    const inFlight = state().loadDailyHistory();
    await vi.waitFor(() => expect(state().dailyHistory).toEqual(saved));
    page.settle(full);
    await inFlight;

    expect(state().dailyHistory).toEqual(full);
    expect(state().dailyHistoryEnd).toBe(false);
  });

  it("shows no earlier pairing's saved day", async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_OLD));
    const page = deferred<ReturnType<typeof day>[]>();
    fetchDailyHistory.mockReturnValue(page.promise);

    const inFlight = state().loadDailyHistory();
    await vi.waitFor(() => expect(fetchDailyHistory).toHaveBeenCalledTimes(1));
    // The saved read of the load above has finished by the time this one does
    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toBeNull();

    page.settle([]);
    await inFlight;
  });

  it('writes no saved day over a server answer that lands first', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(older(2), PARTNER_B));
    fetchDailyHistory.mockResolvedValue(PAGE);

    await state().loadDailyHistory();
    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toEqual(PAGE);
  });

  it('keeps the saved days shown before the read fails', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));
    const page = deferred<ReturnType<typeof day>[]>();
    fetchDailyHistory.mockReturnValue(page.promise);

    const inFlight = state().loadDailyHistory();
    // Shown while the read runs, not filled by the failure afterwards
    await vi.waitFor(() => expect(state().dailyHistory).toEqual(PAGE));
    page.fail(new Error('network down'));
    await inFlight;

    expect(state().dailyHistory).toEqual(PAGE);
    expect(state().dailyHistoryError).toBe('network down');
  });

  it('keeps the saved days shown before the read is refused offline', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, copyOf(PAGE, PARTNER_B));
    const page = deferred<ReturnType<typeof day>[]>();
    fetchDailyHistory.mockReturnValue(page.promise);

    const inFlight = state().loadDailyHistory();
    await vi.waitFor(() => expect(state().dailyHistory).toEqual(PAGE));
    page.fail(new AccountDataError('offline', 'You are offline.'));
    await inFlight;

    expect(state().dailyHistory).toEqual(PAGE);
    expect(state().dailyHistoryErrorOffline).toBe(true);
  });

  it('leaves the list empty, still loading, when nothing is saved', async () => {
    const page = deferred<ReturnType<typeof day>[]>();
    fetchDailyHistory.mockReturnValue(page.promise);

    const inFlight = state().loadDailyHistory();
    await vi.waitFor(() => expect(fetchDailyHistory).toHaveBeenCalledTimes(1));
    // The saved read of the load above has finished by the time this one does
    await state().showSavedDailyHistory();

    expect(state().dailyHistory).toBeNull();
    expect(state().dailyHistoryLoading).toBe(true);

    page.settle([]);
    await inFlight;
  });
});
