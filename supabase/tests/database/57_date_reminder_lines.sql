-- ============================================
-- pgTAP: the server writes the date-reminder lines (20261129030000)
--
-- Pinned here:
--   * write_date_reminder_lines(at): each linked person gets a date_reminder
--     item for every reminder of their own dates at its 9:00 moment in their
--     zone (user_time_zones.effective_zone, else UTC), created_at = that moment
--     and detail = the text, from both partners' events and anniversaries, the
--     pair's start and wedding and both birthdays (with the names the app
--     shows); nothing before 9:00 local; a missed day is caught up the next day
--     but not two days back; nothing for a reminder whose moment is earlier
--     than its date's created_at or updated_at; a Remind me switched off drops
--     that person's month and week reminders only; a repeat adds nothing; an
--     unlinked or one-way-linked account gets none; one person's failure leaves
--     the others' lines; the lines show in the bell with the partner.
--   * plan_date_reminder_lines: month-end clamping and the wedding's wording
--     before and after it (tests/e2e/notes/date-reminder-parity.spec.ts
--     compares the planner with the phone's planDateReminders).
--   * grants (service_role only), security definer and empty search_path on
--     the writer, the date-reminder-lines job, the device RPC gone.
--
-- The writer sees every account in the database, so each assertion is scoped to
-- this file's own users (never the return count). Helpers are declared inline:
-- 00_helpers.sql rolls back before later files run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(27);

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
grant select on t_users to authenticated;
create or replace function pg_temp.u(p text) returns uuid language sql stable as $$ select id from t_users where label = p $$;

-- A user with a name (null: the seed, the account's own email), a birthday and,
-- optionally, a stored zone. Its row was last changed long before July 2030.
create or replace function pg_temp.mk(p_label text, p_name text, p_birthday date, p_zone text)
returns void language plpgsql as $$
declare
  v_email text := 'lines57-' || p_label || '@example.com';
  v_id uuid := tests.create_test_user(v_email, coalesce(p_name, v_email));
begin
  insert into t_users values (p_label, v_id);
  update public.users set birthday = p_birthday, updated_at = timestamptz '2030-06-01 00:00:00+00' where id = v_id;
  if p_zone is not null then
    insert into public.user_time_zones (user_id, time_zone, utc_offset_minutes, effective_zone, reported_at)
    values (v_id, p_zone, 0, p_zone, timestamptz '2030-06-01 00:00:00+00');
  end if;
end; $$;

create or replace function pg_temp.link(p_a text, p_b text) returns void language sql as $$
  update public.users set partner_id = pg_temp.u(p_b) where id = pg_temp.u(p_a);
  update public.users set partner_id = pg_temp.u(p_a) where id = pg_temp.u(p_b);
$$;

create or replace function pg_temp.event(p_owner text, p_label text, p_date date,
  p_created timestamptz default '2030-06-01 00:00:00+00', p_updated timestamptz default null)
returns uuid language sql as $$
  insert into public.events (user_id, label, event_date, created_at, updated_at)
  values (pg_temp.u(p_owner), p_label, p_date, p_created, coalesce(p_updated, p_created))
  returning id
$$;

-- A user's reminder items as 'text @ instant', in order ('' for none).
create or replace function pg_temp.got(p text) returns text language sql as $$
  select coalesce(string_agg(n.detail || ' @ ' || to_char(n.created_at at time zone 'UTC', 'MM-DD HH24:MI'), ', '
                             order by n.created_at, n.detail), '')
    from public.notifications n where n.user_id = pg_temp.u(p) and n.kind = 'date_reminder'
$$;
create or replace function pg_temp.n(p text) returns integer language sql as $$
  select count(*)::int from public.notifications n where n.user_id = pg_temp.u(p) and n.kind = 'date_reminder'
$$;

-- No push calls are queued by the seeded dates.
delete from public.push_sender_settings;

-- ============================================
-- Structure, grants, the job
-- ============================================
select ok(
  to_regprocedure('public.add_date_reminder_notifications(jsonb)') is null,
  'DATE-LINES-001: the device writer''s RPC is gone'
);
select ok(
  (select p.prosecdef and p.proconfig = array['search_path=""'] from pg_proc p
    where p.oid = 'public.write_date_reminder_lines(timestamptz)'::regprocedure),
  'DATE-LINES-002: write_date_reminder_lines is security definer with an empty search_path'
);
select ok(
  has_function_privilege('service_role', 'public.write_date_reminder_lines(timestamptz)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.plan_date_reminder_lines(jsonb, date, text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.write_date_reminder_lines(timestamptz)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.plan_date_reminder_lines(jsonb, date, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.write_date_reminder_lines(timestamptz)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.plan_date_reminder_lines(jsonb, date, text)', 'EXECUTE')
  and not exists (
    select 1 from pg_proc p, aclexplode(p.proacl) a
     where p.oid in ('public.write_date_reminder_lines(timestamptz)'::regprocedure,
                     'public.plan_date_reminder_lines(jsonb, date, text)'::regprocedure)
       and a.grantee = 0
  ),
  'DATE-LINES-003: both functions are service_role only, with no PUBLIC grant'
);
select results_eq(
  $$select jobname::text, schedule::text, command::text, active from cron.job where jobname = 'date-reminder-lines'$$,
  $$values ('date-reminder-lines'::text, '*/5 * * * *'::text, 'select public.write_date_reminder_lines(now())'::text, true)$$,
  'DATE-LINES-004: the date-reminder-lines job runs the writer every 5 minutes'
);
select cron.schedule('date-reminder-lines', '*/5 * * * *', $job$select public.write_date_reminder_lines(now())$job$);
select is(
  (select count(*)::int from cron.job where jobname = 'date-reminder-lines'),
  1,
  'DATE-LINES-005: scheduling it again leaves one row'
);

-- ============================================
-- The planner on its own
-- ============================================
select is(
  (select string_agg(l.line_text || ' @ ' || to_char(l.due_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), ', ')
     from public.plan_date_reminder_lines(
       '{"events": [{"id": "6f1c2d3e-0000-4000-8000-000000000001", "label": "Trip", "date": "2030-03-31"}]}'::jsonb,
       date '2030-02-28', 'UTC') l),
  'In a month: Trip @ 2030-02-28 09:00',
  'DATE-LINES-006: the month before 31 March is clamped to 28 February'
);
select is(
  (select string_agg(l.line_text, ', ')
     from public.plan_date_reminder_lines('{"wedding_date": "2030-07-11"}'::jsonb, date '2030-07-10', 'UTC') l),
  'Tomorrow: Wedding day',
  'DATE-LINES-007: before the wedding it is the wedding day'
);
select is(
  (select string_agg(l.line_text, ', ')
     from public.plan_date_reminder_lines('{"wedding_date": "2029-07-11"}'::jsonb, date '2030-07-10', 'UTC') l),
  'Tomorrow: Wedding anniversary',
  'DATE-LINES-008: after it, its anniversary'
);
select is(
  (select count(*)::int
     from public.plan_date_reminder_lines(
       '{"events": [{"id": "6f1c2d3e-0000-4000-8000-000000000001", "label": "Trip", "date": "2030-07-11", "changed_at": "2030-07-10T09:00:01Z"}]}'::jsonb,
       date '2030-07-10', 'UTC') l),
  0,
  'DATE-LINES-009: a reminder whose 9:00 moment is before its date''s change is dropped'
);

-- ============================================
-- The people
-- ============================================
-- a (seed name, New York) and b (Jessie, no stored zone: UTC) are partners;
-- e is unlinked; f points at a, who does not point back; g (an unreadable
-- zone) and h (Harper, UTC) are partners.
select pg_temp.mk('a', null, date '2000-07-17', 'America/New_York');
select pg_temp.mk('b', 'Jessie', date '1999-07-11', null);
select pg_temp.mk('e', 'Echo', date '1990-07-11', 'UTC');
select pg_temp.mk('f', 'Foxtrot', date '1990-07-11', 'UTC');
select pg_temp.mk('g', 'Golf', null, 'Mars/Olympus_Mons');
select pg_temp.mk('h', 'Harper', null, 'UTC');
select pg_temp.link('a', 'b');
select pg_temp.link('g', 'h');
update public.users set partner_id = pg_temp.u('a') where id = pg_temp.u('f');

-- Both partners' dates, all set on 2030-06-01 unless said otherwise.
select pg_temp.event('b', 'Paris trip', date '2030-07-11');
select pg_temp.event('a', 'Concert', date '2030-07-10');
select pg_temp.event('a', 'Old show', date '2030-07-09');
-- Added after 9:00 on the day of its reminder, in either zone.
select pg_temp.event('b', 'Late add', date '2030-07-11', timestamptz '2030-07-10 14:00:00+00');
-- Moved onto the 11th after that moment.
select pg_temp.event('b', 'Moved', date '2030-07-11', timestamptz '2030-06-01 00:00:00+00', timestamptz '2030-07-10 14:00:00+00');
select pg_temp.event('e', 'Solo trip', date '2030-07-11');
select pg_temp.event('f', 'One way trip', date '2030-07-11');
select pg_temp.event('h', 'Picnic', date '2030-07-11');

insert into public.anniversaries (user_id, label, event_date, created_at, updated_at)
values (pg_temp.u('a'), 'First kiss', date '2020-07-17', timestamptz '2030-06-01 00:00:00+00', timestamptz '2030-06-01 00:00:00+00');
-- a switched off the First kiss Remind me; b did not.
insert into public.countdown_marks (user_id, date_key, reminds)
select pg_temp.u('a'), 'anniversary:' || id, false from public.anniversaries where label = 'First kiss' and user_id = pg_temp.u('a');

-- The start fell at 22:00 on 10 July in New York, 02:00 on 11 July in UTC.
insert into public.couple_settings (user_a, user_b, relationship_start, wedding_date, updated_at)
values (least(pg_temp.u('a'), pg_temp.u('b')), greatest(pg_temp.u('a'), pg_temp.u('b')),
        timestamptz '2025-07-11 02:00:00+00', date '2030-07-11', timestamptz '2030-06-01 00:00:00+00');

-- ============================================
-- 08:59 in New York on 10 July (12:59 UTC)
-- ============================================
select public.write_date_reminder_lines(timestamptz '2030-07-10 12:59:00+00');

select is(
  pg_temp.got('a'),
  'Tomorrow: Concert @ 07-09 13:00, Tomorrow: Our anniversary @ 07-09 13:00',
  'DATE-LINES-010: before 9:00 local only yesterday''s reminders are written, caught up, and not the day before'
);
select is(
  pg_temp.got('b'),
  'Tomorrow: Concert @ 07-09 09:00, '
  'In a week: First kiss @ 07-10 09:00, In a week: Partner turns 30 @ 07-10 09:00, '
  'Tomorrow: Jessie turns 31 @ 07-10 09:00, Tomorrow: Our anniversary @ 07-10 09:00, '
  'Tomorrow: Paris trip @ 07-10 09:00, Tomorrow: Wedding day @ 07-10 09:00',
  'DATE-LINES-011: in UTC 9:00 has passed: every reminder of the day, at 09:00 UTC'
);

-- ============================================
-- 09:00 in New York (13:00 UTC), then again
-- ============================================
select public.write_date_reminder_lines(timestamptz '2030-07-10 13:00:00+00');

select is(
  pg_temp.got('a'),
  'Tomorrow: Concert @ 07-09 13:00, Tomorrow: Our anniversary @ 07-09 13:00, '
  'In a week: You turn 30 @ 07-10 13:00, Today: Our anniversary @ 07-10 13:00, '
  'Tomorrow: Jessie turns 31 @ 07-10 13:00, Tomorrow: Paris trip @ 07-10 13:00, '
  'Tomorrow: Wedding day @ 07-10 13:00',
  'DATE-LINES-012: at 9:00 in New York today''s reminders are written at 13:00 UTC'
);
select ok(
  pg_temp.got('a') not like '%First kiss%' and pg_temp.got('b') like '%In a week: First kiss%',
  'DATE-LINES-013: a Remind me switched off drops that person''s week reminder only'
);
select ok(
  pg_temp.got('a') like '%Tomorrow: Jessie turns 31%' and pg_temp.got('b') like '%Tomorrow: Jessie turns 31%'
  and pg_temp.got('a') like '%You turn 30%' and pg_temp.got('b') like '%Partner turns 30%',
  'DATE-LINES-014: a birthday names the person with their age; no chosen name reads as You for the person and Partner for the partner'
);
select ok(
  pg_temp.got('a') like '%Today: Our anniversary @ 07-10%' and pg_temp.got('b') like '%Tomorrow: Our anniversary @ 07-10%',
  'DATE-LINES-015: the start recurs on its calendar date in each person''s zone'
);
select ok(
  pg_temp.got('a') not like '%Late add%' and pg_temp.got('b') not like '%Late add%',
  'DATE-LINES-016: no line for a date added after its reminder''s moment'
);
select ok(
  pg_temp.got('a') not like '%Moved%' and pg_temp.got('b') not like '%Moved%',
  'DATE-LINES-017: no line for a date changed after its reminder''s moment'
);
select ok(
  pg_temp.got('a') not like '%Old show%' and pg_temp.got('b') not like '%Old show%',
  'DATE-LINES-018: a reminder two days back is not caught up'
);
select is(
  (select count(*)::int from public.notifications n
    where n.kind = 'date_reminder' and n.user_id in (pg_temp.u('a'), pg_temp.u('b'))
      and n.partner_id <> case when n.user_id = pg_temp.u('a') then pg_temp.u('b') else pg_temp.u('a') end),
  0,
  'DATE-LINES-019: every item is from the person''s partner'
);

select public.write_date_reminder_lines(timestamptz '2030-07-10 13:00:00+00');
select public.write_date_reminder_lines(timestamptz '2030-07-10 13:05:00+00');
select is(
  pg_temp.n('a') || ' ' || pg_temp.n('b'),
  '7 7',
  'DATE-LINES-020: running again adds nothing: one line per reminder per person'
);

select is(
  pg_temp.n('e') + pg_temp.n('f'),
  0,
  'DATE-LINES-021: an unlinked account and one linked one way get no line'
);
select is(
  pg_temp.got('g') || '|' || pg_temp.got('h'),
  '|Tomorrow: Picnic @ 07-10 09:00',
  'DATE-LINES-022: one person''s failure (an unreadable zone) leaves the partner''s lines'
);

-- ============================================
-- The next day: today's reminders only once due
-- ============================================
select public.write_date_reminder_lines(timestamptz '2030-07-11 12:00:00+00');
select is(
  pg_temp.n('a') || ' ' || pg_temp.got('b'),
  '7 ' || (select pg_temp.got('b')),
  'DATE-LINES-023: the next morning before 9:00 New York adds nothing for a'
);
select ok(
  pg_temp.got('b') like '%Today: Wedding day @ 07-11 09:00%' and pg_temp.got('b') like '%Today: Jessie turns 31 @ 07-11 09:00%'
  and pg_temp.got('b') like '%Today: Our anniversary @ 07-11 09:00%',
  'DATE-LINES-024: on the day it is Today, for the wedding, the birthday and the start'
);
select ok(
  pg_temp.got('b') not like '%Today: Paris trip%',
  'DATE-LINES-025: an event has no Today line'
);

-- ============================================
-- In the bell
-- ============================================
select tests.authenticate_as(pg_temp.u('a'));
select is(
  (select count(*)::int || ' ' || min(l.partner_name) from public.get_notification_lines() l
    where l.kind = 'date_reminder' and not l.is_read),
  '7 Jessie',
  'DATE-LINES-026: the lines show in the bell, unread, from the partner'
);
select is(
  (select l.latest_at from public.get_notification_lines() l where l.detail = 'Tomorrow: Paris trip'),
  timestamptz '2030-07-10 13:00:00+00',
  'DATE-LINES-027: a line carries its 9:00 moment'
);

reset role;

select * from finish();
rollback;
