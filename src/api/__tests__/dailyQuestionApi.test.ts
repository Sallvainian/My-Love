/**
 * The Daily Question RPCs: the arguments they send (AD-2), the zod parse of
 * the AD-16 snapshot, and the failure convention (offline refusal before any
 * request, an error or a bad shape throws); and the `daily_pick` announcement
 * (AD-11): who it goes to, and that it carries a day id and nothing else.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { setOnline } from '../../../tests/unit/stores/navigatorFixtures';
import {
  DAY_ID,
  coupleStreak,
  dailySnapshot,
  waitingSnapshot,
} from '../../../tests/unit/stores/dailyQuestionFixture';

const rpc = vi.fn();
const abortSignal = vi.fn();
const getPartnerId = vi.fn();
const sendEphemeralBroadcast = vi.fn();

vi.mock('../supabaseClient', () => ({
  supabase: {
    rpc: (...args: unknown[]) => ({
      abortSignal: (signal: unknown) => {
        abortSignal(signal);
        return rpc(...args);
      },
    }),
  },
  getPartnerId: (...args: unknown[]) => getPartnerId(...args),
}));

vi.mock('../ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: (...args: unknown[]) => sendEphemeralBroadcast(...args),
}));

import { AccountDataError, REQUEST_TIMEOUT_MS } from '../../services/accountDataError';
import {
  DAY_CHANGED_MESSAGE,
  NUDGE_FAILED_MESSAGE,
  NUDGE_UNCHECKED_MESSAGE,
  announceDailyNudge,
  announceDailyPick,
  fetchCoupleStreak,
  fetchDailyDay,
  fetchDailyDayById,
  fetchDailyHistory,
  isNudgeAlreadySent,
  isNudgeOutcomeUnknown,
  isPickRefusal,
  pickZone,
  sendDailyNudge,
  submitDailyPick,
  submitWrittenQuestion,
} from '../dailyQuestionApi';

const ZONE = 'America/New_York';

let timeout: MockInstance<typeof AbortSignal.timeout>;

/** The one request carried the very signal `AbortSignal.timeout` gave for `REQUEST_TIMEOUT_MS`. */
function expectBounded() {
  expect(timeout).toHaveBeenCalledExactlyOnceWith(REQUEST_TIMEOUT_MS);
  expect(abortSignal).toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal));
  expect(abortSignal.mock.calls[0][0]).toBe(timeout.mock.results[0].value);
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  timeout = vi.spyOn(AbortSignal, 'timeout');
  setOnline(true);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-05T15:45:00.000Z'));
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(
    () => ({ resolvedOptions: () => ({ timeZone: ZONE }) }) as unknown as Intl.DateTimeFormat
  );
  vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(300);
});

afterEach(() => {
  vi.useRealTimers();
  setOnline(true);
  rpc.mockReset();
  abortSignal.mockReset();
  getPartnerId.mockReset();
  sendEphemeralBroadcast.mockReset();
});

describe('fetchDailyDay', () => {
  it('sends the zone pair with an east-positive offset and the report instant', async () => {
    rpc.mockResolvedValue({ data: { status: 'ok', snapshot: dailySnapshot() }, error: null });

    await fetchDailyDay();

    expect(rpc).toHaveBeenCalledWith('get_daily_day', {
      time_zone: ZONE,
      utc_offset_minutes: -300,
      reported_at: '2026-11-05T15:45:00.000Z',
    });
  });

  it('bounds the request with a timeout signal', async () => {
    rpc.mockResolvedValue({ data: { status: 'unlinked' }, error: null });

    await fetchDailyDay();

    expectBounded();
  });

  it('returns an ok answer with its snapshot', async () => {
    const snapshot = waitingSnapshot('that');
    rpc.mockResolvedValue({ data: { status: 'ok', snapshot }, error: null });

    await expect(fetchDailyDay()).resolves.toEqual({ status: 'ok', snapshot });
  });

  it('returns an unlinked answer', async () => {
    rpc.mockResolvedValue({ data: { status: 'unlinked' }, error: null });

    await expect(fetchDailyDay()).resolves.toEqual({ status: 'unlinked' });
  });

  it('throws on an RPC error instead of answering unlinked', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom', code: 'XX000', details: '', hint: '' } });

    const call = fetchDailyDay();
    await expect(call).rejects.toBeInstanceOf(AccountDataError);
    await expect(call).rejects.toMatchObject({ name: 'AccountDataError', code: 'transport' });
  });

  it.each([
    ['null', null],
    ['an unknown status', { status: 'pending' }],
    ['an ok answer with no snapshot', { status: 'ok' }],
    ['a snapshot with an unknown state', { status: 'ok', snapshot: { ...dailySnapshot(), state: 'x' } }],
    ['a snapshot with no question', { status: 'ok', snapshot: { ...dailySnapshot(), question: null } }],
  ])('throws on %s', async (_label, data) => {
    rpc.mockResolvedValue({ data, error: null });

    await expect(fetchDailyDay()).rejects.toMatchObject({ code: 'invalid-response' });
  });

  it('refuses offline before any request', async () => {
    setOnline(false);

    await expect(fetchDailyDay()).rejects.toMatchObject({
      code: 'offline',
      message: "You are offline. Today's question needs a connection to load.",
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('fetchCoupleStreak', () => {
  it('calls get_couple_streak with no arguments and bounds the request', async () => {
    rpc.mockResolvedValue({ data: { status: 'unlinked' }, error: null });

    await fetchCoupleStreak();

    expect(rpc).toHaveBeenCalledWith('get_couple_streak');
    expectBounded();
  });

  it('returns an ok answer with its streak', async () => {
    const streak = coupleStreak({ held: 12, run: 3, today_state: 'blue', missed: 1 });
    rpc.mockResolvedValue({ data: { status: 'ok', streak }, error: null });

    await expect(fetchCoupleStreak()).resolves.toEqual({ status: 'ok', streak });
  });

  it('returns an unlinked answer', async () => {
    rpc.mockResolvedValue({ data: { status: 'unlinked' }, error: null });

    await expect(fetchCoupleStreak()).resolves.toEqual({ status: 'unlinked' });
  });

  it('throws on a PostgREST error instead of answering unlinked', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom', code: 'XX000', details: '', hint: '' } });

    const call = fetchCoupleStreak();
    await expect(call).rejects.toBeInstanceOf(AccountDataError);
    await expect(call).rejects.toMatchObject({ name: 'AccountDataError', code: 'transport' });
  });

  it.each([
    ['null', null],
    ['an unknown status', { status: 'pending' }],
    ['an ok answer with no streak', { status: 'ok' }],
    ['a negative count', { status: 'ok', streak: { ...coupleStreak(), held: -1 } }],
    ['a fractional count', { status: 'ok', streak: { ...coupleStreak(), run: 1.5 } }],
    ['an unknown today_state', { status: 'ok', streak: { ...coupleStreak(), today_state: 'red' } }],
    ['a six-day week', { status: 'ok', streak: { ...coupleStreak(), week: coupleStreak().week.slice(1) } }],
    [
      'a week day that is not a date',
      {
        status: 'ok',
        streak: { ...coupleStreak(), week: coupleStreak().week.map((d) => ({ ...d, day: 'today' })) },
      },
    ],
    [
      'a week day that is not a real date',
      {
        status: 'ok',
        streak: {
          ...coupleStreak(),
          week: coupleStreak().week.map((d) => ({ ...d, day: '2030-13-45' })),
        },
      },
    ],
    [
      'a calendar week of six days',
      {
        status: 'ok',
        streak: { ...coupleStreak(), calendar_week: coupleStreak().calendar_week?.slice(1) },
      },
    ],
    [
      'a calendar week state that is unknown',
      {
        status: 'ok',
        streak: {
          ...coupleStreak(),
          calendar_week: coupleStreak().calendar_week?.map((d) => ({ ...d, state: 'x' })),
        },
      },
    ],
    [
      'a week state that is unknown',
      {
        status: 'ok',
        streak: { ...coupleStreak(), week: coupleStreak().week.map((d) => ({ ...d, state: 'x' })) },
      },
    ],
  ])('throws invalid-response on %s, never unlinked', async (_label, data) => {
    rpc.mockResolvedValue({ data, error: null });

    await expect(fetchCoupleStreak()).rejects.toMatchObject({ code: 'invalid-response' });
  });

  it('refuses offline before any request', async () => {
    setOnline(false);

    await expect(fetchCoupleStreak()).rejects.toMatchObject({
      code: 'offline',
      message: 'You are offline. The streak needs a connection to load.',
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('fetchDailyHistory', () => {
  it('calls get_daily_history with no arguments by default and bounds the request', async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    await fetchDailyHistory();

    expect(rpc).toHaveBeenCalledWith('get_daily_history');
    expectBounded();
  });

  it('sends before only when given', async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    await fetchDailyHistory('2030-01-06');

    expect(rpc).toHaveBeenCalledWith('get_daily_history', { before: '2030-01-06' });
  });

  it('returns the parsed snapshots in the order sent', async () => {
    const newest = dailySnapshot({ day_id: 'day-2', day: '2026-11-05' });
    const older = dailySnapshot({ day_id: 'day-1', day: '2026-11-04' });
    rpc.mockResolvedValue({ data: [newest, older], error: null });

    await expect(fetchDailyHistory()).resolves.toEqual([newest, older]);
  });

  it('returns an empty array as nothing to show', async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    await expect(fetchDailyHistory()).resolves.toEqual([]);
  });

  it('throws on a PostgREST error', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom', code: 'XX000', details: '', hint: '' } });

    await expect(fetchDailyHistory()).rejects.toBeInstanceOf(AccountDataError);
  });

  it.each([
    ['null', null],
    ['an object', { status: 'unlinked' }],
    ['an entry that is not a snapshot', [{ day: '2026-11-05' }]],
    ['an entry with an unknown state', [{ ...dailySnapshot(), state: 'x' }]],
  ])('throws invalid-response on %s', async (_label, data) => {
    rpc.mockResolvedValue({ data, error: null });

    await expect(fetchDailyHistory()).rejects.toMatchObject({ code: 'invalid-response' });
  });

  it('refuses offline before any request', async () => {
    setOnline(false);

    await expect(fetchDailyHistory()).rejects.toMatchObject({
      code: 'offline',
      message: 'You are offline. Past questions needs a connection to load.',
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('fetchDailyDayById', () => {
  it('sends the day id and nothing else', async () => {
    rpc.mockResolvedValue({ data: waitingSnapshot('that'), error: null });

    await fetchDailyDayById(DAY_ID);

    expect(rpc).toHaveBeenCalledWith('get_daily_day_by_id', { day_id: DAY_ID });
  });

  it('bounds the request with a timeout signal', async () => {
    rpc.mockResolvedValue({ data: dailySnapshot(), error: null });

    await fetchDailyDayById(DAY_ID);

    expectBounded();
  });

  it('returns the parsed snapshot', async () => {
    const snapshot = waitingSnapshot('that');
    rpc.mockResolvedValue({ data: snapshot, error: null });

    await expect(fetchDailyDayById(DAY_ID)).resolves.toEqual(snapshot);
  });

  it('throws on an RPC error', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'Day not found', code: 'P0002', details: '', hint: '' },
    });

    await expect(fetchDailyDayById(DAY_ID)).rejects.toBeInstanceOf(AccountDataError);
  });

  it('maps a P0002 refusal to a not-found error', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'Day not found', code: 'P0002', details: '', hint: '' },
    });

    await expect(fetchDailyDayById(DAY_ID)).rejects.toMatchObject({ code: 'not-found' });
  });

  it('keeps any other RPC error a transport failure', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'boom', code: '57014', details: '', hint: '' },
    });

    await expect(fetchDailyDayById(DAY_ID)).rejects.toMatchObject({ code: 'transport' });
  });

  it.each([
    ['null', null],
    ['an ok answer wrapper', { status: 'ok', snapshot: dailySnapshot() }],
    ['a snapshot with an unknown state', { ...dailySnapshot(), state: 'x' }],
    ['a snapshot with no question', { ...dailySnapshot(), question: null }],
  ])('throws on %s', async (_label, data) => {
    rpc.mockResolvedValue({ data, error: null });

    await expect(fetchDailyDayById(DAY_ID)).rejects.toMatchObject({ code: 'invalid-response' });
  });

  it('refuses offline before any request', async () => {
    setOnline(false);

    await expect(fetchDailyDayById(DAY_ID)).rejects.toMatchObject({
      code: 'offline',
      message: 'You are offline. The question needs a connection to load.',
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('announceDailyPick', () => {
  const PARTNER = '00000000-0000-4000-8000-0000000000aa';

  it('sends daily_pick with the day id alone to the partner\'s mood topic', async () => {
    getPartnerId.mockResolvedValue(PARTNER);
    sendEphemeralBroadcast.mockResolvedValue(undefined);

    await announceDailyPick(DAY_ID);

    expect(sendEphemeralBroadcast).toHaveBeenCalledTimes(1);
    expect(sendEphemeralBroadcast).toHaveBeenCalledWith(`mood-updates:${PARTNER}`, 'daily_pick', {
      day_id: DAY_ID,
    });
  });

  it('sends nothing when there is no partner', async () => {
    getPartnerId.mockResolvedValue(null);

    await expect(announceDailyPick(DAY_ID)).resolves.toBeUndefined();

    expect(sendEphemeralBroadcast).not.toHaveBeenCalled();
  });

  it('throws when the broadcast fails', async () => {
    const failure = new Error('Unauthorized');
    getPartnerId.mockResolvedValue(PARTNER);
    sendEphemeralBroadcast.mockRejectedValue(failure);

    await expect(announceDailyPick(DAY_ID)).rejects.toBe(failure);
  });
});

describe('announceDailyNudge', () => {
  const PARTNER = '00000000-0000-4000-8000-0000000000aa';

  it("sends daily_nudge with the day id alone to the partner's mood topic", async () => {
    getPartnerId.mockResolvedValue(PARTNER);
    sendEphemeralBroadcast.mockResolvedValue(undefined);

    await announceDailyNudge(DAY_ID);

    expect(sendEphemeralBroadcast).toHaveBeenCalledTimes(1);
    expect(sendEphemeralBroadcast).toHaveBeenCalledWith(`mood-updates:${PARTNER}`, 'daily_nudge', {
      day_id: DAY_ID,
    });
  });

  it('sends nothing when there is no partner', async () => {
    getPartnerId.mockResolvedValue(null);

    await expect(announceDailyNudge(DAY_ID)).resolves.toBeUndefined();

    expect(sendEphemeralBroadcast).not.toHaveBeenCalled();
  });

  it('throws when the broadcast fails', async () => {
    const failure = new Error('Unauthorized');
    getPartnerId.mockResolvedValue(PARTNER);
    sendEphemeralBroadcast.mockRejectedValue(failure);

    await expect(announceDailyNudge(DAY_ID)).rejects.toBe(failure);
  });
});

describe('sendDailyNudge', () => {
  const failure = (code: string) => ({
    data: null,
    error: { message: 'server words', code, details: '', hint: '' },
  });
  const sentFromPrompt = () =>
    dailySnapshot({
      state: 'me',
      nudges: { prompt_sent: true, button_sent: false, closes_at: '2026-11-06T10:00:00+00:00' },
    });

  it.each(['prompt', 'button'] as const)(
    'calls send_daily_nudge with the day and the %s source and returns the snapshot',
    async (source) => {
      rpc.mockResolvedValue({ data: sentFromPrompt(), error: null });

      await expect(sendDailyNudge(DAY_ID, source)).resolves.toEqual(sentFromPrompt());

      expect(rpc).toHaveBeenCalledTimes(1);
      expect(rpc).toHaveBeenCalledWith('send_daily_nudge', { day_id: DAY_ID, source });
    }
  );

  it('bounds the request with a timeout signal', async () => {
    rpc.mockResolvedValue({ data: sentFromPrompt(), error: null });

    await sendDailyNudge(DAY_ID, 'prompt');

    expectBounded();
  });

  it('refuses offline before any request, with the nudge sentence', async () => {
    setOnline(false);

    await expect(sendDailyNudge(DAY_ID, 'button')).rejects.toMatchObject({
      code: 'offline',
      message: 'You are offline. Your nudge needs a connection to send.',
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(['DQ007', 'DQ008', 'DQ009', 'DQ010', 'P0002', '22023'])(
    'maps the refusal %s to a refused error with the fixed sentence and the cause kept',
    async (code) => {
      rpc.mockResolvedValue(failure(code));

      const caught = (await sendDailyNudge(DAY_ID, 'prompt').catch(
        (error: unknown) => error
      )) as AccountDataError;

      expect(caught).toBeInstanceOf(AccountDataError);
      expect(caught).toMatchObject({ code: 'refused', message: NUDGE_FAILED_MESSAGE });
      expect(caught.cause).toMatchObject({ code });
      expect(isNudgeOutcomeUnknown(caught)).toBe(false);
    }
  );

  it('tells "already sent" (DQ010) from every other refusal', async () => {
    rpc.mockResolvedValue(failure('DQ010'));
    const sent = await sendDailyNudge(DAY_ID, 'button').catch((error: unknown) => error);
    expect(isNudgeAlreadySent(sent)).toBe(true);

    for (const code of ['DQ007', 'DQ008', 'DQ009', 'P0002', '22023']) {
      rpc.mockResolvedValue(failure(code));
      const refused = await sendDailyNudge(DAY_ID, 'button').catch((error: unknown) => error);
      expect(isNudgeAlreadySent(refused)).toBe(false);
    }
    expect(isNudgeAlreadySent(new Error('DQ010'))).toBe(false);
    expect(isNudgeAlreadySent(new AccountDataError('transport', 'x'))).toBe(false);
  });

  it('says the two sentences the controls show', () => {
    expect(NUDGE_FAILED_MESSAGE).toBe('Your nudge could not be sent.');
    expect(NUDGE_UNCHECKED_MESSAGE).toBe("We couldn't check if your nudge went through. Try again?");
  });

  // DW-557: any code is the server's own answer (the call rolled back), so the nudge is known unsent.
  it.each(['PGRST301', 'PGRST202', 'XX000', '57014'])(
    'maps any other error the server answered with a code (%s) to a refusal, a known outcome',
    async (code) => {
      rpc.mockResolvedValue(failure(code));

      const caught = (await sendDailyNudge(DAY_ID, 'prompt').catch(
        (error: unknown) => error
      )) as AccountDataError;

      expect(caught).toMatchObject({ code: 'refused', message: NUDGE_FAILED_MESSAGE });
      expect(caught.cause).toMatchObject({ code });
      expect(isNudgeOutcomeUnknown(caught)).toBe(false);
      expect(isNudgeAlreadySent(caught)).toBe(false);
    }
  );

  it('leaves a network failure as the client reports it (the empty code) a transport error, an unknown outcome', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: 'TypeError: Failed to fetch', details: '', hint: '', code: '' },
    });

    const caught = await sendDailyNudge(DAY_ID, 'button').catch((error: unknown) => error);

    expect(caught).toMatchObject({ code: 'transport' });
    expect(isNudgeOutcomeUnknown(caught)).toBe(true);
  });

  it('leaves a network failure a transport error, an unknown outcome', async () => {
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));

    const caught = await sendDailyNudge(DAY_ID, 'button').catch((error: unknown) => error);

    expect(caught).toMatchObject({ code: 'transport' });
    expect(isNudgeOutcomeUnknown(caught)).toBe(true);
  });

  it('leaves a timeout a transport error, an unknown outcome', async () => {
    rpc.mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));

    const caught = await sendDailyNudge(DAY_ID, 'prompt').catch((error: unknown) => error);

    expect(caught).toMatchObject({ code: 'transport' });
    expect(isNudgeOutcomeUnknown(caught)).toBe(true);
  });

  // DW-557: a successful answer that did not parse means the call committed: a sent nudge.
  it('throws an invalid-response error, a sent nudge, on an answer that is not a snapshot', async () => {
    rpc.mockResolvedValue({ data: { nope: true }, error: null });

    const caught = await sendDailyNudge(DAY_ID, 'prompt').catch((error: unknown) => error);

    expect(caught).toMatchObject({ code: 'invalid-response' });
    expect(isNudgeOutcomeUnknown(caught)).toBe(false);
    expect(isNudgeAlreadySent(caught)).toBe(true);
  });

  // DW-547: each failed nudge is logged once, here, where its error is mapped.
  const lostInTransit = {
    message: 'AbortError: signal timed out',
    details: '',
    hint: 'Request was aborted (timeout or manual cancellation)',
    code: '',
  };
  it.each([
    [
      'a refusal',
      () => rpc.mockResolvedValue(failure('DQ009')),
      { code: 'DQ009', message: 'server words', details: '', hint: '' },
    ],
    [
      'an error with another code',
      () => rpc.mockResolvedValue(failure('PGRST301')),
      { code: 'PGRST301', message: 'server words', details: '', hint: '' },
    ],
    ['a network failure', () => rpc.mockRejectedValue(new TypeError('Failed to fetch')), 'Failed to fetch'],
    // The form supabase-js resolves for a network failure or a timeout: the empty code.
    [
      'a network failure as the client reports it',
      () => rpc.mockResolvedValue({ data: null, error: lostInTransit }),
      lostInTransit,
    ],
    [
      'an answer that is not a snapshot',
      () => rpc.mockResolvedValue({ data: { nope: true }, error: null }),
      'The daily question answer was not understood.',
    ],
  ])('logs %s once', async (_name, arrange, logged) => {
    arrange();

    await sendDailyNudge(DAY_ID, 'prompt').catch(() => undefined);

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('[Supabase] DailyQuestionApi.sendDailyNudge:', logged);
  });

  it('is not unknown offline, nor for something that is not an account error', async () => {
    setOnline(false);
    const offline = await sendDailyNudge(DAY_ID, 'prompt').catch((error: unknown) => error);
    expect(isNudgeOutcomeUnknown(offline)).toBe(false);
    expect(isNudgeOutcomeUnknown(new Error('x'))).toBe(false);
  });

  it('parses a snapshot with nudges, with the legacy nudge, and with neither', async () => {
    rpc.mockResolvedValue({ data: dailySnapshot(), error: null });
    const bare = await sendDailyNudge(DAY_ID, 'prompt');
    expect(bare).not.toHaveProperty('nudge');
    expect(bare).not.toHaveProperty('nudges');

    rpc.mockResolvedValue({ data: sentFromPrompt(), error: null });
    await expect(sendDailyNudge(DAY_ID, 'prompt')).resolves.toMatchObject({
      nudges: { prompt_sent: true, button_sent: false, closes_at: '2026-11-06T10:00:00+00:00' },
    });

    rpc.mockResolvedValue({
      data: { ...dailySnapshot(), nudge: { slot: null, spent: false } },
      error: null,
    });
    await expect(sendDailyNudge(DAY_ID, 'prompt')).resolves.toMatchObject({
      nudge: { slot: null, spent: false },
    });
  });

  it('refuses a nudges object that is malformed, or a legacy slot that is unknown', async () => {
    rpc.mockResolvedValue({
      data: { ...dailySnapshot(), nudges: { prompt_sent: true, button_sent: false } },
      error: null,
    });
    await expect(sendDailyNudge(DAY_ID, 'prompt')).rejects.toMatchObject({ code: 'invalid-response' });

    rpc.mockResolvedValue({
      data: {
        ...dailySnapshot(),
        nudges: { prompt_sent: true, button_sent: false, closes_at: 'tomorrow' },
      },
      error: null,
    });
    await expect(sendDailyNudge(DAY_ID, 'prompt')).rejects.toMatchObject({ code: 'invalid-response' });

    rpc.mockResolvedValue({
      data: { ...dailySnapshot(), nudge: { slot: 'noon', spent: false } },
      error: null,
    });
    await expect(sendDailyNudge(DAY_ID, 'prompt')).rejects.toMatchObject({ code: 'invalid-response' });
  });

  it('reads the closing instant as the server writes it: a UTC offset, null while none applies', async () => {
    rpc.mockResolvedValue({
      data: {
        ...dailySnapshot(),
        nudges: { prompt_sent: false, button_sent: false, closes_at: '2030-09-11T10:00:00+00:00' },
      },
      error: null,
    });
    await expect(sendDailyNudge(DAY_ID, 'button')).resolves.toMatchObject({
      nudges: { closes_at: '2030-09-11T10:00:00+00:00' },
    });
    rpc.mockResolvedValue({
      data: { ...dailySnapshot(), nudges: { prompt_sent: false, button_sent: false, closes_at: null } },
      error: null,
    });
    await expect(sendDailyNudge(DAY_ID, 'button')).resolves.toMatchObject({
      nudges: { closes_at: null },
    });
  });
});

describe('submitDailyPick', () => {
  it('sends the day, the choice, the instant of the pick and the zone pair', async () => {
    rpc.mockResolvedValue({ data: waitingSnapshot('this'), error: null });

    await submitDailyPick(DAY_ID, 'this', new Date('2026-11-05T15:44:00.000Z'));

    expect(rpc).toHaveBeenCalledWith('submit_daily_pick', {
      day_id: DAY_ID,
      choice: 'this',
      picked_at: '2026-11-05T15:44:00.000Z',
      time_zone: ZONE,
      utc_offset_minutes: -300,
    });
  });

  it('bounds the request with a timeout signal', async () => {
    rpc.mockResolvedValue({ data: waitingSnapshot('this'), error: null });

    await submitDailyPick(DAY_ID, 'this');

    expectBounded();
  });

  it('sends the offset in force at the pick instant, not at send time', async () => {
    rpc.mockResolvedValue({ data: waitingSnapshot('this'), error: null });
    const pickedAt = new Date('2026-11-01T05:30:00.000Z');
    // The device's offset has changed since the pick (a DST change): only the
    // pick instant's own offset may be sent.
    vi.spyOn(pickedAt, 'getTimezoneOffset').mockReturnValue(240);

    await submitDailyPick(DAY_ID, 'this', pickedAt);

    expect(rpc).toHaveBeenCalledWith(
      'submit_daily_pick',
      expect.objectContaining({ time_zone: ZONE, utc_offset_minutes: -240 })
    );
  });

  it('sends the zone pair it is given, not the device\'s', async () => {
    rpc.mockResolvedValue({ data: waitingSnapshot('this'), error: null });

    await submitDailyPick(DAY_ID, 'this', new Date('2026-11-05T04:50:00.000Z'), {
      time_zone: 'Asia/Tokyo',
      utc_offset_minutes: 540,
    });

    expect(rpc).toHaveBeenCalledWith('submit_daily_pick', {
      day_id: DAY_ID,
      choice: 'this',
      picked_at: '2026-11-05T04:50:00.000Z',
      time_zone: 'Asia/Tokyo',
      utc_offset_minutes: 540,
    });
  });

  it('defaults the pick instant to now', async () => {
    rpc.mockResolvedValue({ data: waitingSnapshot('that'), error: null });

    await submitDailyPick(DAY_ID, 'that');

    expect(rpc).toHaveBeenCalledWith(
      'submit_daily_pick',
      expect.objectContaining({ picked_at: '2026-11-05T15:45:00.000Z' })
    );
  });

  it('returns the parsed snapshot', async () => {
    const snapshot = waitingSnapshot('this');
    rpc.mockResolvedValue({ data: snapshot, error: null });

    await expect(submitDailyPick(DAY_ID, 'this')).resolves.toEqual(snapshot);
  });

  it('throws on an answer that is not a snapshot', async () => {
    rpc.mockResolvedValue({ data: { status: 'unlinked' }, error: null });

    await expect(submitDailyPick(DAY_ID, 'this')).rejects.toMatchObject({
      code: 'invalid-response',
    });
  });

  it('throws on an RPC error', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom', code: 'XX000', details: '', hint: '' } });

    await expect(submitDailyPick(DAY_ID, 'this')).rejects.toBeInstanceOf(AccountDataError);
  });

  it('maps a DQ001 (the pick is not on the shown day) to day-changed with the notice text', async () => {
    const error = { message: "Pick date is not the day's date", code: 'DQ001', details: '', hint: '' };
    rpc.mockResolvedValue({ data: null, error });

    await expect(submitDailyPick(DAY_ID, 'this')).rejects.toMatchObject({
      name: 'AccountDataError',
      code: 'day-changed',
      message: DAY_CHANGED_MESSAGE,
    });
    expect(console.error).toHaveBeenCalledWith('[Supabase] DailyQuestionApi.submitDailyPick:', {
      code: 'DQ001',
      message: error.message,
      details: '',
      hint: '',
    });
  });

  it.each([
    [
      'DQ002',
      'Pick time outside the allowed window',
      "Your phone's clock looks wrong, so this pick couldn't be sent. Check Settings → General → Date & Time, then pick again.",
    ],
    [
      'P0002',
      'Day not found',
      "This question isn't available any more. Open Daily again to see today's question.",
    ],
    ['22023', 'Invalid choice', "This pick couldn't be sent. Please pick again."],
  ])('maps a %s refusal to a refused error with its own sentence', async (code, serverMessage, shown) => {
    const error = { message: serverMessage, code, details: '', hint: '' };
    rpc.mockResolvedValue({ data: null, error });

    const failure = await submitDailyPick(DAY_ID, 'this').catch((caught: unknown) => caught);

    expect(failure).toBeInstanceOf(AccountDataError);
    expect(failure).toMatchObject({ code: 'refused', message: shown });
    expect((failure as AccountDataError).message).not.toBe(DAY_CHANGED_MESSAGE);
    expect((failure as AccountDataError).cause).toBe(error);
    expect(console.error).toHaveBeenCalledWith('[Supabase] DailyQuestionApi.submitDailyPick:', {
      code,
      message: serverMessage,
      details: '',
      hint: '',
    });
  });

  it('leaves any other RPC error a transport error', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom', code: 'XX000', details: '', hint: '' } });

    await expect(submitDailyPick(DAY_ID, 'this')).rejects.toMatchObject({ code: 'transport' });
  });

  it('refuses offline before any request', async () => {
    setOnline(false);

    await expect(submitDailyPick(DAY_ID, 'this')).rejects.toMatchObject({
      code: 'offline',
      message: 'You are offline. Your pick needs a connection to send.',
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('submitWrittenQuestion', () => {
  const refusal = (code: string, message: string) => ({
    data: null,
    error: { message, code, details: '', hint: '' },
  });

  it('calls submit_written_question with the day and the texts as typed', async () => {
    const snapshot = dailySnapshot({ write: { mine: true, done: true } });
    rpc.mockResolvedValue({ data: snapshot, error: null });

    await expect(submitWrittenQuestion(DAY_ID, ' Beach ', 'Mountains')).resolves.toEqual(snapshot);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('submit_written_question', {
      day_id: DAY_ID,
      this_text: ' Beach ',
      that_text: 'Mountains',
    });
  });

  it('bounds the request with a timeout signal', async () => {
    rpc.mockResolvedValue({ data: dailySnapshot(), error: null });

    await submitWrittenQuestion(DAY_ID, 'a', 'b');

    expectBounded();
  });

  it('throws on an answer that is not a snapshot', async () => {
    rpc.mockResolvedValue({ data: { nope: true }, error: null });

    await expect(submitWrittenQuestion(DAY_ID, 'a', 'b')).rejects.toMatchObject({
      code: 'invalid-response',
    });
  });

  it('refuses offline before any request', async () => {
    setOnline(false);

    await expect(submitWrittenQuestion(DAY_ID, 'a', 'b')).rejects.toMatchObject({
      code: 'offline',
      message: "You are offline. Tomorrow's question needs a connection to send.",
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    [
      'DQ004',
      'Not the writer for this day',
      "It is your partner's turn to write tomorrow's question.",
    ],
    ['DQ005', 'Pick before writing', "Send your own pick before writing tomorrow's question."],
    [
      'DQ006',
      'The turn ended with its date',
      "Today's turn to write has ended. Tomorrow's question will come from the pool.",
    ],
  ])('maps %s to a refused error with its own sentence', async (code, serverMessage, shown) => {
    rpc.mockResolvedValue(refusal(code, serverMessage));

    const failure = await submitWrittenQuestion(DAY_ID, 'a', 'b').catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(AccountDataError);
    expect(failure).toMatchObject({ code: 'refused', message: shown });
  });

  it("shows a DQ003's own server message", async () => {
    rpc.mockResolvedValue(refusal('DQ003', 'The two options must differ'));

    await expect(submitWrittenQuestion(DAY_ID, 'Tea', 'tea')).rejects.toMatchObject({
      name: 'AccountDataError',
      code: 'refused',
      message: 'The two options must differ',
    });
  });

  it('keeps the server error as the cause of a refusal', async () => {
    rpc.mockResolvedValue(refusal('DQ004', 'Not the writer for this day'));

    const failure = (await submitWrittenQuestion(DAY_ID, 'a', 'b').catch(
      (error: unknown) => error
    )) as AccountDataError;

    expect(failure.cause).toMatchObject({ code: 'DQ004' });
  });

  it('leaves any other error a transport error', async () => {
    rpc.mockResolvedValue(refusal('XX000', 'boom'));

    await expect(submitWrittenQuestion(DAY_ID, 'a', 'b')).rejects.toMatchObject({
      code: 'transport',
    });
  });

  it('leaves a network failure a transport error', async () => {
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(submitWrittenQuestion(DAY_ID, 'a', 'b')).rejects.toMatchObject({
      code: 'transport',
    });
  });
});

describe('pickZone', () => {
  it('is the device zone name with the offset in force at the given instant', () => {
    const at = new Date('2026-11-01T05:30:00.000Z');
    vi.spyOn(at, 'getTimezoneOffset').mockReturnValue(240);

    expect(pickZone(at)).toEqual({ time_zone: ZONE, utc_offset_minutes: -240 });
  });
});

describe('isPickRefusal', () => {
  async function failureOf(error: unknown): Promise<unknown> {
    rpc.mockResolvedValue({ data: null, error });
    return submitDailyPick(DAY_ID, 'this').catch((caught: unknown) => caught);
  }

  it.each(['DQ001', 'DQ002', 'P0002', '22023'])('is true for the RPC refusal %s', async (code) => {
    expect(isPickRefusal(await failureOf({ message: 'refused', code, details: '', hint: '' }))).toBe(true);
  });

  it('is true for day-changed', () => {
    expect(isPickRefusal(new AccountDataError('day-changed', DAY_CHANGED_MESSAGE))).toBe(true);
  });

  it.each(['XX000', '57014', '42501', 'PGRST301'])('is false for the other SQLSTATE %s', async (code) => {
    expect(isPickRefusal(await failureOf({ message: 'other', code, details: '', hint: '' }))).toBe(false);
  });

  it('is false for offline, a network failure, a timeout and an unparsed answer', async () => {
    expect(isPickRefusal(new AccountDataError('offline', 'You are offline.'))).toBe(false);

    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(isPickRefusal(await submitDailyPick(DAY_ID, 'this').catch((e: unknown) => e))).toBe(false);

    rpc.mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));
    expect(isPickRefusal(await submitDailyPick(DAY_ID, 'this').catch((e: unknown) => e))).toBe(false);

    rpc.mockResolvedValue({ data: { status: 'unlinked' }, error: null });
    const unparsed = await submitDailyPick(DAY_ID, 'this').catch((e: unknown) => e);
    expect(unparsed).toMatchObject({ code: 'invalid-response' });
    expect(isPickRefusal(unparsed)).toBe(false);
  });

  it('is false for anything that is not an AccountDataError', () => {
    expect(isPickRefusal(new Error('P0002'))).toBe(false);
    expect(isPickRefusal({ code: 'DQ002' })).toBe(false);
    expect(isPickRefusal(null)).toBe(false);
  });
});
