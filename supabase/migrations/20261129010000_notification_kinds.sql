-- ============================================
-- Notification bell, story 12.2: every other kind of line
--
-- Story 12.1 built the history (public.notifications) with one kind, a
-- partner's love note. This migration widens it to every other notification the
-- person can get, each worded after its push and written by an AFTER trigger
-- beside the push trigger, in the same insert (architecture AD-10), so a push
-- and its line never disagree. It touches no push trigger, notify_push,
-- notify_love_note_push or send-push, and reads no push_preferences row: a line
-- shows whatever the person's push switches say.
--
-- == Kinds ==
-- love_note, photo, partner_request, partner_accept, event, anniversary,
-- date_reminder, daily_nudge, daily_both_answered. love_note and photo group:
-- the partner's unread items are one New line that counts them, and each read
-- batch is one Old line. Every other kind is one line per item, in New and Old.
-- Old keeps the newest 50 lines, counted by that same line key.
--
-- == Columns ==
-- `source_id` is the row that caused the item (the photo, request, event,
-- anniversary, nudge or pick). It has NO foreign key on purpose: the history
-- keeps a line when its source is later deleted. (user_id, kind, source_id) is
-- unique, so a trigger that fires twice adds one item. `detail` carries what
-- the line says beyond the partner: an event's or anniversary's title, a date
-- reminder's own text, or, for daily_both_answered, the weekday of an earlier
-- question ("Monday"; null for the recipient's current date).
-- Two indexes cover the cascades (DW-581): (partner_id) and (love_note_id).
--
-- == Which lines show ==
-- An item is shown when it is the caller's and (kind = 'partner_request' or
-- partner_id = the caller's current partner). An unlinked caller therefore sees
-- and can read only partner-request lines. get_notification_lines and the
-- mark functions apply the same rule.
--
-- == The triggers ==
-- Each source has its own function (each reads a different row shape and keeps
-- the push trigger's condition exactly): photos insert (recipient = the owner's
-- partner, none = no item), partner_requests insert while pending (item for the
-- asked) and update pending -> accepted (item for the asker), events and
-- anniversaries insert (owner's partner), daily_nudges insert when not held and
-- update of released_at null -> set (item for to_user), daily_picks insert when
-- is_second (item for the pair's other member). No item for moods,
-- interactions or the 8 PM daily_reminders. Every function swallows every
-- error with `raise warning` and inserts `on conflict do nothing`, as
-- add_love_note_notification does: a line is never worth a lost photo, request,
-- date or answer.
--
-- == Date reminders ==
-- A 9:00 date reminder is planned on the device (the local notifications are),
-- so the device writes it: add_date_reminder_notifications takes the reminders
-- that fell due today and stores one row each, created_at = the due time,
-- detail = the text. Every device sends the same (text, due time) pair, and the
-- partial unique index makes it one row however many devices send it. It needs
-- a partner, takes at most 64 items, and skips an item whose text is not 1 to
-- 200 characters or whose due time is not within the last 2 days and at most 5
-- minutes ahead of now().
--
-- == RPCs ==
-- get_notification_lines is dropped and recreated (its result gains `detail`).
-- mark_notifications_read keeps its signature; an unlinked caller can read
-- partner_request items. mark_notification_item_read reads one unread shown
-- date item (event, anniversary, date_reminder) as its own batch. One internal
-- function (trim_notification_history) trims Old for all of them.
--
-- == Hosted catalog ==
-- The hosted project has no `notifications` table of its own making: story
-- 12.1's migration creates it and deploy.yml applies both in order, so there
-- are no hosted-only names to drop here.
--
-- pgTAP: supabase/tests/database/55_notification_kinds.sql pins the triggers,
-- the lines, the reads, the reminder RPC and the grants.
-- ============================================

begin;

-- --------------------------------------------
-- The table: kinds, source, detail, indexes
-- --------------------------------------------
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind in (
    'love_note', 'photo', 'partner_request', 'partner_accept', 'event',
    'anniversary', 'date_reminder', 'daily_nudge', 'daily_both_answered'
  ));

alter table public.notifications
  add column source_id uuid,
  add column detail text,
  add constraint notifications_one_per_source unique (user_id, kind, source_id),
  add constraint notifications_detail_length check (detail is null or char_length(detail) <= 500);

-- One row per (text, due time) however many devices send a date reminder.
create unique index notifications_one_date_reminder
  on public.notifications (user_id, detail, created_at)
  where kind = 'date_reminder';

-- The two foreign keys' cascades scan the table without these (DW-581).
create index notifications_partner_idx on public.notifications (partner_id);
create index notifications_love_note_idx on public.notifications (love_note_id);

comment on column public.notifications.source_id is
  'The row that caused the item (photo, partner request, event, anniversary, nudge or pick). No foreign key: the history keeps a line when its source is deleted.';
comment on column public.notifications.detail is
  'What the line says beyond the partner: an event''s or anniversary''s title, a date reminder''s text, or the weekday of an earlier question for daily_both_answered.';

comment on table public.notifications is
  'One row per thing an account received, grouped into the bell''s lines by get_notification_lines(). '
  'Written only by the source triggers, add_date_reminder_notifications() and the mark RPCs; read by its owner. '
  'Pinned by supabase/tests/database/54_notification_history.sql and 55_notification_kinds.sql.';

-- --------------------------------------------
-- The triggers
-- --------------------------------------------
create function public.add_photo_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
begin
  begin
    select u.partner_id into v_recipient from public.users u where u.id = new.user_id;
    if v_recipient is not null then
      insert into public.notifications (user_id, partner_id, kind, source_id)
      values (v_recipient, new.user_id, 'photo', new.id)
      on conflict do nothing;
    end if;
  exception when others then
    raise warning 'add_photo_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_photo_notification() is
  'AFTER INSERT trigger on photos: adds the owner''s partner''s unread photo item, none with no partner. Swallows every error.';

revoke execute on function public.add_photo_notification() from public, anon, authenticated;

create trigger photos_notification_after_insert
  after insert on public.photos
  for each row
  execute function public.add_photo_notification();

create function public.add_partner_request_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  begin
    insert into public.notifications (user_id, partner_id, kind, source_id)
    values (new.to_user_id, new.from_user_id, 'partner_request', new.id)
    on conflict do nothing;
  exception when others then
    raise warning 'add_partner_request_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_partner_request_notification() is
  'AFTER INSERT trigger on partner_requests (pending): adds the asked person''s unread request item. Swallows every error.';

revoke execute on function public.add_partner_request_notification() from public, anon, authenticated;

create trigger partner_requests_notification_after_insert
  after insert on public.partner_requests
  for each row
  when (new.status = 'pending')
  execute function public.add_partner_request_notification();

create function public.add_partner_accept_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  begin
    insert into public.notifications (user_id, partner_id, kind, source_id)
    values (new.from_user_id, new.to_user_id, 'partner_accept', new.id)
    on conflict do nothing;
  exception when others then
    raise warning 'add_partner_accept_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_partner_accept_notification() is
  'AFTER UPDATE trigger on partner_requests (pending -> accepted): adds the asker''s unread acceptance item. Swallows every error.';

revoke execute on function public.add_partner_accept_notification() from public, anon, authenticated;

create trigger partner_requests_notification_after_accept
  after update of status on public.partner_requests
  for each row
  when (old.status = 'pending' and new.status = 'accepted')
  execute function public.add_partner_accept_notification();

-- One function for both date tables: the trigger argument is the kind, and the
-- two rows have the same shape for this (owner, title).
create function public.add_date_added_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
begin
  begin
    select u.partner_id into v_recipient from public.users u where u.id = new.user_id;
    if v_recipient is not null then
      insert into public.notifications (user_id, partner_id, kind, source_id, detail)
      values (v_recipient, new.user_id, tg_argv[0], new.id, new.label)
      on conflict do nothing;
    end if;
  exception when others then
    raise warning 'add_date_added_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_date_added_notification() is
  'AFTER INSERT trigger on events and anniversaries (the trigger argument is the kind): adds the owner''s partner''s unread item with the title as detail, none with no partner. Swallows every error.';

revoke execute on function public.add_date_added_notification() from public, anon, authenticated;

create trigger events_notification_after_insert
  after insert on public.events
  for each row
  execute function public.add_date_added_notification('event');

create trigger anniversaries_notification_after_insert
  after insert on public.anniversaries
  for each row
  execute function public.add_date_added_notification('anniversary');

create function public.add_daily_nudge_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  begin
    insert into public.notifications (user_id, partner_id, kind, source_id)
    values (new.to_user, new.from_user, 'daily_nudge', new.id)
    on conflict do nothing;
  exception when others then
    raise warning 'add_daily_nudge_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_daily_nudge_notification() is
  'AFTER INSERT (not held) and AFTER UPDATE of released_at (null -> set) trigger on daily_nudges: adds the recipient''s unread nudge item. Swallows every error.';

revoke execute on function public.add_daily_nudge_notification() from public, anon, authenticated;

create trigger daily_nudges_notification_after_insert
  after insert on public.daily_nudges
  for each row
  when (not new.held)
  execute function public.add_daily_nudge_notification();

create trigger daily_nudges_notification_after_release
  after update of released_at on public.daily_nudges
  for each row
  when (old.released_at is null and new.released_at is not null)
  execute function public.add_daily_nudge_notification();

create function public.add_both_answered_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_day record;
  v_recipient uuid;
  v_detail text;
begin
  begin
    select d.user_a, d.user_b, d.day into v_day from public.couple_days d where d.id = new.day_id;
    if found then
      -- The pair's other member, as send-push does: the second picker is the
      -- sender and the first picker the recipient.
      v_recipient := case
        when new.user_id = v_day.user_a then v_day.user_b
        when new.user_id = v_day.user_b then v_day.user_a
        else null
      end;
      if v_recipient is not null then
        -- Decided now: "today's" while the question's date is the recipient's
        -- current date, the weekday once it is an earlier one.
        v_detail := case
          when v_day.day < public.user_local_date(v_recipient, now())
            then to_char(v_day.day, 'FMDay')
          else null
        end;
        insert into public.notifications (user_id, partner_id, kind, source_id, detail)
        values (v_recipient, new.user_id, 'daily_both_answered', new.id, v_detail)
        on conflict do nothing;
      end if;
    end if;
  exception when others then
    raise warning 'add_both_answered_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_both_answered_notification() is
  'AFTER INSERT trigger on daily_picks (is_second): adds the first picker''s unread both-answered item, with the question''s weekday as detail when its date is before their current date. Swallows every error.';

revoke execute on function public.add_both_answered_notification() from public, anon, authenticated;

create trigger daily_picks_notification_after_insert
  after insert on public.daily_picks
  for each row
  when (new.is_second)
  execute function public.add_both_answered_notification();

-- --------------------------------------------
-- trim_notification_history (internal)
-- --------------------------------------------
-- Keeps the 50 newest read LINES of what the pairing shows, counted by the
-- line key (a read batch for love_note and photo, the item for every other
-- kind). Unread items are never deleted.
create function public.trim_notification_history(p_user uuid, p_partner uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.notifications n
   where n.user_id = p_user
     and n.read_at is not null
     and (n.kind = 'partner_request' or n.partner_id = p_partner)
     and (case when n.kind in ('love_note', 'photo') then n.read_batch::text else n.id::text end) not in (
       select b.line_key
       from (
         select
           (case when i.kind in ('love_note', 'photo') then i.read_batch::text else i.id::text end) as line_key,
           max(i.read_at) as line_read_at
         from public.notifications i
         where i.user_id = p_user
           and i.read_at is not null
           and (i.kind = 'partner_request' or i.partner_id = p_partner)
         group by 1
         order by max(i.read_at) desc, 1 desc
         limit 50
       ) b
     );
$$;

comment on function public.trim_notification_history(uuid, uuid) is
  'Internal: deletes the user''s shown read items outside the 50 newest read lines (a line is a read batch for love_note and photo, one item otherwise). Unread items are never deleted.';

revoke execute on function public.trim_notification_history(uuid, uuid) from public, anon, authenticated;

-- --------------------------------------------
-- get_notification_lines
-- --------------------------------------------
drop function public.get_notification_lines();

create function public.get_notification_lines()
returns table (
  line_key text,
  kind text,
  partner_id uuid,
  partner_name text,
  item_count integer,
  latest_at timestamptz,
  is_read boolean,
  read_at timestamptz,
  detail text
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

  -- Null when unlinked: then only partner_request items are shown.
  v_partner := public.get_my_partner_id();

  -- New: love_note and photo group by kind and partner into one counted line;
  -- every other kind is one line per item (its key is the item's id).
  return query
  select
    n.kind || ':' || n.partner_id::text,
    n.kind,
    n.partner_id,
    (select u.display_name from public.users u where u.id = n.partner_id),
    count(*)::integer,
    max(n.created_at),
    false,
    null::timestamptz,
    null::text
  from public.notifications n
  where n.user_id = v_uid
    and (n.kind = 'partner_request' or n.partner_id = v_partner)
    and n.read_at is null
    and n.kind in ('love_note', 'photo')
  group by n.kind, n.partner_id;

  return query
  select
    n.id::text,
    n.kind,
    n.partner_id,
    (select u.display_name from public.users u where u.id = n.partner_id),
    1,
    n.created_at,
    false,
    null::timestamptz,
    n.detail
  from public.notifications n
  where n.user_id = v_uid
    and (n.kind = 'partner_request' or n.partner_id = v_partner)
    and n.read_at is null
    and n.kind not in ('love_note', 'photo');

  -- Old: a read batch is one line for love_note and photo, an item is one line
  -- otherwise; newest read first, at most 50.
  return query
  select
    o.l_key,
    o.l_kind,
    o.l_partner,
    (select u.display_name from public.users u where u.id = o.l_partner),
    o.l_count,
    o.l_latest,
    true,
    o.l_read_at,
    o.l_detail
  from (
    select
      n.read_batch::text as l_key,
      n.kind as l_kind,
      n.partner_id as l_partner,
      count(*)::integer as l_count,
      max(n.created_at) as l_latest,
      max(n.read_at) as l_read_at,
      null::text as l_detail
    from public.notifications n
    where n.user_id = v_uid
      and (n.kind = 'partner_request' or n.partner_id = v_partner)
      and n.read_at is not null
      and n.kind in ('love_note', 'photo')
    group by n.read_batch, n.kind, n.partner_id
    union all
    select
      n.id::text,
      n.kind,
      n.partner_id,
      1,
      n.created_at,
      n.read_at,
      n.detail
    from public.notifications n
    where n.user_id = v_uid
      and (n.kind = 'partner_request' or n.partner_id = v_partner)
      and n.read_at is not null
      and n.kind not in ('love_note', 'photo')
  ) o
  order by o.l_read_at desc, o.l_key desc
  limit 50;
end;
$$;

comment on function public.get_notification_lines() is
  'The caller''s bell lines: one New line per unread love_note or photo kind and partner (counted), one New line per other unread item, then up to 50 Old lines (a read batch for love_note and photo, an item otherwise), newest first. Shows partner_request items always and every other kind only for the current partner, so an unlinked caller sees request lines only.';

revoke execute on function public.get_notification_lines() from public, anon;
grant execute on function public.get_notification_lines() to authenticated;

-- --------------------------------------------
-- mark_notifications_read
-- --------------------------------------------
create or replace function public.mark_notifications_read(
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
  -- Unlinked, only a partner request can be read.
  if v_partner is null and p_kind <> 'partner_request' then
    return 0;
  end if;

  update public.notifications n
     set read_at = v_read_at,
         read_batch = v_batch
   where n.user_id = v_uid
     and (n.kind = 'partner_request' or n.partner_id = v_partner)
     and n.kind = p_kind
     and n.read_at is null
     and n.created_at <= v_cutoff;

  get diagnostics v_marked = row_count;

  if v_marked > 0 then
    perform public.trim_notification_history(v_uid, v_partner);
  end if;

  return v_marked;
end;
$$;

comment on function public.mark_notifications_read(text, timestamptz) is
  'Marks the caller''s unread shown items of one kind, no newer than p_seen_at (clamped to now), as one read batch, then trims to the 50 newest read lines. Unlinked, only partner_request can be read. Returns how many it marked.';

revoke execute on function public.mark_notifications_read(text, timestamptz) from public, anon;
grant execute on function public.mark_notifications_read(text, timestamptz) to authenticated;

-- --------------------------------------------
-- mark_notification_item_read
-- --------------------------------------------
create function public.mark_notification_item_read(p_item_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner uuid;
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
     set read_at = clock_timestamp(),
         read_batch = gen_random_uuid()
   where n.id = p_item_id
     and n.user_id = v_uid
     and n.partner_id = v_partner
     and n.kind in ('event', 'anniversary', 'date_reminder')
     and n.read_at is null;

  get diagnostics v_marked = row_count;

  if v_marked > 0 then
    perform public.trim_notification_history(v_uid, v_partner);
  end if;

  return v_marked;
end;
$$;

comment on function public.mark_notification_item_read(uuid) is
  'Reads one unread shown date item (event, anniversary or date_reminder) of the caller as its own batch, then trims to the 50 newest read lines. Returns 1, or 0 when there was nothing to read.';

revoke execute on function public.mark_notification_item_read(uuid) from public, anon;
grant execute on function public.mark_notification_item_read(uuid) to authenticated;

-- --------------------------------------------
-- add_date_reminder_notifications
-- --------------------------------------------
create function public.add_date_reminder_notifications(p_items jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner uuid;
  v_item jsonb;
  v_text text;
  v_due timestamptz;
  v_rows integer;
  v_added integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'p_items must be an array';
  end if;
  if jsonb_array_length(p_items) > 64 then
    raise exception 'At most 64 reminders at a time';
  end if;

  v_partner := public.get_my_partner_id();
  if v_partner is null then
    return 0;
  end if;

  for v_item in select e.value from jsonb_array_elements(p_items) e loop
    begin
      v_text := v_item ->> 'text';
      v_due := (v_item ->> 'due_at')::timestamptz;
      -- A bad item is skipped, never the whole call.
      continue when v_text is null
        or char_length(v_text) not between 1 and 200
        or v_due is null
        or v_due < now() - interval '2 days'
        or v_due > now() + interval '5 minutes';

      insert into public.notifications (user_id, partner_id, kind, detail, created_at)
      values (v_uid, v_partner, 'date_reminder', v_text, v_due)
      on conflict (user_id, detail, created_at) where kind = 'date_reminder' do nothing;

      get diagnostics v_rows = row_count;
      v_added := v_added + v_rows;
    exception when others then
      continue;
    end;
  end loop;

  return v_added;
end;
$$;

comment on function public.add_date_reminder_notifications(jsonb) is
  'Stores the caller''s date reminders that fell due, [{text, due_at}], one row each (created_at = due_at, detail = text); the same pair from another device adds nothing. Needs a partner; at most 64 items; an item with text outside 1 to 200 characters or a due time older than 2 days or more than 5 minutes ahead is skipped. Returns the rows inserted.';

revoke execute on function public.add_date_reminder_notifications(jsonb) from public, anon;
grant execute on function public.add_date_reminder_notifications(jsonb) to authenticated;

commit;
