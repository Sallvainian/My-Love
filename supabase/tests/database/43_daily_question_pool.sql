-- ============================================
-- pgTAP: the coach's pool of at least 500 questions (20261106000500)
--
-- Story 6.4 of architecture-daily-question (epic R5). Pinned here, over the
-- rows whose id starts with `da11e000-` (the seed; the three coach rows E2E
-- inserted before story 6.10 and any other stack data are not counted):
--   * the pool holds at least 500 questions, all coach rows (user_a null), and
--     exactly 520 of them (POOL-012; trace item DAILY-02);
--   * the option rules: trimmed, 1-40 characters, differ ignoring case, printable
--     ASCII only, no trailing `?`;
--   * no question repeats as an unordered pair ignoring case;
--   * with only the seed (and no test rows) a linked pair's get_daily_day answers
--     {status: ok} with a seeded question, never P0002;
--   * a draw over exactly the seeded pool uses every question once in cycle 1
--     before cycle 2 opens with a seeded question;
--   * the draw is random: it follows the seeded generator, so one seed draws the
--     same questions again and another seed draws others, which a fixed order
--     cannot do (POOL-013, POOL-014; trace item DAILY-02);
--   * the pick that opens a new cycle, once every question is used, is random
--     in the same way (POOL-015, POOL-016).
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(16);

create or replace function tests.create_test_user(test_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare user_id uuid;
begin
  user_id := gen_random_uuid();
  insert into auth.users (id, instance_id, email, encrypted_password, aud, role, email_confirmed_at, created_at, updated_at, confirmation_token)
  values (user_id, '00000000-0000-0000-0000-000000000000', test_email, extensions.crypt('password123', extensions.gen_salt('bf')), 'authenticated', 'authenticated', now(), now(), now(), '');
  insert into public.users (id, email, display_name) values (user_id, test_email, 'Pool ' || left(test_email, 6))
    on conflict (id) do nothing;
  return user_id;
end; $$;

create or replace function tests.authenticate_as(test_user_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', test_user_id::text, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
end; $$;

grant execute on all functions in schema tests to authenticated, anon;

-- a_id < b_id, so A is couple_days.user_a. They are one linked pair.
create temporary table t_ids as
with u as (
  select
    tests.create_test_user('pool-1@example.com') as x,
    tests.create_test_user('pool-2@example.com') as y
)
select least(x, y) as a_id, greatest(x, y) as b_id from u;

grant select on t_ids to authenticated, anon, service_role;

update public.users set partner_id = (select b_id from t_ids) where id = (select a_id from t_ids);
update public.users set partner_id = (select a_id from t_ids) where id = (select b_id from t_ids);

-- A coach row outside the seed prefix, standing in for the rows E2E inserted on
-- local stacks before story 6.10: the seed tests must not count it.
insert into public.daily_questions (id, this_text, that_text) values
  ('00000000-0000-4000-8000-00000000d0f0', 'Stand-in one', 'Stand-in two');

-- ============================================
-- The seed: count, coach rows, option rules
-- ============================================
select cmp_ok(
  (select count(*)::int from public.daily_questions where id::text like 'da11e000-%'),
  '>=',
  500,
  'POOL-001: the seed holds at least 500 questions'
);

select is(
  (select count(*)::int from public.daily_questions where id::text like 'da11e000-%'),
  520,
  'POOL-012: the seed holds exactly 520 questions'
);

select is(
  (select count(*)::int from public.daily_questions
   where id::text like 'da11e000-%'
     and (user_a is not null or user_b is not null or target_day is not null or source_day_id is not null)),
  0,
  'POOL-002: every seeded question is a coach row'
);

select is(
  (select count(*)::int from public.daily_questions
   where id::text like 'da11e000-%'
     and (this_text <> btrim(this_text) or that_text <> btrim(that_text)
          or char_length(this_text) not between 1 and 40
          or char_length(that_text) not between 1 and 40
          or lower(this_text) = lower(that_text))),
  0,
  'POOL-003: every seeded option is trimmed, 1-40 characters and differs from its pair ignoring case'
);

select is(
  (select count(*)::int from public.daily_questions
   where id::text like 'da11e000-%'
     and (this_text !~ '^[\x20-\x7e]+$' or that_text !~ '^[\x20-\x7e]+$'
          or this_text ~ '\?$' or that_text ~ '\?$')),
  0,
  'POOL-004: every seeded option is printable ASCII and does not end in a question mark'
);

select is(
  (select count(*)::int from (
     select distinct least(lower(this_text), lower(that_text)), greatest(lower(this_text), lower(that_text))
     from public.daily_questions where id::text like 'da11e000-%'
   ) p),
  (select count(*)::int from public.daily_questions where id::text like 'da11e000-%'),
  'POOL-005: no seeded question repeats as an unordered pair ignoring case'
);

select is(
  (select count(*)::int from public.daily_questions
   where id::text like 'da11e000-%'
     and id::text !~ '^da11e000-0000-4000-8000-[0-9]{12}$'),
  0,
  'POOL-006: every seeded id follows the fixed scheme'
);

-- ============================================
-- get_daily_day over the seed alone
-- ============================================
delete from public.couple_days;
delete from public.daily_questions where user_a is null and id::text not like 'da11e000-%';

select tests.authenticate_as((select a_id from t_ids));
select set_config('tests.res', public.get_daily_day('UTC', 0, now())::text, false);
reset role;

select is(
  current_setting('tests.res')::jsonb ->> 'status',
  'ok',
  'POOL-007: a linked pair with no test rows gets {status: ok}, not P0002'
);

select ok(
  (select cd.question_id::text like 'da11e000-%'
   from public.couple_days cd
   where cd.user_a = (select a_id from t_ids) and cd.user_b = (select b_id from t_ids)),
  'POOL-008: the day asks a seeded question'
);

-- ============================================
-- A full cycle over exactly the seeded pool
-- ============================================
delete from public.couple_days;

select set_config('tests.n', (select count(*)::text from public.daily_questions where user_a is null), false);

do $$
declare
  v_a uuid := (select a_id from t_ids);
  v_b uuid := (select b_id from t_ids);
  v_n integer := current_setting('tests.n')::integer;
  i integer;
begin
  for i in 0..v_n - 1 loop
    perform public.assign_couple_day(v_a, v_b, date '2031-01-01' + i);
  end loop;
end $$;

select is(
  (select count(distinct question_id)::text || '/' || max(cycle)::text || '/' || count(*)::text
   from public.couple_days
   where user_a = (select a_id from t_ids) and user_b = (select b_id from t_ids)),
  current_setting('tests.n') || '/1/' || current_setting('tests.n'),
  'POOL-009: N consecutive days draw N distinct questions, all in cycle 1'
);

select is(
  (select count(*)::int from public.daily_questions q
   where q.id::text like 'da11e000-%'
     and not exists (
       select 1 from public.couple_days cd
       where cd.user_a = (select a_id from t_ids) and cd.user_b = (select b_id from t_ids)
         and cd.question_id = q.id
     )),
  0,
  'POOL-010: every seeded question was used once the cycle is done'
);

select public.assign_couple_day(
  (select a_id from t_ids), (select b_id from t_ids),
  date '2031-01-01' + current_setting('tests.n')::integer
);

select is(
  (select cd.cycle::text || '/' || (cd.question_id::text like 'da11e000-%')::text
   from public.couple_days cd
   where cd.user_a = (select a_id from t_ids) and cd.user_b = (select b_id from t_ids)
     and cd.day = date '2031-01-01' + current_setting('tests.n')::integer),
  '2/true',
  'POOL-011: day N + 1 opens cycle 2 with a seeded question'
);

-- ============================================
-- The draw is random
-- ============================================
-- random() follows setseed, so the pair's first five days are drawn three times
-- from an empty history: twice under one seed and once under another. Nothing
-- here is compared against chance. One worker and one cached plan keep the
-- order rows reach random() in the same for every draw.
set local max_parallel_workers_per_gather = 0;
set local plan_cache_mode = force_generic_plan;

-- The pair's days are deleted, the generator is seeded, and five days are
-- drawn: the questions, in the order drawn.
create or replace function pg_temp.first_five(p_seed double precision) returns uuid[]
language plpgsql as $$
declare
  v_a uuid := (select a_id from t_ids);
  v_b uuid := (select b_id from t_ids);
  i integer;
begin
  delete from public.couple_days where user_a = v_a and user_b = v_b;
  perform setseed(p_seed);
  for i in 0..4 loop
    perform public.assign_couple_day(v_a, v_b, date '2032-01-01' + i);
  end loop;
  return (select array_agg(cd.question_id order by cd.day)
            from public.couple_days cd where cd.user_a = v_a and cd.user_b = v_b);
end $$;

create temporary table t_draws as select pg_temp.first_five(0.1) as first_draw;
alter table t_draws add column same_seed uuid[], add column other_seed uuid[];
update t_draws set same_seed = pg_temp.first_five(0.1);
update t_draws set other_seed = pg_temp.first_five(0.9);

-- Fails when the draw stops following setseed, which is what keeps POOL-014 free of chance.
select is(
  (select same_seed from t_draws),
  (select first_draw from t_draws),
  'POOL-013: the same seed draws the same five questions again, so the draw follows the random generator'
);

select isnt(
  (select other_seed from t_draws),
  (select first_draw from t_draws),
  'POOL-014: another seed draws other questions, so the order is not fixed'
);

-- The pick that opens a new cycle is a second query in assign_couple_day. The
-- pair's first cycle is filled, one day for every question in the pool, so the
-- next day can only be drawn by that query.
delete from public.couple_days
 where user_a = (select a_id from t_ids) and user_b = (select b_id from t_ids);
insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select t.a_id, t.b_id, date '2033-01-01' + (row_number() over (order by q.id))::integer, q.id, 1, t.a_id
from public.daily_questions q, t_ids t
where q.user_a is null;

-- The day after the full cycle is deleted if it was drawn before, the generator
-- is seeded, and the day is drawn: its cycle and its question.
create or replace function pg_temp.cycle_opener(p_seed double precision) returns text
language plpgsql as $$
declare
  v_a uuid := (select a_id from t_ids);
  v_b uuid := (select b_id from t_ids);
  v_row public.couple_days;
begin
  delete from public.couple_days where user_a = v_a and user_b = v_b and day = date '2035-01-01';
  perform setseed(p_seed);
  v_row := public.assign_couple_day(v_a, v_b, date '2035-01-01');
  return 'cycle ' || v_row.cycle || ': ' || v_row.question_id;
end $$;

create temporary table t_openers (draw_no integer primary key, seed double precision, draw text);
insert into t_openers values (1, 0.1, pg_temp.cycle_opener(0.1));
insert into t_openers values (2, 0.1, pg_temp.cycle_opener(0.1));
insert into t_openers values (3, 0.3, pg_temp.cycle_opener(0.3));
insert into t_openers values (4, 0.5, pg_temp.cycle_opener(0.5));
insert into t_openers values (5, 0.7, pg_temp.cycle_opener(0.7));
insert into t_openers values (6, 0.9, pg_temp.cycle_opener(0.9));

-- Fails when the pick stops following setseed, which is what keeps POOL-016 free of chance.
select is(
  (select draw from t_openers where draw_no = 2),
  (select draw from t_openers where draw_no = 1),
  'POOL-015: with the cycle full, the same seed opens the next cycle with the same question again'
);

select cmp_ok(
  (select count(distinct draw)::integer from t_openers where draw like 'cycle 2: %'),
  '>',
  1,
  'POOL-016: and five seeds do not all open cycle 2 with one question, so that pick is not a fixed order'
);

select * from finish();
rollback;
