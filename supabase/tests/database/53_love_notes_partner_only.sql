-- ============================================
-- pgTAP: partner-only love notes (LNP2-DB-001 .. 010)
--
-- 20261128130000_love_notes_partner_only_insert.sql accepts a love_notes
-- INSERT only when the caller is the sender AND the recipient is the caller's
-- current partner. The behavioural half runs as the `authenticated` role with
-- a real `sub` claim, the shape the app's client presents.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run. If you add, rename or drop a love_notes policy, the array in
-- 26_love_notes_and_users_policies.sql must change in the same commit.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(10);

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

grant execute on all functions in schema tests to authenticated, anon;

-- Alice and Bob are partners; Carol is a stranger with no partner; Dave and
-- Erin are another couple.
do $$
declare
  a uuid := tests.create_test_user('lnp2-alice@test.local');
  b uuid := tests.create_test_user('lnp2-bob@test.local');
  c uuid := tests.create_test_user('lnp2-carol@test.local');
  d uuid := tests.create_test_user('lnp2-dave@test.local');
  e uuid := tests.create_test_user('lnp2-erin@test.local');
begin
  update public.users set partner_id = b where id = a;
  update public.users set partner_id = a where id = b;
  update public.users set partner_id = e where id = d;
  update public.users set partner_id = d where id = e;
  perform set_config('tests.alice', a::text, false);
  perform set_config('tests.bob', b::text, false);
  perform set_config('tests.carol', c::text, false);
  perform set_config('tests.dave', d::text, false);
end $$;

-- Metadata
select policy_cmd_is(
  'public'::name, 'love_notes'::name, 'love_notes_sender_to_partner_insert'::name, 'INSERT',
  'LNP2-DB-001: the partner-recipient policy is INSERT only'
);

select policy_roles_are(
  'public'::name, 'love_notes'::name, 'love_notes_sender_to_partner_insert'::name,
  array['authenticated'],
  'LNP2-DB-002: the insert policy is restricted to authenticated'
);

select is(
  (select permissive from pg_policies
    where schemaname = 'public' and tablename = 'love_notes'
      and policyname = 'love_notes_sender_to_partner_insert'),
  'PERMISSIVE',
  'LNP2-DB-003: the insert policy is PERMISSIVE'
);

select ok(
  strpos(
    (select with_check from pg_policies
      where schemaname = 'public' and tablename = 'love_notes'
        and policyname = 'love_notes_sender_to_partner_insert'),
    'get_my_partner_id'
  ) > 0,
  'LNP2-DB-004: the insert predicate derives the recipient from get_my_partner_id()'
);

-- Behaviour, as Alice
select tests.authenticate_as(current_setting('tests.alice')::uuid);

select lives_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content)
    values (current_setting('tests.alice')::uuid, current_setting('tests.bob')::uuid, 'to my partner')$$,
  'LNP2-DB-005: a note to the caller''s partner is accepted'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content)
    values (current_setting('tests.alice')::uuid, current_setting('tests.carol')::uuid, 'to a stranger')$$,
  '42501', null,
  'LNP2-DB-006: a note to an account that is not the caller''s partner is refused'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content)
    values (current_setting('tests.alice')::uuid, current_setting('tests.dave')::uuid, 'to someone else''s partner')$$,
  '42501', null,
  'LNP2-DB-007: a note to another couple''s member is refused'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content)
    values (current_setting('tests.bob')::uuid, current_setting('tests.alice')::uuid, 'forged sender')$$,
  '42501', null,
  'LNP2-DB-008: a note naming another sender is refused'
);

-- Behaviour, as Carol, who has no partner
select tests.authenticate_as(current_setting('tests.carol')::uuid);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content)
    values (current_setting('tests.carol')::uuid, current_setting('tests.alice')::uuid, 'from a stranger')$$,
  '42501', null,
  'LNP2-DB-009: a caller with no partner can store no note, whoever it names'
);

-- Back to the superuser to read what was stored, bypassing RLS
reset role;
select is(
  (select count(*)::int from public.love_notes
    where from_user_id = current_setting('tests.alice')::uuid),
  1,
  'LNP2-DB-010: only the note to the partner was stored'
);

select * from finish();

rollback;
