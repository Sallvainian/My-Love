-- ============================================
-- pgTAP: the sender edits a love note's words for 15 minutes (LNED-DB-001 ..)
--
-- Epic 18, story 1 (20261205000000_love_notes_edit.sql). The one write path
-- to a stored note is edit_love_note, a thin wrapper over the internal
-- record_love_note_edit, which takes the edit's instant so the 15 minutes can
-- be tested either side of their end.
--
--   INV-1  only the sender: the partner, a caller who is not signed in and a
--          missing note are refused, and the row is unchanged
--   INV-2  words only: an accepted edit changes `content` and `edited_at` and
--          no other column; the sender's direct UPDATE naming the sender, the
--          receiver, the picture, the stored time or the reply's day changes
--          nothing; words only of whitespace (spaces, newlines, tabs) or over
--          1,000 characters are refused
--          a picture sent with no words is refused new words, and stays as
--          stored (20261205020000_love_note_edit_needs_stored_words.sql)
--   INV-3  15 minutes from `created_at`: +14:59 accepted, +15:01 refused;
--          edits at +5 and +10 minutes stored, then +15:01 refused (the window
--          never restarts); the sender's own insert naming a `created_at` a
--          day ahead and an `edited_at` is stored at now() with no
--          `edited_at`, and its edit at +15:01 is refused, while the service
--          role's insert keeps the stored time it names
--          (20261205010000_love_notes_server_times.sql)
--   INV-4  an accepted edit leaves the note's bell line as it was, row for row
--          (`notifications`), and queues no push (`net.http_request_queue`)
--   grants the internal function is not executable by `authenticated` or
--          `anon`; the wrapper is executable by `authenticated`, not `anon`
--
-- Direct UPDATEs stay refused for both people: 60_love_notes_no_edit.sql.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(36);

create or replace function tests.create_test_user(test_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare user_id uuid;
begin
  user_id := gen_random_uuid();
  insert into auth.users (id, instance_id, email, encrypted_password, aud, role, email_confirmed_at, created_at, updated_at, confirmation_token)
  values (user_id, '00000000-0000-0000-0000-000000000000', test_email, extensions.crypt('password123', extensions.gen_salt('bf')), 'authenticated', 'authenticated', now(), now(), now(), '');
  insert into public.users (id, email) values (user_id, test_email) on conflict (id) do nothing;
  return user_id;
end; $$;

create or replace function tests.authenticate_as(test_user_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', test_user_id::text, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
end; $$;

-- Every column of a note, read as the table owner, where row level security
-- does not apply.
create or replace function tests.note_row(p_id uuid)
returns jsonb language sql set search_path = '' as $$
  select to_jsonb(n) from public.love_notes n where n.id = p_id;
$$;

grant execute on all functions in schema tests to authenticated, anon;

-- The sender and the recipient are partners.
do $$
declare
  s uuid := tests.create_test_user('lned-sender@example.com');
  r uuid := tests.create_test_user('lned-recipient@example.com');
begin
  update public.users set partner_id = r where id = s;
  update public.users set partner_id = s where id = r;
  perform set_config('tests.sender', s::text, false);
  perform set_config('tests.recipient', r::text, false);
  -- A day of the pair, for the direct UPDATE below to name as the reply's day
  perform set_config('tests.day',
    (public.assign_couple_day(least(s, r), greatest(s, r), date '2030-01-01')).id::text, false);
end $$;

-- A note stored now (the wrapper's now() is this transaction's start), with a
-- picture, a written time and words, inserted as the table owner so the
-- created_at below can be set. Notes 2 to 4 are stored at a fixed instant for
-- the window cases, which pass their own instants.
insert into public.love_notes (id, from_user_id, to_user_id, content, image_url, written_at, created_at)
values
  ('62000000-0000-4000-8000-000000000001', current_setting('tests.sender')::uuid,
   current_setting('tests.recipient')::uuid, 'as first written', 'lned/sender/one.jpg',
   now() - interval '1 hour', now()),
  ('62000000-0000-4000-8000-000000000002', current_setting('tests.sender')::uuid,
   current_setting('tests.recipient')::uuid, 'window note', null, null,
   timestamptz '2030-01-01 12:00:00+00'),
  ('62000000-0000-4000-8000-000000000003', current_setting('tests.sender')::uuid,
   current_setting('tests.recipient')::uuid, 'late note', null, null,
   timestamptz '2030-01-01 12:00:00+00'),
  ('62000000-0000-4000-8000-000000000004', current_setting('tests.sender')::uuid,
   current_setting('tests.recipient')::uuid, 'repeat note', null, null,
   timestamptz '2030-01-01 12:00:00+00');

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
select ok(
  not has_function_privilege('authenticated', 'public.record_love_note_edit(uuid, uuid, text, timestamptz)', 'EXECUTE'),
  'LNED-DB-001: authenticated cannot execute record_love_note_edit'
);
select ok(
  not has_function_privilege('anon', 'public.record_love_note_edit(uuid, uuid, text, timestamptz)', 'EXECUTE'),
  'LNED-DB-002: anon cannot execute record_love_note_edit'
);
select ok(
  has_function_privilege('authenticated', 'public.edit_love_note(uuid, text)', 'EXECUTE'),
  'LNED-DB-003: authenticated can execute edit_love_note'
);
select ok(
  not has_function_privilege('anon', 'public.edit_love_note(uuid, text)', 'EXECUTE'),
  'LNED-DB-004: anon cannot execute edit_love_note'
);

-- ---------------------------------------------------------------------------
-- INV-1: only the sender
-- ---------------------------------------------------------------------------
select set_config('tests.before', tests.note_row('62000000-0000-4000-8000-000000000001')::text, false);

select tests.authenticate_as(current_setting('tests.recipient')::uuid);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', 'changed by the partner')$$,
  'P0002',
  'Love note not found',
  'LNED-DB-005: the partner''s edit is refused as a note not found'
);

select tests.authenticate_as(current_setting('tests.sender')::uuid);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-0000000000ff', 'no such note')$$,
  'P0002',
  'Love note not found',
  'LNED-DB-006: an edit of a missing note is refused'
);

-- Signed in as no one: the authenticated role with no subject...
reset role;
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', 'no subject')$$,
  '42501',
  'Authentication required',
  'LNED-DB-007: a caller with no user is refused'
);

-- ...and the anon role, which holds no grant on the wrapper.
reset role;
select set_config('role', 'anon', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', 'anon')$$,
  '42501',
  null,
  'LNED-DB-008: an anonymous caller cannot run the edit'
);

reset role;
select is(
  tests.note_row('62000000-0000-4000-8000-000000000001'),
  current_setting('tests.before')::jsonb,
  'LNED-DB-009: and the note is as stored after every refused edit'
);

-- ---------------------------------------------------------------------------
-- INV-2: words only
-- ---------------------------------------------------------------------------
select tests.authenticate_as(current_setting('tests.sender')::uuid);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', '')$$,
  '22023',
  null,
  'LNED-DB-010: empty words are refused'
);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', '   ')$$,
  '22023',
  null,
  'LNED-DB-011: words of spaces only are refused'
);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', E'\n\t \r\n')$$,
  '22023',
  null,
  'LNED-DB-028: words of newlines, tabs and spaces only are refused'
);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000001', repeat('a', 1001))$$,
  '22023',
  null,
  'LNED-DB-012: words of 1,001 characters are refused'
);

-- The sender's direct UPDATE of every other column a note has: love_notes
-- has no UPDATE policy, so it matches no row.
select is_empty(
  $$update public.love_notes
       set from_user_id = current_setting('tests.recipient')::uuid,
           to_user_id = current_setting('tests.sender')::uuid,
           image_url = 'lned/sender/other.jpg',
           created_at = now() - interval '1 day',
           couple_day_id = current_setting('tests.day')::uuid
     where id = '62000000-0000-4000-8000-000000000001'
    returning id$$,
  'LNED-DB-029: the sender''s UPDATE of the sender, receiver, picture, stored time and reply''s day returns no row'
);

reset role;
select is(
  tests.note_row('62000000-0000-4000-8000-000000000001'),
  current_setting('tests.before')::jsonb,
  'LNED-DB-013: and the note is as stored after the refused words and the refused UPDATE'
);

-- The bell line and push requests the note's sending made, before the edit.
-- The line is compared whole: `notifications` is unique per note, so a count
-- could not see a line put back unread or moved in time.
select set_config('tests.lines_before', (
  select coalesce(jsonb_agg(to_jsonb(n) order by n.id), '[]'::jsonb)::text
    from public.notifications n
   where n.love_note_id = '62000000-0000-4000-8000-000000000001'
), false);
select set_config('tests.pushes_before', (
  select count(*)::text from net.http_request_queue q
   where convert_from(q.body, 'UTF8')::jsonb ->> 'note_id' = '62000000-0000-4000-8000-000000000001'
), false);

select tests.authenticate_as(current_setting('tests.sender')::uuid);
select results_eq(
  $$select content, edited_at from public.edit_love_note('62000000-0000-4000-8000-000000000001', repeat('b', 1000))$$,
  $$values (repeat('b', 1000), now())$$,
  'LNED-DB-014: the sender''s edit of 1,000 characters is accepted and returns the words and now()'
);

reset role;
select is(
  tests.note_row('62000000-0000-4000-8000-000000000001') - 'content' - 'edited_at',
  current_setting('tests.before')::jsonb - 'content' - 'edited_at',
  'LNED-DB-015: every column but content and edited_at is as stored'
);
select is(
  (tests.note_row('62000000-0000-4000-8000-000000000001') ->> 'content'),
  repeat('b', 1000),
  'LNED-DB-016: content holds the new words'
);
select ok(
  current_setting('tests.before')::jsonb -> 'edited_at' = 'null'::jsonb
    and (tests.note_row('62000000-0000-4000-8000-000000000001') ->> 'edited_at')::timestamptz = now(),
  'LNED-DB-017: edited_at was null and now holds the edit''s instant'
);

-- ---------------------------------------------------------------------------
-- INV-4: no alert
-- ---------------------------------------------------------------------------
select ok(
  current_setting('tests.pushes_before')::int = 1,
  'LNED-DB-018: premise: the note''s sending queued its one push'
);
select ok(
  jsonb_array_length(current_setting('tests.lines_before')::jsonb) = 1,
  'LNED-DB-030: premise: the note''s sending gave the recipient one bell line'
);
select is(
  (select coalesce(jsonb_agg(to_jsonb(n) order by n.id), '[]'::jsonb)
     from public.notifications n
    where n.love_note_id = '62000000-0000-4000-8000-000000000001'),
  current_setting('tests.lines_before')::jsonb,
  'LNED-DB-019: the edit left the note''s bell line as it was, row for row'
);
select is(
  (select count(*)::int from net.http_request_queue q
    where convert_from(q.body, 'UTF8')::jsonb ->> 'note_id' = '62000000-0000-4000-8000-000000000001'),
  current_setting('tests.pushes_before')::int,
  'LNED-DB-020: the edit queued no push'
);

-- ---------------------------------------------------------------------------
-- INV-3: fifteen minutes from created_at
-- ---------------------------------------------------------------------------
select lives_ok(
  $$select * from public.record_love_note_edit(current_setting('tests.sender')::uuid,
      '62000000-0000-4000-8000-000000000002', 'at 14:59',
      timestamptz '2030-01-01 12:00:00+00' + interval '14 minutes 59 seconds')$$,
  'LNED-DB-021: an edit 14 minutes 59 seconds after the note was stored is accepted'
);
select throws_ok(
  $$select * from public.record_love_note_edit(current_setting('tests.sender')::uuid,
      '62000000-0000-4000-8000-000000000003', 'at 15:01',
      timestamptz '2030-01-01 12:00:00+00' + interval '15 minutes 1 second')$$,
  'LN001',
  'love note can no longer be edited',
  'LNED-DB-022: an edit 15 minutes 1 second after the note was stored is refused'
);
select is(
  (select content || '|' || coalesce(edited_at::text, 'never') from public.love_notes
    where id = '62000000-0000-4000-8000-000000000003'),
  'late note|never',
  'LNED-DB-023: and the late note is unchanged'
);

select lives_ok(
  $$select * from public.record_love_note_edit(current_setting('tests.sender')::uuid,
      '62000000-0000-4000-8000-000000000004', 'at five',
      timestamptz '2030-01-01 12:00:00+00' + interval '5 minutes')$$,
  'LNED-DB-024: an edit at 5 minutes is accepted'
);
select lives_ok(
  $$select * from public.record_love_note_edit(current_setting('tests.sender')::uuid,
      '62000000-0000-4000-8000-000000000004', 'at ten',
      timestamptz '2030-01-01 12:00:00+00' + interval '10 minutes')$$,
  'LNED-DB-025: a second edit at 10 minutes is accepted'
);
select throws_ok(
  $$select * from public.record_love_note_edit(current_setting('tests.sender')::uuid,
      '62000000-0000-4000-8000-000000000004', 'at 15:01',
      timestamptz '2030-01-01 12:00:00+00' + interval '15 minutes 1 second')$$,
  'LN001',
  'love note can no longer be edited',
  'LNED-DB-026: a third edit at 15 minutes 1 second is refused: the window never restarted'
);
select is(
  (select content || '|' || edited_at::text from public.love_notes
    where id = '62000000-0000-4000-8000-000000000004'),
  'at ten|' || (timestamptz '2030-01-01 12:00:00+00' + interval '10 minutes')::text,
  'LNED-DB-027: the note keeps the second edit''s words and instant'
);

-- ---------------------------------------------------------------------------
-- INV-3: the server sets the stored time a person's insert names
-- ---------------------------------------------------------------------------
select tests.authenticate_as(current_setting('tests.sender')::uuid);
insert into public.love_notes (id, from_user_id, to_user_id, content, created_at, edited_at)
values ('62000000-0000-4000-8000-000000000005', current_setting('tests.sender')::uuid,
        current_setting('tests.recipient')::uuid, 'forged time',
        now() + interval '1 day', now() + interval '1 day');

reset role;
select is(
  (tests.note_row('62000000-0000-4000-8000-000000000005') ->> 'created_at')::timestamptz,
  now(),
  'LNED-DB-031: the sender''s insert naming a created_at a day ahead is stored at now()'
);
select ok(
  tests.note_row('62000000-0000-4000-8000-000000000005') -> 'edited_at' = 'null'::jsonb,
  'LNED-DB-032: and the edited_at it named is not stored'
);
select throws_ok(
  $$select * from public.record_love_note_edit(current_setting('tests.sender')::uuid,
      '62000000-0000-4000-8000-000000000005', 'a day later',
      now() + interval '15 minutes 1 second')$$,
  'LN001',
  'love note can no longer be edited',
  'LNED-DB-033: so its edit 15 minutes 1 second after now() is refused'
);

-- The service role (the suites' seeds) keeps the stored time it names
select set_config('role', 'service_role', true);
insert into public.love_notes (id, from_user_id, to_user_id, content, created_at)
values ('62000000-0000-4000-8000-000000000006', current_setting('tests.sender')::uuid,
        current_setting('tests.recipient')::uuid, 'seeded time',
        timestamptz '2030-01-01 12:00:00+00');
reset role;
select is(
  (tests.note_row('62000000-0000-4000-8000-000000000006') ->> 'created_at')::timestamptz,
  timestamptz '2030-01-01 12:00:00+00',
  'LNED-DB-034: the service role''s insert keeps the created_at it names'
);

-- ---------------------------------------------------------------------------
-- INV-2: a picture sent with no words gains none
-- ---------------------------------------------------------------------------
insert into public.love_notes (id, from_user_id, to_user_id, content, image_url, created_at)
values ('62000000-0000-4000-8000-000000000007', current_setting('tests.sender')::uuid,
        current_setting('tests.recipient')::uuid, '', 'lned/sender/alone.jpg', now());
select set_config('tests.picture_before', tests.note_row('62000000-0000-4000-8000-000000000007')::text, false);

select tests.authenticate_as(current_setting('tests.sender')::uuid);
select throws_ok(
  $$select * from public.edit_love_note('62000000-0000-4000-8000-000000000007', 'words added later')$$,
  '22023',
  'A love note sent without words cannot be edited',
  'LNED-DB-035: the sender''s edit giving words to a picture sent with none is refused'
);

reset role;
select is(
  tests.note_row('62000000-0000-4000-8000-000000000007'),
  current_setting('tests.picture_before')::jsonb,
  'LNED-DB-036: and the picture note is as stored'
);

select * from finish();

rollback;
