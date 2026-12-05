-- ============================================
-- pgTAP: the late-answer bell line (20261129020000), NOTIF-LATE-001 ..
--
-- Pinned here: a second pick on a question whose date is before the first
-- picker's current date adds that picker's daily_late_answer item (from the
-- second picker, source = the day's id, detail = the date), in both seats; none
-- for the recipient's current date (decided by their stored zone, and one case
-- where the zone puts the recipient a day ahead of UTC), none for a first pick;
-- two days give two New lines and a repeated insert adds nothing; the
-- both-answered item is still added beside it; mark_notifications_read reads
-- the kind; a fault in the history insert never stops the pick; the function is
-- not callable by clients.
--
-- The question date is taken in UTC-12, the earliest date anywhere, so "the
-- recipient's current date" and "an earlier date" hold whatever the clock says:
-- a recipient stored in UTC-12 is on that date, one stored in UTC+14 is at
-- least a day past it, and one with no stored zone (UTC) is on it or past it.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(26);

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

create or replace function tests.authenticate_as(test_user_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', test_user_id::text, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
end; $$;

create or replace function tests.clear_jwt()
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', '', true);
end; $$;

grant execute on all functions in schema tests to authenticated, anon;

-- A and B are partners, and so are C and D.
create temporary table t_ids as
select
  tests.create_test_user('late-a@example.com', 'Alpha') as a_id,
  tests.create_test_user('late-b@example.com', 'Bravo') as b_id,
  tests.create_test_user('late-c@example.com', 'Charlie') as c_id,
  tests.create_test_user('late-d@example.com', 'Delta') as d_id;

grant select on t_ids to authenticated, anon;

update public.users set partner_id = (select b_id from t_ids) where id = (select a_id from t_ids);
update public.users set partner_id = (select a_id from t_ids) where id = (select b_id from t_ids);
update public.users set partner_id = (select d_id from t_ids) where id = (select c_id from t_ids);
update public.users set partner_id = (select c_id from t_ids) where id = (select d_id from t_ids);

-- The items one user holds of one kind, as 'partner-name:detail' joined by commas.
create or replace function pg_temp.items(p_user uuid, p_kind text) returns text language sql as $$
  select coalesce(string_agg(
           (select u.display_name from public.users u where u.id = n.partner_id) || coalesce(':' || n.detail, ''),
           ',' order by n.detail, n.id), '')
    from public.notifications n where n.user_id = p_user and n.kind = p_kind
$$;

-- This file's own items. A used local stack holds other accounts' rows (browser
-- test runs leave them), so a count across accounts reads those too (DW-672).
create or replace function pg_temp.own_notifications() returns setof public.notifications
language sql as $$
  select n.* from public.notifications n, t_ids
   where n.user_id in (a_id, b_id, c_id, d_id)
$$;

-- dz is today in UTC-12, the earliest date anywhere.
create temporary table t_days as
select
  (select id from public.daily_questions where user_a is null limit 1) as question_id,
  least(a_id, b_id) as ab_lo,
  greatest(a_id, b_id) as ab_hi,
  least(c_id, d_id) as cd_lo,
  greatest(c_id, d_id) as cd_hi,
  (now() at time zone 'Etc/GMT+12')::date as dz
from t_ids;
grant select on t_days to authenticated;

insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select ab_lo, ab_hi, d.day, question_id, 1, ab_lo
from t_days, (
  select dz as day from t_days
  union all select dz - 1 from t_days
  union all select dz - 2 from t_days
  union all select dz - 3 from t_days
  union all select dz - 4 from t_days
) d;
insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select cd_lo, cd_hi, dz, question_id, 1, cd_lo from t_days;

create or replace function pg_temp.ab_day(p_offset int) returns uuid language sql as $$
  select c.id from public.couple_days c, t_days d
   where c.user_a = d.ab_lo and c.user_b = d.ab_hi and c.day = d.dz - p_offset
$$;
create or replace function pg_temp.cd_day() returns uuid language sql as $$
  select c.id from public.couple_days c, t_days d
   where c.user_a = d.cd_lo and c.user_b = d.cd_hi and c.day = d.dz
$$;

-- ============================================
-- Structure and grants
-- ============================================
select ok(
  not has_function_privilege('authenticated', 'public.add_late_answer_notification()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.add_late_answer_notification()', 'EXECUTE'),
  'NOTIF-LATE-001: the trigger function is not callable by clients'
);

select is(
  (select pg_get_triggerdef(t.oid) from pg_trigger t where t.tgname = 'daily_picks_late_answer_notification_after_insert'),
  'CREATE TRIGGER daily_picks_late_answer_notification_after_insert AFTER INSERT ON public.daily_picks FOR EACH ROW WHEN (new.is_second) EXECUTE FUNCTION add_late_answer_notification()',
  'NOTIF-LATE-002: the trigger fires after an insert of a second pick only'
);

-- ============================================
-- A first pick adds nothing; a second pick on an earlier date adds the item
-- ============================================
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(1), a_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
select is(
  (select count(*)::int from pg_temp.own_notifications() where kind = 'daily_late_answer'),
  0,
  'NOTIF-LATE-003: a first pick adds no late-answer item'
);

insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(1), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  pg_temp.items((select a_id from t_ids), 'daily_late_answer'),
  'Bravo:' || (select (dz - 1)::text from t_days),
  'NOTIF-LATE-004: the first picker gets the item, from the second picker, with the question''s date as detail'
);
select is(
  (select n.source_id::text from public.notifications n, t_ids
    where n.user_id = a_id and n.kind = 'daily_late_answer'),
  pg_temp.ab_day(1)::text,
  'NOTIF-LATE-005: the item''s source is the day''s id'
);
select is(
  (select count(*)::int from public.notifications n, t_ids where n.user_id = b_id and n.kind = 'daily_late_answer'),
  0,
  'NOTIF-LATE-006: the second picker gets no late-answer item'
);
select is(
  (select n.detail from public.notifications n, t_ids
    where n.user_id = a_id and n.kind = 'daily_both_answered'),
  (select to_char(dz - 1, 'YYYY-MM-DD') from t_days),
  'NOTIF-LATE-007: the both-answered item is still added beside it, with the question''s date'
);

-- The other seat: A answers second, B is the recipient.
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(2), b_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(2), a_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  pg_temp.items((select b_id from t_ids), 'daily_late_answer'),
  'Alpha:' || (select (dz - 2)::text from t_days),
  'NOTIF-LATE-008: the item goes to the pair''s other member, whichever seat they hold'
);

-- A second earlier day for A.
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(3), a_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(3), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;

select tests.authenticate_as((select a_id from t_ids));
select is(
  (select count(*)::int from public.get_notification_lines() l where l.kind = 'daily_late_answer' and not l.is_read and l.item_count = 1),
  2,
  'NOTIF-LATE-009: two earlier days give two New lines, one each'
);
select is(
  (select string_agg(l.detail, ',' order by l.detail) from public.get_notification_lines() l where l.kind = 'daily_late_answer'),
  (select (dz - 3)::text || ',' || (dz - 1)::text from t_days),
  'NOTIF-LATE-010: each line carries its question''s date'
);
reset role;
select tests.clear_jwt();

-- A third, identical insert: the second pick for a day is replaced.
delete from public.daily_picks where day_id = pg_temp.ab_day(1) and user_id = (select b_id from t_ids);
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(1), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  (select count(*)::int from public.notifications n, t_ids where n.user_id = a_id and n.kind = 'daily_late_answer'),
  2,
  'NOTIF-LATE-011: the same question answered again adds nothing'
);

-- ============================================
-- The recipient's current date, by their stored zone
-- ============================================
insert into public.user_time_zones (user_id, time_zone, utc_offset_minutes, effective_zone, reported_at)
select a_id, 'Etc/GMT+12', -720, 'Etc/GMT+12', now() from t_ids;

insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(0), a_id, 'this', now(), 'Etc/GMT+12', -720, 'Etc/GMT+12', false from t_ids;
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(0), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  (select count(*)::int from public.notifications n, t_ids where n.user_id = a_id and n.kind = 'daily_late_answer'),
  2,
  'NOTIF-LATE-012: the recipient''s current date (UTC-12) adds no late-answer item'
);
select is(
  (select count(*)::int from public.notifications n, t_ids, t_days
    where n.user_id = a_id and n.kind = 'daily_both_answered' and n.detail = to_char(dz, 'YYYY-MM-DD')),
  1,
  'NOTIF-LATE-013: the both-answered item for the current date is still added'
);

-- The same date for a recipient whose zone is ahead of it.
insert into public.user_time_zones (user_id, time_zone, utc_offset_minutes, effective_zone, reported_at)
select c_id, 'Etc/GMT-14', 840, 'Etc/GMT-14', now() from t_ids;

insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.cd_day(), c_id, 'this', now(), 'Etc/GMT-14', 840, 'Etc/GMT-14', false from t_ids;
select is(
  (select count(*)::int from public.notifications n, t_ids where n.user_id = c_id and n.kind = 'daily_late_answer'),
  0,
  'NOTIF-LATE-014: before the second pick, nothing'
);
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.cd_day(), d_id, 'that', now(), 'Etc/GMT+11', -660, 'Etc/GMT+11', true from t_ids;
select is(
  pg_temp.items((select c_id from t_ids), 'daily_late_answer'),
  'Delta:' || (select dz::text from t_days),
  'NOTIF-LATE-015: the same date is an earlier one for a recipient stored a day ahead of UTC'
);

-- ============================================
-- Lines and reads
-- ============================================
select tests.authenticate_as((select a_id from t_ids));
select is(
  public.mark_notifications_read('daily_late_answer'),
  2,
  'NOTIF-LATE-016: reading the kind reads both items'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where l.kind = 'daily_late_answer' and l.is_read),
  2,
  'NOTIF-LATE-017: the two read items are two Old lines'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where l.kind = 'daily_late_answer' and not l.is_read),
  0,
  'NOTIF-LATE-018: none stays in New'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where l.kind = 'daily_both_answered' and not l.is_read),
  4,
  'NOTIF-LATE-019: reading the late-answer kind leaves the both-answered lines unread (the re-inserted pick keys its own both-answered item)'
);
reset role;
select tests.clear_jwt();

-- ============================================
-- A fault in the history never stops the pick
-- ============================================
create temporary table t_before_fault as select count(*)::int as c from pg_temp.own_notifications();
grant select on t_before_fault to authenticated;

insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.ab_day(4), a_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;

alter table public.notifications add constraint t_reject_every_row check (false) not valid;

select lives_ok(
  $$insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
    select pg_temp.ab_day(4), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids$$,
  'NOTIF-LATE-020: a second pick inserts when its history insert raises'
);

alter table public.notifications drop constraint t_reject_every_row;

select is(
  (select count(*)::int from public.daily_picks where day_id = pg_temp.ab_day(4)),
  2,
  'NOTIF-LATE-021: and the pick is committed'
);
select is(
  (select count(*)::int from pg_temp.own_notifications()),
  (select c from t_before_fault),
  'NOTIF-LATE-022: with no item'
);

-- ============================================
-- The kind is part of the table's check
-- ============================================
select lives_ok(
  $$insert into public.notifications (user_id, partner_id, kind, source_id, detail)
    select a_id, b_id, 'daily_late_answer', gen_random_uuid(), '2026-01-01' from t_ids$$,
  'NOTIF-LATE-023: the kind check accepts daily_late_answer'
);
select throws_ok(
  $$insert into public.notifications (user_id, partner_id, kind, source_id)
    select a_id, b_id, 'daily_late_answers', gen_random_uuid() from t_ids$$,
  '23514',
  null,
  'NOTIF-LATE-024: and still refuses an unknown kind'
);

-- A line outlives its source: the day is deleted, the item stays.
delete from public.couple_days where id = pg_temp.ab_day(2);
select is(
  pg_temp.items((select b_id from t_ids), 'daily_late_answer'),
  'Alpha:' || (select (dz - 2)::text from t_days),
  'NOTIF-LATE-025: an item outlives its day (no foreign key from source_id)'
);

delete from auth.users where id = (select a_id from t_ids);
select is(
  (select count(*)::int from public.notifications where kind = 'daily_late_answer' and source_id is not null and user_id = (select a_id from t_ids)),
  0,
  'NOTIF-LATE-026: deleting the account deletes its items'
);

select * from finish();
rollback;
