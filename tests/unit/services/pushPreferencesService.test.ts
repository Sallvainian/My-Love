/**
 * `pushPreferencesService` against a recording fake Supabase client.
 *
 * What it must hold whatever the UI does with it:
 * - a missing row reads as every switch on;
 * - a save is an upsert on `user_id` that sends `user_id` and one column only,
 *   so another switch is never overwritten;
 * - a failed read or write throws, and offline fails before any request.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Result = { data: unknown; error: unknown };

const calls: Array<{ table: string; chain: Array<[string, unknown[]]> }> = [];
const results: Result[] = [];

function builder(table: string) {
  const entry = { table, chain: [] as Array<[string, unknown[]]> };
  calls.push(entry);
  const proxy: Record<string, unknown> = {};
  for (const method of ['select', 'upsert', 'eq', 'maybeSingle', 'single', 'abortSignal']) {
    proxy[method] = (...args: unknown[]) => {
      entry.chain.push([method, args]);
      return proxy;
    };
  }
  proxy.then = (resolve: (value: Result) => unknown, reject: (reason: unknown) => unknown) => {
    const next = results.shift() ?? { data: null, error: null };
    return Promise.resolve(next).then(resolve, reject);
  };
  return proxy;
}

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: (table: string) => builder(table) },
}));

import { AccountDataError } from '../../../src/services/accountDataError';
import {
  ALL_PUSH_PREFERENCES_ON,
  pushPreferencesService,
  type PushPreferenceKey,
} from '../../../src/services/pushPreferencesService';
import { setOnline } from '../stores/navigatorFixtures';

const ROW = {
  love_notes: false,
  moods: true,
  photos: true,
  pokes_and_kisses: true,
  partner_requests: true,
  dates: true,
  date_reminders: true,
  daily_nudge: true,
  daily_reminder: true,
  daily_both_answered: true,
};

function argsOf(method: string, index = 0) {
  return calls[index].chain.filter(([name]) => name === method).map(([, args]) => args);
}

beforeEach(() => {
  calls.length = 0;
  results.length = 0;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  setOnline(true);
});

describe('fetchPushPreferences', () => {
  it("reads the account's row and maps its columns", async () => {
    results.push({ data: ROW, error: null });

    expect(await pushPreferencesService.fetchPushPreferences('USER-A')).toEqual({
      loveNotes: false,
      moods: true,
      photos: true,
      pokesAndKisses: true,
      partnerRequests: true,
      dates: true,
      dateReminders: true,
      dailyNudge: true,
      dailyReminder: true,
      dailyBothAnswered: true,
    });
    expect(calls[0].table).toBe('push_preferences');
    expect(argsOf('eq')).toEqual([['user_id', 'USER-A']]);
  });

  it('selects the dates column, the switch for an added event or anniversary', async () => {
    results.push({ data: { ...ROW, dates: false }, error: null });

    const read = await pushPreferencesService.fetchPushPreferences('USER-A');

    const [[columns]] = argsOf('select') as [[string]];
    expect(columns.split(', ')).toContain('dates');
    expect(columns).toContain('date_reminders');
    expect(read.dates).toBe(false);
  });

  it('selects the three daily columns and maps each', async () => {
    results.push({
      data: {
        ...ROW,
        daily_nudge: false,
        daily_reminder: true,
        daily_both_answered: false,
      },
      error: null,
    });

    const read = await pushPreferencesService.fetchPushPreferences('USER-A');

    const [[columns]] = argsOf('select') as [[string]];
    expect(columns.split(', ')).toEqual(
      expect.arrayContaining([
        'daily_nudge',
        'daily_reminder',
        'daily_both_answered',
      ])
    );
    expect(read).toMatchObject({
      dailyNudge: false,
      dailyReminder: true,
      dailyBothAnswered: false,
    });
  });

  it('selects exactly the ten columns it maps, and neither the New question nor the Partner picked column', async () => {
    results.push({ data: ROW, error: null });

    const read = await pushPreferencesService.fetchPushPreferences('USER-A');

    const [[columns]] = argsOf('select') as [[string]];
    expect(columns.split(', ').sort()).toEqual(Object.keys(ROW).sort());
    expect(columns.split(', ')).toHaveLength(10);
    expect(columns).not.toMatch(/daily_question\b/);
    expect(columns).not.toContain('daily_partner_picked');
    expect(Object.keys(read)).toHaveLength(10);
    expect(Object.keys(read)).not.toContain('dailyQuestion');
    expect(Object.keys(read)).not.toContain('dailyPartnerPicked');
  });

  it('reads a missing row as every switch on', async () => {
    results.push({ data: null, error: null });

    expect(await pushPreferencesService.fetchPushPreferences('USER-A')).toEqual(
      ALL_PUSH_PREFERENCES_ON
    );
  });

  it('throws on a failed read', async () => {
    results.push({ data: null, error: { message: 'boom', code: '500', details: '', hint: '' } });

    await expect(pushPreferencesService.fetchPushPreferences('USER-A')).rejects.toBeInstanceOf(
      AccountDataError
    );
  });

  it('is refused offline before any request', async () => {
    setOnline(false);

    await expect(pushPreferencesService.fetchPushPreferences('USER-A')).rejects.toMatchObject({
      code: 'offline',
    });
    expect(calls).toHaveLength(0);
  });
});

describe('savePushPreference', () => {
  const COLUMNS: Array<[PushPreferenceKey, string]> = [
    ['loveNotes', 'love_notes'],
    ['moods', 'moods'],
    ['photos', 'photos'],
    ['pokesAndKisses', 'pokes_and_kisses'],
    ['partnerRequests', 'partner_requests'],
    ['dateReminders', 'date_reminders'],
    ['dailyNudge', 'daily_nudge'],
    ['dailyReminder', 'daily_reminder'],
    ['dailyBothAnswered', 'daily_both_answered'],
  ];

  it.each(COLUMNS)('%s upserts user_id and %s alone, on user_id', async (key, column) => {
    results.push({ data: ROW, error: null });

    await pushPreferencesService.savePushPreference('USER-A', key, false);

    expect(calls[0].table).toBe('push_preferences');
    expect(argsOf('upsert')).toEqual([[{ user_id: 'USER-A', [column]: false }, { onConflict: 'user_id' }]]);
  });

  it.each(COLUMNS)('%s names neither removed column in its request, read-back select included', async (key) => {
    results.push({ data: ROW, error: null });

    await pushPreferencesService.savePushPreference('USER-A', key, true);

    const [[body]] = argsOf('upsert') as [[Record<string, unknown>]];
    expect(Object.keys(body)).not.toContain('daily_question');
    expect(Object.keys(body)).not.toContain('daily_partner_picked');
    const [[columns]] = argsOf('select') as [[string]];
    expect(columns).not.toMatch(/daily_question\b/);
    expect(columns).not.toContain('daily_partner_picked');
  });

  it('returns the stored row, mapped', async () => {
    results.push({ data: ROW, error: null });

    const saved = await pushPreferencesService.savePushPreference('USER-A', 'loveNotes', false);

    expect(saved).toEqual({ ...ALL_PUSH_PREFERENCES_ON, loveNotes: false });
    expect(calls[0].chain.map(([name]) => name)).toContain('single');
  });

  it('throws when the write is refused', async () => {
    results.push({ data: null, error: { message: 'denied', code: '42501', details: '', hint: '' } });

    const refused = pushPreferencesService.savePushPreference('USER-A', 'moods', false);

    await expect(refused).rejects.toBeInstanceOf(AccountDataError);
    await expect(refused).rejects.toMatchObject({
      code: 'transport',
      message: expect.stringMatching(/Permission denied/),
    });
  });

  it('is refused offline before any request', async () => {
    setOnline(false);

    await expect(
      pushPreferencesService.savePushPreference('USER-A', 'moods', false)
    ).rejects.toMatchObject({ code: 'offline' });
    expect(calls).toHaveLength(0);
  });
});
