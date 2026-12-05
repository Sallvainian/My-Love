/**
 * Stories 3.8 and 3.9: the badge every push carries and the kind it names. The fake database,
 * fixtures and `KIND_CASES` are `handlerTestKit.ts`'s.
 */

import { assertEquals, assertFalse } from 'jsr:@std/assert@1';

import type { ApnsClient } from './apns.ts';
import {
  handleSendPush,
  type PushRequestRow,
} from './handler.ts';

import {
  fakeDb,
  happyGrateful,
  INTERACTION_ID,
  KIND_CASES,
  MOOD_ID,
  NOTE_ID,
  poke,
  request,
  TWO_DEVICES,
} from './handlerTestKit.ts';

// ---- Story 3.8: the badge ----

Deno.test('every kind records the recipient\'s unread count as aps.badge, zero included', async () => {
  for (const unreadCount of [0, 1, 7]) {
    for (const { kind, body, rows } of KIND_CASES) {
      const claimed: PushRequestRow[] = [];
      await handleSendPush(request(body), {
        db: fakeDb({ ...rows, devices: TWO_DEVICES, claimed, unreadCount }),
        apns: null,
      });
      assertEquals(claimed.length, 2, kind);
      for (const row of claimed) assertEquals(row.payload.aps.badge, unreadCount, `${kind} ${unreadCount}`);
    }
  }
});

// ---- Story 3.9: the kind ----

// Story 16.5: `daily_both_answered` alone has a third top-level key, `streak` (with
// `aps['mutable-content']`); every other kind still has exactly `aps` and `kind`, reads no streak
// and carries neither of the two.
Deno.test('every kind records its own kind beside aps, and aps carries no kind; only both answered reads and carries a streak', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const claimed: PushRequestRow[] = [];
    const streakReads: string[] = [];
    await handleSendPush(request(body), {
      db: fakeDb({ ...rows, devices: TWO_DEVICES, claimed, streakReads }),
      apns: null,
    });
    assertEquals(claimed.length, 2, kind);
    const carriesStreak = kind === 'daily_both_answered';
    assertEquals(streakReads.length, carriesStreak ? 1 : 0, kind);
    for (const row of claimed) {
      assertEquals(row.payload.kind, kind);
      assertEquals(
        Object.keys(row.payload).sort(),
        carriesStreak ? ['aps', 'kind', 'streak'] : ['aps', 'kind'],
        kind
      );
      assertEquals('mutable-content' in row.payload.aps, carriesStreak, kind);
      assertFalse('kind' in row.payload.aps, kind);
    }
  }
});

Deno.test('a poke and a kiss are both the interaction kind', async () => {
  for (const type of ['poke', 'kiss']) {
    const claimed: PushRequestRow[] = [];
    await handleSendPush(request({ kind: 'interaction', id: INTERACTION_ID }), {
      db: fakeDb({ interaction: { ...poke, type }, devices: [TWO_DEVICES[0]], claimed }),
      apns: null,
    });
    assertEquals(claimed[0].payload.kind, 'interaction', type);
  }
});

Deno.test('the badge and the kind reach APNs in the payload it sends', async () => {
  const sent: unknown[] = [];
  const apns: ApnsClient = {
    send: (_token, _environment, payload) => {
      sent.push(payload);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), {
    db: fakeDb({ mood: happyGrateful, devices: [TWO_DEVICES[0]], unreadCount: 2 }),
    apns,
  });
  assertEquals((sent[0] as { aps: { badge: number } }).aps.badge, 2);
  assertEquals((sent[0] as { kind: string }).kind, 'mood');
});

Deno.test('the count is looked up for the recipient and never the sender', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const countLookups: string[] = [];
    await handleSendPush(request(body), {
      db: fakeDb({ ...rows, devices: TWO_DEVICES, countLookups }),
      apns: null,
    });
    assertEquals(countLookups, ['recipient'], kind);
  }
});

Deno.test('nobody to tell, or a switch that is off, reads no count', async () => {
  const countLookups: string[] = [];
  await handleSendPush(request({ kind: 'mood', id: MOOD_ID }), {
    db: fakeDb({ mood: happyGrateful, partnerId: null, devices: TWO_DEVICES, countLookups }),
    apns: null,
  });
  await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, countLookups, preferences: { love_notes: false } }),
    apns: null,
  });
  assertEquals(countLookups, []);
});

Deno.test('a failed count read answers 500 and claims nothing', async () => {
  const claimed: PushRequestRow[] = [];
  const response = await handleSendPush(request({ note_id: NOTE_ID }), {
    db: fakeDb({ devices: TWO_DEVICES, claimed, unreadCount: new Error('db down') }),
    apns: null,
  });
  assertEquals(response.status, 500);
  await response.body?.cancel();
  assertEquals(claimed.length, 0);
});
