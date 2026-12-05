import { assertEquals } from 'jsr:@std/assert@1';

import type { ApnsClient } from './apns.ts';
import { handleSendPush, secretsMatch, type PushRequestRow } from './handler.ts';

import {
  DAY_MS,
  fakeDb,
  FRESH,
  NOTE_ID,
  NOW,
  request,
  SECRET,
  STALE,
  textNote,
  TWO_DEVICES,
} from './handlerTestKit.ts';

Deno.test('unconfigured: every device gets a recorded request and nothing is sent', async () => {
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed }),
    apns: null,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.map((c) => [c.token, c.environment, c.delivery]), [
    ['tok-a', 'sandbox', 'recorded'],
    ['tok-b', 'production', 'recorded'],
  ]);
  assertEquals(claimed[0].payload, {
    kind: 'love_note',
    aps: { alert: { title: 'Casey', body: 'Thinking of you' }, 'thread-id': 'love-notes', sound: 'default', badge: 0 },
  });
});

Deno.test('a picture-only note records the picture body', async () => {
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({
      note: { ...textNote, content: ' ', image_url: 'x/pic.jpg' },
      devices: [TWO_DEVICES[0]],
      claimed,
    }),
    apns: null,
  });
  assertEquals(claimed[0].payload.aps.alert.body, 'Sent you a picture');
});

Deno.test('a repeated call for the same note records nothing new', async () => {
  const claimed: PushRequestRow[] = [];
  const deps = { db: fakeDb({ devices: TWO_DEVICES, claimed }), apns: null };
  await handleSendPush(request({ note_id: NOTE_ID }), deps);
  const second = await handleSendPush(request({ note_id: NOTE_ID }), deps);
  assertEquals(await second.json(), { sent: 0, recorded: 0, skipped: 2, failed: 0, gone: 0 });
  assertEquals(claimed.length, 2);
});

Deno.test('configured: each device is sent to with its own environment', async () => {
  const sends: [string, string][] = [];
  const apns: ApnsClient = {
    send: (token, environment) => {
      sends.push([token, environment]);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed }),
    apns,
  });
  assertEquals(await response.json(), { sent: 2, recorded: 0, skipped: 0, failed: 0, gone: 0 });
  assertEquals(sends, [
    ['tok-a', 'sandbox'],
    ['tok-b', 'production'],
  ]);
  assertEquals(claimed.map((c) => c.delivery), ['sent', 'sent']);
});

Deno.test('a refused send releases its claim so a retry can send it', async () => {
  const released: string[] = [];
  const apns: ApnsClient = {
    send: () => Promise.resolve({ ok: false, status: 400, reason: 'BadDeviceToken', timestamp: null }),
  };
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: [TWO_DEVICES[0]], claimed, released }),
    apns,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 1, gone: 0 });
  assertEquals(released, ['tok-a']);
  assertEquals(claimed.length, 0);
});

Deno.test('a recipient with no devices sends nothing', async () => {
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: [] }),
    apns: null,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
});

Deno.test('a missing, wrong or unset secret is refused before anything is read', async () => {
  for (const [headers, secret] of [
    [{}, SECRET],
    [{ 'x-push-secret': 'wrong' }, SECRET],
    [{ 'x-push-secret': SECRET }, null],
  ] as const) {
    const response = await handleSendPush(request({ note_id: NOTE_ID }, { ...headers }), {
      db: fakeDb({ devices: TWO_DEVICES, secret, failOn: 'getNote' }),
      apns: null,
    });
    assertEquals(response.status, 401);
    await response.body?.cancel();
  }
});

Deno.test('bad requests: method, body, id, unknown note, database failure', async () => {
  const deps = { db: fakeDb({}), apns: null };
  const get = await handleSendPush(new Request('http://x/', { method: 'GET' }), deps);
  assertEquals(get.status, 405);
  await get.body?.cancel();

  for (const [body, status] of [
    ['not json', 400],
    [{ note_id: 'nope' }, 400],
    [{}, 400],
  ] as const) {
    const response = await handleSendPush(request(body), deps);
    assertEquals(response.status, status);
    await response.body?.cancel();
  }

  const missing = await handleSendPush(request({ note_id: NOTE_ID }), { db: fakeDb({ note: null }), apns: null });
  assertEquals(missing.status, 404);
  await missing.body?.cancel();

  const down = await handleSendPush(request({ note_id: NOTE_ID }), { db: fakeDb({ failOn: 'getNote' }), apns: null });
  assertEquals(down.status, 500);
  await down.body?.cancel();
});

Deno.test('secretsMatch compares whole strings', () => {
  assertEquals(secretsMatch('abc', 'abc'), true);
  assertEquals(secretsMatch('abc', 'abd'), false);
  assertEquals(secretsMatch('abc', 'abcd'), false);
  assertEquals(secretsMatch('', 'abc'), false);
});

Deno.test('one device\'s APNs rejection fails only that device', async () => {
  const released: string[] = [];
  const apns: ApnsClient = {
    send: (token) =>
      token === 'tok-a'
        ? Promise.reject(new Error('network'))
        : Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null }),
  };
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed, released }),
    apns,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 1, recorded: 0, skipped: 0, failed: 1, gone: 0 });
  assertEquals(released, ['tok-a']);
  assertEquals(claimed.map((c) => c.token), ['tok-b']);
});

Deno.test('a failing release does not turn the answer into a 500', async () => {
  const apns: ApnsClient = {
    send: (token) =>
      Promise.resolve(
        token === 'tok-a'
          ? { ok: false, status: 400, reason: 'BadDeviceToken', timestamp: null }
          : { ok: true, status: 200, reason: null, timestamp: null }
      ),
  };
  const db = fakeDb({ devices: TWO_DEVICES });
  db.releaseRequest = () => Promise.reject(new Error('db down'));
  const response = await handleSendPush(request({ note_id: NOTE_ID }), { db, apns });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 1, recorded: 0, skipped: 0, failed: 1, gone: 0 });
});

Deno.test('a failing claim fails that device and keeps the others', async () => {
  const db = fakeDb({ devices: TWO_DEVICES });
  const claim = db.claimRequest;
  db.claimRequest = (row) =>
    row.token === 'tok-a' ? Promise.reject(new Error('db down')) : claim(row);
  const response = await handleSendPush(request({ note_id: NOTE_ID }), { db, apns: null });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 0, recorded: 1, skipped: 0, failed: 1, gone: 0 });
});

Deno.test('a declared body over the limit is refused with 413', async () => {
  const response = await handleSendPush(
    request({ note_id: NOTE_ID }, { 'x-push-secret': SECRET, 'content-length': '2000' }),
    { db: fakeDb({ devices: TWO_DEVICES }), apns: null }
  );
  assertEquals(response.status, 413);
  await response.body?.cancel();
});

Deno.test('a 410 deletes that registration, sends the others and counts it gone', async () => {
  const released: string[] = [];
  const deletedGone: [string, number][] = [];
  const apns: ApnsClient = {
    send: (token) =>
      Promise.resolve(
        token === 'tok-a'
          ? { ok: false, status: 410, reason: 'Unregistered', timestamp: 1700000000000 }
          : { ok: true, status: 200, reason: null, timestamp: null }
      ),
  };
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed, released, deletedGone }),
    apns,
    now: () => NOW,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 1, recorded: 0, skipped: 0, failed: 0, gone: 1 });
  // Deleted only if not registered again after APNs's timestamp.
  assertEquals(deletedGone, [['tok-a', 1700000000000]]);
  assertEquals(released, ['tok-a']);
  assertEquals(claimed.map((c) => c.token), ['tok-b']);
});

Deno.test('a 410 with no timestamp keeps a registration made after the send started', async () => {
  const deletedGone: [string, number][] = [];
  const apns: ApnsClient = {
    send: () => Promise.resolve({ ok: false, status: 410, reason: 'Unregistered', timestamp: null }),
  };
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: [TWO_DEVICES[0]], deletedGone }),
    apns,
    now: () => NOW,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 1 });
  assertEquals(deletedGone, [['tok-a', 1800000000000]]);
});

Deno.test('a 400 BadDeviceToken deletes no registration', async () => {
  const deletedGone: [string, number][] = [];
  const released: string[] = [];
  const apns: ApnsClient = {
    send: () => Promise.resolve({ ok: false, status: 400, reason: 'BadDeviceToken', timestamp: null }),
  };
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, deletedGone, released }),
    apns,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 2, gone: 0 });
  assertEquals(deletedGone, []);
  assertEquals(released.sort(), ['tok-a', 'tok-b']);
});

Deno.test('a failed delete of a gone registration is counted failed', async () => {
  const errors: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => void errors.push(args);
  try {
    const apns: ApnsClient = {
      send: (token) =>
        Promise.resolve(
          token === 'tok-a'
            ? { ok: false, status: 410, reason: 'Unregistered', timestamp: 1700000000000 }
            : { ok: true, status: 200, reason: null, timestamp: null }
        ),
    };
    const db = fakeDb({ devices: TWO_DEVICES });
    db.deleteGoneDevice = () => Promise.reject(new Error('db down'));
    const response = await handleSendPush(request({ note_id: NOTE_ID }), { db, apns });
    assertEquals(response.status, 200);
    assertEquals(await response.json(), { sent: 1, recorded: 0, skipped: 0, failed: 1, gone: 0 });
    assertEquals(errors.length, 1);
  } finally {
    console.error = original;
  }
});

Deno.test('a failing release on a 410 still deletes the registration (counted failed)', async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const deletedGone: [string, number][] = [];
    const apns: ApnsClient = {
      send: () => Promise.resolve({ ok: false, status: 410, reason: 'Unregistered', timestamp: 1700000000000 }),
    };
    const db = fakeDb({ devices: [TWO_DEVICES[0]], deletedGone });
    db.releaseRequest = () => Promise.reject(new Error('db down'));
    const response = await handleSendPush(request({ note_id: NOTE_ID }), { db, apns });
    assertEquals(response.status, 200);
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 1, gone: 0 });
    assertEquals(deletedGone, [['tok-a', 1700000000000]]);
  } finally {
    console.error = original;
  }
});

Deno.test('a stale registration is neither claimed nor sent, is deleted at now minus 30 days and counts gone', async () => {
  const sends: string[] = [];
  const apns: ApnsClient = {
    send: (token) => {
      sends.push(token);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  const claimed: PushRequestRow[] = [];
  const deletedGone: [string, number][] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({
      devices: [
        { token: 'tok-old', environment: 'sandbox', updated_at: STALE },
        { token: 'tok-new', environment: 'sandbox', updated_at: FRESH },
      ],
      claimed,
      deletedGone,
    }),
    apns,
    now: () => NOW,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 1, recorded: 0, skipped: 0, failed: 0, gone: 1 });
  assertEquals(sends, ['tok-new']);
  assertEquals(claimed.map((c) => c.token), ['tok-new']);
  assertEquals(deletedGone, [['tok-old', NOW - 30 * DAY_MS]]);
});

Deno.test('a stale registration is pruned when nothing is sent too (recorded path)', async () => {
  const claimed: PushRequestRow[] = [];
  const deletedGone: [string, number][] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({
      devices: [
        { token: 'tok-old', environment: 'sandbox', updated_at: STALE },
        { token: 'tok-new', environment: 'sandbox', updated_at: FRESH },
      ],
      claimed,
      deletedGone,
    }),
    apns: null,
    now: () => NOW,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 1, skipped: 0, failed: 0, gone: 1 });
  assertEquals(claimed.map((c) => c.token), ['tok-new']);
  assertEquals(deletedGone, [['tok-old', NOW - 30 * DAY_MS]]);
});

Deno.test('a registration just inside 30 days is still sent to', async () => {
  const claimed: PushRequestRow[] = [];
  const deletedGone: [string, number][] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({
      devices: [
        { token: 'tok-edge', environment: 'sandbox', updated_at: new Date(NOW - 30 * DAY_MS + 1000).toISOString() },
      ],
      claimed,
      deletedGone,
    }),
    apns: null,
    now: () => NOW,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 1, skipped: 0, failed: 0, gone: 0 });
  assertEquals(deletedGone, []);
});

Deno.test('a failed delete of a stale registration is counted failed and spares the others', async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const claimed: PushRequestRow[] = [];
    const db = fakeDb({
      devices: [
        { token: 'tok-old', environment: 'sandbox', updated_at: STALE },
        { token: 'tok-new', environment: 'sandbox', updated_at: FRESH },
      ],
      claimed,
    });
    db.deleteGoneDevice = () => Promise.reject(new Error('db down'));
    const response = await handleSendPush(request({ note_id: NOTE_ID }), { db, apns: null, now: () => NOW });
    assertEquals(response.status, 200);
    assertEquals(await response.json(), { sent: 0, recorded: 1, skipped: 0, failed: 1, gone: 0 });
    assertEquals(claimed.map((c) => c.token), ['tok-new']);
  } finally {
    console.error = original;
  }
});
