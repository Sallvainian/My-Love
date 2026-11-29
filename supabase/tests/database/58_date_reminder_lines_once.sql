-- ============================================
-- pgTAP: each date reminder is written once per person and day (20261129060000)
--
-- Pinned here:
--   * public.date_reminder_lines_written: RLS on, no policy, no privilege for
--     anon or authenticated.
--   * A zone change between runs (New York to Los Angeles) writes no second
--     line for the same reminder, neither on the same day nor in the next
--     day's catch-up, and the reminder is recorded for its local day.
--   * A reminder that was read and then trimmed out of Old does not come back
--     as a new unread line on the next run.
--   * Records more than 8 days before the run's UTC date are deleted; newer
--     ones stay.
--
-- The writer sees every account in the database, so each assertion is scoped to
-- this file's own users. Helpers are declared inline: 00_helpers.sql rolls back
-- before later files run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(12);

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

grant execute on all functions in schema tests to authenticated, anon;

create temporary table t_users (label text primary key, id uuid not null);
create or replace function pg_temp.u(p text) returns uuid language sql stable as $$ select id from t_users where label = p $$;

create or replace function pg_temp.mk(p_label text, p_name text, p_zone text)
returns void language plpgsql as $$
declare v_id uuid := tests.create_test_user('once58-' || p_label || '@example.com', p_name);
begin
  insert into t_users values (p_label, v_id);
  update public.users set updated_at = timestamptz '2030-06-01 00:00:00+00' where id = v_id;
  insert into public.user_time_zones (user_id, time_zone, utc_offset_minutes, effective_zone, reported_at)
  values (v_id, p_zone, 0, p_zone, timestamptz '2030-06-01 00:00:00+00');
end; $$;

create or replace function pg_temp.link(p_a text, p_b text) returns void language sql as $$
  update public.users set partner_id = pg_temp.u(p_b) where id = pg_temp.u(p_a);
  update public.users set partner_id = pg_temp.u(p_a) where id = pg_temp.u(p_b);
$$;

-- A user's items with one text, as 'instant read|unread', in order ('' for none).
create or replace function pg_temp.got(p text, p_text text) returns text language sql as $$
  select coalesce(string_agg(to_char(n.created_at at time zone 'UTC', 'MM-DD HH24:MI')
                             || case when n.read_at is null then ' unread' else ' read' end,
                             ', ' order by n.created_at), '')
    from public.notifications n
   where n.user_id = pg_temp.u(p) and n.kind = 'date_reminder' and n.detail = p_text
$$;

delete from public.push_sender_settings;

-- ============================================
-- The record table is server only
-- ============================================
select ok(
  (select c.relrowsecurity from pg_class c where c.oid = 'public.date_reminder_lines_written'::regclass),
  'DATE-ONCE-001: date_reminder_lines_written has RLS enabled'
);
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'date_reminder_lines_written'),
  0,
  'DATE-ONCE-002: and no policy'
);
select ok(
  not has_table_privilege('anon', 'public.date_reminder_lines_written', 'SELECT, INSERT, UPDATE, DELETE')
  and not has_table_privilege('authenticated', 'public.date_reminder_lines_written', 'SELECT, INSERT, UPDATE, DELETE'),
  'DATE-ONCE-003: anon and authenticated hold no privilege on it'
);

-- ============================================
-- A zone change between runs
-- ============================================
-- z flies from New York to Los Angeles; y stays in UTC. y's trip is on 11 July.
select pg_temp.mk('z', 'Zulu', 'America/New_York');
select pg_temp.mk('y', 'Yankee', 'UTC');
select pg_temp.link('z', 'y');
insert into public.events (user_id, label, event_date, created_at, updated_at)
values (pg_temp.u('y'), 'Trip', date '2030-07-11', timestamptz '2030-06-01 00:00:00+00', timestamptz '2030-06-01 00:00:00+00');

-- 09:00 in New York on 10 July.
select public.write_date_reminder_lines(timestamptz '2030-07-10 13:00:00+00');
select is(
  pg_temp.got('z', 'Tomorrow: Trip'),
  '07-10 13:00 unread',
  'DATE-ONCE-004: at 9:00 in New York the reminder is written once'
);

update public.user_time_zones set time_zone = 'America/Los_Angeles', effective_zone = 'America/Los_Angeles'
 where user_id = pg_temp.u('z');

-- 09:00 in Los Angeles on the same day, and the next morning's catch-up.
select public.write_date_reminder_lines(timestamptz '2030-07-10 16:00:00+00');
select is(
  pg_temp.got('z', 'Tomorrow: Trip'),
  '07-10 13:00 unread',
  'DATE-ONCE-005: after the move, 9:00 in Los Angeles writes no second copy'
);
select public.write_date_reminder_lines(timestamptz '2030-07-11 17:00:00+00');
select is(
  pg_temp.got('z', 'Tomorrow: Trip'),
  '07-10 13:00 unread',
  'DATE-ONCE-006: nor does the next day''s catch-up of 10 July'
);
select is(
  (select string_agg(w.local_day::text, ', ') from public.date_reminder_lines_written w
    where w.user_id = pg_temp.u('z') and w.partner_id = pg_temp.u('y') and w.line_text = 'Tomorrow: Trip'),
  '2030-07-10',
  'DATE-ONCE-007: the reminder is recorded once, for the local day it was planned for'
);
select is(
  pg_temp.got('y', 'Tomorrow: Trip'),
  '07-10 09:00 unread',
  'DATE-ONCE-008: the partner who stayed put has their own one line'
);

-- ============================================
-- A read reminder trimmed out of Old
-- ============================================
select pg_temp.mk('t', 'Tango', 'UTC');
select pg_temp.mk('s', 'Sierra', 'UTC');
select pg_temp.link('t', 's');
insert into public.events (user_id, label, event_date, created_at, updated_at)
values (pg_temp.u('s'), 'Gala', date '2030-07-11', timestamptz '2030-06-01 00:00:00+00', timestamptz '2030-06-01 00:00:00+00');

select public.write_date_reminder_lines(timestamptz '2030-07-10 09:00:00+00');
-- Read, then pushed out by 50 lines read after it, and trimmed.
update public.notifications set read_at = timestamptz '2030-07-10 09:01:00+00', read_batch = gen_random_uuid()
 where user_id = pg_temp.u('t') and kind = 'date_reminder' and detail = 'Tomorrow: Gala';
insert into public.notifications (user_id, partner_id, kind, detail, created_at, read_at, read_batch, source_id)
select pg_temp.u('t'), pg_temp.u('s'), 'event', 'later ' || g, timestamptz '2030-07-10 09:30:00+00',
       timestamptz '2030-07-10 10:00:00+00' + g * interval '1 minute', gen_random_uuid(), gen_random_uuid()
  from generate_series(1, 50) g;
select public.trim_notification_history(pg_temp.u('t'), pg_temp.u('s'));
select is(
  pg_temp.got('t', 'Tomorrow: Gala'),
  '',
  'DATE-ONCE-009: the trim removed the read reminder'
);

select public.write_date_reminder_lines(timestamptz '2030-07-10 09:05:00+00');
select public.write_date_reminder_lines(timestamptz '2030-07-11 09:05:00+00');
select is(
  pg_temp.got('t', 'Tomorrow: Gala'),
  '',
  'DATE-ONCE-010: later runs, the next day''s catch-up included, do not bring it back unread'
);

-- ============================================
-- The prune
-- ============================================
insert into public.date_reminder_lines_written (user_id, partner_id, line_text, local_day)
values (pg_temp.u('t'), pg_temp.u('s'), 'Old record', date '2030-07-01'),
       (pg_temp.u('t'), pg_temp.u('s'), 'Kept record', date '2030-07-02');
select public.write_date_reminder_lines(timestamptz '2030-07-10 12:00:00+00');
select is(
  (select string_agg(w.line_text, ', ' order by w.line_text) from public.date_reminder_lines_written w
    where w.user_id = pg_temp.u('t') and w.line_text in ('Old record', 'Kept record')),
  'Kept record',
  'DATE-ONCE-011: a record more than 8 days before the run''s UTC date is deleted, a newer one kept'
);

-- ============================================
-- An account's records go with it
-- ============================================
delete from auth.users where id = pg_temp.u('t');
select is(
  (select count(*)::int from public.date_reminder_lines_written w
    where w.user_id = pg_temp.u('t') or w.partner_id = pg_temp.u('t')),
  0,
  'DATE-ONCE-012: deleting an account deletes the records it is in'
);

select * from finish();
rollback;
