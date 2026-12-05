-- ============================================
-- pgTAP: nobody can edit a stored love note (LNE-DB-001 .. 006)
--
-- The whole-app trace (2026-12-03, NOTES-15) found the rule proven only by a
-- list of policy names (26_love_notes_and_users_policies.sql): no test tried
-- an UPDATE. public.love_notes has row level security on, a SELECT and an
-- INSERT policy and no UPDATE policy, while `authenticated` holds the UPDATE
-- grant. So an UPDATE raises nothing: it matches no row.
--
-- Each half (the sender's, the recipient's) first reads the note as that
-- person, which shows the UPDATE's WHERE names a row they can see, then runs
-- the UPDATE and expects no row back, then reads the row as the table owner
-- and compares every column with what was stored just before the attempt.
-- The two halves are apart on purpose. Since epic 18's story 1 a sender edits
-- a note's words only through the edit_love_note function
-- (20261205000000_love_notes_edit.sql, tested in 62_love_notes_edit.sql),
-- never by a direct UPDATE, so both halves still hold: the table has no UPDATE
-- policy for anyone.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(6);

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

-- Every column of the note, read as whoever calls it. Called only as the
-- table owner here, where row level security does not apply.
create or replace function tests.stored_note()
returns jsonb language sql set search_path = '' as $$
  select to_jsonb(n) from public.love_notes n
   where n.id = current_setting('tests.note')::uuid;
$$;

grant execute on all functions in schema tests to authenticated, anon;

-- The sender and the recipient are partners.
do $$
declare
  s uuid := tests.create_test_user('lne-sender@example.com');
  r uuid := tests.create_test_user('lne-recipient@example.com');
begin
  update public.users set partner_id = r where id = s;
  update public.users set partner_id = s where id = r;
  perform set_config('tests.sender', s::text, false);
  perform set_config('tests.recipient', r::text, false);
end $$;

-- The note is sent the way the app sends one: by its sender, signed in.
select tests.authenticate_as(current_setting('tests.sender')::uuid);

insert into public.love_notes (id, from_user_id, to_user_id, content, image_url)
values (
  '60000000-0000-4000-8000-000000000001',
  current_setting('tests.sender')::uuid,
  current_setting('tests.recipient')::uuid,
  'as first written',
  'lne/sender/one.jpg'
);
select set_config('tests.note', '60000000-0000-4000-8000-000000000001', false);

-- ---------------------------------------------------------------------------
-- The sender
-- ---------------------------------------------------------------------------
reset role;
select set_config('tests.before_sender', tests.stored_note()::text, false);

select tests.authenticate_as(current_setting('tests.sender')::uuid);

select is(
  (select content from public.love_notes where id = current_setting('tests.note')::uuid),
  'as first written',
  'LNE-DB-001: the sender reads the note'
);

select is_empty(
  $$update public.love_notes set content = 'changed by the sender'
     where id = current_setting('tests.note')::uuid
    returning id, content$$,
  'LNE-DB-002: the sender''s UPDATE of the note returns no row'
);

reset role;
select is(
  tests.stored_note(),
  current_setting('tests.before_sender')::jsonb,
  'LNE-DB-003: and the stored note is as it was before the sender''s attempt'
);

-- ---------------------------------------------------------------------------
-- The recipient
-- ---------------------------------------------------------------------------
select set_config('tests.before_recipient', tests.stored_note()::text, false);

select tests.authenticate_as(current_setting('tests.recipient')::uuid);

select is(
  (select content from public.love_notes where id = current_setting('tests.note')::uuid),
  (current_setting('tests.before_recipient')::jsonb ->> 'content'),
  'LNE-DB-004: the recipient reads the note'
);

select is_empty(
  $$update public.love_notes set content = 'changed by the recipient'
     where id = current_setting('tests.note')::uuid
    returning id, content$$,
  'LNE-DB-005: the recipient''s UPDATE of the note returns no row'
);

reset role;
select is(
  tests.stored_note(),
  current_setting('tests.before_recipient')::jsonb,
  'LNE-DB-006: and the stored note is as it was before the recipient''s attempt'
);

select * from finish();

rollback;
