/**
 * The streak a "You both answered" push left in the iOS shell
 * (src/services/pushedStreak.ts): `mergePushedStreak` takes it through the
 * `PushedStreak` plugin and writes it into the `daily-streak` copy, and
 * `clearPushedStreak` empties the shell's store at sign-out.
 *
 * The plugin is faked at `@capacitor/core`; the copy is the real one on
 * fake-indexeddb, read back with `readLocalCopy`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const capacitor = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => true),
  isPluginAvailable: vi.fn((_name: string) => true),
}));

const plugin = vi.hoisted(() => ({
  take: vi.fn((_options: { userId: string }): Promise<{ pushed?: unknown } | undefined> =>
    Promise.resolve({})
  ),
  clear: vi.fn(() => Promise.resolve()),
}));

// Only the name the shell registers gets the fake, so a call that reaches it proves the name.
vi.mock('@capacitor/core', () => ({
  Capacitor: capacitor,
  registerPlugin: (name: string) => (name === 'PushedStreak' ? plugin : {}),
}));

import { DAILY_STREAK_COPY_KIND } from '../../../src/services/dailyStreakCopy';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import * as localCopy from '../../../src/services/localCopy';
import { readLocalCopy, writeLocalCopy } from '../../../src/services/localCopy';
import {
  clearPushedStreak,
  mergePushedStreak,
  PUSHED_STREAK_WRONG_SHAPE,
} from '../../../src/services/pushedStreak';
import { deferred } from '../stores/accountDataFixtures';
import { coupleStreak, streakOfDays, streakWeek } from '../stores/dailyQuestionFixture';

const A = 'USER-A';
const PARTNER = 'PARTNER-X';
const current = () => true;

/**
 * The push's `streak` object for `A`: today (2030-03-07, the fixtures' date) done. Its `done`
 * is its `held`, as in every server answer.
 */
const pushedFor = (userId = A, streak = coupleStreak({ held: 5, done: 5, run: 2 })) => ({
  user_id: userId,
  partner_id: PARTNER,
  answer: { status: 'ok', streak },
});

/**
 * A copy saved before the push: today not done, read with the same partner. Its `done` is its
 * `held`, one done day fewer than the default push counts.
 */
const SAVED_BEFORE = {
  ...coupleStreak({ held: 4, done: 4, today_state: 'grey', week: streakWeek() }),
  partner_id: PARTNER,
};

const savedCopy = () => readLocalCopy<unknown>(A, DAILY_STREAK_COPY_KIND);

async function clearCopies(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  capacitor.isNativePlatform.mockReset().mockReturnValue(true);
  capacitor.isPluginAvailable.mockReset().mockReturnValue(true);
  plugin.take.mockReset().mockResolvedValue({});
  plugin.clear.mockReset().mockResolvedValue(undefined);
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  await clearCopies();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await clearCopies();
});

describe('mergePushedStreak', () => {
  it('writes the pushed streak into the copy as given, tagged with the push\'s partner, and answers true', async () => {
    const pushed = pushedFor();
    plugin.take.mockResolvedValue({ pushed });

    expect(await mergePushedStreak(A, current)).toBe(true);

    expect(plugin.take).toHaveBeenCalledTimes(1);
    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(capacitor.isPluginAvailable).toHaveBeenCalledWith('PushedStreak');
    expect(await savedCopy()).toEqual({ ...pushed.answer.streak, partner_id: PARTNER });
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('replaces a copy saved on the same date, where today was not done yet', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, SAVED_BEFORE);
    // The usual push: it counts one more done day than the copy saved with the same partner.
    const pushed = pushedFor();
    plugin.take.mockResolvedValue({ pushed });

    expect(await mergePushedStreak(A, current)).toBe(true);

    expect(await savedCopy()).toEqual({ ...pushed.answer.streak, partner_id: PARTNER });
    expect(pushed.answer.streak.done).toBeGreaterThan(SAVED_BEFORE.done);
  });

  it('replaces a copy saved on an earlier date', async () => {
    // The saved copy's last date is 2030-03-06; the push is dated 2030-03-07.
    const earlierWeek = streakWeek().map((entry, index, week) => ({
      ...entry,
      day: index === 0 ? '2030-02-28' : week[index - 1].day,
    }));
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, {
      ...coupleStreak({ week: earlierWeek, today_state: 'orange' }),
      partner_id: PARTNER,
    });
    const pushed = pushedFor();
    plugin.take.mockResolvedValue({ pushed });

    expect(await mergePushedStreak(A, current)).toBe(true);

    expect(await savedCopy()).toEqual({ ...pushed.answer.streak, partner_id: PARTNER });
  });

  it.each([
    ['no answer', { user_id: A, partner_id: PARTNER }, ['answer']],
    [
      'a streak missing its week',
      {
        user_id: A,
        partner_id: PARTNER,
        answer: { status: 'ok', streak: { ...coupleStreak(), week: undefined } },
      },
      ['answer.streak.week'],
    ],
    [
      'an unlinked answer',
      { user_id: A, partner_id: PARTNER, answer: { status: 'unlinked' } },
      ['answer.status', 'answer.streak'],
    ],
  ])('leaves the copy unchanged for a pushed streak in the wrong shape (%s), logs its failed fields once and answers false', async (_name, pushed, fields) => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, SAVED_BEFORE);
    plugin.take.mockResolvedValue({ pushed });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(await savedCopy()).toEqual(SAVED_BEFORE);
    expect(errorLog).toHaveBeenCalledTimes(1);
    // The fields that failed, by name: never a value
    expect(errorLog).toHaveBeenCalledWith(PUSHED_STREAK_WRONG_SHAPE, fields);
    expect(PUSHED_STREAK_WRONG_SHAPE).toBe(
      '[PushedStreak] The pushed streak is not in the expected shape and was dropped'
    );
  });

  it('writes nothing for a wrong shape when no copy is saved either', async () => {
    plugin.take.mockResolvedValue({ pushed: 'orange' });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(await savedCopy()).toBeNull();
    expect(errorLog).toHaveBeenCalledWith(PUSHED_STREAK_WRONG_SHAPE, ['(the whole object)']);
  });

  it('leaves the copy unchanged for a streak pushed to another account, and logs nothing', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, SAVED_BEFORE);
    plugin.take.mockResolvedValue({ pushed: pushedFor('USER-OTHER') });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(await savedCopy()).toEqual(SAVED_BEFORE);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('drops a pushed streak dated before the saved copy (a push that arrived late)', async () => {
    // The saved copy's last date is 2030-03-08, a day after the push's 2030-03-07.
    const laterWeek = streakWeek().map((entry, index, week) => ({
      ...entry,
      day: index === week.length - 1 ? '2030-03-08' : week[index + 1].day,
    }));
    const savedLater = {
      ...coupleStreak({ held: 6, today_state: 'grey', week: laterWeek }),
      partner_id: PARTNER,
    };
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedLater);
    plugin.take.mockResolvedValue({ pushed: pushedFor() });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(await savedCopy()).toEqual(savedLater);
    expect(errorLog).not.toHaveBeenCalled();
  });

  describe('a push dated the same as the saved copy (DW-645)', () => {
    // A late second pick on yesterday's question sends a push dated today with today not
    // done (tests/api/push-daily-picks.spec.ts); the copy was saved after both answered today.
    const PUSHED_LATE = streakOfDays(['done', 'open']);
    const SAVED_AFTER = streakOfDays(['done', 'done']);

    it('drops a pushed streak that counts fewer done days than the copy saved with the same partner', async () => {
      const saved = { ...SAVED_AFTER, partner_id: PARTNER };
      await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, saved);
      plugin.take.mockResolvedValue({ pushed: pushedFor(A, PUSHED_LATE) });

      expect(await mergePushedStreak(A, current)).toBe(false);

      expect(plugin.take).toHaveBeenCalledWith({ userId: A });
      expect(await savedCopy()).toEqual(saved);
      expect(saved.today_state).toBe('orange');
      expect(saved.done).toBeGreaterThan(PUSHED_LATE.done);
      expect(errorLog).not.toHaveBeenCalled();
    });

    it('replaces a copy that counts the same done days', async () => {
      // Read while yesterday was still open for one of the pair: one done day, 2030-03-05.
      const saved = streakOfDays(['done', 'open', 'open']);
      await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...saved, partner_id: PARTNER });
      // The same one done day, read after yesterday closed for both: yesterday is missed now.
      const pushed = pushedFor(A, streakOfDays(['done', 'missed', 'open']));
      plugin.take.mockResolvedValue({ pushed });

      expect(await mergePushedStreak(A, current)).toBe(true);

      expect(await savedCopy()).toEqual({ ...pushed.answer.streak, partner_id: PARTNER });
      expect(pushed.answer.streak.done).toBe(saved.done);
    });

    it.each([
      ['another partner', { partner_id: 'PARTNER-OLD' }],
      ['no partner', {}],
    ])('replaces a copy that counts more done days but was saved with %s', async (_name, tag) => {
      await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...SAVED_AFTER, ...tag });
      const pushed = pushedFor(A, PUSHED_LATE);
      plugin.take.mockResolvedValue({ pushed });

      expect(await mergePushedStreak(A, current)).toBe(true);

      expect(await savedCopy()).toEqual({ ...pushed.answer.streak, partner_id: PARTNER });
    });
  });

  it('answers false and writes nothing when no streak waits', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, SAVED_BEFORE);
    plugin.take.mockResolvedValueOnce({}).mockResolvedValueOnce(undefined);

    expect(await mergePushedStreak(A, current)).toBe(false);
    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledTimes(2);
    expect(await savedCopy()).toEqual(SAVED_BEFORE);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('calls nothing and logs nothing on the website', async () => {
    capacitor.isNativePlatform.mockReturnValue(false);
    plugin.take.mockResolvedValue({ pushed: pushedFor() });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(capacitor.isNativePlatform).toHaveBeenCalled();
    expect(plugin.take).not.toHaveBeenCalled();
    expect(await savedCopy()).toBeNull();
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('calls nothing and logs nothing in a shell installed before the plugin', async () => {
    capacitor.isPluginAvailable.mockReturnValue(false);
    plugin.take.mockResolvedValue({ pushed: pushedFor() });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(capacitor.isPluginAvailable).toHaveBeenCalledWith('PushedStreak');
    expect(plugin.take).not.toHaveBeenCalled();
    expect(await savedCopy()).toBeNull();
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('logs a take the plugin rejects, leaves the copy unchanged and answers false', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, SAVED_BEFORE);
    const failure = new Error('The shared store is not available');
    plugin.take.mockRejectedValue(failure);

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(await savedCopy()).toEqual(SAVED_BEFORE);
    expect(errorLog).toHaveBeenCalledWith(
      '[PushedStreak] Could not take the pushed streak:',
      failure
    );
  });

  it('writes nothing when the session changed while the take was out', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, SAVED_BEFORE);
    const take = deferred<{ pushed?: unknown }>();
    plugin.take.mockReturnValue(take.promise);
    let signedIn = true;

    const merge = mergePushedStreak(A, () => signedIn);
    await vi.waitFor(() => expect(plugin.take).toHaveBeenCalledWith({ userId: A }));
    signedIn = false;
    take.settle({ pushed: pushedFor() });

    expect(await merge).toBe(false);
    expect(await savedCopy()).toEqual(SAVED_BEFORE);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('logs a copy write that fails and answers false, without throwing', async () => {
    const failure = new Error('disk full');
    vi.spyOn(localCopy, 'writeLocalCopy').mockRejectedValue(failure);
    plugin.take.mockResolvedValue({ pushed: pushedFor() });

    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledWith({ userId: A });
    expect(errorLog).toHaveBeenCalledWith(
      '[PushedStreak] Could not save the pushed streak:',
      failure
    );
  });

  it('shares one take between two reads that overlap, and both learn the copy changed', async () => {
    const take = deferred<{ pushed?: unknown }>();
    plugin.take.mockReturnValue(take.promise);
    const pushed = pushedFor();

    const first = mergePushedStreak(A, current);
    const second = mergePushedStreak(A, current);
    await vi.waitFor(() => expect(plugin.take).toHaveBeenCalledWith({ userId: A }));
    take.settle({ pushed });

    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(plugin.take).toHaveBeenCalledTimes(1);
    expect(await savedCopy()).toEqual({ ...pushed.answer.streak, partner_id: PARTNER });
  });

  it('takes again on the next read once the first has finished', async () => {
    plugin.take.mockResolvedValueOnce({ pushed: pushedFor() }).mockResolvedValueOnce({});

    expect(await mergePushedStreak(A, current)).toBe(true);
    expect(await mergePushedStreak(A, current)).toBe(false);

    expect(plugin.take).toHaveBeenCalledTimes(2);
  });
});

describe('clearPushedStreak', () => {
  it('empties the shell\'s store', async () => {
    await clearPushedStreak();

    expect(plugin.clear).toHaveBeenCalledTimes(1);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('calls nothing on the website or in a shell installed before the plugin', async () => {
    capacitor.isNativePlatform.mockReturnValue(false);
    await clearPushedStreak();
    expect(capacitor.isNativePlatform).toHaveBeenCalled();

    capacitor.isNativePlatform.mockReturnValue(true);
    capacitor.isPluginAvailable.mockReturnValue(false);
    await clearPushedStreak();
    expect(capacitor.isPluginAvailable).toHaveBeenCalledWith('PushedStreak');

    expect(plugin.clear).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('logs a clear the plugin rejects and does not throw', async () => {
    const failure = new Error('bridge gone');
    plugin.clear.mockRejectedValue(failure);

    await expect(clearPushedStreak()).resolves.toBeUndefined();

    expect(plugin.clear).toHaveBeenCalledTimes(1);
    expect(errorLog).toHaveBeenCalledWith(
      '[PushedStreak] Could not clear the pushed streak:',
      failure
    );
  });
});
