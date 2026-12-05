/**
 * What each kind other than a love note pushes (stories 3.4, 5.4 and 3.6): who receives it, its
 * text and what it claims. The fake database and fixtures are `handlerTestKit.ts`'s.
 */

import { assertEquals } from 'jsr:@std/assert@1';

import type { ApnsClient } from './apns.ts';
import {
  handleSendPush,
  type PartnerRequestRow,
  type PushRequestRow,
} from './handler.ts';

import {
  acceptedRequest,
  anniversary,
  ANNIVERSARY_ID,
  event,
  EVENT_ID,
  fakeDb,
  happyGrateful,
  INTERACTION_ID,
  MOOD_ID,
  NOTE_ID,
  OLD_DATE_CHANGE_ID,
  PARTNER_REQUEST_ID,
  pendingRequest,
  photo,
  PHOTO_ID,
  poke,
  request,
  TWO_DEVICES,
} from './handlerTestKit.ts';

// ---- Story 3.4: moods, photos, pokes and kisses ----

const PARTNER_THREAD = 'partner-activity';

Deno.test('a mood records one request per partner device with the mood labels', async () => {
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), {
    db: fakeDb({ mood: happyGrateful, devices: TWO_DEVICES, claimed }),
    apns: null,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.map((c) => [c.kind, c.source_id, c.token]), [
    ['mood', MOOD_ID, 'tok-a'],
    ['mood', MOOD_ID, 'tok-b'],
  ]);
  assertEquals(claimed[0].payload, {
    kind: 'mood',
    aps: { alert: { title: 'Casey', body: 'Logged a mood: Happy, Grateful' }, 'thread-id': PARTNER_THREAD, badge: 0 },
  });
});

Deno.test('a photo, a poke and a kiss record their R7 text', async () => {
  // A photo asks for the default sound; a poke and a kiss stay soundless.
  const cases: [Record<string, unknown>, Parameters<typeof fakeDb>[0], string, { sound?: string }][] = [
    [{ kind: 'photo', id: PHOTO_ID }, { photo }, 'Added a photo', { sound: 'default' }],
    [{ kind: 'interaction', id: INTERACTION_ID }, { interaction: poke }, 'Poked you', {}],
    [{ kind: 'interaction', id: INTERACTION_ID }, { interaction: { ...poke, type: 'kiss' } }, 'Sent you a kiss', {}],
  ];
  for (const [body, options, text, sound] of cases) {
    const claimed: PushRequestRow[] = [];
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...options, devices: [TWO_DEVICES[0]], claimed }),
      apns: null,
    });
    assertEquals(await response.json(), { sent: 0, recorded: 1, skipped: 0, failed: 0, gone: 0 });
    assertEquals(claimed[0].payload, {
      kind: body.kind as string,
      aps: { alert: { title: 'Casey', body: text }, 'thread-id': PARTNER_THREAD, ...sound, badge: 0 },
    });
  }
});

Deno.test('a replayed {kind, id} skips every device and records nothing new', async () => {
  const claimed: PushRequestRow[] = [];
  const deps = { db: fakeDb({ mood: happyGrateful, devices: TWO_DEVICES, claimed }), apns: null };
  await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), deps);
  const second = await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), deps);
  assertEquals(await second.json(), { sent: 0, recorded: 0, skipped: 2, failed: 0, gone: 0 });
  assertEquals(claimed.length, 2);
});

Deno.test('the same id under two kinds is two different claims', async () => {
  const claimed: PushRequestRow[] = [];
  const deps = {
    db: fakeDb({ mood: happyGrateful, photo: { ...photo, id: MOOD_ID }, devices: [TWO_DEVICES[0]], claimed }),
    apns: null,
  };
  await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), deps);
  const second = await handleSendPush(request({ kind: 'photo', id: MOOD_ID }), deps);
  assertEquals(await second.json(), { sent: 0, recorded: 1, skipped: 0, failed: 0, gone: 0 });
});

Deno.test('an unlinked owner of a mood or photo answers zero counts and claims nothing', async () => {
  for (const [body, options] of [
    [{ kind: 'mood', id: MOOD_ID }, { mood: happyGrateful }],
    [{ kind: 'photo', id: PHOTO_ID }, { photo }],
  ] as const) {
    const claimed: PushRequestRow[] = [];
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...options, partnerId: null, devices: TWO_DEVICES, claimed }),
      apns: null,
    });
    assertEquals(response.status, 200);
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
    assertEquals(claimed.length, 0);
  }
});

Deno.test('a recipient equal to the sender claims nothing', async () => {
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), {
    db: fakeDb({ mood: happyGrateful, partnerId: 'sender', devices: TWO_DEVICES, claimed }),
    apns: null,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.length, 0);
});

Deno.test('an interaction type that is not a push claims nothing', async () => {
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ kind: 'interaction', id: INTERACTION_ID }), {
    db: fakeDb({ interaction: { ...poke, type: 'fart' }, devices: TWO_DEVICES, claimed }),
    apns: null,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.length, 0);
});

Deno.test('a mood goes to the owner\'s partner, an interaction to its to_user_id', async () => {
  const lookups: string[] = [];
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), {
    db: fakeDb({ mood: happyGrateful, devices: [TWO_DEVICES[0]], claimed, partnerLookups: lookups }),
    apns: null,
  });
  assertEquals(lookups, ['sender']);

  lookups.length = 0;
  await handleSendPush(request({ kind: 'interaction', id: INTERACTION_ID }), {
    db: fakeDb({ interaction: poke, devices: [TWO_DEVICES[0]], claimed, partnerLookups: lookups }),
    apns: null,
  });
  assertEquals(lookups, []);
});

Deno.test('a failed APNs send for a mood releases its claim by kind', async () => {
  const released: string[] = [];
  const kinds: string[] = [];
  const db = fakeDb({ mood: happyGrateful, devices: [TWO_DEVICES[0]], released });
  const release = db.releaseRequest;
  db.releaseRequest = (kind, sourceId, token) => {
    kinds.push(`${kind}:${sourceId}`);
    return release(kind, sourceId, token);
  };
  const apns: ApnsClient = {
    send: () => Promise.resolve({ ok: false, status: 500, reason: 'InternalServerError', timestamp: null }),
  };
  const response = await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), { db, apns });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 1, gone: 0 });
  assertEquals(kinds, [`mood:${MOOD_ID}`]);
});

Deno.test('an unknown kind or a non-uuid id is a 400', async () => {
  const deps = { db: fakeDb({ mood: happyGrateful }), apns: null };
  for (const body of [
    { kind: 'dance', id: MOOD_ID },
    { kind: 'love_note', id: NOTE_ID },
    { kind: 'mood', id: 'nope' },
    { kind: 'mood' },
    { kind: 7, id: MOOD_ID },
    [],
    'null',
  ]) {
    const response = await handleSendPush(request(body), deps);
    assertEquals(response.status, 400, JSON.stringify(body));
    await response.body?.cancel();
  }
});

Deno.test('a valid kind with a missing row is a 404', async () => {
  for (const kind of ['mood', 'photo', 'interaction', 'partner_request', 'partner_accept', 'event', 'anniversary']) {
    const response = await handleSendPush(request({ kind, id: MOOD_ID }), { db: fakeDb({}), apns: null });
    assertEquals(response.status, 404, kind);
    await response.body?.cancel();
  }
});

Deno.test('the love-note body still works beside the new kinds', async () => {
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: [TWO_DEVICES[0]], claimed }),
    apns: null,
  });
  assertEquals(claimed.map((c) => [c.kind, c.source_id]), [['love_note', NOTE_ID]]);
});

// ---- Story 5.4: date changes no longer push; 2026-11-05: an added date does ----

Deno.test('an added event and an added anniversary record their text on the owner\'s partner\'s devices', async () => {
  const cases: [Record<string, unknown>, Parameters<typeof fakeDb>[0], string][] = [
    [{ kind: 'event', id: EVENT_ID }, { event }, 'Added an event: Paris trip'],
    [{ kind: 'anniversary', id: ANNIVERSARY_ID }, { anniversary }, 'Added an anniversary: First date'],
  ];
  for (const [body, options, text] of cases) {
    const claimed: PushRequestRow[] = [];
    const partnerLookups: string[] = [];
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...options, devices: TWO_DEVICES, claimed, partnerLookups }),
      apns: null,
    });
    assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 });
    assertEquals(partnerLookups, ['sender']);
    assertEquals(claimed.map((c) => [c.kind, c.source_id, c.token]), [
      [body.kind, body.id, 'tok-a'],
      [body.kind, body.id, 'tok-b'],
    ]);
    assertEquals(claimed[0].payload, {
      kind: body.kind as string,
      aps: {
        alert: { title: 'Casey', body: text },
        'thread-id': PARTNER_THREAD,
        sound: 'default',
        badge: 0,
      },
    });
  }
});

Deno.test('an added date by an unlinked owner claims nothing', async () => {
  for (const [body, options] of [
    [{ kind: 'event', id: EVENT_ID }, { event }],
    [{ kind: 'anniversary', id: ANNIVERSARY_ID }, { anniversary }],
  ] as const) {
    const claimed: PushRequestRow[] = [];
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...options, partnerId: null, devices: TWO_DEVICES, claimed }),
      apns: null,
    });
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
    assertEquals(claimed.length, 0);
  }
});

Deno.test('a date post from an older trigger is a 400 and claims nothing', async () => {
  const claimed: PushRequestRow[] = [];
  const listed: string[] = [];
  const response = await handleSendPush(request({ kind: 'date', id: OLD_DATE_CHANGE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed, listed }),
    apns: null,
  });
  assertEquals(response.status, 400);
  assertEquals(await response.json(), {
    error:
      'kind must be mood, photo, interaction, partner_request, partner_accept, event, anniversary, ' +
      'daily_nudge, daily_reminder or daily_both_answered',
  });
  assertEquals(claimed.length, 0);
  assertEquals(listed, []);
});

// ---- Story 3.6: partner requests ----

Deno.test('a partner request records the asker\'s name and R7 body on the asked person\'s devices', async () => {
  const claimed: PushRequestRow[] = [];
  const listed: string[] = [];
  const lookups: string[] = [];
  const response = await handleSendPush(request({ kind: 'partner_request', id: PARTNER_REQUEST_ID }), {
    db: fakeDb({
      partnerRequest: pendingRequest,
      devices: TWO_DEVICES,
      claimed,
      listed,
      partnerLookups: lookups,
    }),
    apns: null,
  });
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.map((c) => [c.kind, c.source_id, c.token]), [
    ['partner_request', PARTNER_REQUEST_ID, 'tok-a'],
    ['partner_request', PARTNER_REQUEST_ID, 'tok-b'],
  ]);
  assertEquals(claimed[0].payload, {
    kind: 'partner_request',
    aps: { alert: { title: 'Casey', body: 'Sent you a partner request' }, 'thread-id': PARTNER_THREAD, sound: 'default', badge: 0 },
  });
  // The asker is not a partner yet: no partner lookup, and only the asked person's devices.
  assertEquals(lookups, []);
  assertEquals(listed, ['recipient']);
});

Deno.test('a partner request from someone with no name is titled Someone', async () => {
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request({ kind: 'partner_request', id: PARTNER_REQUEST_ID }), {
    db: fakeDb({ partnerRequest: pendingRequest, displayName: null, devices: [TWO_DEVICES[0]], claimed }),
    apns: null,
  });
  assertEquals(claimed[0].payload.aps.alert.title, 'Someone');
});

Deno.test('a partner request pushes whatever its status, and carries the default sound but no image', async () => {
  for (const status of ['pending', 'accepted', 'declined']) {
    const claimed: PushRequestRow[] = [];
    await handleSendPush(request({ kind: 'partner_request', id: PARTNER_REQUEST_ID }), {
      db: fakeDb({ partnerRequest: { ...pendingRequest, status }, devices: [TWO_DEVICES[0]], claimed }),
      apns: null,
    });
    assertEquals(claimed.length, 1, status);
    const { payload } = claimed[0];
    assertEquals(Object.keys(payload).sort(), ['aps', 'kind']);
    assertEquals(Object.keys(payload.aps).sort(), ['alert', 'badge', 'sound', 'thread-id']);
  }
});

Deno.test('an acceptance records the accepter\'s name and R7 body on the asker\'s devices', async () => {
  const claimed: PushRequestRow[] = [];
  const listed: string[] = [];
  const lookups: string[] = [];
  const response = await handleSendPush(request({ kind: 'partner_accept', id: PARTNER_REQUEST_ID }), {
    db: fakeDb({
      partnerRequest: acceptedRequest,
      devices: TWO_DEVICES,
      claimed,
      listed,
      partnerLookups: lookups,
    }),
    apns: null,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.map((c) => [c.kind, c.source_id, c.token]), [
    ['partner_accept', PARTNER_REQUEST_ID, 'tok-a'],
    ['partner_accept', PARTNER_REQUEST_ID, 'tok-b'],
  ]);
  assertEquals(claimed[0].payload, {
    kind: 'partner_accept',
    aps: { alert: { title: 'Casey', body: 'Accepted your partner request' }, 'thread-id': PARTNER_THREAD, sound: 'default', badge: 0 },
  });
  assertEquals(lookups, []);
  assertEquals(listed, ['recipient']);
});

Deno.test('an acceptance from someone with no name is titled Your partner', async () => {
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request({ kind: 'partner_accept', id: PARTNER_REQUEST_ID }), {
    db: fakeDb({ partnerRequest: acceptedRequest, displayName: '  ', devices: [TWO_DEVICES[0]], claimed }),
    apns: null,
  });
  assertEquals(claimed[0].payload.aps.alert.title, 'Your partner');
});

Deno.test('a forged or replayed acceptance for a request that is not accepted claims nothing', async () => {
  for (const status of ['pending', 'declined']) {
    const claimed: PushRequestRow[] = [];
    const listed: string[] = [];
    const response = await handleSendPush(request({ kind: 'partner_accept', id: PARTNER_REQUEST_ID }), {
      db: fakeDb({ partnerRequest: { ...acceptedRequest, status }, devices: TWO_DEVICES, claimed, listed }),
      apns: null,
    });
    assertEquals(response.status, 200, status);
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
    assertEquals(claimed.length, 0);
    assertEquals(listed, []);
  }
});

Deno.test('a partner request or acceptance addressed to its own sender claims nothing', async () => {
  for (const [kind, partnerRequest] of [
    ['partner_request', { ...pendingRequest, to_user_id: 'sender' }],
    ['partner_accept', { ...acceptedRequest, from_user_id: 'sender' }],
  ] as const) {
    const claimed: PushRequestRow[] = [];
    const response = await handleSendPush(request({ kind, id: PARTNER_REQUEST_ID }), {
      db: fakeDb({ partnerRequest, devices: TWO_DEVICES, claimed }),
      apns: null,
    });
    assertEquals(response.status, 200);
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
    assertEquals(claimed.length, 0);
  }
});

Deno.test('a replayed partner request or acceptance is skipped for every device', async () => {
  for (const [kind, partnerRequest] of [
    ['partner_request', pendingRequest],
    ['partner_accept', acceptedRequest],
  ] as const) {
    const claimed: PushRequestRow[] = [];
    const deps = { db: fakeDb({ partnerRequest, devices: TWO_DEVICES, claimed }), apns: null };
    await handleSendPush(request({ kind, id: PARTNER_REQUEST_ID }), deps);
    const second = await handleSendPush(request({ kind, id: PARTNER_REQUEST_ID }), deps);
    assertEquals(await second.json(), { sent: 0, recorded: 0, skipped: 2, failed: 0, gone: 0 });
    assertEquals(claimed.length, 2);
  }
});

Deno.test('a request and its acceptance are two claims on the same request id and token', async () => {
  const claimed: PushRequestRow[] = [];
  const db = (partnerRequest: PartnerRequestRow) =>
    fakeDb({ partnerRequest, devices: [TWO_DEVICES[0]], claimed });
  // `claimed` is shared, so a collision across kinds would show as a skip.
  const first = await handleSendPush(request({ kind: 'partner_request', id: PARTNER_REQUEST_ID }), {
    db: db(pendingRequest),
    apns: null,
  });
  const second = await handleSendPush(request({ kind: 'partner_accept', id: PARTNER_REQUEST_ID }), {
    db: db(acceptedRequest),
    apns: null,
  });
  assertEquals(await first.json(), { sent: 0, recorded: 1, skipped: 0, failed: 0, gone: 0 });
  assertEquals(await second.json(), { sent: 0, recorded: 1, skipped: 0, failed: 0, gone: 0 });
  assertEquals(claimed.map((c) => c.kind), ['partner_request', 'partner_accept']);
});

Deno.test('a failed APNs send for a partner request releases its claim by kind', async () => {
  for (const [kind, partnerRequest] of [
    ['partner_request', pendingRequest],
    ['partner_accept', acceptedRequest],
  ] as const) {
    const kinds: string[] = [];
    const db = fakeDb({ partnerRequest, devices: [TWO_DEVICES[0]] });
    const release = db.releaseRequest;
    db.releaseRequest = (releasedKind, sourceId, token) => {
      kinds.push(`${releasedKind}:${sourceId}`);
      return release(releasedKind, sourceId, token);
    };
    const apns: ApnsClient = {
      send: () => Promise.resolve({ ok: false, status: 500, reason: 'InternalServerError', timestamp: null }),
    };
    const response = await handleSendPush(request({ kind, id: PARTNER_REQUEST_ID }), { db, apns });
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 1, gone: 0 });
    assertEquals(kinds, [`${kind}:${PARTNER_REQUEST_ID}`]);
  }
});

Deno.test('a partner request kind with a non-uuid id is a 400', async () => {
  for (const kind of ['partner_request', 'partner_accept']) {
    const response = await handleSendPush(request({ kind, id: 'nope' }), {
      db: fakeDb({ partnerRequest: pendingRequest }),
      apns: null,
    });
    assertEquals(response.status, 400, kind);
    await response.body?.cancel();
  }
});
