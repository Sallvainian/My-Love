-- ============================================
-- Notification bell: the server writes the date-reminder lines
--
-- Story 12.2 had every device plan the 9:00 date reminders that fell due and
-- send them to add_date_reminder_notifications, so a day on which no device
-- opened the app got no bell line (DW-585), and two devices in different zones
-- wrote one reminder twice (DW-586). This migration moves the writing to the
-- server: a pg_cron job writes each reminder's line at its 9:00 moment in the
-- person's own zone, with no device involved, and the device writer and its
-- RPC are gone. The phone's local notifications (planDateReminders in
-- src/services/dateReminders.ts) are unchanged and remain the phone's planner.
--
-- == plan_date_reminder_lines(p_dates, p_day, p_zone) (internal) ==
-- A pure planner: from the dates given as jsonb it returns the reminders that
-- fire at 9:00 on the local calendar day p_day in zone p_zone, (line_text,
-- due_at), with the same rules and wording as planDateReminders planned at that
-- day's local midnight:
--   * every date gets "Tomorrow: {name}" the day before and, except an event,
--     "Today: {name}" on the day; a date whose Remind me is on (its key not in
--     reminders_off) also gets "In a month: {name}" (the same day of the month
--     before, clamped to the last day of a shorter month) and "In a week:
--     {name}" (7 days before);
--   * events (key event:<id>) happen once on their date; anniversaries (key
--     anniversary:<id>, none without an id) recur on their month and day, a
--     29 February one on 28 February in other years; the couple's start
--     (relationship-start, "Our anniversary") recurs on its calendar date in
--     p_zone, never on the start's own date; the wedding (wedding) is "Wedding
--     day" while its date is p_day or later, else "Wedding anniversary" on its
--     next anniversary; each birthday (own-birthday, partner-birthday) recurs
--     as Date does (a 29 February birthday falls on 1 March in other years) and
--     reads "{name} turns {age}", or "You turn {age}" with no name.
--   * an item's changed_at (when its date was added or last changed) drops
--     every reminder whose 9:00 moment is earlier: that reminder never fired.
-- The shape of p_dates: {events: [{id, label, date, changed_at}], anniversaries:
-- [{id, label, date, changed_at}], relationship_start, wedding_date,
-- couple_changed_at, own_birthday: {name, birthday, changed_at},
-- partner_birthday: {...}, reminders_off: [key]}; every field may be missing.
-- tests/e2e/notes/date-reminder-parity.spec.ts runs shared fixtures through it
-- and through planDateReminders and compares the two lists.
--
-- == write_date_reminder_lines(at) (internal) ==
-- For every person linked both ways, in their zone (user_time_zones.
-- effective_zone, else UTC, the zone the daily pushes use), it builds p_dates
-- from the rows the phone plans from: both partners' events and anniversaries,
-- the pair's couple_settings (start and wedding), both birthdays with the names
-- the app shows (the seed rule: no chosen name reads as none for the person's
-- own birthday and as "Partner" for the partner's), and the person's own
-- countdown_marks with reminds false. changed_at is greatest(created_at,
-- updated_at) for events and anniversaries, couple_settings.updated_at, and the
-- birthday owner's users.updated_at. It plans the person's local yesterday and
-- today and stores every reminder due at or before the instant given as a date_reminder item
-- (created_at = the 9:00 moment, detail = the text, partner_id = the partner),
-- with on conflict do nothing on notifications_one_date_reminder, so a repeat run
-- adds nothing and a missed run is caught up by the next one, up to the day
-- before. The push switches are not read: a line shows whatever they say. Each
-- person runs in their own exception block; a failure is a warning.
--
-- == The job ==
-- date-reminder-lines, every 5 minutes: write_date_reminder_lines(now()). A
-- line therefore exists by about 9:05 local; an open bell shows it on its next
-- re-read (the 30-second re-read while the page is visible, or a start).
-- cron.schedule replaces a job of the same name, so re-running leaves one row.
-- The daily-reminders-run-history job already trims every job's run history.
--
-- == Removed ==
-- add_date_reminder_notifications(jsonb), the device writer's RPC.
--
-- == Grants ==
-- Both new functions: EXECUTE revoked from public, anon and authenticated, each
-- named (hosted's default ACL grants each role separately), granted to
-- service_role. write_date_reminder_lines is security definer with an empty
-- search_path; plan_date_reminder_lines reads no table and is security invoker.
--
-- == Hosted catalog ==
-- Read read-only on 2026-11-29: no public.notifications table yet (story
-- 12.1's migration creates it and deploy.yml applies these in order), no
-- function named like date_reminder, and the cron jobs daily-reminders and
-- daily-reminders-run-history. No hosted-only names to drop.
--
-- pgTAP: supabase/tests/database/57_date_reminder_lines.sql pins the planner,
-- the job, the grants and the job row.
-- ============================================

begin;

-- --------------------------------------------
-- The device writer's RPC
-- --------------------------------------------
drop function if exists public.add_date_reminder_notifications(jsonb);

-- --------------------------------------------
-- plan_date_reminder_lines (internal)
-- --------------------------------------------
create function public.plan_date_reminder_lines(p_dates jsonb, p_day date, p_zone text)
returns table (line_text text, due_at timestamptz)
language sql
stable
set search_path = ''
as $$
  with
  input as (
    select
      coalesce(p_dates, '{}'::jsonb) as d,
      extract(year from p_day)::int as y,
      ((p_day + time '09:00') at time zone p_zone) as due
  ),
  off as (
    select coalesce(array(
      select jsonb_array_elements_text(coalesce(i.d -> 'reminders_off', '[]'::jsonb)) from input i
    ), '{}'::text[]) as keys
  ),
  -- Every recurring date: its month and day, whether a 29 February rolls over
  -- to 1 March (a birthday, as Date does) or is clamped to the month's last day
  -- (every other date, as getNextAnniversaryDate does).
  recurring as (
    select 2 as grp, a.ord, case when a.v ->> 'id' is null then null else 'anniversary:' || (a.v ->> 'id') end as key,
           a.v ->> 'label' as label, (a.v ->> 'date')::date as source, false as rolls,
           (a.v ->> 'changed_at')::timestamptz as changed_at, null::date as after_day
      from input i, jsonb_array_elements(coalesce(i.d -> 'anniversaries', '[]'::jsonb)) with ordinality a(v, ord)
    union all
    -- The start's calendar date in p_zone; its own date is no anniversary.
    select 3, 1, 'relationship-start', 'Our anniversary',
           ((i.d ->> 'relationship_start')::timestamptz at time zone p_zone)::date, false,
           (i.d ->> 'couple_changed_at')::timestamptz,
           ((i.d ->> 'relationship_start')::timestamptz at time zone p_zone)::date
      from input i where i.d ->> 'relationship_start' is not null
    union all
    select 4, 1, 'wedding', 'Wedding anniversary', (i.d ->> 'wedding_date')::date, false,
           (i.d ->> 'couple_changed_at')::timestamptz, null
      from input i where (i.d ->> 'wedding_date')::date < p_day
    union all
    select 5, 1, 'own-birthday', i.d -> 'own_birthday' ->> 'name', (i.d -> 'own_birthday' ->> 'birthday')::date, true,
           (i.d -> 'own_birthday' ->> 'changed_at')::timestamptz, null
      from input i where i.d -> 'own_birthday' ->> 'birthday' is not null
    union all
    select 6, 1, 'partner-birthday', i.d -> 'partner_birthday' ->> 'name', (i.d -> 'partner_birthday' ->> 'birthday')::date, true,
           (i.d -> 'partner_birthday' ->> 'changed_at')::timestamptz, null
      from input i where i.d -> 'partner_birthday' ->> 'birthday' is not null
  ),
  -- The occurrence of each recurring date on p_day or the first one after it.
  recurring_next as (
    select r.*, case when o.this_year >= p_day then o.this_year else o.next_year end as occ
      from recurring r, input i,
      lateral (
        select
          case when r.rolls
            then make_date(i.y, extract(month from r.source)::int, 1) + (extract(day from r.source)::int - 1)
            else make_date(i.y, extract(month from r.source)::int, least(
              extract(day from r.source)::int,
              extract(day from (make_date(i.y, extract(month from r.source)::int, 1) + interval '1 month - 1 day'))::int))
          end as this_year,
          case when r.rolls
            then make_date(i.y + 1, extract(month from r.source)::int, 1) + (extract(day from r.source)::int - 1)
            else make_date(i.y + 1, extract(month from r.source)::int, least(
              extract(day from r.source)::int,
              extract(day from (make_date(i.y + 1, extract(month from r.source)::int, 1) + interval '1 month - 1 day'))::int))
          end as next_year
      ) o
  ),
  -- Every date with its occurrence, its line name and whether it has a "Today".
  items as (
    select 1 as grp, e.ord, 'event:' || (e.v ->> 'id') as key, e.v ->> 'label' as name,
           (e.v ->> 'date')::date as occ, false as on_the_day, (e.v ->> 'changed_at')::timestamptz as changed_at
      from input i, jsonb_array_elements(coalesce(i.d -> 'events', '[]'::jsonb)) with ordinality e(v, ord)
    union all
    select 4, 1, 'wedding', 'Wedding day', (i.d ->> 'wedding_date')::date, true, (i.d ->> 'couple_changed_at')::timestamptz
      from input i where (i.d ->> 'wedding_date')::date >= p_day
    union all
    select n.grp, n.ord, n.key,
           case
             when n.grp in (5, 6) and n.label is null
               then 'You turn ' || (extract(year from n.occ)::int - extract(year from n.source)::int)
             when n.grp in (5, 6)
               then n.label || ' turns ' || (extract(year from n.occ)::int - extract(year from n.source)::int)
             else n.label
           end,
           n.occ, true, n.changed_at
      from recurring_next n
     where n.after_day is null or n.occ > n.after_day
  ),
  lines as (
    select it.grp, it.ord, s.step, s.prefix || ': ' || it.name as line_text, s.day, it.changed_at
      from items it, off o,
      lateral (
        select it.key is not null and not (it.key = any (o.keys)) as marked
      ) m,
      lateral (
        values
          (1, 'In a month', case when m.marked then
             (date_trunc('month', it.occ::timestamp) - interval '1 month')::date + (least(
               extract(day from it.occ)::int,
               extract(day from (date_trunc('month', it.occ::timestamp) - interval '1 day'))::int) - 1)
           end),
          (2, 'In a week', case when m.marked then it.occ - 7 end),
          (3, 'Tomorrow', it.occ - 1),
          (4, 'Today', case when it.on_the_day then it.occ end)
      ) s(step, prefix, day)
  )
  select l.line_text, i.due
    from lines l, input i
   where l.day = p_day
     and (l.changed_at is null or i.due >= l.changed_at)
   order by l.grp, l.ord, l.step;
$$;

comment on function public.plan_date_reminder_lines(jsonb, date, text) is
  'Internal, pure: the date reminders that fire at 9:00 on the local day p_day in zone p_zone, as (line_text, due_at), '
  'planned from p_dates with the rules and wording of planDateReminders (src/services/dateReminders.ts) at that day''s '
  'local midnight. A reminder whose 9:00 moment is earlier than its item''s changed_at is dropped. Read by '
  'write_date_reminder_lines; tests/e2e/notes/date-reminder-parity.spec.ts compares it with planDateReminders.';

revoke execute on function public.plan_date_reminder_lines(jsonb, date, text) from public, anon, authenticated;
grant execute on function public.plan_date_reminder_lines(jsonb, date, text) to service_role;

-- --------------------------------------------
-- write_date_reminder_lines (internal)
-- --------------------------------------------
create function public.write_date_reminder_lines(at timestamptz)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  v_dates jsonb;
  v_today date;
  v_rows integer;
  v_count integer := 0;
begin
  if write_date_reminder_lines.at is null then
    return 0;
  end if;

  for r in
    select u.id as user_id, u.partner_id, coalesce(z.effective_zone, 'UTC') as zone
      from public.users u
      join public.users p on p.id = u.partner_id and p.partner_id = u.id
      left join public.user_time_zones z on z.user_id = u.id
     order by u.id
  loop
    begin
      select jsonb_build_object(
        'events', coalesce((
          select jsonb_agg(jsonb_build_object(
                   'id', e.id, 'label', e.label, 'date', e.event_date,
                   'changed_at', greatest(e.created_at, e.updated_at))
                 order by e.event_date, e.created_at, e.id)
            from public.events e
           where e.user_id in (r.user_id, r.partner_id)
        ), '[]'::jsonb),
        'anniversaries', coalesce((
          select jsonb_agg(jsonb_build_object(
                   'id', a.id, 'label', a.label, 'date', a.event_date,
                   'changed_at', greatest(a.created_at, a.updated_at))
                 order by a.event_date, a.created_at, a.id)
            from public.anniversaries a
           where a.user_id in (r.user_id, r.partner_id)
        ), '[]'::jsonb),
        'relationship_start', cs.relationship_start,
        'wedding_date', cs.wedding_date,
        'couple_changed_at', cs.updated_at,
        'own_birthday', case when me.birthday is not null then jsonb_build_object(
          'birthday', me.birthday,
          'changed_at', me.updated_at,
          -- profileService.toOwnProfile: no chosen name reads as none ("You turn").
          'name', case when (btrim(coalesce(me.display_name, ''), E' \t\n\r\f\v') in ('', 'Unknown')
                         or (btrim(coalesce(coalesce(au.email, me.email), ''), E' \t\n\r\f\v') <> ''
                             and lower(btrim(me.display_name, E' \t\n\r\f\v')) = lower(btrim(coalesce(au.email, me.email), E' \t\n\r\f\v')))) then null
                       else btrim(me.display_name, E' \t\n\r\f\v') end
        ) end,
        'partner_birthday', case when pt.birthday is not null then jsonb_build_object(
          'birthday', pt.birthday,
          'changed_at', pt.updated_at,
          -- partnerService.getPartner: no chosen name reads as "Partner".
          'name', case when (btrim(coalesce(pt.display_name, ''), E' \t\n\r\f\v') in ('', 'Unknown')
                         or (btrim(coalesce(pt.email, ''), E' \t\n\r\f\v') <> ''
                             and lower(btrim(pt.display_name, E' \t\n\r\f\v')) = lower(btrim(pt.email, E' \t\n\r\f\v')))) then 'Partner'
                       else btrim(pt.display_name, E' \t\n\r\f\v') end
        ) end,
        'reminders_off', coalesce((
          select jsonb_agg(m.date_key order by m.date_key)
            from public.countdown_marks m
           where m.user_id = r.user_id and not m.reminds
        ), '[]'::jsonb)
      )
        into v_dates
        from public.users me
        join public.users pt on pt.id = r.partner_id
        left join auth.users au on au.id = me.id
        left join public.couple_settings cs
          on cs.user_a = least(r.user_id, r.partner_id) and cs.user_b = greatest(r.user_id, r.partner_id)
       where me.id = r.user_id;

      v_today := (write_date_reminder_lines.at at time zone r.zone)::date;

      -- Yesterday and today: a missed run is caught up by the next one.
      insert into public.notifications (user_id, partner_id, kind, detail, created_at)
      select r.user_id, r.partner_id, 'date_reminder', l.line_text, l.due_at
        from generate_series(-1, 0) g(offset_days),
        lateral public.plan_date_reminder_lines(v_dates, v_today + g.offset_days, r.zone) l
       where l.due_at <= write_date_reminder_lines.at
      on conflict (user_id, detail, created_at) where kind = 'date_reminder' do nothing;

      get diagnostics v_rows = row_count;
      v_count := v_count + v_rows;
    exception when others then
      -- One person's failure never costs the others their lines, but it should
      -- show in the database log rather than vanish.
      raise warning 'write_date_reminder_lines: % (%)', sqlerrm, r.user_id;
    end;
  end loop;

  return v_count;
end;
$$;

comment on function public.write_date_reminder_lines(timestamptz) is
  'Internal: for every person linked both ways, in their zone (user_time_zones.effective_zone, else UTC), plans the '
  'date reminders of their local yesterday and today from both partners'' events and anniversaries, the pair''s '
  'couple_settings, both birthdays and their own Remind me switches (plan_date_reminder_lines), and stores each one '
  'due at or before the instant given as a date_reminder item (created_at = its 9:00 moment, detail = its text), one '
  'per (user, text, moment) through notifications_one_date_reminder. Reads no other clock. One person''s error is a '
  'warning. Returns the items inserted; a repeat inserts none. Run every 5 minutes by the date-reminder-lines job.';

revoke execute on function public.write_date_reminder_lines(timestamptz) from public, anon, authenticated;
grant execute on function public.write_date_reminder_lines(timestamptz) to service_role;

-- --------------------------------------------
-- Comments
-- --------------------------------------------
comment on table public.notifications is
  'One row per thing an account received, grouped into the bell''s lines by get_notification_lines(). '
  'Written only by the source triggers, write_date_reminder_lines() (the date-reminder-lines job) and the mark RPCs; '
  'read by its owner. Pinned by supabase/tests/database/54_notification_history.sql, 55_notification_kinds.sql and '
  '57_date_reminder_lines.sql.';

comment on index public.notifications_one_date_reminder is
  'One date_reminder item per (user, text, 9:00 moment): the dedupe key of write_date_reminder_lines.';

-- --------------------------------------------
-- The job
-- --------------------------------------------
select cron.schedule(
  'date-reminder-lines',
  '*/5 * * * *',
  $job$select public.write_date_reminder_lines(now())$job$
);

commit;
