-- ============================================
-- pgTAP: the late-answer line's date is YYYY-MM-DD under any DateStyle
-- (20261204190000, DW-588), NOTIF-LATE-DATE-001 ..
--
-- Pinned here: with the session's DateStyle set to German, where `date::text`
-- reads DD.MM.YYYY, a second pick on an earlier day's question still stores
-- the first picker's daily_late_answer item with the question's date as
-- YYYY-MM-DD, the form the device parses to word the line with its weekday and
-- to open Past questions at that day.
--
-- The question date is the day before today in UTC-12, the earliest date
-- anywhere, so it is an earlier date for a recipient with no stored zone (UTC)
-- whatever the clock says.
--
-- Every count and read names this file's own two accounts, so the file passes
-- on a local stack that browser tests have used.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(3);

create or replace function tests.create_test_user(test_email text, test_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare user_id uuid;
begin
  user_id := gen_random_uuid();
  insert into auth.users (id, instance_id, email, encrypted_password, aud, role, email_confirmed_at, created_at, updated_at, confirmation_token)
  values (user_id, '00000000-0000-0000-0000-000000000000', test_email, extensions.crypt('password123', extensions.gen_salt('bf')), 'authenticated', 'authenticated', now(), now(), now(), '');
  insert into public.users (id, email, display_name) values (user_id, test_email, test_name)
    on conflict (id) do update set display_name = excluded.display_name;
  return user_id;
end; $$;

-- A and B are partners.
create temporary table t_ids as
select
  tests.create_test_user('late-date-a@example.com', 'Casey') as a_id,
  tests.create_test_user('late-date-b@example.com', 'Jessie') as b_id;

update public.users set partner_id = (select b_id from t_ids) where id = (select a_id from t_ids);
update public.users set partner_id = (select a_id from t_ids) where id = (select b_id from t_ids);

-- The earlier day's question. Its YYYY-MM-DD text is taken with to_char, which
-- no DateStyle changes.
create temporary table t_day as
select
  least(a_id, b_id) as lo,
  greatest(a_id, b_id) as hi,
  (now() at time zone 'Etc/GMT+12')::date - 1 as day,
  to_char((now() at time zone 'Etc/GMT+12')::date - 1, 'YYYY-MM-DD') as iso
from t_ids;

insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select lo, hi, day, (select id from public.daily_questions where user_a is null limit 1), 1, lo
from t_day;

create or replace function pg_temp.the_day() returns uuid language sql as $$
  select c.id from public.couple_days c, t_day d
   where c.user_a = d.lo and c.user_b = d.hi and c.day = d.day
$$;

-- ============================================
-- A DateStyle under which date::text is not YYYY-MM-DD
-- ============================================
set local datestyle to 'German';

select is(
  (select day::text from t_day),
  (select to_char(day, 'DD.MM.YYYY') from t_day),
  'NOTIF-LATE-DATE-001: under DateStyle German the session writes a date as DD.MM.YYYY'
);

-- A answers first, B second: A is the recipient.
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.the_day(), a_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.the_day(), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;

select is(
  (select count(*)::int from public.notifications n, t_ids
    where n.user_id = a_id and n.kind = 'daily_late_answer' and n.source_id = pg_temp.the_day()),
  1,
  'NOTIF-LATE-DATE-002: the second pick adds the first picker''s late-answer item'
);
select is(
  (select string_agg(n.detail, ',' order by n.id) from public.notifications n, t_ids
    where n.user_id = a_id and n.kind = 'daily_late_answer'),
  (select iso from t_day),
  'NOTIF-LATE-DATE-003: its detail is the question''s date as YYYY-MM-DD, whatever the DateStyle'
);

select * from finish();
rollback;
