import { assertEquals, assertFalse } from 'jsr:@std/assert@1';

import {
  buildAnniversaryPayload,
  buildDailyBothAnsweredPayload,
  buildDailyNudgePayload,
  buildDailyReminderPayload,
  buildEventPayload,
  buildInteractionPayload,
  buildLoveNotePayload,
  buildMoodPayload,
  buildPartnerAcceptPayload,
  buildPartnerRequestPayload,
  buildPhotoPayload,
  FALLBACK_REQUESTER_NAME,
  FALLBACK_SENDER_NAME,
  LOVE_NOTES_THREAD_ID,
  MOOD_LABELS,
  PARTNER_ACTIVITY_THREAD_ID,
  PICTURE_ONLY_BODY,
  PUSH_SOUND,
  type PushedStreak,
  withBadge,
  withKind,
  withStreak,
} from './payload.ts';

Deno.test('a text note is titled with the sender and carries its text', () => {
  assertEquals(buildLoveNotePayload({ content: 'Thinking of you', image_url: null }, 'Casey'), {
    aps: {
      alert: { title: 'Casey', body: 'Thinking of you' },
      'thread-id': 'love-notes',
      sound: 'default',
    },
  });
});

Deno.test('a picture-only note says a picture was sent', () => {
  const payload = buildLoveNotePayload({ content: '', image_url: 'abc/pic.jpg' }, 'Casey');
  assertEquals(payload.aps.alert.body, PICTURE_ONLY_BODY);
  assertEquals(PICTURE_ONLY_BODY, 'Sent you a picture');
});

Deno.test('a picture whose text is only spaces says a picture was sent', () => {
  const payload = buildLoveNotePayload({ content: ' ', image_url: 'abc/pic.jpg' }, 'Casey');
  assertEquals(payload.aps.alert.body, PICTURE_ONLY_BODY);
});

Deno.test('a picture with a caption pushes the caption', () => {
  const payload = buildLoveNotePayload({ content: 'Look!', image_url: 'abc/pic.jpg' }, 'Casey');
  assertEquals(payload.aps.alert.body, 'Look!');
});

Deno.test('a sender with no name falls back', () => {
  assertEquals(buildLoveNotePayload({ content: 'Hi', image_url: null }, null).aps.alert.title, FALLBACK_SENDER_NAME);
  assertEquals(buildLoveNotePayload({ content: 'Hi', image_url: null }, '  ').aps.alert.title, FALLBACK_SENDER_NAME);
});

Deno.test('the payload carries the default sound but no badge or image', () => {
  const payload = buildLoveNotePayload({ content: 'Hi', image_url: 'x.jpg' }, 'Casey');
  assertEquals(Object.keys(payload), ['aps']);
  assertEquals(Object.keys(payload.aps).sort(), ['alert', 'sound', 'thread-id']);
  assertEquals(payload.aps.sound, 'default');
  assertFalse('badge' in payload.aps);
});

// ---- Story 3.4 ----

const thread = 'partner-activity';

Deno.test('a mood lists its labels in stored order, joined by a comma', () => {
  assertEquals(
    buildMoodPayload({ mood_type: 'happy', mood_types: ['happy', 'grateful'] }, 'Casey'),
    { aps: { alert: { title: 'Casey', body: 'Logged a mood: Happy, Grateful' }, 'thread-id': thread } }
  );
  assertEquals(
    buildMoodPayload({ mood_type: 'tired', mood_types: ['tired', 'sad', 'loved'] }, 'Casey').aps.alert.body,
    'Logged a mood: Tired, Sad, Loved'
  );
});

Deno.test('a mood with no mood_types uses mood_type', () => {
  assertEquals(buildMoodPayload({ mood_type: 'angry', mood_types: null }, 'Casey').aps.alert.body, 'Logged a mood: Angry');
  assertEquals(buildMoodPayload({ mood_type: 'angry', mood_types: [] }, 'Casey').aps.alert.body, 'Logged a mood: Angry');
});

Deno.test('unrecognised mood_types are dropped, and none valid falls back to mood_type', () => {
  assertEquals(
    buildMoodPayload({ mood_type: 'happy', mood_types: ['bogus', 'sad'] }, 'Casey').aps.alert.body,
    'Logged a mood: Sad'
  );
  assertEquals(
    buildMoodPayload({ mood_type: 'happy', mood_types: ['bogus'] }, 'Casey').aps.alert.body,
    'Logged a mood: Happy'
  );
});

Deno.test('a mood with no valid value says only that a mood was logged', () => {
  assertEquals(buildMoodPayload({ mood_type: 'bogus', mood_types: ['nope'] }, 'Casey').aps.alert.body, 'Logged a mood');
  assertEquals(buildMoodPayload({ mood_type: null, mood_types: null }, 'Casey').aps.alert.body, 'Logged a mood');
});

Deno.test('the 12 mood labels match MOOD_DISPLAY', () => {
  assertEquals(Object.keys(MOOD_LABELS).length, 12);
  assertEquals(
    Object.entries(MOOD_LABELS).map(([key, label]) => `${key}=${label}`),
    [
      'loved=Loved', 'happy=Happy', 'content=Content', 'excited=Excited', 'thoughtful=Thoughtful',
      'grateful=Grateful', 'sad=Sad', 'anxious=Anxious', 'frustrated=Frustrated', 'angry=Angry',
      'lonely=Lonely', 'tired=Tired',
    ]
  );
});

Deno.test('a photo, a poke and a kiss carry their R7 text on the partner thread', () => {
  assertEquals(buildPhotoPayload('Casey'), {
    aps: { alert: { title: 'Casey', body: 'Added a photo' }, 'thread-id': thread, sound: 'default' },
  });
  assertEquals(buildInteractionPayload('poke', 'Casey'), {
    aps: { alert: { title: 'Casey', body: 'Poked you' }, 'thread-id': thread },
  });
  assertEquals(buildInteractionPayload('kiss', 'Casey'), {
    aps: { alert: { title: 'Casey', body: 'Sent you a kiss' }, 'thread-id': thread },
  });
  assertEquals(buildInteractionPayload('fart', 'Casey'), null);
});

Deno.test('the partner payloads fall back to Your partner and carry no badge or image; only the photo has a sound', () => {
  for (const payload of [
    buildMoodPayload({ mood_type: 'happy', mood_types: null }, null),
    buildPhotoPayload('  '),
    buildInteractionPayload('poke', null)!,
  ]) {
    assertEquals(payload.aps.alert.title, FALLBACK_SENDER_NAME);
    assertEquals(Object.keys(payload), ['aps']);
    assertFalse('badge' in payload.aps);
  }
  assertEquals(Object.keys(buildPhotoPayload('  ').aps).sort(), ['alert', 'sound', 'thread-id']);
  assertEquals(Object.keys(buildMoodPayload({ mood_type: 'happy', mood_types: null }, null).aps).sort(), ['alert', 'thread-id']);
  assertEquals(Object.keys(buildInteractionPayload('poke', null)!.aps).sort(), ['alert', 'thread-id']);
});

Deno.test('a mood\'s note is never part of the payload', () => {
  const mood = { mood_type: 'happy', mood_types: ['happy'], note: 'private thoughts' };
  assertFalse(JSON.stringify(buildMoodPayload(mood, 'Casey')).includes('private'));
});

// ---- Story 3.6 ----

Deno.test('a partner request says it was sent, titled with the asker or Someone', () => {
  assertEquals(buildPartnerRequestPayload('Riley'), {
    aps: {
      alert: { title: 'Riley', body: 'Sent you a partner request' },
      'thread-id': thread,
      sound: 'default',
    },
  });
  assertEquals(buildPartnerRequestPayload(null).aps.alert.title, FALLBACK_REQUESTER_NAME);
  assertEquals(buildPartnerRequestPayload('  ').aps.alert.title, 'Someone');
});

Deno.test('an acceptance says it was accepted, titled with the accepter or Your partner', () => {
  assertEquals(buildPartnerAcceptPayload('Quinn'), {
    aps: {
      alert: { title: 'Quinn', body: 'Accepted your partner request' },
      'thread-id': thread,
      sound: 'default',
    },
  });
  assertEquals(buildPartnerAcceptPayload(null).aps.alert.title, FALLBACK_SENDER_NAME);
});

Deno.test('the partner request payloads carry the default sound but no badge or image', () => {
  for (const payload of [buildPartnerRequestPayload('Riley'), buildPartnerAcceptPayload('Quinn')]) {
    assertEquals(Object.keys(payload), ['aps']);
    assertEquals(Object.keys(payload.aps).sort(), ['alert', 'sound', 'thread-id']);
    assertFalse('badge' in payload.aps);
  }
});

Deno.test('a love note stacks on love-notes and every other kind on partner-activity', () => {
  assertEquals(LOVE_NOTES_THREAD_ID, 'love-notes');
  assertEquals(PARTNER_ACTIVITY_THREAD_ID, 'partner-activity');
  assertEquals(buildLoveNotePayload({ content: 'Hi', image_url: null }, 'Casey').aps['thread-id'], 'love-notes');
  const others = [
    buildMoodPayload({ mood_type: 'happy', mood_types: null }, 'Casey'),
    buildPhotoPayload('Casey'),
    buildInteractionPayload('poke', 'Casey')!,
    buildInteractionPayload('kiss', 'Casey')!,
    buildPartnerRequestPayload('Casey'),
    buildPartnerAcceptPayload('Casey'),
    buildEventPayload('Paris trip', 'Casey'),
    buildAnniversaryPayload('First date', 'Casey'),
  ];
  for (const payload of others) assertEquals(payload.aps['thread-id'], 'partner-activity');
});

Deno.test('an added event or anniversary names it, titled with the partner or Your partner', () => {
  assertEquals(buildEventPayload('Paris trip', 'Casey'), {
    aps: {
      alert: { title: 'Casey', body: 'Added an event: Paris trip' },
      'thread-id': thread,
      sound: 'default',
    },
  });
  assertEquals(buildAnniversaryPayload('First date', 'Casey'), {
    aps: {
      alert: { title: 'Casey', body: 'Added an anniversary: First date' },
      'thread-id': thread,
      sound: 'default',
    },
  });
  for (const payload of [buildEventPayload('Paris trip', null), buildAnniversaryPayload('First date', ' ')]) {
    assertEquals(payload.aps.alert.title, FALLBACK_SENDER_NAME);
    assertEquals(Object.keys(payload.aps).sort(), ['alert', 'sound', 'thread-id']);
  }
});

Deno.test('withBadge puts the count in aps.badge, zero included, and does not change its input', () => {
  const payload = buildPhotoPayload('Casey');
  const before = structuredClone(payload);
  assertEquals(withBadge(payload, 3).aps.badge, 3);
  assertEquals(withBadge(payload, 0).aps.badge, 0);
  assertEquals(withBadge(payload, 3).aps.alert, payload.aps.alert);
  assertEquals(withBadge(payload, 3).aps['thread-id'], payload.aps['thread-id']);
  assertEquals(payload, before);
  assertFalse('badge' in payload.aps);
});

Deno.test('withKind puts a top-level kind beside aps and does not change its input', () => {
  const payload = buildPhotoPayload('Casey');
  const before = structuredClone(payload);
  const tagged = withKind(payload, 'photo');
  assertEquals(tagged.kind, 'photo');
  assertEquals(tagged.aps, payload.aps);
  assertFalse('kind' in tagged.aps);
  assertEquals(payload, before);
  assertFalse('kind' in payload);
});

Deno.test('withBadge keeps a kind already on the payload', () => {
  const payload = withKind(buildPhotoPayload('Casey'), 'photo');
  const badged = withBadge(payload, 4);
  assertEquals(badged.kind, 'photo');
  assertEquals(badged.aps.badge, 4);
  assertEquals(withKind(badged, 'photo').aps.badge, 4);
});

// ---- Story 16.5: the streak a both-answered push carries ----

const PUSHED: PushedStreak = {
  user_id: 'recipient',
  partner_id: 'sender',
  answer: { status: 'ok', streak: { held: 3, run: 1, today_state: 'orange' } },
};

Deno.test('withStreak adds exactly the top-level streak and aps mutable-content, and does not change its input', () => {
  const payload = withKind(withBadge(buildDailyBothAnsweredPayload(), 2), 'daily_both_answered');
  const before = structuredClone(payload);
  const carrying = withStreak(payload, PUSHED);
  assertEquals(carrying, {
    ...before,
    streak: PUSHED,
    aps: { ...before.aps, 'mutable-content': 1 },
  });
  assertEquals(Object.keys(carrying).sort(), ['aps', 'kind', 'streak']);
  assertEquals(Object.keys(carrying.aps).sort(), ['alert', 'badge', 'mutable-content', 'sound', 'thread-id']);
  // The streak object is the one given, not a reworked copy.
  assertEquals(carrying.streak, PUSHED);
  assertEquals(payload, before);
  assertFalse('streak' in payload);
  assertFalse('mutable-content' in payload.aps);
});

Deno.test('withStreak with no streak gives the payload back as it is', () => {
  const payload = withKind(withBadge(buildDailyBothAnsweredPayload(), 0), 'daily_both_answered');
  const before = structuredClone(payload);
  const same = withStreak(payload, null);
  assertEquals(same, before);
  assertFalse('streak' in same);
  assertFalse('mutable-content' in same.aps);
});

// ---- Stories 8.3 and 11.2: the three daily kinds (push-copy.md) ----

Deno.test('a nudge says the sender answered and wants to know the answer, names no streak, and plays the default sound', () => {
  assertEquals(buildDailyNudgePayload('Casey'), {
    aps: {
      alert: {
        title: 'Casey nudged you',
        body: 'Casey answered the daily question and wants to know your answer!',
      },
      'thread-id': PARTNER_ACTIVITY_THREAD_ID,
      sound: 'default',
    },
  });
  assertEquals(buildDailyNudgePayload(null).aps.alert, {
    title: 'Your partner nudged you',
    body: 'Your partner answered the daily question and wants to know your answer!',
  });
});

Deno.test('the 8 PM reminder is one wording with the default sound', () => {
  assertEquals(buildDailyReminderPayload(), {
    aps: {
      alert: { title: "Time's running out!", body: 'Answer your daily question before the day is over!' },
      'thread-id': PARTNER_ACTIVITY_THREAD_ID,
      sound: 'default',
    },
  });
});

Deno.test('both answered is one wording with the default sound, naming no count, partner or late tail', () => {
  const payload = buildDailyBothAnsweredPayload();
  assertEquals(payload, {
    aps: {
      alert: { title: "You both answered today's question", body: 'Click to see what your partner answered!' },
      'thread-id': PARTNER_ACTIVITY_THREAD_ID,
      sound: 'default',
    },
  });
  const text = JSON.stringify(payload);
  for (const forbidden of ['in a row', 'That day counts.', 'See ', 'Your partner']) {
    assertFalse(text.includes(forbidden), forbidden);
  }
});

Deno.test('every push but mood, poke and kiss asks for the default sound; the badge and kind are left to the handler', () => {
  assertEquals(PUSH_SOUND, 'default');
  const withSound = {
    'love note': buildLoveNotePayload({ content: 'Hi', image_url: null }, 'Casey'),
    photo: buildPhotoPayload('Casey'),
    'partner request': buildPartnerRequestPayload('Riley'),
    'partner accept': buildPartnerAcceptPayload('Quinn'),
    event: buildEventPayload('Paris trip', 'Casey'),
    anniversary: buildAnniversaryPayload('First date', 'Casey'),
    nudge: buildDailyNudgePayload('Casey'),
    reminder: buildDailyReminderPayload(),
    'both answered': buildDailyBothAnsweredPayload(),
  };
  for (const [name, payload] of Object.entries(withSound)) {
    assertEquals(payload.aps.sound, 'default', name);
    assertFalse('badge' in payload.aps, name);
    assertFalse('kind' in payload, name);
  }
  const silent = {
    mood: buildMoodPayload({ mood_type: 'happy', mood_types: ['happy'] }, 'Casey'),
    poke: buildInteractionPayload('poke', 'Casey')!,
    kiss: buildInteractionPayload('kiss', 'Casey')!,
  };
  for (const [name, payload] of Object.entries(silent)) {
    assertFalse('sound' in payload.aps, name);
  }
});
