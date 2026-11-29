-- ============================================
-- pgTAP: notification history (20261129000000), NOTIF-001 .. 038 (plus 019b)
--
-- Pinned here: RLS on, the exact policy set, the grants (select only for
-- authenticated, nothing for anon, both RPCs executable by authenticated and
-- not by anon), the love-note trigger (one item per note, beside the push
-- trigger), get_notification_lines (one New line per kind and partner, one Old
-- line per read batch, only the current partner's), mark_notifications_read
-- (respects p_seen_at, clamps it to now, separate batches, keeps unread items,
-- trims Old to the 50 newest batches; since 20261129070000 a visit's age,
-- NOTIF-039 .. 041, and the partner a visit was made with, NOTIF-042 .. 044),
-- a history fault that never stops a note
-- (NOTIF-037, 038) and the cascade.
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run. If you add, rename or drop a policy on notifications, the array below
-- must change in the same commit.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(45);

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

-- A and B are partners, C is a stranger.
create temporary table t_ids as
select
  tests.create_test_user('notif-a@example.com', 'Alpha') as a_id,
  tests.create_test_user('notif-b@example.com', 'Bravo') as b_id,
  tests.create_test_user('notif-c@example.com', 'Charlie') as c_id;

grant select on t_ids to authenticated, anon;

update public.users set partner_id = (select b_id from t_ids) where id = (select a_id from t_ids);
update public.users set partner_id = (select a_id from t_ids) where id = (select b_id from t_ids);

-- ============================================
-- Structure, RLS and grants
-- ============================================
select has_table('public', 'notifications', 'NOTIF-001: notifications exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.notifications'::regclass),
  'NOTIF-002: RLS is enabled'
);

select policies_are(
  'public', 'notifications',
  array['Users can view own notifications'],
  'NOTIF-003: exactly the one owner SELECT policy'
);

select is(
  (select string_agg(distinct roles::text, ',') from pg_policies where tablename = 'notifications'),
  '{authenticated}',
  'NOTIF-004: the policy is TO authenticated'
);

select ok(
  has_table_privilege('authenticated', 'public.notifications', 'SELECT')
  and not has_table_privilege('authenticated', 'public.notifications', 'INSERT, UPDATE, DELETE'),
  'NOTIF-005: authenticated can select and cannot write'
);

select ok(
  not has_table_privilege('anon', 'public.notifications', 'SELECT, INSERT, UPDATE, DELETE'),
  'NOTIF-006: anon has no privilege at all'
);

select ok(
  has_function_privilege('authenticated', 'public.get_notification_lines()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.mark_notifications_read(text, timestamptz, integer, uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.get_notification_lines()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.mark_notifications_read(text, timestamptz, integer, uuid)', 'EXECUTE'),
  'NOTIF-007: both RPCs are executable by authenticated and not by anon'
);

select ok(
  not has_function_privilege('authenticated', 'public.add_love_note_notification()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.add_love_note_notification()', 'EXECUTE'),
  'NOTIF-008: the trigger function is not callable by clients'
);

select has_trigger('public', 'love_notes', 'love_notes_notification_after_insert',
  'NOTIF-009: the notification trigger is on love_notes');

select has_trigger('public', 'love_notes', 'love_notes_push_after_insert',
  'NOTIF-010: the push trigger is still there');

-- ============================================
-- The trigger
-- ============================================
-- B sends A three notes, C sends A one (C is not A's partner).
insert into public.love_notes (from_user_id, to_user_id, content)
select b_id, a_id, 'b to a ' || g from t_ids, generate_series(1, 3) g;
insert into public.love_notes (from_user_id, to_user_id, content)
select c_id, a_id, 'c to a' from t_ids;

select is(
  (select count(*)::int from public.notifications where user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids) and read_at is null),
  3,
  'NOTIF-011: each note adds one unread item for its recipient'
);

select is(
  (select count(*)::int from public.notifications where user_id = (select b_id from t_ids)),
  0,
  'NOTIF-012: the sender gets no item'
);

-- Spread the three items over time: -3h, -2h, -1h.
update public.notifications n
   set created_at = now() - interval '1 hour' * s.rn
  from (
    select id, 4 - row_number() over (order by created_at, id) as rn
    from public.notifications
    where user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids)
  ) s
 where n.id = s.id;

-- ============================================
-- The lines, as A
-- ============================================
select tests.authenticate_as((select a_id from t_ids));

select is(
  (select count(*)::int from public.notifications),
  4,
  'NOTIF-013: the owner reads their own items'
);

select is(
  (select count(*)::int from public.get_notification_lines()),
  1,
  'NOTIF-014: three unread notes from the partner are one line, a stranger''s item is hidden'
);

select is(
  (select l.item_count || ' ' || l.is_read || ' ' || l.partner_name || ' ' || (l.partner_id = (select b_id from t_ids))
     from public.get_notification_lines() l),
  '3 false Bravo true',
  'NOTIF-015: the line counts them and carries the partner''s id and name'
);

select throws_ok(
  $$update public.notifications set read_at = now()$$,
  '42501',
  null,
  'NOTIF-016: the owner cannot write the table directly'
);

-- Mark only what was seen by -150 minutes: the -3h item.
select is(
  public.mark_notifications_read('love_note', now() - interval '150 minutes'),
  1,
  'NOTIF-017: p_seen_at limits what is marked'
);

select is(
  (select string_agg(l.item_count || (case when l.is_read then 'r' else 'u' end), ',' order by l.is_read)
     from public.get_notification_lines() l),
  '2u,1r',
  'NOTIF-018: one New line of 2 and one Old line of 1'
);

-- A note dated after now() (the clamp's target): it must stay unread however
-- far ahead p_seen_at is.
reset role;
select tests.clear_jwt();

insert into public.love_notes (from_user_id, to_user_id, content)
select b_id, a_id, 'b to a, later' from t_ids;
update public.notifications set created_at = now() + interval '1 hour'
 where id = (select id from public.notifications where user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids) and read_at is null and created_at > now() - interval '1 minute');

select tests.authenticate_as((select a_id from t_ids));

-- A future p_seen_at clamps to now: the other two are read, in their own batch.
select is(
  public.mark_notifications_read('love_note', now() + interval '1 day'),
  2,
  'NOTIF-019: a p_seen_at in the future is clamped to now'
);

select is(
  (select count(*)::int from public.notifications
    where user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids) and read_at is null),
  1,
  'NOTIF-019b: the item dated after now() stays unread under a p_seen_at a day ahead'
);

select is(
  public.mark_notifications_read('love_note'),
  0,
  'NOTIF-020: a note newer than now() stays unread even with no p_seen_at'
);

select is(
  (select string_agg(l.item_count || (case when l.is_read then 'r' else 'u' end), ',' order by l.is_read, l.latest_at)
     from public.get_notification_lines() l),
  '1u,1r,2r',
  'NOTIF-021: the unread note and two Old lines of 1 and 2, never one of 3'
);

select is(
  (select count(distinct read_batch)::int from public.notifications where read_at is not null and user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids)),
  2,
  'NOTIF-022: each read call is its own batch'
);

select is(
  public.mark_notifications_read('photo'),
  0,
  'NOTIF-023: a kind with no items marks nothing'
);

-- B has no items and marks nothing of A's.
select tests.authenticate_as((select b_id from t_ids));

select is(
  (select count(*)::int from public.notifications) + public.mark_notifications_read('love_note'),
  0,
  'NOTIF-024: another account reads none of A''s items and marks none'
);

-- ============================================
-- Trim: Old keeps the 50 newest batches, and every unread item
-- ============================================
reset role;
select tests.clear_jwt();

-- 52 more read batches, each older than the ones above (-1 .. -52 days),
-- plus 1 more unread item from the partner that the next mark will read.
insert into public.notifications (user_id, partner_id, kind, created_at, read_at, read_batch)
select a_id, b_id, 'love_note', now() - interval '1 day' * g, now() - interval '1 day' * g, gen_random_uuid()
from t_ids, generate_series(1, 52) g;

create temporary table t_oldest as
select read_batch from public.notifications
 where user_id = (select a_id from t_ids) and read_at is not null
 order by read_at asc limit 1;
grant select on t_oldest to authenticated;

insert into public.notifications (user_id, partner_id, kind, created_at)
select a_id, b_id, 'love_note', now() - interval '10 minutes' from t_ids;

-- A third partner's read item must never be trimmed by A's current pairing.
insert into public.notifications (user_id, partner_id, kind, created_at, read_at, read_batch)
select a_id, c_id, 'love_note', now() - interval '400 days', now() - interval '400 days', gen_random_uuid() from t_ids;

select tests.authenticate_as((select a_id from t_ids));

select is(
  public.mark_notifications_read('love_note', now() - interval '5 minutes'),
  1,
  'NOTIF-025: the extra unread item is read'
);

select is(
  (select count(*)::int from public.get_notification_lines() l where l.is_read),
  50,
  'NOTIF-026: Old shows at most 50 lines'
);

reset role;
select tests.clear_jwt();

select is(
  (select count(distinct read_batch)::int from public.notifications
    where user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids) and read_at is not null),
  50,
  'NOTIF-027: the partner''s read items are trimmed to the 50 newest batches'
);

select is(
  (select count(*)::int from public.notifications where read_batch = (select read_batch from t_oldest)),
  0,
  'NOTIF-028: the oldest batch is the one dropped'
);

select is(
  (select count(*)::int from public.notifications
    where user_id = (select a_id from t_ids) and partner_id = (select b_id from t_ids) and read_at is null),
  1,
  'NOTIF-029: the unread item (newer than now) survives the trim'
);

select is(
  (select count(*)::int from public.notifications
    where user_id = (select a_id from t_ids) and partner_id = (select c_id from t_ids)),
  2,
  'NOTIF-030: items of another pairing are neither shown nor trimmed'
);

-- ============================================
-- A visit's age (20261129070000): marks up to now() minus the age
-- ============================================
reset role;
select tests.clear_jwt();

-- Photos from the partner 30 s and 2 s ago (server time), and one an hour ahead.
insert into public.notifications (user_id, partner_id, kind, created_at)
select a_id, b_id, 'photo', now() - interval '30 seconds' from t_ids
union all select a_id, b_id, 'photo', now() - interval '2 seconds' from t_ids
union all select a_id, b_id, 'photo', now() + interval '1 hour' from t_ids;

select tests.authenticate_as((select a_id from t_ids));

select is(
  public.mark_notifications_read('photo', p_visit_age_ms => 10000),
  1,
  'NOTIF-039: a visit 10 s old reads the photo from 30 s ago and not the one from 2 s ago'
);

-- A device clock behind the server sends a p_seen_at before the newest
-- photo; the age (0: the visit is now) wins, so the photo just arrived is read.
select is(
  public.mark_notifications_read('photo', now() - interval '1 day', 0),
  1,
  'NOTIF-040: an age of 0 reads up to now, whatever p_seen_at says'
);

select is(
  public.mark_notifications_read('photo', p_visit_age_ms => -3600000),
  0,
  'NOTIF-041: a negative age never reads past now(): the photo an hour ahead stays unread'
);

-- ============================================
-- The partner a visit was made with (20261129070000)
-- ============================================
reset role;
select tests.clear_jwt();

insert into public.notifications (user_id, partner_id, kind, created_at)
select a_id, b_id, 'photo', now() - interval '1 minute' from t_ids;

select tests.authenticate_as((select a_id from t_ids));

-- A visit kept while linked to C (an old or other partner): A is linked to B now.
select is(
  public.mark_notifications_read('photo', now(), p_partner_id => (select c_id from t_ids)),
  0,
  'NOTIF-042: a visit made with another partner marks nothing'
);

select is(
  (select count(*)::int from public.notifications
    where user_id = (select a_id from t_ids) and kind = 'photo' and read_at is null and created_at < now()),
  1,
  'NOTIF-043: and the current partner''s photo stays unread'
);

select is(
  public.mark_notifications_read('photo', now(), p_partner_id => (select b_id from t_ids)),
  1,
  'NOTIF-044: a visit made with the current partner marks as before'
);

-- ============================================
-- Unlinked caller, null auth.uid(), anon
-- ============================================
select tests.authenticate_as((select c_id from t_ids));

select is(
  (select count(*)::int from public.get_notification_lines()) + public.mark_notifications_read('love_note'),
  0,
  'NOTIF-031: a caller with no partner gets no lines and marks nothing'
);

reset role;
select tests.clear_jwt();

select throws_ok(
  $$select * from public.get_notification_lines()$$,
  'Authentication required',
  'NOTIF-032: get_notification_lines rejects a null auth.uid()'
);

select throws_ok(
  $$select public.mark_notifications_read('love_note')$$,
  'Authentication required',
  'NOTIF-033: mark_notifications_read rejects a null auth.uid()'
);

set local role anon;
select throws_ok(
  $$select public.mark_notifications_read('love_note')$$,
  '42501',
  null,
  'NOTIF-034: anon cannot execute mark_notifications_read'
);
reset role;

-- ============================================
-- A fault in the history never stops a note
-- ============================================
-- A constraint that rejects every new row makes the trigger's insert raise;
-- NOT VALID leaves the rows already there alone. Dropped right after.
alter table public.notifications add constraint t_reject_every_row check (false) not valid;

select lives_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content)
    select b_id, a_id, 'lands without a line' from t_ids$$,
  'NOTIF-037: a love note inserts when its history insert raises'
);

alter table public.notifications drop constraint t_reject_every_row;

select is(
  (select count(*)::int from public.love_notes l
     where l.content = 'lands without a line'
       and not exists (select 1 from public.notifications n where n.love_note_id = l.id)),
  1,
  'NOTIF-038: and the note is committed, with no item'
);

-- ============================================
-- Cascades
-- ============================================
delete from public.love_notes where content = 'c to a';
select is(
  (select count(*)::int from public.notifications where partner_id = (select c_id from t_ids) and love_note_id is not null),
  0,
  'NOTIF-035: deleting a note deletes its item'
);

delete from auth.users where id = (select a_id from t_ids);
select is(
  (select count(*)::int from public.notifications where user_id = (select a_id from t_ids)),
  0,
  'NOTIF-036: deleting the account deletes its items'
);

select * from finish();
rollback;
