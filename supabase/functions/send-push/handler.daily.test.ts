/**
 * Stories 8.3 and 11.2: the three daily kinds (nudge, reminder, both answered), including the exact
 * both-answered payload. The fake database, fixtures and `KIND_CASES` are `handlerTestKit.ts`'s.
 */

import { assertEquals, assertFalse } from 'jsr:@std/assert@1';

import type { ApnsClient } from './apns.ts';
import {
  handleSendPush,
  type DailyNudgeRow,
  type DailyReminderRow,
  PREFERENCE_FOR_KIND,
  type PushPreference,
  type PushRequestRow,
} from './handler.ts';

import {
  BOTH_POST,
  DAILY_NUDGE_ID,
  DAILY_PICK_ID,
  DAILY_REMINDER_ID,
  dailyNudge,
  EVENING_POST,
  eveningPartner,
  eveningSelf,
  fakeDb,
  firstPick,
  KIND_CASES,
  KIT_STREAK,
  morningReminder,
  NOW,
  NUDGE_POST,
  postDaily,
  request,
  secondPick,
  TWO_DEVICES,
  ZEROS,
} from './handlerTestKit.ts';

// ---- Stories 8.3 and 11.2: the three daily kinds ----

/** The two kinds story 11.2 removed: the triggers that posted them are gone. */
const REMOVED_POSTS = [
  { kind: 'daily_question', id: DAILY_REMINDER_ID },
  { kind: 'daily_partner_picked', id: DAILY_PICK_ID },
];

// Story 16.5: the both-answered push now also carries the couple's streak as data (`streak`,
// with `aps['mutable-content']`), so the exact payload below includes both, and the old "no
// `getCoupleStreak` call" became "exactly one, for the recipient"; no date is read, as before.
Deno.test('both answered tells the first picker, titled the same for everyone, with the default sound and no choice, and carries the streak the recipient would read', async () => {
  const listed: string[] = [];
  const legacyReads: string[] = [];
  const streakReads: string[] = [];
  const { status, answer, claimed } = await postDaily(BOTH_POST, {
    dailyPick: secondPick,
    listed,
    legacyReads,
    streakReads,
    // users.partner_id is not consulted for a pick: the pair decides.
    partnerId: 'someone-else',
  });
  assertEquals(status, 200);
  assertEquals(answer, { ...ZEROS, recorded: 1 });
  assertEquals(listed, ['recipient']);
  assertEquals(legacyReads, []);
  // The day's pair in `couple_days` order, the recipient as the viewer, at the handler's clock.
  assertEquals(streakReads, [`getCoupleStreak recipient sender recipient ${new Date(NOW).toISOString()}`]);
  assertEquals(claimed[0].kind, 'daily_both_answered');
  assertEquals(claimed[0].source_id, DAILY_PICK_ID);
  assertEquals(claimed[0].payload, {
    kind: 'daily_both_answered',
    streak: { user_id: 'recipient', partner_id: 'sender', answer: { status: 'ok', streak: KIT_STREAK } },
    aps: {
      alert: { title: "You both answered today's question", body: 'Click to see what your partner answered!' },
      'thread-id': 'partner-activity',
      sound: 'default',
      badge: 0,
      'mutable-content': 1,
    },
  });
  assertFalse(JSON.stringify(claimed[0].payload).includes('choice'));
});

Deno.test('a second pick made by the first seat goes to the second', async () => {
  const listed: string[] = [];
  await postDaily(BOTH_POST, { dailyPick: { ...secondPick, user_id: 'recipient' }, listed });
  assertEquals(listed, ['sender']);
});

// Story 16.5: the streak rides along as data, so "the same whatever the streak" is checked on
// everything but `streak` (the alert, thread, sound, badge, mutable-content and kind: all the
// person sees and hears), and each payload's `streak` is the one read, untouched. The forbidden
// wording is looked for in `aps`, because `streak` legitimately holds the counts.
Deno.test('both answered reads the same for a run of 0, 1 or 5, on a day that is not the recipient\'s date, and whoever the partner is', async () => {
  const reads: unknown[] = [];
  const apsTexts: string[] = [];
  for (const streak of [
    { ...KIT_STREAK, held: 0, run: 0 },
    { ...KIT_STREAK, held: 9, run: 1 },
    { ...KIT_STREAK, held: 9, run: 5 },
  ]) {
    for (const localDate of ['2027-01-15', '2027-01-16']) {
      for (const displayName of ['Casey', null, 'Jordan']) {
        const legacyReads: string[] = [];
        const streakReads: string[] = [];
        const { answer, claimed } = await postDaily(BOTH_POST, {
          dailyPick: secondPick,
          streak,
          localDate,
          displayName,
          legacyReads,
          streakReads,
        });
        assertEquals(answer, { ...ZEROS, recorded: 1 });
        assertEquals(legacyReads, []);
        assertEquals(streakReads.length, 1);
        const { streak: pushed, ...seen } = claimed[0].payload;
        assertEquals(pushed, { user_id: 'recipient', partner_id: 'sender', answer: { status: 'ok', streak } });
        reads.push(seen);
        apsTexts.push(JSON.stringify(claimed[0].payload.aps));
      }
    }
  }
  assertEquals(reads.length, 18);
  assertEquals(new Set(reads.map((payload) => JSON.stringify(payload))).size, 1);
  assertEquals(reads[0], {
    kind: 'daily_both_answered',
    aps: {
      alert: { title: "You both answered today's question", body: 'Click to see what your partner answered!' },
      'thread-id': 'partner-activity',
      sound: 'default',
      badge: 0,
      'mutable-content': 1,
    },
  });
  const text = `${JSON.stringify(reads[0])}${apsTexts.join('')}`;
  for (const forbidden of ['day in a row', 'days in a row', 'Casey', 'Jordan', 'Your partner', 'That day counts.', 'See ']) {
    assertFalse(text.includes(forbidden), forbidden);
  }
});

Deno.test('a pick by someone outside the day\'s pair tells nobody', async () => {
  const { answer, claimed } = await postDaily(BOTH_POST, { dailyPick: { ...secondPick, user_id: 'stranger' } });
  assertEquals(answer, ZEROS);
  assertEquals(claimed.length, 0);
});

Deno.test('a first pick pushes nobody, even posted as both answered, and claims nothing', async () => {
  const listed: string[] = [];
  const preferenceLookups: [string, PushPreference][] = [];
  const dayLookups: string[] = [];
  const { status, answer, claimed } = await postDaily(BOTH_POST, {
    dailyPick: firstPick,
    listed,
    preferenceLookups,
    dayLookups,
  });
  assertEquals(status, 200);
  assertEquals(answer, ZEROS);
  assertEquals(claimed.length, 0);
  assertEquals(listed, []);
  assertEquals(preferenceLookups, []);
  assertEquals(dayLookups, []);
});

Deno.test('a mis-posted first pick claims nothing, so the second pick posted later still records', async () => {
  const claimed: PushRequestRow[] = [];
  const base = { devices: TWO_DEVICES, claimed };
  assertEquals(
    await (await handleSendPush(request(BOTH_POST), { db: fakeDb({ ...base, dailyPick: firstPick }), apns: null, now: () => NOW })).json(),
    ZEROS
  );
  assertEquals(claimed.length, 0);
  assertEquals(
    await (await handleSendPush(request(BOTH_POST), { db: fakeDb({ ...base, dailyPick: secondPick }), apns: null, now: () => NOW })).json(),
    { ...ZEROS, recorded: 2 }
  );
  assertEquals(claimed.map((c) => c.kind), ['daily_both_answered', 'daily_both_answered']);
});

Deno.test('a nudge goes to_user, titled with from_user, says the sender answered, reads no streak and plays the default sound', async () => {
  const listed: string[] = [];
  const legacyReads: string[] = [];
  const streakReads: string[] = [];
  const dayLookups: string[] = [];
  const { status, answer, claimed } = await postDaily(NUDGE_POST, {
    dailyNudge,
    streak: { held: 12, run: 3 },
    listed,
    legacyReads,
    streakReads,
    dayLookups,
  });
  assertEquals(status, 200);
  assertEquals(answer, { ...ZEROS, recorded: 1 });
  assertEquals(listed, ['recipient']);
  assertEquals(legacyReads, []);
  assertEquals(streakReads, []);
  assertEquals(dayLookups, []);
  assertEquals(claimed[0].kind, 'daily_nudge');
  assertEquals(claimed[0].source_id, DAILY_NUDGE_ID);
  assertEquals(claimed[0].payload, {
    kind: 'daily_nudge',
    aps: {
      alert: {
        title: 'Casey nudged you',
        body: 'Casey answered the daily question and wants to know your answer!',
      },
      'thread-id': 'partner-activity',
      sound: 'default',
      badge: 0,
    },
  });
});

Deno.test('a nudge with a streak of 0 says the same', async () => {
  const { claimed } = await postDaily(NUDGE_POST, { dailyNudge, streak: { held: 0, run: 0 } });
  assertEquals(
    claimed[0].payload.aps.alert.body,
    'Casey answered the daily question and wants to know your answer!'
  );
  assertEquals(claimed[0].payload.aps.sound, 'default');
});

Deno.test('a held nudge not yet released answers zeros, claims nothing and lists no device', async () => {
  const claimed: PushRequestRow[] = [];
  const listed: string[] = [];
  const { status, answer } = await postDaily(NUDGE_POST, {
    dailyNudge: { ...dailyNudge, held: true, released_at: null },
    claimed,
    listed,
  });
  assertEquals(status, 200);
  assertEquals(answer, ZEROS);
  assertEquals(claimed, []);
  assertEquals(listed, []);
});

Deno.test('a held nudge once released sends the nudge, and the unreleased post claimed nothing so it still sends', async () => {
  const claimed: PushRequestRow[] = [];
  const held = { ...dailyNudge, held: true, released_at: null };
  await postDaily(NUDGE_POST, { dailyNudge: held, claimed });
  assertEquals(claimed, []);
  const { answer } = await postDaily(NUDGE_POST, {
    dailyNudge: { ...held, released_at: '2030-09-10T18:00:00+00:00' },
    claimed,
  });
  assertEquals(answer, { ...ZEROS, recorded: 1 });
  assertEquals(claimed.length, 1);
  assertEquals(claimed[0].payload.aps.alert.title, 'Casey nudged you');
});

Deno.test('a nudge that was never held sends with released_at null', async () => {
  const { answer } = await postDaily(NUDGE_POST, { dailyNudge: { ...dailyNudge, held: false, released_at: null } });
  assertEquals(answer, { ...ZEROS, recorded: 1 });
});

Deno.test('the 8 PM reminder to whoever has not answered is one wording with the default sound, and reads no day, date or streak', async () => {
  const dayLookups: string[] = [];
  const legacyReads: string[] = [];
  const streakReads: string[] = [];
  const listed: string[] = [];
  const { status, answer, claimed } = await postDaily(EVENING_POST, {
    dailyReminder: eveningSelf,
    partnerId: 'sender',
    dayLookups,
    legacyReads,
    streakReads,
    listed,
  });
  assertEquals(status, 200);
  assertEquals(answer, { ...ZEROS, recorded: 1 });
  assertEquals(dayLookups, []);
  assertEquals(legacyReads, []);
  assertEquals(streakReads, []);
  assertEquals(listed, ['recipient']);
  assertEquals(claimed[0].kind, 'daily_reminder');
  assertEquals(claimed[0].source_id, DAILY_REMINDER_ID);
  assertEquals(claimed[0].payload, {
    kind: 'daily_reminder',
    aps: {
      alert: { title: "Time's running out!", body: 'Answer your daily question before the day is over!' },
      'thread-id': 'partner-activity',
      sound: 'default',
      badge: 0,
    },
  });
});

Deno.test('the 8 PM reminder still sends when its couple day is gone: it names no question', async () => {
  const { status, answer } = await postDaily(EVENING_POST, {
    dailyReminder: eveningSelf,
    partnerId: 'sender',
    coupleDay: null,
  });
  assertEquals(status, 200);
  assertEquals(answer, { ...ZEROS, recorded: 1 });
});

Deno.test('a stored morning or evening_partner reminder posted as daily_reminder claims nothing', async () => {
  for (const dailyReminder of [morningReminder, eveningPartner]) {
    const listed: string[] = [];
    const partnerLookups: string[] = [];
    const preferenceLookups: [string, PushPreference][] = [];
    const { status, answer, claimed } = await postDaily(EVENING_POST, {
      dailyReminder,
      partnerId: 'sender',
      listed,
      partnerLookups,
      preferenceLookups,
    });
    assertEquals(status, 200, dailyReminder.kind);
    assertEquals(answer, ZEROS, dailyReminder.kind);
    assertEquals(claimed.length, 0, dailyReminder.kind);
    assertEquals(listed, [], dailyReminder.kind);
    assertEquals(partnerLookups, [], dailyReminder.kind);
    assertEquals(preferenceLookups, [], dailyReminder.kind);
  }
});

Deno.test('a reminder for someone with no partner tells nobody', async () => {
  const listed: string[] = [];
  const { status, answer, claimed } = await postDaily(EVENING_POST, {
    dailyReminder: eveningSelf,
    partnerId: null,
    listed,
  });
  assertEquals(status, 200);
  assertEquals(answer, ZEROS);
  assertEquals(claimed.length, 0);
  assertEquals(listed, []);
});

Deno.test('a posted daily_question or daily_partner_picked is a 400 and claims nothing', async () => {
  for (const post of REMOVED_POSTS) {
    const claimed: PushRequestRow[] = [];
    const listed: string[] = [];
    const preferenceLookups: [string, PushPreference][] = [];
    const { status, answer } = await postDaily(post, {
      dailyPick: firstPick,
      dailyReminder: morningReminder,
      partnerId: 'sender',
      claimed,
      listed,
      preferenceLookups,
    });
    assertEquals(status, 400, post.kind);
    assertEquals(answer, {
      error:
        'kind must be mood, photo, interaction, partner_request, partner_accept, event, anniversary, ' +
        'daily_nudge, daily_reminder or daily_both_answered',
    });
    assertEquals(claimed.length, 0, post.kind);
    assertEquals(listed, [], post.kind);
    assertEquals(preferenceLookups, [], post.kind);
  }
});

Deno.test('a partner with no name falls back to Your partner in the nudge title', async () => {
  const { claimed } = await postDaily(NUDGE_POST, { dailyNudge, displayName: null });
  assertEquals(claimed[0].payload.aps.alert.title, 'Your partner nudged you');
  assertEquals(
    claimed[0].payload.aps.alert.body,
    'Your partner answered the daily question and wants to know your answer!'
  );
});

const DAILY_CASES = KIND_CASES.filter((c) => c.kind.startsWith('daily_'));

Deno.test('each of the three daily switches off stops only its own kind for that person', async () => {
  assertEquals(DAILY_CASES.map((c) => c.kind), ['daily_nudge', 'daily_reminder', 'daily_both_answered']);
  for (const { kind, body, rows } of DAILY_CASES) {
    const listed: string[] = [];
    const preferenceLookups: [string, PushPreference][] = [];
    const off = await postDaily(body, { ...rows, listed, preferenceLookups, preferences: { [kind]: false } });
    assertEquals(off.status, 200, kind);
    assertEquals(off.answer, ZEROS, kind);
    assertEquals(off.claimed.length, 0, kind);
    assertEquals(listed, [], kind);
    assertEquals(preferenceLookups, [['recipient', kind]], kind);

    // That one switch off, the other two daily kinds still send to the same recipient.
    for (const other of DAILY_CASES.filter((c) => c.kind !== kind)) {
      const sends = await postDaily(other.body, { ...other.rows, preferences: { [kind]: false } });
      assertEquals(sends.answer, { ...ZEROS, recorded: 1 }, `${kind} off, ${other.kind}`);
    }

    // And with every other daily switch off and this one on, it still records.
    const others = Object.fromEntries(DAILY_CASES.filter((c) => c.kind !== kind).map((c) => [c.kind, false]));
    const on = await postDaily(body, { ...rows, preferences: others });
    assertEquals(on.answer, { ...ZEROS, recorded: 1 }, kind);
  }
});

Deno.test('a partner\'s own switch is read independently: the recipient\'s off leaves the partner\'s push of that kind', async () => {
  // The nudge sent the other way, from `recipient` to `sender`, answers to `sender`'s switch.
  const reverseNudge: DailyNudgeRow = { ...dailyNudge, from_user: 'recipient', to_user: 'sender' };
  const pairs: [Record<string, string>, Parameters<typeof fakeDb>[0], Parameters<typeof fakeDb>[0]][] = [
    [NUDGE_POST, { dailyNudge }, { dailyNudge: reverseNudge }],
    [
      BOTH_POST,
      { dailyPick: secondPick },
      { dailyPick: { ...secondPick, user_id: 'recipient' } },
    ],
  ];
  for (const [post, toRecipient, toSender] of pairs) {
    const kind = post.kind as PushPreference;
    const preferenceLookups: [string, PushPreference][] = [];
    const off = await postDaily(post, { ...toRecipient, preferences: { [kind]: false }, preferenceLookups });
    assertEquals(off.answer, ZEROS, kind);
    const on = await postDaily(post, {
      ...toSender,
      preferences: { [kind]: false },
      senderDevices: [TWO_DEVICES[0]],
      preferenceLookups,
    });
    assertEquals(on.answer, { ...ZEROS, recorded: 1 }, kind);
    assertEquals(preferenceLookups, [['recipient', kind], ['sender', kind]], kind);

    // And the partner's own switch off stops theirs while the recipient's, on, still sends.
    const senderOff = await postDaily(post, { ...toSender, senderPreferences: { [kind]: false }, senderDevices: [TWO_DEVICES[0]] });
    assertEquals(senderOff.answer, ZEROS, kind);
    const recipientOn = await postDaily(post, { ...toRecipient, senderPreferences: { [kind]: false } });
    assertEquals(recipientOn.answer, { ...ZEROS, recorded: 1 }, kind);
  }
  // The reminder has no reverse direction in this fake: its recipient is its own user_id.
  const reminderForSender: DailyReminderRow = { ...eveningSelf, user_id: 'sender' };
  const reminder = await postDaily(EVENING_POST, {
    dailyReminder: reminderForSender,
    partnerId: 'recipient',
    preferences: { daily_reminder: false },
    senderDevices: [TWO_DEVICES[0]],
  });
  assertEquals(reminder.answer, { ...ZEROS, recorded: 1 });
  const reminderOff = await postDaily(EVENING_POST, {
    dailyReminder: reminderForSender,
    partnerId: 'recipient',
    senderPreferences: { daily_reminder: false },
    senderDevices: [TWO_DEVICES[0]],
  });
  assertEquals(reminderOff.answer, ZEROS);
});

Deno.test('no posted kind reads the switch of daily_question or daily_partner_picked', async () => {
  for (const { kind, body, rows } of KIND_CASES) {
    const preferenceLookups: [string, PushPreference][] = [];
    await postDaily(body, { ...rows, preferenceLookups });
    assertEquals(preferenceLookups.length, 1, kind);
    for (const [, preference] of preferenceLookups) {
      assertFalse((preference as string) === 'daily_question', kind);
      assertFalse((preference as string) === 'daily_partner_picked', kind);
    }
  }
  assertEquals(Object.keys(PREFERENCE_FOR_KIND).filter((k) => k.startsWith('daily_')).sort(), [
    'daily_both_answered',
    'daily_nudge',
    'daily_reminder',
  ]);
});

Deno.test('a replayed daily post is skipped for every device', async () => {
  const claimed: PushRequestRow[] = [];
  const deps = { db: fakeDb({ dailyNudge, devices: TWO_DEVICES, claimed }), apns: null, now: () => NOW };
  assertEquals(await (await handleSendPush(request(NUDGE_POST), deps)).json(), { ...ZEROS, recorded: 2 });
  assertEquals(await (await handleSendPush(request(NUDGE_POST), deps)).json(), { ...ZEROS, skipped: 2 });
  assertEquals(claimed.length, 2);
});

Deno.test('a daily post whose row is gone is a 404', async () => {
  for (const post of [BOTH_POST, NUDGE_POST, EVENING_POST]) {
    const response = await handleSendPush(request(post), {
      db: fakeDb({ devices: TWO_DEVICES }),
      apns: null,
      now: () => NOW,
    });
    assertEquals(response.status, 404, post.kind);
    await response.body?.cancel();
  }
});

// A nudge and a reminder read no day: their rows are deleted with the couple day (ON DELETE CASCADE).
Deno.test('a second pick whose day is gone is a 404', async () => {
  const { status, claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick, coupleDay: null });
  assertEquals(status, 404);
  assertEquals(claimed.length, 0);
});

Deno.test('a failed read of the day answers 500 and claims nothing', async () => {
  const listed: string[] = [];
  const { status, claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick, failOn: 'getCoupleDay', listed });
  assertEquals(status, 500);
  assertEquals(claimed.length, 0);
  assertEquals(listed, []);
});

Deno.test('the sound and the kind reach APNs for a nudge, the reminder and both answered', async () => {
  const sent: { aps: { sound?: string }; kind?: string }[] = [];
  const apns: ApnsClient = {
    send: (_token, _environment, payload) => {
      sent.push(payload as (typeof sent)[number]);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  for (const [post, rows] of [
    [NUDGE_POST, { dailyNudge }],
    [EVENING_POST, { dailyReminder: eveningSelf, partnerId: 'sender' }],
    [BOTH_POST, { dailyPick: secondPick }],
  ] as const) {
    await handleSendPush(request(post), {
      db: fakeDb({ ...rows, devices: [TWO_DEVICES[0]] }),
      apns,
      now: () => NOW,
    });
  }
  assertEquals(sent.map((p) => [p.kind, p.aps.sound]), [
    ['daily_nudge', 'default'],
    ['daily_reminder', 'default'],
    ['daily_both_answered', 'default'],
  ]);
});

Deno.test('no daily payload carries a choice, and every daily kind carries the default sound', async () => {
  const cases: [Record<string, string>, Parameters<typeof fakeDb>[0], string | undefined][] = [
    [BOTH_POST, { dailyPick: secondPick }, 'default'],
    [NUDGE_POST, { dailyNudge }, 'default'],
    [EVENING_POST, { dailyReminder: eveningSelf, partnerId: 'sender' }, 'default'],
  ];
  for (const [post, options, sound] of cases) {
    const { claimed } = await postDaily(post, options);
    const payload = claimed[0].payload;
    assertEquals(payload.aps.sound, sound, post.kind);
    assertEquals(payload.aps['thread-id'], 'partner-activity', post.kind);
    assertEquals(payload.aps.badge, 0, post.kind);
    assertFalse(JSON.stringify(payload).toLowerCase().includes('choice'), post.kind);
  }
});

Deno.test('a daily kind with a non-uuid id is a 400', async () => {
  for (const kind of ['daily_nudge', 'daily_reminder', 'daily_both_answered']) {
    const response = await handleSendPush(request({ kind, id: 'nope' }), { db: fakeDb({}), apns: null });
    assertEquals(response.status, 400, kind);
    await response.body?.cancel();
  }
});
