/**
 * Story 16.3: the sign-in wait's predicate and `waitForFirstScreen`. The wait
 * only watches the store: it resolves once `initializeApp()` has settled and the
 * streak, own-profile and partner reads have each answered or failed, or at the
 * 1.5 s cap, and it unsubscribes either way.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

import {
  firstScreenReady,
  SIGN_IN_WAIT_MS,
  waitForFirstScreen,
  type FirstScreenState,
} from '../../../src/stores/firstScreenReady';
import { useAppStore } from '../../../src/stores/useAppStore';
import { deferred } from './loaderIdentityGuardsFixture';

const NOTHING_ANSWERED: FirstScreenState = {
  coupleStreak: null,
  coupleStreakError: null,
  ownProfile: null,
  ownProfileLoadFailed: false,
  partner: null,
  partnerKnown: false,
  partnerLoadError: false,
};

const initialState = useAppStore.getInitialState();

describe('firstScreenReady', () => {
  it('is false while nothing has answered', () => {
    expect(firstScreenReady(NOTHING_ANSWERED)).toBe(false);
  });

  it.each([
    ['the streak alone', { coupleStreakError: 'failed' }],
    ['the own profile alone', { ownProfileLoadFailed: true }],
    ['the partner alone', { partnerKnown: true }],
  ] as const)('is false when only %s answered', (_name, answered) => {
    expect(firstScreenReady({ ...NOTHING_ANSWERED, ...answered })).toBe(false);
  });

  it('counts a failed read as answered, for each of the three', () => {
    expect(
      firstScreenReady({
        ...NOTHING_ANSWERED,
        coupleStreakError: 'failed',
        ownProfileLoadFailed: true,
        partnerLoadError: true,
      })
    ).toBe(true);
  });

  it('is true when each read answered with data, or a known unlinked partner', () => {
    expect(
      firstScreenReady({
        ...NOTHING_ANSWERED,
        coupleStreak: { status: 'unlinked' },
        ownProfile: { displayName: 'Casey' } as FirstScreenState['ownProfile'],
        partnerKnown: true,
      })
    ).toBe(true);
  });

  it('is false when the streak and profile answered but the partner did not', () => {
    expect(
      firstScreenReady({
        ...NOTHING_ANSWERED,
        coupleStreakError: 'failed',
        ownProfileLoadFailed: true,
      })
    ).toBe(false);
  });
});

describe('waitForFirstScreen', () => {
  let initializeApp: Mock<() => Promise<void>>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    initializeApp = vi.fn<() => Promise<void>>(async () => {});
    useAppStore.setState({ ...initialState, ...NOTHING_ANSWERED, initializeApp }, true);
  });

  afterEach(() => {
    vi.useRealTimers();
    useAppStore.setState(initialState, true);
  });

  async function settled(promise: Promise<void>): Promise<boolean> {
    let done = false;
    void promise.then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    return done;
  }

  it('calls initializeApp once and resolves when the store settles after init resolves', async () => {
    const init = deferred<void>();
    initializeApp.mockReturnValue(init.promise);
    const wait = waitForFirstScreen();

    expect(initializeApp).toHaveBeenCalledTimes(1);

    // The reads answer first: init has not settled, so the wait holds.
    useAppStore.setState({ coupleStreakError: 'x', ownProfileLoadFailed: true, partnerKnown: true });
    expect(await settled(wait)).toBe(false);

    init.settle();
    expect(await settled(wait)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resolves when init settled earlier and the last read answers later', async () => {
    const wait = waitForFirstScreen();
    expect(await settled(wait)).toBe(false);

    useAppStore.setState({ coupleStreakError: 'x', ownProfileLoadFailed: true });
    expect(await settled(wait)).toBe(false);

    useAppStore.setState({ partnerLoadError: true });
    expect(await settled(wait)).toBe(true);
  });

  it('resolves at once when the store already settled and init is a no-op', async () => {
    useAppStore.setState({ coupleStreakError: 'x', ownProfileLoadFailed: true, partnerKnown: true });
    const wait = waitForFirstScreen();
    expect(await settled(wait)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resolves at the 1.5 s cap when the store never settles', async () => {
    const wait = waitForFirstScreen();
    expect(SIGN_IN_WAIT_MS).toBe(1500);

    await vi.advanceTimersByTimeAsync(SIGN_IN_WAIT_MS - 1);
    expect(await settled(wait)).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(await settled(wait)).toBe(true);
  });

  it('resolves at the cap even when initializeApp never settles', async () => {
    initializeApp.mockReturnValue(new Promise<void>(() => {}));
    useAppStore.setState({ coupleStreakError: 'x', ownProfileLoadFailed: true, partnerKnown: true });
    const wait = waitForFirstScreen();
    expect(await settled(wait)).toBe(false);

    await vi.advanceTimersByTimeAsync(SIGN_IN_WAIT_MS);
    expect(await settled(wait)).toBe(true);
  });

  it('treats a rejected initializeApp as settled', async () => {
    initializeApp.mockRejectedValue(new Error('boom'));
    useAppStore.setState({ coupleStreakError: 'x', ownProfileLoadFailed: true, partnerKnown: true });
    expect(await settled(waitForFirstScreen())).toBe(true);
  });

  it('unsubscribes from the store once it resolves, by the store or by the cap', async () => {
    const realSubscribe = useAppStore.subscribe;
    const unsubscribes: ReturnType<typeof vi.fn>[] = [];
    const subscribe = vi
      .spyOn(useAppStore, 'subscribe')
      .mockImplementation((...args: Parameters<typeof realSubscribe>) => {
        const unsubscribe = vi.fn(realSubscribe(...args));
        unsubscribes.push(unsubscribe);
        return unsubscribe;
      });

    const bySettling = waitForFirstScreen();
    useAppStore.setState({ coupleStreakError: 'x', ownProfileLoadFailed: true, partnerKnown: true });
    expect(await settled(bySettling)).toBe(true);
    expect(unsubscribes[0]).toHaveBeenCalledTimes(1);

    useAppStore.setState({ ...NOTHING_ANSWERED });
    const byCap = waitForFirstScreen();
    await vi.advanceTimersByTimeAsync(SIGN_IN_WAIT_MS);
    expect(await settled(byCap)).toBe(true);
    expect(unsubscribes[1]).toHaveBeenCalledTimes(1);

    subscribe.mockRestore();
  });
});
