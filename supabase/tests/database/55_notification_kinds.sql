-- ============================================
-- pgTAP: every other kind of bell line (20261129010000), NOTIF-KIND-001 ..
--
-- Pinned here: each source trigger adds the right item (recipient, from,
-- detail) and keeps its push trigger's condition (a photo with no partner adds
-- nothing, a request only while pending, an acceptance only pending ->
-- accepted, a nudge on insert only when not held and on release, a both-answered
-- item only for a second pick); a fault in the history insert never stops the
-- source row; the push triggers are still there; lines group love_note and
-- photo and give every other kind one line per item; a visit reads one kind
-- and leaves the others; an unlinked caller sees and reads only partner-request
-- lines; mark_notification_item_read reads one date item; the reminder RPC's
-- limits, dedupe and unlinked refusal; Old is trimmed by line; a line outlives
-- its source; the grants.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(70);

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

-- A and B are partners; C, D and E have no partner.
create temporary table t_ids as
select
  tests.create_test_user('kinds-a@example.com', 'Alpha') as a_id,
  tests.create_test_user('kinds-b@example.com', 'Bravo') as b_id,
  tests.create_test_user('kinds-c@example.com', 'Charlie') as c_id,
  tests.create_test_user('kinds-d@example.com', 'Delta') as d_id,
  tests.create_test_user('kinds-e@example.com', 'Echo') as e_id;

grant select on t_ids to authenticated, anon;

update public.users set partner_id = (select b_id from t_ids) where id = (select a_id from t_ids);
update public.users set partner_id = (select a_id from t_ids) where id = (select b_id from t_ids);

-- The items one user holds of one kind, as 'partner-name[:detail]' joined by commas.
create or replace function pg_temp.items(p_user uuid, p_kind text) returns text language sql as $$
  select coalesce(string_agg(
           (select u.display_name from public.users u where u.id = n.partner_id) || coalesce(':' || n.detail, ''),
           ',' order by n.created_at, n.id), '')
    from public.notifications n where n.user_id = p_user and n.kind = p_kind
$$;

-- ============================================
-- Structure and grants
-- ============================================
select is(
  (select string_agg(t.tgname, ', ' order by t.tgname)
     from pg_trigger t where t.tgname like '%\_notification\_after\_%' and not t.tgisinternal),
  'anniversaries_notification_after_insert, daily_nudges_notification_after_insert, daily_nudges_notification_after_release, daily_picks_late_answer_notification_after_insert, daily_picks_notification_after_insert, events_notification_after_insert, love_notes_notification_after_insert, partner_requests_notification_after_accept, partner_requests_notification_after_insert, photos_notification_after_insert',
  'NOTIF-KIND-001: one notification trigger beside each push trigger, named <table>_notification_after_<insert|accept|release>'
);

select ok(
  exists (select 1 from pg_trigger where tgname = 'photos_push_after_insert')
  and exists (select 1 from pg_trigger where tgname = 'partner_requests_push_after_insert')
  and exists (select 1 from pg_trigger where tgname = 'partner_requests_push_after_accept')
  and exists (select 1 from pg_trigger where tgname = 'events_push_after_insert')
  and exists (select 1 from pg_trigger where tgname = 'anniversaries_push_after_insert')
  and exists (select 1 from pg_trigger where tgname = 'daily_nudges_push_after_insert')
  and exists (select 1 from pg_trigger where tgname = 'daily_nudges_push_after_release')
  and exists (select 1 from pg_trigger where tgname = 'daily_picks_push_both_answered_after_insert'),
  'NOTIF-KIND-002: every push trigger is still there'
);

select ok(
  not has_function_privilege('authenticated', 'public.add_photo_notification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.add_partner_request_notification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.add_partner_accept_notification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.add_date_added_notification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.add_daily_nudge_notification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.add_both_answered_notification()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.trim_notification_history(uuid, uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.add_photo_notification()', 'EXECUTE'),
  'NOTIF-KIND-003: no trigger function and no internal function is callable by clients'
);

select ok(
  has_function_privilege('authenticated', 'public.mark_notification_item_read(uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.add_date_reminder_notifications(jsonb)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.get_notification_lines()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.mark_notifications_read(text, timestamptz)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.mark_notification_item_read(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.add_date_reminder_notifications(jsonb)', 'EXECUTE'),
  'NOTIF-KIND-004: the two new RPCs are executable by authenticated and not by anon'
);

select ok(
  (select count(*) = 2 from pg_indexes
    where schemaname = 'public' and tablename = 'notifications'
      and indexname in ('notifications_partner_idx', 'notifications_love_note_idx')),
  'NOTIF-KIND-005: partner_id and love_note_id are indexed (DW-581)'
);

-- ============================================
-- Photos
-- ============================================
insert into public.photos (user_id, storage_path, filename, file_size, width, height)
select b_id, b_id::text || '/kinds-' || g, 'kinds-' || g || '.jpg', 1000, 10, 10
from t_ids, generate_series(1, 3) g;
insert into public.photos (user_id, storage_path, filename, file_size, width, height)
select c_id, c_id::text || '/kinds-1', 'kinds-c.jpg', 1000, 10, 10 from t_ids;

select is(
  pg_temp.items((select a_id from t_ids), 'photo'),
  'Bravo,Bravo,Bravo',
  'NOTIF-KIND-006: each photo adds one item for the owner''s partner, from the owner'
);
select is(
  (select count(*)::int from public.notifications
    where kind = 'photo' and user_id <> (select a_id from t_ids)),
  0,
  'NOTIF-KIND-007: the owner gets no item, and a photo from an unlinked account adds none'
);

-- ============================================
-- Partner requests and their acceptance
-- ============================================
insert into public.partner_requests (from_user_id, to_user_id)
select c_id, d_id from t_ids;
insert into public.partner_requests (from_user_id, to_user_id, status)
select e_id, c_id, 'declined' from t_ids;

select is(
  pg_temp.items((select d_id from t_ids), 'partner_request'),
  'Charlie',
  'NOTIF-KIND-008: a pending request adds an item for the asked person, from the asker'
);
select is(
  (select count(*)::int from public.notifications where user_id = (select c_id from t_ids)),
  0,
  'NOTIF-KIND-009: a request inserted as declined adds no item'
);
select is(
  pg_temp.items((select c_id from t_ids), 'partner_accept'),
  '',
  'NOTIF-KIND-010: nothing is added for the asker before the acceptance'
);

update public.partner_requests set status = 'declined'
 where from_user_id = (select c_id from t_ids) and to_user_id = (select d_id from t_ids);
select is(
  pg_temp.items((select c_id from t_ids), 'partner_accept'),
  '',
  'NOTIF-KIND-011: pending -> declined adds no acceptance item'
);

insert into public.partner_requests (from_user_id, to_user_id)
select c_id, d_id from t_ids;
update public.partner_requests set status = 'accepted'
 where from_user_id = (select c_id from t_ids) and to_user_id = (select d_id from t_ids) and status = 'pending';

select is(
  pg_temp.items((select c_id from t_ids), 'partner_accept'),
  'Delta',
  'NOTIF-KIND-012: pending -> accepted adds an item for the asker, from the person who accepted'
);
select is(
  (select count(*)::int from public.notifications where user_id = (select d_id from t_ids) and kind = 'partner_request'),
  2,
  'NOTIF-KIND-013: each new pending request adds its own item'
);

update public.partner_requests set status = 'accepted' where status = 'accepted';
select is(
  (select count(*)::int from public.notifications where kind = 'partner_accept'),
  1,
  'NOTIF-KIND-014: a repeat update adds no second acceptance item'
);

-- ============================================
-- Events and anniversaries
-- ============================================
insert into public.events (user_id, label, event_date)
select b_id, 'Paris trip', current_date + 10 from t_ids;
insert into public.anniversaries (user_id, label, event_date)
select b_id, 'First kiss', current_date - 400 from t_ids;
insert into public.events (user_id, label, event_date)
select c_id, 'Solo trip', current_date + 10 from t_ids;

select is(
  pg_temp.items((select a_id from t_ids), 'event') || ' | ' || pg_temp.items((select a_id from t_ids), 'anniversary'),
  'Bravo:Paris trip | Bravo:First kiss',
  'NOTIF-KIND-015: an event and an anniversary add the partner''s item with the title as detail'
);
select is(
  (select count(*)::int from public.notifications where kind in ('event', 'anniversary') and user_id <> (select a_id from t_ids)),
  0,
  'NOTIF-KIND-016: the owner gets no item, and a date from an unlinked account adds none'
);

-- ============================================
-- Daily nudges and both-answered
-- ============================================
create temporary table t_days as
select
  (select id from public.daily_questions where user_a is null limit 1) as question_id,
  least(a_id, b_id) as lo,
  greatest(a_id, b_id) as hi,
  (now() at time zone 'UTC')::date as today
from t_ids;
grant select on t_days to authenticated;

insert into public.couple_days (user_a, user_b, day, question_id, cycle, writer)
select lo, hi, d.day, question_id, 1, lo
from t_days, (
  select today as day from t_days
  union all select today - 3 from t_days
  union all select today - 5 from t_days
  union all select today - 7 from t_days
) d;

create or replace function pg_temp.day_of(p_offset int) returns uuid language sql as $$
  select c.id from public.couple_days c, t_days d
   where c.user_a = d.lo and c.user_b = d.hi and c.day = d.today - p_offset
$$;

insert into public.daily_nudges (from_user, to_user, day_id, source, held)
select b_id, a_id, pg_temp.day_of(0), 'prompt', false from t_ids;
insert into public.daily_nudges (from_user, to_user, day_id, source, held)
select b_id, a_id, pg_temp.day_of(0), 'button', true from t_ids;

select is(
  pg_temp.items((select a_id from t_ids), 'daily_nudge'),
  'Bravo',
  'NOTIF-KIND-017: a nudge that is not held adds an item at insert, and a held one adds none'
);

update public.daily_nudges set released_at = now() where held;
select is(
  pg_temp.items((select a_id from t_ids), 'daily_nudge'),
  'Bravo,Bravo',
  'NOTIF-KIND-018: releasing the held nudge adds its item'
);

update public.daily_nudges set released_at = now() + interval '1 second' where held;
select is(
  (select count(*)::int from public.notifications where kind = 'daily_nudge'),
  2,
  'NOTIF-KIND-019: a second change of released_at adds nothing'
);

-- First pick: nothing. Second pick: an item for the first picker.
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.day_of(0), a_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
select is(
  (select count(*)::int from public.notifications where kind = 'daily_both_answered'),
  0,
  'NOTIF-KIND-020: a first pick adds no item'
);

insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.day_of(0), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  pg_temp.items((select a_id from t_ids), 'daily_both_answered'),
  'Bravo',
  'NOTIF-KIND-021: a second pick adds the first picker''s item, from the second picker, with no detail for the recipient''s current date'
);

-- An earlier date than the recipient's current one: the weekday is decided now.
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.day_of(3), a_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.day_of(3), b_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  (select n.detail from public.notifications n, t_ids
    where n.user_id = a_id and n.kind = 'daily_both_answered' and n.detail is not null),
  (select to_char(today - 3, 'FMDay') from t_days),
  'NOTIF-KIND-022: an earlier question''s item carries its weekday as detail'
);

-- The other direction: A answers second, B is the recipient.
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.day_of(5), b_id, 'this', now(), 'UTC', 0, 'UTC', false from t_ids;
insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
select pg_temp.day_of(5), a_id, 'that', now(), 'UTC', 0, 'UTC', true from t_ids;
select is(
  pg_temp.items((select b_id from t_ids), 'daily_both_answered'),
  'Alpha:' || (select to_char(today - 5, 'FMDay') from t_days),
  'NOTIF-KIND-023: the item goes to the pair''s other member, whichever seat they hold'
);

-- ============================================
-- Lines, as A
-- ============================================
insert into public.love_notes (from_user_id, to_user_id, content)
select b_id, a_id, 'a note' from t_ids;

-- Another pairing's item and a stranger's request are not alike: only the
-- request shows to an account that is not linked to its sender.
insert into public.notifications (user_id, partner_id, kind, source_id)
select a_id, c_id, 'photo', gen_random_uuid() from t_ids;

-- Ids the visits below read, taken before any role is assumed.
create temporary table t_items as
select
  (select n.id from public.notifications n where n.kind = 'event') as event_id,
  (select n.id from public.notifications n where n.kind = 'love_note') as note_id;
grant select on t_items to authenticated;

select tests.authenticate_as((select a_id from t_ids));

select is(
  (select count(*)::int from public.get_notification_lines() where not is_read),
  9,
  'NOTIF-KIND-024: A has nine New lines (photos grouped, the love note, and one per other item, the earlier question''s late-answer line among them), another pairing''s photo hidden'
);
select is(
  (select l.item_count || ' ' || l.partner_name from public.get_notification_lines() l where l.kind = 'photo'),
  '3 Bravo',
  'NOTIF-KIND-025: the three photos are one line that counts them'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where l.kind = 'daily_nudge' and l.item_count = 1),
  2,
  'NOTIF-KIND-026: every nudge is its own line'
);
select is(
  (select l.detail from public.get_notification_lines() l where l.kind = 'event'),
  'Paris trip',
  'NOTIF-KIND-027: a date line carries its title as detail'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where l.line_key = (select event_id::text from t_items)),
  1,
  'NOTIF-KIND-028: a single-item line is keyed by its item''s id'
);

-- A visit reads one kind and leaves the others.
select is(
  public.mark_notifications_read('photo'),
  3,
  'NOTIF-KIND-029: reading photos reads the three items'
);
select is(
  (select string_agg(l.kind || ':' || l.item_count, ',' order by l.kind) from public.get_notification_lines() l where l.is_read),
  'photo:3',
  'NOTIF-KIND-030: the photos are one Old line of 3'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where not l.is_read),
  8,
  'NOTIF-KIND-031: the love note and the other kinds stay unread'
);

-- Single-item kinds are one Old line each.
select is(
  public.mark_notifications_read('daily_nudge'),
  2,
  'NOTIF-KIND-032: reading nudges reads both items'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where l.is_read and l.kind = 'daily_nudge'),
  2,
  'NOTIF-KIND-033: two nudges read together are two Old lines'
);

-- One date item.
select is(
  public.mark_notification_item_read((select event_id from t_items)),
  1,
  'NOTIF-KIND-034: a date item is read on its own'
);
select is(
  (select count(distinct n.read_batch)::int from public.notifications n where n.kind in ('event', 'photo')),
  2,
  'NOTIF-KIND-035: the item has its own read batch'
);
select is(
  public.mark_notification_item_read((select event_id from t_items)),
  0,
  'NOTIF-KIND-036: reading it again reads nothing'
);
select is(
  public.mark_notification_item_read((select note_id from t_items)),
  0,
  'NOTIF-KIND-037: only a date item can be read one at a time'
);
select is(
  (select count(*)::int from public.get_notification_lines() l where not l.is_read and l.kind = 'anniversary'),
  1,
  'NOTIF-KIND-038: the other date item stays unread'
);

-- Someone else's item is not A's to read.
select tests.authenticate_as((select b_id from t_ids));
select is(
  public.mark_notification_item_read((select event_id from t_items)),
  0,
  'NOTIF-KIND-039: reading another account''s date item reads nothing'
);

-- ============================================
-- An unlinked caller
-- ============================================
select tests.authenticate_as((select d_id from t_ids));

select is(
  (select count(*)::int from public.get_notification_lines()),
  2,
  'NOTIF-KIND-040: an unlinked caller sees its two partner-request lines'
);
select is(
  public.mark_notifications_read('photo'),
  0,
  'NOTIF-KIND-041: an unlinked caller reads nothing else'
);
select is(
  public.mark_notification_item_read(gen_random_uuid()) + public.add_date_reminder_notifications('[]'::jsonb),
  0,
  'NOTIF-KIND-042: an unlinked caller reads no date item and adds no reminder'
);
select is(
  public.mark_notifications_read('partner_request'),
  2,
  'NOTIF-KIND-043: an unlinked caller reads its request lines'
);
select is(
  (select count(*)::int from public.get_notification_lines() where is_read),
  2,
  'NOTIF-KIND-044: and they are in Old, one per request'
);

-- C is linked to no one after the acceptance rows only; the asker has no
-- partner_id here, so its acceptance line (partner D) is hidden.
select tests.authenticate_as((select c_id from t_ids));
select is(
  (select count(*)::int from public.get_notification_lines()),
  0,
  'NOTIF-KIND-045: an unlinked asker does not see the acceptance line of a partner it does not have'
);

-- ============================================
-- Date reminders
-- ============================================
select tests.authenticate_as((select a_id from t_ids));

select is(
  public.add_date_reminder_notifications(jsonb_build_array(
    jsonb_build_object('text', 'Tomorrow: Paris trip', 'due_at', (now() - interval '2 hours')),
    jsonb_build_object('text', 'In a week: First kiss', 'due_at', (now() - interval '1 hour'))
  )),
  2,
  'NOTIF-KIND-046: two due reminders are stored'
);
select is(
  public.add_date_reminder_notifications(jsonb_build_array(
    jsonb_build_object('text', 'Tomorrow: Paris trip', 'due_at', (select max(n.created_at) from public.notifications n where n.kind = 'date_reminder' and n.detail = 'Tomorrow: Paris trip'))
  )),
  0,
  'NOTIF-KIND-047: the same (text, due time) from another device adds nothing'
);
select is(
  public.add_date_reminder_notifications(jsonb_build_array(
    jsonb_build_object('text', 'Tomorrow: Paris trip', 'due_at', (now() - interval '2 hours' + interval '1 second'))
  )),
  1,
  'NOTIF-KIND-048: the same text at another due time is another reminder'
);
select is(
  public.add_date_reminder_notifications(jsonb_build_array(
    jsonb_build_object('text', 'too old', 'due_at', (now() - interval '3 days')),
    jsonb_build_object('text', 'too early', 'due_at', (now() + interval '10 minutes')),
    jsonb_build_object('text', '', 'due_at', (now() - interval '1 hour')),
    jsonb_build_object('text', repeat('x', 201), 'due_at', (now() - interval '1 hour')),
    jsonb_build_object('text', 'no time'),
    jsonb_build_object('text', 'bad time', 'due_at', 'tomorrow-ish'),
    jsonb_build_object('due_at', (now() - interval '1 hour')),
    to_jsonb('not an object'::text),
    jsonb_build_object('text', 'just ahead', 'due_at', (now() + interval '4 minutes')),
    jsonb_build_object('text', repeat('y', 200), 'due_at', (now() - interval '47 hours'))
  )),
  2,
  'NOTIF-KIND-049: items outside the limits are skipped one by one, and the valid ones in the same call are stored'
);
select throws_ok(
  $$select public.add_date_reminder_notifications((select jsonb_agg(jsonb_build_object('text', 'r' || g, 'due_at', now())) from generate_series(1, 65) g))$$,
  'At most 64 reminders at a time',
  'NOTIF-KIND-050: more than 64 items are refused'
);
select throws_ok(
  $$select public.add_date_reminder_notifications('{"text": "x"}'::jsonb)$$,
  'p_items must be an array',
  'NOTIF-KIND-051: a non-array is refused'
);
select is(
  public.add_date_reminder_notifications(
    (select jsonb_agg(jsonb_build_object('text', 'ok' || g, 'due_at', now() - interval '30 minutes')) from generate_series(1, 64) g)
  ),
  64,
  'NOTIF-KIND-052: exactly 64 items are accepted'
);

select is(
  (select l.detail || ' ' || l.partner_name from public.get_notification_lines() l
    where l.kind = 'date_reminder' and l.detail = 'In a week: First kiss'),
  'In a week: First kiss Bravo',
  'NOTIF-KIND-053: a reminder line carries its text and the partner'
);
select is(
  (select n.created_at from public.notifications n where n.detail = 'In a week: First kiss'),
  now() - interval '1 hour',
  'NOTIF-KIND-054: a reminder is stored with its due time as created_at'
);
select is(
  public.mark_notification_item_read((select n.id from public.notifications n where n.detail = 'In a week: First kiss')),
  1,
  'NOTIF-KIND-055: a reminder is read like any other date item'
);

reset role;
select tests.clear_jwt();
select throws_ok(
  $$select public.add_date_reminder_notifications('[]'::jsonb)$$,
  'Authentication required',
  'NOTIF-KIND-056: add_date_reminder_notifications rejects a null auth.uid()'
);
select throws_ok(
  $$select public.mark_notification_item_read(gen_random_uuid())$$,
  'Authentication required',
  'NOTIF-KIND-057: mark_notification_item_read rejects a null auth.uid()'
);
set local role anon;
select throws_ok(
  $$select public.add_date_reminder_notifications('[]'::jsonb)$$,
  '42501',
  null,
  'NOTIF-KIND-058: anon cannot execute add_date_reminder_notifications'
);
reset role;

-- ============================================
-- A fault in the history never stops a source row
-- ============================================
create temporary table t_before_fault as select count(*)::int as c from public.notifications;
grant select on t_before_fault to authenticated;

alter table public.notifications add constraint t_reject_every_row check (false) not valid;

select lives_ok(
  $$insert into public.photos (user_id, storage_path, filename, file_size, width, height)
    select b_id, b_id::text || '/kinds-fault', 'fault.jpg', 1000, 10, 10 from t_ids$$,
  'NOTIF-KIND-059: a photo inserts when its history insert raises'
);
select lives_ok(
  $$insert into public.partner_requests (from_user_id, to_user_id) select e_id, c_id from t_ids$$,
  'NOTIF-KIND-060: a partner request inserts when its history insert raises'
);
select lives_ok(
  $$update public.partner_requests set status = 'accepted' where status = 'pending' and from_user_id = (select e_id from t_ids)$$,
  'NOTIF-KIND-061: an acceptance saves when its history insert raises'
);
select lives_ok(
  $$insert into public.events (user_id, label, event_date) select b_id, 'Fault event', current_date from t_ids$$,
  'NOTIF-KIND-062: an event inserts when its history insert raises'
);
select lives_ok(
  $$insert into public.anniversaries (user_id, label, event_date) select b_id, 'Fault anniversary', current_date from t_ids$$,
  'NOTIF-KIND-063: an anniversary inserts when its history insert raises'
);
select lives_ok(
  $$insert into public.daily_nudges (from_user, to_user, day_id, source, held)
    select a_id, b_id, pg_temp.day_of(5), 'prompt', false from t_ids$$,
  'NOTIF-KIND-064: a nudge inserts when its history insert raises'
);
select lives_ok(
  $$insert into public.daily_picks (day_id, user_id, choice, picked_at, time_zone, utc_offset_minutes, effective_zone, is_second)
    select pg_temp.day_of(7), a_id, 'this', now(), 'UTC', 0, 'UTC', true from t_ids$$,
  'NOTIF-KIND-065: a second pick inserts when its history insert raises'
);

alter table public.notifications drop constraint t_reject_every_row;

select is(
  (select count(*)::int from public.notifications),
  (select c from t_before_fault),
  'NOTIF-KIND-066: and none of those inserts left an item'
);

-- ============================================
-- A line outlives its source, and Old is trimmed by line
-- ============================================
create temporary table t_before_delete as
select count(*)::int as c from public.notifications
 where user_id = (select a_id from t_ids) and kind in ('event', 'photo', 'anniversary');

delete from public.events where label = 'Paris trip';
delete from public.anniversaries where label = 'First kiss';
delete from public.photos where user_id = (select b_id from t_ids);
select is(
  (select count(*)::int from public.notifications
    where user_id = (select a_id from t_ids) and kind in ('event', 'photo', 'anniversary')),
  (select c from t_before_delete),
  'NOTIF-KIND-067: deleting a photo, an event or an anniversary leaves its history line'
);

delete from public.notifications where user_id = (select a_id from t_ids);

-- One read photo batch of 3 items (one line, the newest of the old ones), 51
-- read events (51 lines, older), and one unread event.
create temporary table t_batch as select gen_random_uuid() as b;
insert into public.notifications (user_id, partner_id, kind, created_at, read_at, read_batch, source_id)
select a_id, b_id, 'photo', now() - interval '3 hours', now() - interval '1 hour', (select b from t_batch), gen_random_uuid()
from t_ids, generate_series(1, 3);

insert into public.notifications (user_id, partner_id, kind, detail, created_at, read_at, read_batch, source_id)
select a_id, b_id, 'event', 'old event ' || g, now() - interval '1 day' * g, now() - interval '1 hour' * (g + 1), gen_random_uuid(), gen_random_uuid()
from t_ids, generate_series(1, 51) g;
insert into public.notifications (user_id, partner_id, kind, detail, source_id)
select a_id, b_id, 'event', 'fresh event', gen_random_uuid() from t_ids;

create temporary table t_fresh as select id from public.notifications where detail = 'fresh event';
grant select on t_fresh to authenticated;

select tests.authenticate_as((select a_id from t_ids));
select is(
  public.mark_notification_item_read((select id from t_fresh)),
  1,
  'NOTIF-KIND-068: the fresh event is read, making 53 read lines'
);

reset role;
select tests.clear_jwt();

select is(
  (select count(*)::int || ' ' || count(*) filter (where kind = 'photo') || ' ' || count(*) filter (where detail = 'old event 51') || ' ' || count(*) filter (where detail = 'old event 48')
     from public.notifications where user_id = (select a_id from t_ids)),
  '52 3 0 1',
  'NOTIF-KIND-069: Old keeps 50 lines (the 3-item photo batch is one), dropping the oldest events'
);

delete from auth.users where id = (select a_id from t_ids);
select is(
  (select count(*)::int from public.notifications where user_id = (select a_id from t_ids)),
  0,
  'NOTIF-KIND-070: deleting the account deletes its items'
);

select * from finish();
rollback;
