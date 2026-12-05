/**
 * Wire validation for the two couple broadcast topics
 *
 * RLS on `realtime.messages` decides who may join `love-notes:<uuid>` and
 * `mood-updates:<uuid>` and who may send there. It says nothing about what a
 * permitted sender puts in the body, and it is evaluated at join and cached
 * until the JWT refreshes — so the receiver-side contract is this module, and
 * this file is the row-by-row proof of it.
 *
 * Every case below is a row of the story's I/O matrix.
 */
import { describe, expect, it } from 'vitest';
import {
  DAILY_NUDGE_EVENT,
  DAILY_PICK_EVENT,
  LOVE_NOTE_EDITED_EVENT,
  PARTNER_EVENTS,
  parseLoveNoteBroadcast,
  parseLoveNoteEditBroadcast,
  parseMoodBroadcast,
  parsePartnerEvent,
} from '@/api/validation/broadcastSchemas';

const ME = '11111111-1111-4111-8111-111111111111';
const PARTNER = '22222222-2222-4222-8222-222222222222';
const OUTSIDER = '33333333-3333-4333-8333-333333333333';
const NOTE_ID = '44444444-4444-4444-8444-444444444444';
const MOOD_ID = '55555555-5555-4555-8555-555555555555';

const identity = { currentUserId: ME, partnerId: PARTNER };

function note(overrides: Record<string, unknown> = {}) {
  return {
    id: NOTE_ID,
    from_user_id: PARTNER,
    to_user_id: ME,
    content: 'thinking of you',
    created_at: '2026-09-12T10:00:00.000Z',
    ...overrides,
  };
}

function mood(overrides: Record<string, unknown> = {}) {
  return {
    id: MOOD_ID,
    user_id: PARTNER,
    mood_type: 'happy',
    mood_types: ['happy'],
    note: null,
    created_at: '2026-09-12T10:00:00.000Z',
    ...overrides,
  };
}

describe('parseLoveNoteBroadcast', () => {
  it('accepts content at both ends of the DB range', () => {
    expect(parseLoveNoteBroadcast(note({ content: 'x' }), identity)).toMatchObject({
      id: NOTE_ID,
      content: 'x',
    });
    expect(parseLoveNoteBroadcast(note({ content: 'x'.repeat(1000) }), identity)).toMatchObject({
      id: NOTE_ID,
      content: 'x'.repeat(1000),
    });
  });

  it('accepts a well-formed note from the partner', () => {
    expect(parseLoveNoteBroadcast(note(), identity)).toMatchObject({
      id: NOTE_ID,
      from_user_id: PARTNER,
      to_user_id: ME,
      content: 'thinking of you',
    });
  });

  it('keeps the server-side image_url and idempotency_key', () => {
    const parsed = parseLoveNoteBroadcast(
      note({ image_url: 'love-notes/abc.jpg', idempotency_key: 'key-1' }),
      identity
    );

    // image_url is a Storage PATH the receiver signs itself, not a URL it
    // fetches — unlike imagePreviewUrl below.
    expect(parsed).toMatchObject({ image_url: 'love-notes/abc.jpg', idempotency_key: 'key-1' });
  });

  it('keeps a picture-only note, whose content is empty', () => {
    expect(
      parseLoveNoteBroadcast(note({ content: '', image_url: 'love-notes/abc.jpg' }), identity)
    ).toMatchObject({ id: NOTE_ID, content: '', image_url: 'love-notes/abc.jpg' });
  });

  it('keeps written_at, and still accepts a note from a client that sends none', () => {
    const written = '2026-09-12T08:00:00.000000+00:00';
    expect(parseLoveNoteBroadcast(note({ written_at: written }), identity)).toMatchObject({
      written_at: written,
    });
    expect(parseLoveNoteBroadcast(note({ written_at: null }), identity)).toMatchObject({
      written_at: null,
    });
    const older = parseLoveNoteBroadcast(note(), identity);
    expect(older).not.toBeNull();
    expect(older).not.toHaveProperty('written_at');
  });

  it('keeps couple_day_id, and still accepts a note from a client that sends none', () => {
    const DAY_ID = '00000000-0000-4000-8000-0000000000d1';
    expect(parseLoveNoteBroadcast(note({ couple_day_id: DAY_ID }), identity)).toMatchObject({
      couple_day_id: DAY_ID,
    });
    expect(parseLoveNoteBroadcast(note({ couple_day_id: null }), identity)).toMatchObject({
      couple_day_id: null,
    });
    const older = parseLoveNoteBroadcast(note(), identity);
    expect(older).not.toBeNull();
    expect(older).not.toHaveProperty('couple_day_id');
  });

  it('drops a note whose couple_day_id is not a UUID', () => {
    expect(parseLoveNoteBroadcast(note({ couple_day_id: 'not-a-day' }), identity)).toBeNull();
  });

  it('drops a note whose written_at is not a timestamp', () => {
    expect(parseLoveNoteBroadcast(note({ written_at: 'yesterday' }), identity)).toBeNull();
  });

  it('strips a forged imagePreviewUrl', () => {
    const parsed = parseLoveNoteBroadcast(
      note({ imagePreviewUrl: 'https://attacker.example/x.png' }),
      identity
    );

    // LoveNoteMessage.tsx:126-128 prefers imagePreviewUrl over the signed
    // Storage URL and lands it in an <img src>, so surviving the wire means the
    // victim's browser fetches the attacker's host.
    expect(parsed).toEqual({
      id: NOTE_ID,
      from_user_id: PARTNER,
      to_user_id: ME,
      content: 'thinking of you',
      created_at: '2026-09-12T10:00:00.000Z',
    });
  });

  it('strips every other client-only optimistic-update field', () => {
    const parsed = parseLoveNoteBroadcast(
      note({
        sending: true,
        error: true,
        tempId: 'temp-1',
        imageUploading: true,
        imageBlob: 'not really a blob',
      }),
      identity
    );

    expect(Object.keys(parsed!).sort()).toEqual(
      ['content', 'created_at', 'from_user_id', 'id', 'to_user_id'].sort()
    );
  });

  it('drops a note whose sender is not the partner', () => {
    expect(parseLoveNoteBroadcast(note({ from_user_id: OUTSIDER }), identity)).toBeNull();
  });

  it('drops a note addressed to somebody else', () => {
    expect(parseLoveNoteBroadcast(note({ to_user_id: OUTSIDER }), identity)).toBeNull();
  });

  it('drops a note when no partner is known yet', () => {
    // The join is in flight, or the account is unlinked. Nothing to check
    // against means nothing can be trusted.
    expect(parseLoveNoteBroadcast(note(), { currentUserId: ME, partnerId: null })).toBeNull();
  });

  it('drops a note when the session is gone', () => {
    expect(parseLoveNoteBroadcast(note(), { currentUserId: null, partnerId: PARTNER })).toBeNull();
  });

  it.each([
    ['missing id', note({ id: undefined })],
    ['non-string content', note({ content: 42 })],
    ['missing created_at', note({ created_at: undefined })],
    ['non-UUID id', note({ id: 'msg-1' })],
    ['unparseable created_at', note({ created_at: 'yesterday' })],
    // love_notes_content_check is `char_length(content) <= 1000` and text or a
    // picture, so none of these can be a real row.
    ['empty content and no picture', note({ content: '' })],
    ['empty content and a null picture', note({ content: '', image_url: null })],
    ['empty content and an empty picture path', note({ content: '', image_url: '' })],
    ['content past the 1000-char DB limit', note({ content: 'x'.repeat(1001) })],
    [
      'content past the 1000-char DB limit, with a picture',
      note({ content: 'x'.repeat(1001), image_url: 'love-notes/abc.jpg' }),
    ],
  ])('drops a malformed note (%s)', (_label, raw) => {
    expect(parseLoveNoteBroadcast(raw, identity)).toBeNull();
  });

  it.each([['a string', 'hello'], ['a number', 7], ['null', null], ['undefined', undefined], ['an array', []]])(
    'drops a non-object payload (%s)',
    (_label, raw) => {
      expect(parseLoveNoteBroadcast(raw, identity)).toBeNull();
    }
  );

  it('is pure: the same note parses the same way twice', () => {
    // The store's own dedupe is what makes a duplicate id harmless; the parser
    // must not be stateful about it.
    expect(parseLoveNoteBroadcast(note(), identity)).toEqual(
      parseLoveNoteBroadcast(note(), identity)
    );
  });
});

function edit(overrides: Record<string, unknown> = {}) {
  return {
    id: NOTE_ID,
    content: 'the words, corrected',
    edited_at: '2026-12-04T21:05:00.123456+00:00',
    ...overrides,
  };
}

describe('parseLoveNoteEditBroadcast (epic 18, story 2)', () => {
  it('is the note_edited event', () => {
    expect(LOVE_NOTE_EDITED_EVENT).toBe('note_edited');
  });

  it('accepts an edit and gives exactly its id, words and edited time', () => {
    expect(parseLoveNoteEditBroadcast(edit(), identity)).toEqual(edit());
  });

  it('accepts words at both ends of the range', () => {
    expect(parseLoveNoteEditBroadcast(edit({ content: 'x' }), identity)?.content).toBe('x');
    expect(parseLoveNoteEditBroadcast(edit({ content: 'x'.repeat(1000) }), identity)?.content).toBe(
      'x'.repeat(1000)
    );
  });

  it('INV-2: strips every other key: a sender, a receiver, a picture, the times, a reply day', () => {
    const parsed = parseLoveNoteEditBroadcast(
      edit({
        from_user_id: OUTSIDER,
        to_user_id: OUTSIDER,
        image_url: `${OUTSIDER}/forged.jpg`,
        imagePreviewUrl: 'https://attacker.example/x.png',
        created_at: '2020-01-01T00:00:00.000Z',
        written_at: '2020-01-01T00:00:00.000Z',
        couple_day_id: MOOD_ID,
      }),
      identity
    );
    expect(parsed).toEqual(edit());
  });

  it.each([
    ['no id', edit({ id: undefined })],
    ['an id that is not a uuid', edit({ id: 'note-1' })],
    ['empty words', edit({ content: '' })],
    ['words of spaces only', edit({ content: '   ' })],
    ['words of newlines and tabs only', edit({ content: '\n\t \n' })],
    ['1,001 characters', edit({ content: 'x'.repeat(1001) })],
    ['words that are not a string', edit({ content: 42 })],
    ['no edited time', edit({ edited_at: undefined })],
    ['an edited time that is not a time', edit({ edited_at: 'yesterday' })],
    ['an edited time of an impossible date', edit({ edited_at: '2026-13-45T25:61:00Z' })],
    ['a null body', null],
    ['a string body', 'note_edited'],
    ['a number body', 7],
  ])('drops an edit with %s', (_name, raw) => {
    expect(parseLoveNoteEditBroadcast(raw, identity)).toBeNull();
  });

  it.each([
    ['no signed-in user', { currentUserId: null, partnerId: PARTNER }],
    ['no partner snapshot', { currentUserId: ME, partnerId: null }],
  ])('drops a well-formed edit with %s', (_name, who) => {
    expect(parseLoveNoteEditBroadcast(edit(), who)).toBeNull();
  });
});

describe('parseMoodBroadcast', () => {
  it('accepts a well-formed mood from the partner', () => {
    expect(parseMoodBroadcast(mood(), { partnerId: PARTNER })).toMatchObject({
      id: MOOD_ID,
      user_id: PARTNER,
      mood_type: 'happy',
    });
  });

  it('accepts a note at the DB bound and drops one past it', () => {
    // `moods_note_check` is `char_length(note) <= 500`, so a longer one cannot
    // be a real row -- and PartnerMoodDisplay renders the note unbounded.
    expect(parseMoodBroadcast(mood({ note: 'x'.repeat(500) }), { partnerId: PARTNER })).not.toBeNull();
    expect(parseMoodBroadcast(mood({ note: 'x'.repeat(501) }), { partnerId: PARTNER })).toBeNull();
  });

  it('accepts a valid multi-mood', () => {
    const parsed = parseMoodBroadcast(mood({ mood_types: ['happy', 'tired'] }), {
      partnerId: PARTNER,
    });

    expect(parsed?.mood_types).toEqual(['happy', 'tired']);
  });

  it('fills updated_at from created_at, because the wire never carries it', () => {
    expect(parseMoodBroadcast(mood(), { partnerId: PARTNER })?.updated_at).toBe(
      '2026-09-12T10:00:00.000Z'
    );
  });

  it('drops a mood whose sender is not the partner', () => {
    expect(parseMoodBroadcast(mood({ user_id: OUTSIDER }), { partnerId: PARTNER })).toBeNull();
  });

  it('drops a mood when no partner is known', () => {
    expect(parseMoodBroadcast(mood(), { partnerId: null })).toBeNull();
  });

  it.each([
    ['mood_types a string', mood({ mood_types: 'happy' })],
    ['mood_types a number', mood({ mood_types: 7 })],
    ['unknown mood_type', mood({ mood_type: 'hangry' })],
    ['missing mood_type', mood({ mood_type: undefined })],
    ['missing created_at', mood({ created_at: undefined })],
    // A null created_at is not tolerated either: PartnerMoodDisplay falls back
    // to `new Date()` and renders it as "Just now", so a forged null is a fake
    // fresh mood rather than a missing timestamp.
    ['null created_at', mood({ created_at: null })],
    ['non-UUID id', mood({ id: 'mood-1' })],
  ])('drops a malformed mood (%s)', (_label, raw) => {
    // A non-array mood_types is the render crash: PartnerMoodView indexes
    // allMoods[0] and maps over it unconditionally.
    expect(parseMoodBroadcast(raw, { partnerId: PARTNER })).toBeNull();
  });

  it.each([['a string', 'hello'], ['a number', 7], ['null', null], ['undefined', undefined]])(
    'drops a non-object mood payload (%s)',
    (_label, raw) => {
      expect(parseMoodBroadcast(raw, { partnerId: PARTNER })).toBeNull();
    }
  );

  it('tolerates a legacy record with no mood_types', () => {
    expect(parseMoodBroadcast(mood({ mood_types: null }), { partnerId: PARTNER })).toMatchObject({
      mood_type: 'happy',
      mood_types: null,
    });
  });
});

describe('parsePartnerEvent', () => {
  const DAY_ID = '66666666-6666-4666-8666-666666666666';
  const known = { partnerId: PARTNER };
  const unknown = { partnerId: null };

  it('names exactly the six events the channel binds', () => {
    expect([...PARTNER_EVENTS]).toEqual([
      'partner_linked',
      'daily_pick',
      'daily_nudge',
      'new_mood',
      'dates_changed',
      'notifications_changed',
    ]);
    expect(DAILY_PICK_EVENT).toBe('daily_pick');
    expect(DAILY_NUDGE_EVENT).toBe('daily_nudge');
  });

  it('returns partner_linked whatever the body and whoever the partner is', () => {
    expect(parsePartnerEvent('partner_linked', {}, unknown)).toEqual({ event: 'partner_linked' });
    expect(parsePartnerEvent('partner_linked', 'junk', known)).toEqual({ event: 'partner_linked' });
    expect(parsePartnerEvent('partner_linked', undefined, known)).toEqual({ event: 'partner_linked' });
  });

  it('returns dates_changed whatever the body and whoever the partner is', () => {
    expect(parsePartnerEvent('dates_changed', {}, unknown)).toEqual({ event: 'dates_changed' });
    expect(parsePartnerEvent('dates_changed', 'junk', known)).toEqual({ event: 'dates_changed' });
  });

  it('returns notifications_changed whatever the body and whoever the partner is', () => {
    expect(parsePartnerEvent('notifications_changed', {}, unknown)).toEqual({
      event: 'notifications_changed',
    });
    expect(parsePartnerEvent('notifications_changed', 'junk', known)).toEqual({
      event: 'notifications_changed',
    });
  });

  it("returns a partner's mood through parseMoodBroadcast", () => {
    const parsed = parsePartnerEvent('new_mood', mood(), known);
    expect(parsed).toEqual({ event: 'new_mood', mood: parseMoodBroadcast(mood(), known) });
  });

  it('drops a mood from a non-partner, a malformed one, and any with no partner known', () => {
    expect(parsePartnerEvent('new_mood', mood({ user_id: OUTSIDER }), known)).toBeNull();
    expect(parsePartnerEvent('new_mood', mood({ mood_type: 42 }), known)).toBeNull();
    expect(parsePartnerEvent('new_mood', mood(), unknown)).toBeNull();
  });

  it('returns a daily pick with its day id', () => {
    expect(parsePartnerEvent('daily_pick', { day_id: DAY_ID }, known)).toEqual({
      event: 'daily_pick',
      day_id: DAY_ID,
    });
  });

  it('strips unknown keys: a choice on the wire is never returned', () => {
    const parsed = parsePartnerEvent('daily_pick', { day_id: DAY_ID, choice: 'this', x: 1 }, known);
    expect(parsed).toStrictEqual({ event: 'daily_pick', day_id: DAY_ID });
  });

  it('drops a daily pick with no partner known', () => {
    expect(parsePartnerEvent('daily_pick', { day_id: DAY_ID }, unknown)).toBeNull();
  });

  it.each([
    ['an empty object', {}],
    ['a non-uuid day_id', { day_id: 'nope' }],
    ['a numeric day_id', { day_id: 1 }],
    ['a null day_id', { day_id: null }],
    ['a string', 'hello'],
    ['null', null],
    ['undefined', undefined],
  ])('drops a daily pick with %s', (_label, raw) => {
    expect(parsePartnerEvent('daily_pick', raw, known)).toBeNull();
  });

  it('returns a daily nudge with its day id, and strips every other key', () => {
    expect(parsePartnerEvent('daily_nudge', { day_id: DAY_ID }, known)).toStrictEqual({
      event: 'daily_nudge',
      day_id: DAY_ID,
    });
    expect(
      parsePartnerEvent('daily_nudge', { day_id: DAY_ID, choice: 'this', x: 1 }, known)
    ).toStrictEqual({ event: 'daily_nudge', day_id: DAY_ID });
  });

  it('drops a daily nudge with no partner known', () => {
    expect(parsePartnerEvent('daily_nudge', { day_id: DAY_ID }, unknown)).toBeNull();
  });

  it.each([
    ['an empty object', {}],
    ['a non-uuid day_id', { day_id: 'nope' }],
    ['a numeric day_id', { day_id: 1 }],
    ['a null day_id', { day_id: null }],
    ['a string', 'hello'],
    ['null', null],
    ['undefined', undefined],
  ])('drops a daily nudge with %s', (_label, raw) => {
    expect(parsePartnerEvent('daily_nudge', raw, known)).toBeNull();
  });

  it('drops an event it does not know', () => {
    expect(parsePartnerEvent('daily_poke', { day_id: DAY_ID }, known)).toBeNull();
  });
});
