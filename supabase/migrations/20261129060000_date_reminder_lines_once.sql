-- ============================================
-- Notification bell: each date reminder is written once per person and day
--
-- 20261129030000's write_date_reminder_lines wrote a date_reminder item with
-- on conflict do nothing on notifications_one_date_reminder, (user_id,
-- detail, created_at), where created_at is the reminder's 9:00 in the person's
-- CURRENT zone. Two ways that wrote a reminder again:
--   * A zone change: record_user_time_zone rewrites user_time_zones on every
--     get_daily_day call (20261105210000), so after a flight from New York to
--     Los Angeles the same "Tomorrow: Trip" for the same local day has a new
--     9:00 instant (16:00 UTC, not 13:00 UTC) and conflicts with nothing; the
--     yesterday catch-up repeated it too. 20261129030000's header lists DW-586
--     (one reminder written twice across zones) as fixed by moving the writing
--     to the server; that held only while the zone stayed put, and holds from
--     this migration on.
--   * The trim: trim_notification_history deletes read items beyond the 50
--     newest read lines, and the job re-plans yesterday and today every 5
--     minutes, so a reminder read and then trimmed came back as a new unread
--     line.
--
-- == What changes ==
-- * public.date_reminder_lines_written: the server's record of every reminder
--   the job has written, one row per (user_id, partner_id, line_text,
--   local_day), local_day being the calendar day the reminder was planned for
--   in the person's zone at the time. Server only: RLS enabled with no policy,
--   every privilege revoked from anon and authenticated; only the security
--   definer writer reads and writes it. The trim never touches it. Both user
--   columns cascade with the account.
-- * write_date_reminder_lines(at) records each due reminder first and inserts
--   the bell item only for a record it added (a data-modifying CTE), so a
--   reminder already recorded for that partner and day is never written again
--   whatever its instant and whether or not its item still exists. The
--   notifications_one_date_reminder conflict target stays as a second guard.
--   It also deletes records whose local_day is more than 8 days before the
--   UTC date of the instant given, well behind any zone's two-day catch-up window.
--   Everything else (who, which dates, the planner, the zone rule, the
--   per-person exception block, the return value) is unchanged.
-- * Backfill: every date_reminder item of the last 8 days is recorded, its
--   local_day read in the person's stored zone (UTC when none or unreadable),
--   so the first run after this migration does not write those again.
--
-- == Grants ==
-- write_date_reminder_lines keeps its grants, stated again: revoked from
-- public, anon and authenticated, granted to service_role.
--
-- == Hosted catalog ==
-- Read read-only on 2026-11-29: no public.notifications table, no function
-- named like date_reminder and no date_reminder_lines_written table on the
-- hosted project; deploy.yml applies 20261129030000 before this file. No
-- hosted-only names to drop.
--
-- pgTAP: supabase/tests/database/58_date_reminder_lines_once.sql pins the table,
-- the zone change, the trimmed line and the prune; 57_date_reminder_lines.sql
-- keeps pinning the rest of the job.
-- ============================================

begin;

-- --------------------------------------------
-- The record of written reminders
-- --------------------------------------------
create table public.date_reminder_lines_written (
  user_id uuid not null references public.users(id) on delete cascade,
  partner_id uuid not null references public.users(id) on delete cascade,
  line_text text not null,
  local_day date not null,
  written_at timestamptz not null default now(),
  constraint date_reminder_lines_written_pkey primary key (user_id, partner_id, line_text, local_day)
);

alter table public.date_reminder_lines_written enable row level security;
revoke all on table public.date_reminder_lines_written from anon, authenticated;

-- The prune reads by day; the partner_id cascade needs its own index.
create index date_reminder_lines_written_local_day_idx on public.date_reminder_lines_written (local_day);
create index date_reminder_lines_written_partner_idx on public.date_reminder_lines_written (partner_id);

comment on table public.date_reminder_lines_written is
  'Server only: one row per date reminder write_date_reminder_lines has written for user_id from partner_id, '
  'keyed on its text and the local calendar day it was planned for. The job writes a bell item only when it adds '
  'a row here, so a zone change or a trimmed read item never writes the reminder again. Rows older than 8 days '
  'are deleted by the job. RLS on with no policy; anon and authenticated hold no privilege. Pinned by '
  'supabase/tests/database/58_date_reminder_lines_once.sql.';

-- Every reminder already written in the window, in the zone stored now.
insert into public.date_reminder_lines_written (user_id, partner_id, line_text, local_day, written_at)
select n.user_id, n.partner_id, n.detail,
       (n.created_at at time zone coalesce(
         (select t.name from pg_catalog.pg_timezone_names t where t.name = z.effective_zone), 'UTC'))::date,
       n.created_at
  from public.notifications n
  left join public.user_time_zones z on z.user_id = n.user_id
 where n.kind = 'date_reminder'
   and n.detail is not null
   and n.created_at >= now() - interval '8 days'
on conflict do nothing;

-- --------------------------------------------
-- write_date_reminder_lines: record first, write once
-- --------------------------------------------
create or replace function public.write_date_reminder_lines(at timestamptz)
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

  -- Records far behind every zone's catch-up window are no longer read. Eight
  -- days back from UTC's date clears the two-day window in any zone (zones lie
  -- within a day of UTC), even across a zone change.
  begin
    delete from public.date_reminder_lines_written w
     where w.local_day < (write_date_reminder_lines.at at time zone 'UTC')::date - 8;
  exception when others then
    raise warning 'write_date_reminder_lines: prune: %', sqlerrm;
  end;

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

      -- Yesterday and today: a missed run is caught up by the next one. A
      -- reminder is written only when its (partner, text, local day) is newly
      -- recorded, so neither a zone change (a new 9:00 instant for the same day)
      -- nor a trimmed read line (no row left to conflict with) writes it again.
      with planned as (
        select v_today + g.offset_days as local_day, l.line_text, l.due_at
          from generate_series(-1, 0) g(offset_days),
          lateral public.plan_date_reminder_lines(v_dates, v_today + g.offset_days, r.zone) l
         where l.due_at <= write_date_reminder_lines.at
      ),
      recorded as (
        insert into public.date_reminder_lines_written (user_id, partner_id, line_text, local_day)
        select r.user_id, r.partner_id, p.line_text, p.local_day from planned p
        on conflict do nothing
        returning line_text, local_day
      )
      insert into public.notifications (user_id, partner_id, kind, detail, created_at)
      select r.user_id, r.partner_id, 'date_reminder', p.line_text, p.due_at
        from planned p
        join recorded c on c.line_text = p.line_text and c.local_day = p.local_day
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
  'couple_settings, both birthdays and their own Remind me switches (plan_date_reminder_lines), records each one '
  'due at or before the instant given in date_reminder_lines_written (partner, text, local day) and stores a '
  'date_reminder item (created_at = its 9:00 moment, detail = its text) only for a record it added, so a zone change '
  'or a trimmed read item never writes it again. Deletes records more than 8 days old. Reads no other clock. One '
  'person''s error is a warning. Returns the items inserted; a repeat inserts none. Run every 5 minutes by the '
  'date-reminder-lines job.';

revoke execute on function public.write_date_reminder_lines(timestamptz) from public, anon, authenticated;
grant execute on function public.write_date_reminder_lines(timestamptz) to service_role;

commit;
