/**
 * moodSyncService.subscribePartnerEvents — channel ownership: who a delivered
 * mood may come from and who it may go to
 *
 * Several consumers subscribe in practice — usePartnerMood (Mood tab) and
 * PartnerMoodView (Partner tab), which are mutually exclusive views, plus the
 * app-wide usePartnerLinkListener and useDailyPickListener, which can be
 * attached alongside either of them — and all share one channel per topic. These
 * tests cover the partner snapshot taken at join and re-taken on a re-join, and
 * the session check that mutes the channel once the device is signed in as a
 * different account. The Realtime fake is in `fakeMoodRealtime.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  constructedChannels,
  emitEvent,
  emitMood,
  emitStatus,
  fakeChannel,
  type FakeChannel,
  fakeRemoveChannel,
  fakeResolvePartnerLookup,
  fakeResolveSignedInUser,
  getPartnerId,
  getSession,
  getSignedInUserId,
  moodHandlers,
  nextLookupHandled,
  OUTSIDER_ID,
  PARTNER_ID,
  resetRealtimeFake,
  resolveNextSession,
  setAuth,
  socket,
  teardownRealtimeFake,
} from './fakeMoodRealtime';

vi.mock('@/api/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: () => getSession(),
    },
    // Both bodies live in fakeMoodRealtime.ts, called lazily from here.
    channel: (topic: string, config?: unknown) => fakeChannel(topic, config),
    removeChannel: (chan: FakeChannel) => fakeRemoveChannel(chan),
    realtime: {
      isDisconnecting: () => socket.state === 'disconnecting',
      setAuth: (...args: unknown[]) => setAuth(...args),
    },
  },
  getPartnerId: (...args: unknown[]) => getPartnerId(...args),
  // Both names at one mock: the receive paths read the snapshot through the
  // retrying lookup and the send path through the plain one, but they wrap the
  // same round-trip, so every existing setup in this file keeps its meaning.
  resolvePartnerIdForDelivery: (...args: unknown[]) => getPartnerId(...args),
  resolvePartnerLookupForDelivery: (...args: unknown[]) => fakeResolvePartnerLookup(...args),
  getSignedInUserId: (...args: unknown[]) => getSignedInUserId(...args),
  resolveSignedInUserForDelivery: (...args: unknown[]) => fakeResolveSignedInUser(...args),
}));

import { moodSyncService, type PartnerEventHandlers } from '@/api/moodSyncService';

describe('subscribePartnerEvents channel ownership', () => {
  beforeEach(() => {
    resetRealtimeFake();
  });

  afterEach(async () => {
    await teardownRealtimeFake();
  });

  it('stops dispatching once the device is signed in as a different account', async () => {
    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];
    emitMood(channel, 'before-switch');
    expect(onMood).toHaveBeenCalledTimes(1);

    // Sign-out, or a second account on a shared device, while this channel is
    // still open. The next join re-checks, and the topic no longer belongs to
    // whoever is signed in.
    getSignedInUserId.mockResolvedValue(OUTSIDER_ID);
    const sessionChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await sessionChecked;

    emitMood(channel, 'after-switch');
    expect(onMood).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('keeps the join-time snapshot on the FIRST SUBSCRIBED', async () => {
    // `subscribePartnerEvents` resolved the partner moments before the join and
    // assigned it. Re-taking it here would null a fresh value and re-fetch it
    // over a `users` round-trip, and `parseMoodBroadcast` drops everything for
    // want of a partner id while that is in flight -- so a mood sent as the
    // view opens would be lost, silently and for good.
    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];
    const lookupsAfterJoin = getPartnerId.mock.calls.length;
    const sessionReadsAfterJoin = getSignedInUserId.mock.calls.length;

    // Were this SUBSCRIBED to refresh, the mood below would land in the window
    // where the snapshot is null and be dropped.
    const sessionChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    emitMood(channel, 'immediately-after-join');
    expect(onMood).toHaveBeenCalledTimes(1);

    // The join's only check is the session read; once it has been acted on,
    // the identity check is over.
    await sessionChecked;
    // Exactly one session read. A refresh chained after the check starts with
    // a second one, before this line runs -- and clears the snapshot, so the
    // mood below would be dropped.
    expect(getSignedInUserId.mock.calls.length).toBe(sessionReadsAfterJoin + 1);
    emitMood(channel, 'after-the-check');
    expect(onMood).toHaveBeenCalledTimes(2);
    // And it cost no second round-trip.
    expect(getPartnerId.mock.calls.length).toBe(lookupsAfterJoin);

    unsubscribe();
  });

  it('re-takes the partner snapshot on a RE-join', async () => {
    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];

    // The join itself. Everything after this is a re-join.
    const joinChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await joinChecked;

    // The relationship ended while the channel was up. RLS is re-evaluated at
    // the re-join, and so is this snapshot.
    getPartnerId.mockResolvedValue(null);
    const refreshed = nextLookupHandled('partner');
    emitStatus(channel, 'SUBSCRIBED');
    await refreshed;

    emitMood(channel, 'after-unlink');
    expect(onMood).not.toHaveBeenCalled();

    unsubscribe();
  });

  it('keeps the partner when a RE-join refresh is inconclusive', async () => {
    // The refresh clears the snapshot BEFORE its round-trips, to close the
    // ex-partner window. So a lookup that fails every attempt and writes its
    // null back leaves the channel muted for the life of the page view:
    // `refreshChannelIdentity` runs only on SUBSCRIBED and a healthy socket
    // emits no further one. An ex-partner cannot exploit the restored value --
    // `couple_broadcast_partner_can_send` pins the send on `get_my_partner_id()`,
    // so after a real unlink the server refuses their insert outright.
    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];

    // The join itself. Everything after this is a re-join.
    const joinChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await joinChecked;

    // The socket drops and rejoins; the `users` read fails outright.
    getPartnerId.mockRejectedValueOnce(new Error('network down'));
    const refreshed = nextLookupHandled('partner');
    emitStatus(channel, 'SUBSCRIBED');
    await refreshed;

    emitMood(channel, 'after-the-blip');
    expect(onMood).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('a later subscriber re-arms a snapshot a failed refresh had nulled', async () => {
    // The recovery half of the line above: `entry.partnerId = partnerIdAtJoin`
    // runs for EVERY caller, not only the one that opens the channel. Without
    // it, a refresh that resolved null — a failed `users` lookup, or a session
    // read that momentarily reported no account — leaves the entry muted for
    // the life of the page, because `refreshChannelIdentity` only runs on the
    // next SUBSCRIBED and an already-joined channel never emits another.
    const onMoodA = vi.fn();
    const pendingA = moodSyncService.subscribePartnerEvents(moodHandlers(onMoodA));
    resolveNextSession();
    const unsubscribeA = await pendingA;

    const channel = constructedChannels[0];

    // The join, then the re-join whose lookup fails. Only a RE-join refreshes,
    // so the failing lookup has to be the second SUBSCRIBED.
    const joinChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await joinChecked;

    getPartnerId.mockResolvedValue(null);
    const refreshed = nextLookupHandled('partner');
    emitStatus(channel, 'SUBSCRIBED');
    await refreshed;

    emitMood(channel, 'while-muted');
    expect(onMoodA).not.toHaveBeenCalled();

    // The Partner tab mounts. Its own lookup succeeds, and that is the only
    // thing that can restore delivery for BOTH consumers.
    getPartnerId.mockResolvedValue(PARTNER_ID);
    const onMoodB = vi.fn();
    const pendingB = moodSyncService.subscribePartnerEvents(moodHandlers(onMoodB));
    resolveNextSession();
    const unsubscribeB = await pendingB;

    expect(constructedChannels).toHaveLength(1);

    emitMood(channel, 'after-rearm');
    expect(onMoodB).toHaveBeenCalledTimes(1);
    expect(onMoodA).toHaveBeenCalledTimes(1);

    unsubscribeA();
    unsubscribeB();
  });

  it('a later subscriber whose lookup fails does not mute a working channel', async () => {
    // The other half of the line above. `entry.partnerId = partnerIdAtJoin`
    // must not run when the lookup FAILED: getPartnerId answers null for a
    // transient `users` error exactly as it does for an unlink, so an
    // unguarded write here lets the second consumer's failed round-trip
    // silently stop partner moods for the first one too — and nothing
    // re-arms it, because refreshChannelIdentity fires only on SUBSCRIBED
    // and an already-joined channel emits no further one.
    const onMoodA = vi.fn();
    const pendingA = moodSyncService.subscribePartnerEvents(moodHandlers(onMoodA));
    resolveNextSession();
    const unsubscribeA = await pendingA;

    const channel = constructedChannels[0];

    emitMood(channel, 'before');
    expect(onMoodA).toHaveBeenCalledTimes(1);

    // The Partner tab mounts while the websocket is healthy, but its `users`
    // round-trip fails.
    getPartnerId.mockResolvedValue(null);
    const onMoodB = vi.fn();
    const pendingB = moodSyncService.subscribePartnerEvents(moodHandlers(onMoodB));
    resolveNextSession();
    const unsubscribeB = await pendingB;

    expect(constructedChannels).toHaveLength(1);

    // Both consumers still receive the partner's mood.
    emitMood(channel, 'after');
    expect(onMoodA).toHaveBeenCalledTimes(2);
    expect(onMoodB).toHaveBeenCalledTimes(1);

    unsubscribeA();
    unsubscribeB();
  });

  it('re-takes the snapshot on the first SUBSCRIBED when the join lookup failed', async () => {
    // Mirror of the love-notes case: `partnerIdAtJoin` is null because the
    // lookup failed, not because the user is unlinked, so the entry must not be
    // marked fresh -- nothing else would re-arm it with one consumer mounted.
    getPartnerId.mockResolvedValue(null);

    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];

    // The retry succeeds this time.
    getPartnerId.mockResolvedValue(PARTNER_ID);
    const refreshed = nextLookupHandled('partner');
    emitStatus(channel, 'SUBSCRIBED');
    await refreshed;

    emitMood(channel, 'after-recovery');
    expect(onMood).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('a failed session read at the first SUBSCRIBED does not mute the channel', async () => {
    // `getSignedInUserId` answers null for a FAILED `getSession` exactly as it
    // does for "signed out", so reading that null as an account change muted
    // the channel on a session the user still held -- terminally, because
    // `refreshChannelIdentity` runs only on a later SUBSCRIBED and a healthy
    // socket emits none. The scenario: the access token expires as the channel
    // joins and the refresh hits a network blip.
    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];

    getSignedInUserId.mockRejectedValue(new Error('network down'));
    const sessionChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await sessionChecked;

    // The read told us nothing, so the join-time snapshot stands.
    emitMood(channel, 'after-inconclusive-read');
    expect(onMood).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('still mutes when the session read conclusively reports another account', async () => {
    // The other side of the line above: a CONCLUSIVE answer naming a different
    // account still stops dispatch on the first SUBSCRIBED.
    const onMood = vi.fn();
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood));
    resolveNextSession();
    const unsubscribe = await pending;

    const channel = constructedChannels[0];

    getSignedInUserId.mockResolvedValue(OUTSIDER_ID);
    const sessionChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await sessionChecked;

    emitMood(channel, 'after-account-change');
    expect(onMood).not.toHaveBeenCalled();

    unsubscribe();
  });
});

describe('a partner link made while the channel is open', () => {
  beforeEach(() => {
    resetRealtimeFake();
    // The account is unlinked when the channel joins.
    getPartnerId.mockResolvedValue(null);
  });

  afterEach(async () => {
    await teardownRealtimeFake();
  });

  /** Subscribe unlinked, and let the first SUBSCRIBED finish its (null) lookup. */
  async function joinUnlinked(onMood = vi.fn(), onPartnerLinked?: () => void) {
    const pending = moodSyncService.subscribePartnerEvents(moodHandlers(onMood, undefined, onPartnerLinked));
    resolveNextSession();
    const unsubscribe = await pending;
    const channel = constructedChannels[0];
    // Unlinked at join, so the first SUBSCRIBED re-takes the snapshot, and it
    // is still null.
    const joined = nextLookupHandled('partner');
    emitStatus(channel, 'SUBSCRIBED');
    await joined;
    return { channel, unsubscribe };
  }

  it('drops the new partner\'s moods until something re-arms the snapshot', async () => {
    // The premise the two fixes below exist for.
    const onMood = vi.fn();
    const { channel, unsubscribe } = await joinUnlinked(onMood);
    getPartnerId.mockResolvedValue(PARTNER_ID);

    emitMood(channel, 'after-link-before-rearm');

    expect(onMood).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('partner_linked tells every subscriber and re-arms the snapshot', async () => {
    const onMood = vi.fn();
    const onPartnerLinked = vi.fn();
    const { channel, unsubscribe } = await joinUnlinked(onMood, onPartnerLinked);

    // The other account accepted this one's request, then announced it.
    getPartnerId.mockResolvedValue(PARTNER_ID);
    const rearmed = nextLookupHandled('partner');
    emitEvent(channel, 'partner_linked');
    expect(onPartnerLinked).toHaveBeenCalledTimes(1);
    await rearmed;

    emitMood(channel, 'after-link');
    expect(onMood).toHaveBeenCalledTimes(1);
    // A mood is not a link announcement.
    expect(onPartnerLinked).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('refreshPartnerSnapshots re-arms the accepting device\'s own channel', async () => {
    const onMood = vi.fn();
    const { channel, unsubscribe } = await joinUnlinked(onMood);

    getPartnerId.mockResolvedValue(PARTNER_ID);
    await moodSyncService.refreshPartnerSnapshots();

    emitMood(channel, 'after-accept');
    expect(onMood).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe('a broadcast that lands while the partner snapshot is being re-read (DW-486)', () => {
  const DAY_ID = '00000000-0000-4000-8000-0000000000d1';

  beforeEach(() => {
    resetRealtimeFake();
  });

  afterEach(async () => {
    await teardownRealtimeFake();
  });

  /** The next `users` partner read stays open until the test settles or fails it. */
  function holdNextPartnerLookup() {
    let settle: (partnerId: string | null) => void = () => {};
    let fail: (error: Error) => void = () => {};
    getPartnerId.mockReturnValueOnce(
      new Promise<string | null>((resolve, reject) => {
        settle = resolve;
        fail = reject;
      })
    );
    return { settle: (partnerId: string | null) => settle(partnerId), fail: (error: Error) => fail(error) };
  }

  /** Join, and let the first SUBSCRIBED finish its session check. */
  async function joinLinked(handlers: PartnerEventHandlers) {
    const pending = moodSyncService.subscribePartnerEvents(handlers);
    resolveNextSession();
    const unsubscribe = await pending;
    const channel = constructedChannels[0];
    const joinChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await joinChecked;
    return { channel, unsubscribe };
  }

  /**
   * Join, then start a RE-join whose `users` lookup is held open by the test.
   * `answer` settles it, and resolves once the registry has acted on the answer.
   */
  async function rejoinWithLookupHeld(handlers: PartnerEventHandlers) {
    const pending = moodSyncService.subscribePartnerEvents(handlers);
    resolveNextSession();
    const unsubscribe = await pending;
    const channel = constructedChannels[0];

    // The join itself. Everything after this is a re-join.
    const joinChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');
    await joinChecked;

    const held = holdNextPartnerLookup();
    const lookupAsked = nextLookupHandled('partner');
    emitStatus(channel, 'SUBSCRIBED');
    // The session check passes and the lookup is now in flight.
    await vi.waitFor(() => expect(getPartnerId).toHaveBeenCalledTimes(2));

    return {
      channel,
      unsubscribe,
      answer: async (partnerId: string | null) => {
        held.settle(partnerId);
        await lookupAsked;
      },
      /** The `users` read fails on every attempt: an inconclusive answer. */
      answerInconclusive: async () => {
        held.fail(new Error('network down'));
        await lookupAsked;
      },
    };
  }

  it('delivers a daily_pick once the lookup answers linked to that partner, and only then', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe, answer } = await rejoinWithLookupHeld({ daily_pick });

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();

    await answer(PARTNER_ID);

    expect(daily_pick).toHaveBeenCalledTimes(1);
    expect(daily_pick).toHaveBeenCalledWith({ event: 'daily_pick', day_id: DAY_ID });
    unsubscribe();
  });

  it('drops a daily_pick once the lookup answers unlinked', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe, answer } = await rejoinWithLookupHeld({ daily_pick });

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    await answer(null);

    expect(daily_pick).not.toHaveBeenCalled();
    // And the snapshot it wrote stays null for what follows.
    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('holds a daily_nudge and a mood the same way, and keeps their order', async () => {
    const order: string[] = [];
    const { channel, unsubscribe, answer } = await rejoinWithLookupHeld({
      daily_pick: () => order.push('daily_pick'),
      daily_nudge: () => order.push('daily_nudge'),
      new_mood: () => order.push('new_mood'),
    });

    emitEvent(channel, 'daily_nudge', { day_id: DAY_ID });
    emitMood(channel, 'during-refresh');
    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(order).toEqual([]);

    await answer(PARTNER_ID);

    expect(order).toEqual(['daily_nudge', 'new_mood', 'daily_pick']);
    unsubscribe();
  });

  it('delivers what it held against the restored snapshot when the lookup is inconclusive', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe, answerInconclusive } = await rejoinWithLookupHeld({ daily_pick });

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();

    // A failed read restores the partner it cleared, as it does for a mood.
    await answerInconclusive();

    expect(daily_pick).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('does not hold dates_changed, notifications_changed or partner_linked, which carry nothing to check', async () => {
    const partner_linked = vi.fn();
    const dates_changed = vi.fn();
    const notifications_changed = vi.fn();
    const { channel, unsubscribe, answer } = await rejoinWithLookupHeld({
      partner_linked,
      dates_changed,
      notifications_changed,
    });

    emitEvent(channel, 'dates_changed');
    emitEvent(channel, 'notifications_changed');
    emitEvent(channel, 'partner_linked');
    expect(dates_changed).toHaveBeenCalledTimes(1);
    expect(notifications_changed).toHaveBeenCalledTimes(1);
    expect(partner_linked).toHaveBeenCalledTimes(1);

    await answer(PARTNER_ID);
    unsubscribe();
  });

  it('drops what it held when every consumer detached before the lookup answered', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe, answer } = await rejoinWithLookupHeld({ daily_pick });

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    unsubscribe();
    await answer(PARTNER_ID);

    expect(daily_pick).not.toHaveBeenCalled();
  });

  it('holds a daily_pick that lands while a partner_linked refresh reads the partner', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe } = await joinLinked({ daily_pick });

    const held = holdNextPartnerLookup();
    const lookupAsked = nextLookupHandled('partner');
    emitEvent(channel, 'partner_linked');
    await vi.waitFor(() => expect(getPartnerId).toHaveBeenCalledTimes(2));

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();

    held.settle(PARTNER_ID);
    await lookupAsked;

    expect(daily_pick).toHaveBeenCalledTimes(1);
    expect(daily_pick).toHaveBeenCalledWith({ event: 'daily_pick', day_id: DAY_ID });
    unsubscribe();
  });

  it('holds a daily_pick that lands while refreshPartnerSnapshots reads the partner', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe } = await joinLinked({ daily_pick });

    const held = holdNextPartnerLookup();
    const refreshed = moodSyncService.refreshPartnerSnapshots();
    await vi.waitFor(() => expect(getPartnerId).toHaveBeenCalledTimes(2));

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();

    held.settle(PARTNER_ID);
    await refreshed;

    expect(daily_pick).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('drops a held daily_pick when the session lookup answers another account', async () => {
    const daily_pick = vi.fn();
    const { channel, unsubscribe } = await joinLinked({ daily_pick });

    let answerSession: (userId: string | null) => void = () => {};
    getSignedInUserId.mockReturnValueOnce(
      new Promise<string | null>((resolve) => {
        answerSession = resolve;
      })
    );
    const sessionChecked = nextLookupHandled('session');
    emitStatus(channel, 'SUBSCRIBED');

    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();

    answerSession(OUTSIDER_ID);
    await sessionChecked;

    expect(daily_pick).not.toHaveBeenCalled();
    // The channel stays muted for what follows.
    emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
    expect(daily_pick).not.toHaveBeenCalled();
    unsubscribe();
  });

  describe('when two refreshes overlap', () => {
    /** A re-join whose lookup is held, then a second refresh started while it is. */
    async function overlappingRefreshes(handlers: PartnerEventHandlers) {
      const { channel, unsubscribe } = await joinLinked(handlers);

      const first = holdNextPartnerLookup();
      emitStatus(channel, 'SUBSCRIBED');
      await vi.waitFor(() => expect(getPartnerId).toHaveBeenCalledTimes(2));

      const second = holdNextPartnerLookup();
      const secondAsked = nextLookupHandled('partner');
      emitStatus(channel, 'SUBSCRIBED');
      await vi.waitFor(() => expect(getPartnerId).toHaveBeenCalledTimes(3));

      return { channel, unsubscribe, first, second, secondAsked };
    }

    it('stops holding once the newer refresh has settled, however slow the older one is', async () => {
      const daily_pick = vi.fn();
      const { channel, unsubscribe, first, second, secondAsked } = await overlappingRefreshes({ daily_pick });

      emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
      expect(daily_pick).not.toHaveBeenCalled();

      second.settle(PARTNER_ID);
      await secondAsked;
      // The held one goes out now, with the older lookup still open ...
      expect(daily_pick).toHaveBeenCalledTimes(1);

      // ... and so does one that arrives afterwards.
      emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
      expect(daily_pick).toHaveBeenCalledTimes(2);

      // The older lookup answers late with a stale unlink: it writes nothing.
      first.settle(null);
      await new Promise((resolve) => setTimeout(resolve, 0));
      emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
      expect(daily_pick).toHaveBeenCalledTimes(3);
      unsubscribe();
    });

    it('restores the last settled partner, not the null the first refresh left, when the newer lookup is inconclusive', async () => {
      const daily_pick = vi.fn();
      const { channel, unsubscribe, first, second, secondAsked } = await overlappingRefreshes({ daily_pick });

      emitEvent(channel, 'daily_pick', { day_id: DAY_ID });

      second.fail(new Error('network down'));
      await secondAsked;

      expect(daily_pick).toHaveBeenCalledTimes(1);
      emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
      expect(daily_pick).toHaveBeenCalledTimes(2);

      // The older lookup failing late changes nothing either.
      first.fail(new Error('network down'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      emitEvent(channel, 'daily_pick', { day_id: DAY_ID });
      expect(daily_pick).toHaveBeenCalledTimes(3);
      unsubscribe();
    });
  });
});
