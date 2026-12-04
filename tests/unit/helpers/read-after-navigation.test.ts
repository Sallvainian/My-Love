import { EventEmitter } from 'node:events';
import type { Frame, Page, Request } from '@playwright/test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  countAtNextDocument,
  observeReadAfterNavigation,
  ReadAfterNavigationTimeoutError,
} from '../../support/helpers/read-after-navigation';
import {
  ANNIVERSARIES_READ,
  CUSTOM_MESSAGES_READ,
  DAILY_DAY_READ,
  EVENT_BY_ID_READ,
  FAVORITES_READ,
  gateNameRead,
  PARTNER_RECORD_READ,
  UPCOMING_EVENTS_READ,
} from '../../support/helpers/reads';

const ORIGIN = 'http://127.0.0.1:54321';

type FakeResponse = { status: () => number; json: () => Promise<unknown> };

/** A page that replays the events the helper listens to: `framenavigated` and `request`. */
function fakePage() {
  const events = new EventEmitter();
  const mainFrame = {} as Frame;
  const page = {
    mainFrame: () => mainFrame,
    on: (name: string, listener: (...args: unknown[]) => void) => events.on(name, listener),
    off: (name: string, listener: (...args: unknown[]) => void) => events.off(name, listener),
    waitForRequest: (predicate: (request: Request) => boolean, options: { timeout: number }) =>
      new Promise<Request>((resolve, reject) => {
        const onRequest = (request: Request) => {
          if (!predicate(request)) return;
          events.off('request', onRequest);
          clearTimeout(timer);
          resolve(request);
        };
        const timer = setTimeout(() => {
          events.off('request', onRequest);
          const error = new Error('Timeout exceeded while waiting for event "request"');
          error.name = 'TimeoutError';
          reject(error);
        }, options.timeout);
        events.on('request', onRequest);
      }),
  } as unknown as Page;
  return {
    page,
    /** A navigation that loads a document: the main frame's document request, then the commit. */
    navigate: () => {
      events.emit('request', documentRequest(mainFrame));
      events.emit('framenavigated', mainFrame);
    },
    /** A same-document change (`pushState`): `framenavigated` with no document request. */
    pushState: () => events.emit('framenavigated', mainFrame),
    send: (request: Request) => events.emit('request', request),
    listeners: () => events.listenerCount('framenavigated') + events.listenerCount('request'),
  };
}

function documentRequest(frame: Frame): Request {
  return {
    method: () => 'GET',
    url: () => `${ORIGIN}/`,
    isNavigationRequest: () => true,
    frame: () => frame,
  } as unknown as Request;
}

function fakeRequest(
  method: string,
  path: string,
  response: () => Promise<FakeResponse | null>,
  query = '?select=*'
): Request {
  return {
    method: () => method,
    url: () => `${ORIGIN}${path}${query}`,
    isNavigationRequest: () => false,
    frame: () => ({}) as Frame,
    response,
  } as unknown as Request;
}

const answer = (status: number, body: unknown) => async (): Promise<FakeResponse> => ({
  status: () => status,
  json: async () => body,
});

describe('observeReadAfterNavigation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ignores the request the left page sent, cut off unanswered, and returns the loaded page own', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
    });
    const leftPage = vi.fn(async () => null);
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', leftPage));
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', answer(200, [{ label: 'x' }])));

    await expect(observed).resolves.toEqual({ status: 200, responseJson: [{ label: 'x' }] });
    expect(leftPage).not.toHaveBeenCalled();
    expect(fake.listeners()).toBe(0);
  });

  it('does not count a same-document pushState as the navigation', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
    });
    const leftPage = vi.fn(async () => null);
    fake.pushState();
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', leftPage));
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', answer(200, [])));

    await expect(observed).resolves.toEqual({ status: 200, responseJson: [] });
    expect(leftPage).not.toHaveBeenCalled();
  });

  it('matches the method and the path end, so a sibling RPC or a write is not the read', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, { method: 'POST', url: DAILY_DAY_READ });
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/rpc/get_daily_day', answer(500, 'wrong method')));
    fake.send(fakeRequest('POST', '/rest/v1/rpc/get_daily_day_by_id', answer(500, 'wrong rpc')));
    fake.send(fakeRequest('POST', '/rest/v1/rpc/get_daily_day', answer(200, { state: 'none' })));

    await expect(observed).resolves.toEqual({ status: 200, responseJson: { state: 'none' } });
  });

  it('fails with a named error when the loaded page never sends the request', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
      timeout: 1000,
    });
    const failure = observed.catch((error: unknown) => error);
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', answer(200, [])));
    await vi.advanceTimersByTimeAsync(1000);

    const error = await failure;
    expect(error).toBeInstanceOf(ReadAfterNavigationTimeoutError);
    expect(error).toMatchObject({ name: 'ReadAfterNavigationTimeoutError', stage: 'request' });
    expect(fake.listeners()).toBe(0);
  });

  it('fails with a named error when the loaded page request never settles', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
      timeout: 1000,
    });
    const failure = observed.catch((error: unknown) => error);
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', () => new Promise(() => undefined)));
    await vi.advanceTimersByTimeAsync(1000);

    const error = await failure;
    expect(error).toBeInstanceOf(ReadAfterNavigationTimeoutError);
    expect(error).toMatchObject({ stage: 'response' });
    expect(fake.listeners()).toBe(0);
  });

  it('gives the response its own full budget when the request matched late', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
      timeout: 1000,
    });
    fake.navigate();
    await vi.advanceTimersByTimeAsync(990);
    let answered!: (response: FakeResponse) => void;
    fake.send(
      fakeRequest(
        'GET',
        '/rest/v1/anniversaries',
        () => new Promise<FakeResponse>((resolve) => (answered = resolve))
      )
    );
    await vi.advanceTimersByTimeAsync(500);
    answered({ status: () => 200, json: async () => [] });

    await expect(observed).resolves.toEqual({ status: 200, responseJson: [] });
  });

  it('throws a plain error, not the timeout error, when the loaded page request gets no response', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
    });
    const failure = observed.catch((error: unknown) => error);
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/anniversaries', async () => null));

    const error = await failure;
    expect(error).not.toBeInstanceOf(ReadAfterNavigationTimeoutError);
    expect(error).toMatchObject({ message: expect.stringContaining('got no response') });
  });

  it('returns a null responseJson for a body that is not JSON, so the status assertion reports it', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: ANNIVERSARIES_READ,
    });
    fake.navigate();
    fake.send(
      fakeRequest('GET', '/rest/v1/anniversaries', async () => ({
        status: () => 502,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON');
        },
      }))
    );

    await expect(observed).resolves.toEqual({ status: 502, responseJson: null });
  });

  it('accepts a read glob ending in ?*, requiring a query string as the glob does', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: CUSTOM_MESSAGES_READ,
    });
    const leftPage = vi.fn(async () => null);
    const noQuery = vi.fn(async () => null);
    fake.send(fakeRequest('GET', '/rest/v1/custom_messages', leftPage));
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/custom_messages', noQuery, ''));
    fake.send(fakeRequest('GET', '/rest/v1/custom_messages', answer(200, [{ text: 'x' }])));

    await expect(observed).resolves.toEqual({ status: 200, responseJson: [{ text: 'x' }] });
    expect(leftPage).not.toHaveBeenCalled();
    expect(noQuery).not.toHaveBeenCalled();
    expect(fake.listeners()).toBe(0);
  });

  // Each glob pins query parameters, since a sibling read of the same table is sent on the
  // same load (DW-665): the sibling is the read the path alone would have taken.
  it.each([
    {
      name: 'the upcoming events window, not the past one',
      url: UPCOMING_EVENTS_READ,
      path: '/rest/v1/events',
      sibling: '?select=*&event_date=lt.2026-12-04&order=event_date.desc',
      own: '?select=*&event_date=gte.2026-12-04&order=event_date.asc',
    },
    {
      name: 'one event by id, not the upcoming window',
      url: EVENT_BY_ID_READ,
      path: '/rest/v1/events',
      sibling: '?select=*&event_date=gte.2026-12-04&order=event_date.asc',
      own: '?select=*&id=eq.7b1f',
    },
    {
      name: "the display-name gate's read of one account, not the partner lookup",
      url: gateNameRead('user-1'),
      path: '/rest/v1/users',
      sibling: '?select=partner_id&id=eq.user-1',
      own: '?select=display_name&id=eq.user-1',
    },
    {
      name: 'the favorite keys',
      url: FAVORITES_READ,
      path: '/rest/v1/message_favorites',
      sibling: '?select=id',
      own: '?select=message_key&user_id=eq.user-1',
    },
    {
      name: "the partner's record, not the own profile",
      url: PARTNER_RECORD_READ,
      path: '/rest/v1/users',
      sibling: '?select=display_name%2Cbirthday&id=eq.user-1',
      own: '?select=id%2Cemail%2Cdisplay_name%2Cbirthday&id=eq.user-2',
    },
  ])(
    'takes only the read whose query string the glob pins: $name',
    async ({ url, path, sibling, own }) => {
      const fake = fakePage();
      const observed = observeReadAfterNavigation(fake.page, { method: 'GET', url });
      const leftPage = vi.fn(async () => null);
      const siblingRead = vi.fn(async () => null);
      fake.send(fakeRequest('GET', path, leftPage, own));
      fake.navigate();
      fake.send(fakeRequest('GET', path, siblingRead, sibling));
      fake.send(fakeRequest('GET', path, answer(200, [{ row: 'own' }]), own));

      await expect(observed).resolves.toEqual({ status: 200, responseJson: [{ row: 'own' }] });
      expect(leftPage).not.toHaveBeenCalled();
      expect(siblingRead).not.toHaveBeenCalled();
      expect(fake.listeners()).toBe(0);
    }
  );

  it('matches the path end for a glob that pins query parameters too', async () => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, {
      method: 'GET',
      url: UPCOMING_EVENTS_READ,
    });
    const otherTable = vi.fn(async () => null);
    fake.navigate();
    fake.send(fakeRequest('GET', '/rest/v1/events_archive', otherTable, '?event_date=gte.2026'));
    fake.send(fakeRequest('GET', '/rest/v1/events', answer(200, []), '?event_date=gte.2026'));

    await expect(observed).resolves.toEqual({ status: 200, responseJson: [] });
    expect(otherTable).not.toHaveBeenCalled();
  });

  // The query glob is matched character by character, with no regular expression built
  // from it, so no character of a glob can be read as anything but itself, * or ?.
  it.each([
    {
      name: 'a dot, a plus and the other characters a regular expression reads specially are themselves',
      url: '**/rest/v1/events?*event_date=gte.2026+01$a^b|c*',
      notTaken: ['?event_date=gteX2026+01$a^b|c', '?event_date=gte.202601$a^b|c'],
      own: '?select=*&event_date=gte.2026+01$a^b|c&order=event_date.asc',
    },
    {
      name: 'a * gives way when the text after it comes up more than once',
      url: '**/rest/v1/events?*id=eq.*&limit=1',
      notTaken: ['?select=id&id=eq.7&limit=10'],
      own: '?select=id&id=eq.7&id=eq.8&limit=1',
    },
    {
      name: 'a ? is one character, never none',
      url: '**/rest/v1/events?select=i?&limit=1',
      notTaken: ['?select=i&limit=1', '?select=idx&limit=1'],
      own: '?select=id&limit=1',
    },
    {
      name: 'neither * nor ? takes a /',
      url: '**/rest/v1/events*event_date=gte.*',
      notTaken: ['?event_date=gte.2026/12', '?a/b&event_date=gte.2026'],
      own: '?event_date=gte.2026-12',
    },
  ])('matches the query glob by its characters: $name', async ({ url, notTaken, own }) => {
    const fake = fakePage();
    const observed = observeReadAfterNavigation(fake.page, { method: 'GET', url });
    const others = notTaken.map(() => vi.fn(async () => null));
    fake.navigate();
    notTaken.forEach((query, index) => {
      fake.send(fakeRequest('GET', '/rest/v1/events', others[index], query));
    });
    fake.send(fakeRequest('GET', '/rest/v1/events', answer(200, [{ row: 'own' }]), own));

    await expect(observed).resolves.toEqual({ status: 200, responseJson: [{ row: 'own' }] });
    for (const other of others) expect(other).not.toHaveBeenCalled();
  });

  it.each([
    ['a brace list', '**/rest/v1/{users,moods}*'],
    ['a character class', '**/rest/v1/users?select=[a-z]*'],
    ['a group', '**/rest/v1/users?or=(id.eq.1)*'],
    ['a wildcard that could cross into the path', '**/rest/v1/*/users'],
    ['no leading **', '/rest/v1/users*'],
  ])('refuses a glob it would not match as the intercept utility does: %s', async (_name, url) => {
    const fake = fakePage();
    await expect(observeReadAfterNavigation(fake.page, { method: 'GET', url })).rejects.toThrow(
      'matches a read glob'
    );
    expect(fake.listeners()).toBe(0);
  });
});

describe('countAtNextDocument', () => {
  it('answers the count at the loaded document, the left page requests already in it', async () => {
    const fake = fakePage();
    let taken = 0;
    const atLoad = countAtNextDocument(fake.page, { count: () => taken });
    // The left page sends two before the navigation; the loaded page sends one after it
    taken += 2;
    fake.navigate();
    taken += 1;

    await expect(atLoad).resolves.toBe(2);
    expect(fake.listeners()).toBe(0);
  });

  it('does not count from a same-document pushState', async () => {
    const fake = fakePage();
    let taken = 0;
    const atLoad = countAtNextDocument(fake.page, { count: () => taken });
    fake.pushState();
    taken += 1;
    fake.navigate();

    await expect(atLoad).resolves.toBe(1);
  });
});
