-- ============================================
-- Notification bell, story 12.1: the history behind the header's bell
--
-- The bell's list is a per-account history kept on the server, so a line read
-- on one device is read on every device. One row is one thing the account
-- received; the first kind is a partner's love note. Rows are grouped into
-- lines at read time (get_notification_lines), so a batch can be split at an
-- offline visit's moment and each read call makes exactly one Old line.
--
-- == notifications ==
-- `user_id` is who received it, `partner_id` who it came from. `read_at` and
-- `read_batch` are both null while unread and both set once read: one
-- mark_notifications_read() call stamps one `read_at` and one new `read_batch`
-- on everything it reads, and that batch is one Old line. The owner may read
-- their rows; there is no client write path. The writers are the love-note
-- trigger below (insert) and the mark RPC (update and the trim delete).
--
-- == love_notes_notification_after_insert ==
-- AFTER INSERT on love_notes, in the same insert as the push (architecture
-- AD-10), so a push and its line never disagree. It sits beside
-- love_notes_push_after_insert and does not touch it. It inserts with
-- `on conflict do nothing` and swallows every error: a fault here must never
-- stop a note from sending.
--
-- == get_notification_lines ==
-- The current partner's unread items group by kind into one New line (count
-- and latest time); read items group by read_batch into one Old line each,
-- newest read first, at most 50. Each line carries the partner's id and
-- display name. An unlinked caller, or items of an earlier partner, give no
-- line.
--
-- == mark_notifications_read ==
-- Marks the caller's unread items of one kind from the current partner that
-- are no newer than p_seen_at (clamped to the server's now(), so a device
-- clock ahead cannot read the future), with one read_at and one new
-- read_batch. Then it deletes the current partner's read items outside the 50
-- newest batches. Unread items are never deleted.
--
-- == Hosted catalog ==
-- Every object here is new; deploy.yml applies this migration to the hosted
-- project on merge to main.
--
-- pgTAP: supabase/tests/database/54_notification_history.sql pins the policies,
-- the grants, the trigger and the read and trim rules.
-- ============================================

begin;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('love_note')),
  love_note_id uuid references public.love_notes(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  read_batch uuid,
  constraint notifications_read_pair check ((read_at is null) = (read_batch is null)),
  constraint notifications_one_per_note unique (user_id, kind, love_note_id)
);

create index notifications_user_read_idx on public.notifications (user_id, read_at);

comment on table public.notifications is
  'One row per thing an account received (first kind: a partner''s love note), grouped into the bell''s lines by get_notification_lines(). '
  'Written only by the love_notes trigger and mark_notifications_read(); read by its owner. '
  'Pinned by supabase/tests/database/54_notification_history.sql.';

-- Mandatory in this same migration: 20260725170000_grant_api_roles_on_public.sql
-- grants ALL on every future public table to anon and authenticated.
alter table public.notifications enable row level security;

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

create policy "Users can view own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = (select auth.uid()));

-- --------------------------------------------
-- The love-note trigger
-- --------------------------------------------
create function public.add_love_note_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  begin
    insert into public.notifications (user_id, partner_id, kind, love_note_id)
    values (new.to_user_id, new.from_user_id, 'love_note', new.id)
    on conflict do nothing;
  exception when others then
    -- A line is never worth a lost note, but a fault should show in the
    -- database log rather than vanish.
    raise warning 'add_love_note_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_love_note_notification() is
  'AFTER INSERT trigger on love_notes: adds the recipient''s unread love-note item. Swallows every error.';

revoke execute on function public.add_love_note_notification() from public, anon, authenticated;

create trigger love_notes_notification_after_insert
  after insert on public.love_notes
  for each row
  execute function public.add_love_note_notification();

-- --------------------------------------------
-- get_notification_lines
-- --------------------------------------------
create function public.get_notification_lines()
returns table (
  line_key text,
  kind text,
  partner_id uuid,
  partner_name text,
  item_count integer,
  latest_at timestamptz,
  is_read boolean,
  read_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_partner := public.get_my_partner_id();
  if v_partner is null then
    return;
  end if;

  return query
  select
    n.kind || ':' || n.partner_id::text,
    n.kind,
    n.partner_id,
    (select u.display_name from public.users u where u.id = n.partner_id),
    count(*)::integer,
    max(n.created_at),
    false,
    null::timestamptz
  from public.notifications n
  where n.user_id = v_uid
    and n.partner_id = v_partner
    and n.read_at is null
  group by n.kind, n.partner_id;

  return query
  select * from (
    select
      n.read_batch::text,
      min(n.kind),
      n.partner_id,
      (select u.display_name from public.users u where u.id = n.partner_id),
      count(*)::integer,
      max(n.created_at),
      true,
      max(n.read_at)
    from public.notifications n
    where n.user_id = v_uid
      and n.partner_id = v_partner
      and n.read_at is not null
    group by n.read_batch, n.partner_id
    order by max(n.read_at) desc, n.read_batch desc
    limit 50
  ) old_lines;
end;
$$;

comment on function public.get_notification_lines() is
  'The caller''s bell lines for the current partner: one New line per unread kind, then up to 50 Old lines, one per read batch, newest first.';

revoke execute on function public.get_notification_lines() from public, anon;
grant execute on function public.get_notification_lines() to authenticated;

-- --------------------------------------------
-- mark_notifications_read
-- --------------------------------------------
create function public.mark_notifications_read(
  p_kind text,
  p_seen_at timestamptz default null
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner uuid;
  -- A device clock ahead of the server never reads the future.
  v_cutoff timestamptz := least(coalesce(p_seen_at, now()), now());
  -- clock_timestamp, not now(): two calls in one transaction stay two
  -- batches in order.
  v_read_at timestamptz := clock_timestamp();
  v_batch uuid := gen_random_uuid();
  v_marked integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_partner := public.get_my_partner_id();
  if v_partner is null then
    return 0;
  end if;

  update public.notifications n
     set read_at = v_read_at,
         read_batch = v_batch
   where n.user_id = v_uid
     and n.partner_id = v_partner
     and n.kind = p_kind
     and n.read_at is null
     and n.created_at <= v_cutoff;

  get diagnostics v_marked = row_count;

  if v_marked > 0 then
    delete from public.notifications n
     where n.user_id = v_uid
       and n.partner_id = v_partner
       and n.read_at is not null
       and n.read_batch not in (
         select b.read_batch
         from (
           select i.read_batch, max(i.read_at) as batch_read_at
           from public.notifications i
           where i.user_id = v_uid
             and i.partner_id = v_partner
             and i.read_at is not null
           group by i.read_batch
           order by max(i.read_at) desc, i.read_batch desc
           limit 50
         ) b
       );
  end if;

  return v_marked;
end;
$$;

comment on function public.mark_notifications_read(text, timestamptz) is
  'Marks the caller''s unread items of one kind from the current partner, no newer than p_seen_at (clamped to now), as one read batch, then trims the partner''s read items to the 50 newest batches. Returns how many it marked.';

revoke execute on function public.mark_notifications_read(text, timestamptz) from public, anon;
grant execute on function public.mark_notifications_read(text, timestamptz) to authenticated;

commit;
