-- ============================================
-- pgTAP: partner-only love notes (LNP2-DB-001 .. 019)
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

select plan(19);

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

-- ============================================
-- A note may name a day, but only its own couple's (20261128140000, AD-14)
-- ============================================
insert into public.daily_questions (this_text, that_text) values ('LNP2 tea', 'LNP2 coffee');

insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select
  least(current_setting('tests.alice')::uuid, current_setting('tests.bob')::uuid),
  greatest(current_setting('tests.alice')::uuid, current_setting('tests.bob')::uuid),
  date '2033-03-01',
  (select id from public.daily_questions where this_text = 'LNP2 tea'),
  1,
  current_setting('tests.alice')::uuid;
select set_config('tests.own_day', (
  select id::text from public.couple_days
  where day = date '2033-03-01'
    and user_a = least(current_setting('tests.alice')::uuid, current_setting('tests.bob')::uuid)
), false);

insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select
  least(current_setting('tests.dave')::uuid, (select id from public.users where email = 'lnp2-erin@test.local')),
  greatest(current_setting('tests.dave')::uuid, (select id from public.users where email = 'lnp2-erin@test.local')),
  date '2033-03-01',
  (select id from public.daily_questions where this_text = 'LNP2 tea'),
  1,
  current_setting('tests.dave')::uuid;
select set_config('tests.other_day', (
  select id::text from public.couple_days
  where day = date '2033-03-01'
    and user_a in (current_setting('tests.dave')::uuid, (select id from public.users where email = 'lnp2-erin@test.local'))
), false);

select ok(
  strpos(
    (select with_check from pg_policies
      where schemaname = 'public' and tablename = 'love_notes'
        and policyname = 'love_notes_sender_to_partner_insert'),
    'couple_day_in_pair'
  ) > 0,
  'LNP2-DB-011: the insert predicate checks a named day through couple_day_in_pair'
);

select tests.authenticate_as(current_setting('tests.alice')::uuid);

select lives_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, couple_day_id)
    values (current_setting('tests.alice')::uuid, current_setting('tests.bob')::uuid, 'about our day', current_setting('tests.own_day')::uuid)$$,
  'LNP2-DB-012: a note naming the couple''s own day is accepted'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, couple_day_id)
    values (current_setting('tests.alice')::uuid, current_setting('tests.bob')::uuid, 'about their day', current_setting('tests.other_day')::uuid)$$,
  '42501', null,
  'LNP2-DB-013: a note naming another couple''s day is refused'
);

select tests.authenticate_as(current_setting('tests.bob')::uuid);

select lives_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, couple_day_id)
    values (current_setting('tests.bob')::uuid, current_setting('tests.alice')::uuid, 'about our day, from the other side', current_setting('tests.own_day')::uuid)$$,
  'LNP2-DB-014: the partner with the higher or lower id order is accepted too'
);

-- The helper is executable by `authenticated`, so it is callable as an RPC: a
-- third user asking about Alice and Bob's day learns nothing.
select tests.authenticate_as(current_setting('tests.carol')::uuid);

select is(
  public.couple_day_in_pair(
    current_setting('tests.own_day')::uuid,
    current_setting('tests.alice')::uuid,
    current_setting('tests.bob')::uuid
  ),
  false,
  'LNP2-DB-016: a user outside the pair gets false from couple_day_in_pair for the pair''s own day'
);

reset role;
select has_column(
  'public', 'love_notes_visible', 'couple_day_id',
  'LNP2-DB-015: love_notes_visible carries couple_day_id'
);

-- ============================================
-- A note outlives the day it names (20261128140000: on delete set null). The
-- day is deleted as the superuser, as the bot account's day reset deletes one.
-- ============================================
select is(
  (select count(*)::int from public.love_notes
    where couple_day_id = current_setting('tests.own_day')::uuid),
  2,
  'LNP2-DB-017: premise, both stored notes name the couple''s day'
);

delete from public.couple_days where id = current_setting('tests.own_day')::uuid;

select is(
  (select count(*)::int from public.couple_days
    where id = current_setting('tests.own_day')::uuid),
  0,
  'LNP2-DB-018: the day the notes named is deleted'
);

select results_eq(
  $$select content, couple_day_id from public.love_notes
    where content like 'about our day%' order by content$$,
  $$values ('about our day'::text, null::uuid),
           ('about our day, from the other side'::text, null::uuid)$$,
  'LNP2-DB-019: both notes are still stored, each as a note that names no day'
);

select * from finish();

rollback;
