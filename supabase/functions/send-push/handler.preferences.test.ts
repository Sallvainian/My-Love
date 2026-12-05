/**
 * Story 3.7: the receiver's push switches, one per kind or pair of kinds. The fake database,
 * fixtures and `KIND_CASES` are `handlerTestKit.ts`'s.
 */

import { assertEquals } from 'jsr:@std/assert@1';

import type { ApnsClient } from './apns.ts';
import {
  handleSendPush,
  PREFERENCE_FOR_KIND,
  type PushPreference,
  type PushRequestRow,
} from './handler.ts';

import {
  fakeDb,
  happyGrateful,
  KIND_CASES,
  MOOD_ID,
  NOTE_ID,
  request,
  TWO_DEVICES,
} from './handlerTestKit.ts';

// ---- Story 3.7: the receiver's push switches ----

const ALL_PREFERENCES: PushPreference[] = [
  'love_notes',
  'moods',
  'photos',
  'pokes_and_kisses',
  'partner_requests',
  'dates',
  'daily_nudge',
  'daily_reminder',
  'daily_both_answered',
];

Deno.test('every kind answers to one switch; both partner kinds share one, as do both date kinds, and each of the three daily kinds has its own', () => {
  assertEquals(
    KIND_CASES.map((c) => [c.kind, PREFERENCE_FOR_KIND[c.kind]]),
    [
      ['love_note', 'love_notes'],
      ['mood', 'moods'],
      ['photo', 'photos'],
      ['interaction', 'pokes_and_kisses'],
      ['partner_request', 'partner_requests'],
      ['partner_accept', 'partner_requests'],
      ['event', 'dates'],
      ['anniversary', 'dates'],
      ['daily_nudge', 'daily_nudge'],
      ['daily_reminder', 'daily_reminder'],
      ['daily_both_answered', 'daily_both_answered'],
    ]
  );
  assertEquals(
    [...new Set(Object.values(PREFERENCE_FOR_KIND))].sort(),
    [...ALL_PREFERENCES].sort()
  );
});

Deno.test('a kind with its switch off answers zeros, claims nothing and lists no device', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const claimed: PushRequestRow[] = [];
    const listed: string[] = [];
    const preference = PREFERENCE_FOR_KIND[kind];
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...rows, devices: TWO_DEVICES, claimed, listed, preferences: { [preference]: false } }),
      apns: null,
    });
    assertEquals(response.status, 200, kind);
    assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 }, kind);
    assertEquals(claimed.length, 0, kind);
    assertEquals(listed, [], kind);
  }
});

Deno.test('a switch that is off sends nothing to APNs either', async () => {
  const sends: string[] = [];
  const apns: ApnsClient = {
    send: (token) => {
      sends.push(token);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, preferences: { love_notes: false } }),
    apns,
  });
  assertEquals(await response.json(), { sent: 0, recorded: 0, skipped: 0, failed: 0, gone: 0 });
  assertEquals(sends, []);
});

Deno.test('another switch being off does not stop the kind', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const claimed: PushRequestRow[] = [];
    const others = Object.fromEntries(
      ALL_PREFERENCES.filter((p) => p !== PREFERENCE_FOR_KIND[kind]).map((p) => [p, false])
    );
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...rows, devices: TWO_DEVICES, claimed, preferences: others }),
      apns: null,
    });
    assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 }, kind);
    assertEquals(claimed.length, 2, kind);
  }
});

Deno.test('with no preferences row every kind is on', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const response = await handleSendPush(request(body), {
      db: fakeDb({ ...rows, devices: TWO_DEVICES }),
      apns: null,
    });
    assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 }, kind);
  }
});

Deno.test('a switch switched back on records again', async () => {
  const claimed: PushRequestRow[] = [];
  const preferences = { love_notes: false };
  const deps = { db: fakeDb({ devices: TWO_DEVICES, claimed, preferences }), apns: null };
  await handleSendPush(request({ note_id: NOTE_ID }), deps);
  assertEquals(claimed.length, 0);
  preferences.love_notes = true;
  const response = await handleSendPush(request({ note_id: NOTE_ID }), deps);
  assertEquals(await response.json(), { sent: 0, recorded: 2, skipped: 0, failed: 0, gone: 0 });
});

Deno.test('the switch is looked up for the recipient and never the sender', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const preferenceLookups: [string, PushPreference][] = [];
    await handleSendPush(request(body), {
      db: fakeDb({ ...rows, devices: TWO_DEVICES, preferenceLookups }),
      apns: null,
    });
    assertEquals(preferenceLookups, [['recipient', PREFERENCE_FOR_KIND[kind]]], kind);
  }
});

Deno.test('nobody to tell reads no switch', async () => {
  const preferenceLookups: [string, PushPreference][] = [];
  await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), {
    db: fakeDb({ mood: happyGrateful, partnerId: null, devices: TWO_DEVICES, preferenceLookups }),
    apns: null,
  });
  assertEquals(preferenceLookups, []);
});

Deno.test('a failed switch read answers 500 and claims nothing', async () => {
  const claimed: PushRequestRow[] = [];
  const listed: string[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed, listed, failOn: 'isPushEnabled' }),
    apns: null,
  });
  assertEquals(response.status, 500);
  await response.body?.cancel();
  assertEquals(claimed.length, 0);
  assertEquals(listed, []);
});
