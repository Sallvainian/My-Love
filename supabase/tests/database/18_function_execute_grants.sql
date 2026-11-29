-- ============================================
-- pgTAP: anon must not reach SECURITY DEFINER functions, and the partner
-- request guards must deny a NULL auth.uid()
--
-- Regression cover for 20260818000000. Both halves matter independently:
--
--   * The grant half is what the Supabase advisor lints 0028/0029 measure. It
--     regresses silently -- DROP FUNCTION + CREATE FUNCTION re-derives the ACL
--     and hands anon EXECUTE back, and nothing else in the suite would fail.
--     20260818000000 cannot prevent that (see its header: the schema-scoped
--     ALTER DEFAULT PRIVILEGES form is a no-op and the global form breaks these
--     very test helpers), so FN-GRANT-002 below IS the regression net. It
--     enumerates rather than naming functions, so a function added later is
--     covered without editing this file.
--   * The guard half is the actual vulnerability. `IF auth.uid() != v_to_user_id`
--     does not fire when auth.uid() is NULL, because NULL != x is NULL and
--     plpgsql treats a NULL condition as false. With that shape restored, an
--     unauthenticated caller could accept a partner request on the victim's
--     behalf and inherit read access to their moods, photos and storage objects.
--     These tests call the functions with the role left at postgres and only the
--     JWT claims cleared, so the guard is exercised even if the grant is loose.
-- ============================================

begin;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

select plan(34);

create or replace function tests.create_test_user(test_email text default 'test@example.com')
returns uuid language plpgsql security definer set search_path = '' as $$
declare user_id uuid;
begin
  user_id := gen_random_uuid();
  insert into auth.users (id, instance_id, email, encrypted_password, aud, role, email_confirmed_at, created_at, updated_at, confirmation_token)
  values (user_id, '00000000-0000-0000-0000-000000000000', test_email, extensions.crypt('password123', extensions.gen_salt('bf')), 'authenticated', 'authenticated', now(), now(), now(), '');
  return user_id;
end; $$;

create or replace function tests.authenticate_as(test_user_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', test_user_id::text, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
end; $$;

-- Clears the JWT only, leaving the database role alone, so auth.uid() is NULL
-- while the caller still holds EXECUTE. That isolates the in-function guard from
-- the grant; tests.reset_role() in the other files would conflate the two.
create or replace function tests.clear_jwt()
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', '', true);
end; $$;

-- ============================================
-- Part 1: EXECUTE privileges (lints 0028 / 0029)
-- ============================================

-- anon must not hold EXECUTE on any SECURITY DEFINER function in public.
select is(
  (
    select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.proname), '')
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.prokind in ('f', 'p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  '',
  'FN-GRANT-001: no SECURITY DEFINER function in public is executable by anon'
);

-- Same for every other function in public, SECURITY INVOKER included: they are
-- all reachable at /rest/v1/rpc/<name> and none is a public endpoint.
select is(
  (
    select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.proname), '')
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind in ('f', 'p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  '',
  'FN-GRANT-002: no function in public is executable by anon'
);

-- The set of functions `authenticated` may call, pinned exactly. A per-function
-- ok() cannot catch a function that GAINS a grant it should not have, and that
-- is the failure mode that actually happened: applying only the anon/PUBLIC
-- revokes left the then-present scripture_seed_test_data callable by
-- authenticated on the hosted project, because hosted's default ACL grants
-- authenticated explicitly while local's does not. This assertion goes red on
-- a missing or an extra grant. The seeder itself is gone (20260916000000).
--
-- The hosted project once also had get_random_daily_message, which no
-- migration in this repo created; 20260923010000 drops it, so once that
-- migration is applied the hosted set should match this local list.
select is(
  (
    select coalesce(string_agg(p.proname, ', ' order by p.proname), '')
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind in ('f', 'p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ),
  'accept_partner_request, add_date_reminder_notifications, claim_love_note_upload, couple_day_in_pair, decline_partner_request, find_partner_by_email, get_couple_streak, get_daily_day, get_daily_day_by_id, get_daily_history, get_my_partner_id, get_my_pending_partner_requests, get_notification_lines, mark_love_notes_read, mark_notification_item_read, mark_notifications_read, register_push_device, reset_bot_daily_days, send_daily_nudge, submit_daily_pick, submit_written_question, unregister_all_push_devices, unregister_push_device',
  'FN-GRANT-008: authenticated holds EXECUTE on exactly the app RPCs'
);

select ok(
  not has_function_privilege('authenticated', 'public.sync_user_profile()', 'EXECUTE'),
  'FN-GRANT-009: sync_user_profile is not executable by authenticated'
);

-- Revoking PUBLIC strips the implicit grant these rode on, so the explicit
-- authenticated grants are load-bearing. Without them the partner buttons
-- return 42501.
select ok(
  has_function_privilege('authenticated', 'public.accept_partner_request(uuid)', 'EXECUTE'),
  'FN-GRANT-005: accept_partner_request is executable by authenticated'
);

select ok(
  has_function_privilege('authenticated', 'public.decline_partner_request(uuid)', 'EXECUTE'),
  'FN-GRANT-006: decline_partner_request is executable by authenticated'
);

-- 20260926000000 revokes PUBLIC and anon, so this explicit grant is what the
-- Partner tab's search rides on.
select ok(
  has_function_privilege('authenticated', 'public.find_partner_by_email(text)', 'EXECUTE'),
  'FN-GRANT-010: find_partner_by_email is executable by authenticated'
);

-- 20260926010000, same shape: the Partner tab's request lists ride on it.
select ok(
  has_function_privilege('authenticated', 'public.get_my_pending_partner_requests()', 'EXECUTE'),
  'FN-GRANT-011: get_my_pending_partner_requests is executable by authenticated'
);

-- 20261029000000, same shape: upload-love-note-image's rate limit rides on it,
-- called with the uploader's JWT, so without it every upload answers 500.
select ok(
  has_function_privilege('authenticated', 'public.claim_love_note_upload()', 'EXECUTE'),
  'FN-GRANT-012: claim_love_note_upload is executable by authenticated'
);

-- 20261031000000, same shape: the shell registers its APNs token through it,
-- so without the grant every registration answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.register_push_device(text, text)', 'EXECUTE'),
  'FN-GRANT-013: register_push_device is executable by authenticated'
);

-- 20261031010000, same shape: sign-out removes the device's registration
-- through it, so without the grant the outgoing account keeps its pushes.
select ok(
  has_function_privilege('authenticated', 'public.unregister_push_device(text)', 'EXECUTE'),
  'FN-GRANT-014: unregister_push_device is executable by authenticated'
);

-- 20261101000000, same shape: Love Notes stamps its read marker through it, so
-- without the grant every open answers 42501 and the badge never clears.
select ok(
  has_function_privilege('authenticated', 'public.mark_love_notes_read()', 'EXECUTE'),
  'FN-GRANT-015: mark_love_notes_read is executable by authenticated'
);

-- 20261102000000, same shape: Sign out of all devices removes every push
-- registration through it, so without the grant the other devices keep their
-- pushes.
select ok(
  has_function_privilege('authenticated', 'public.unregister_all_push_devices()', 'EXECUTE'),
  'FN-GRANT-016: unregister_all_push_devices is executable by authenticated'
);

-- 20261105030000, same shape: Daily fetches its day and writes its pick through
-- these two, so without the grants every call answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.get_daily_day(text, integer, timestamptz)', 'EXECUTE'),
  'FN-GRANT-017: get_daily_day is executable by authenticated'
);

select ok(
  has_function_privilege('authenticated', 'public.submit_daily_pick(uuid, text, timestamptz, text, integer)', 'EXECUTE'),
  'FN-GRANT-018: submit_daily_pick is executable by authenticated'
);

-- 20261106000000, same shape: the writer turns their turn into tomorrow's
-- question through it, so without the grant every call answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.submit_written_question(uuid, text, text)', 'EXECUTE'),
  'FN-GRANT-019: submit_written_question is executable by authenticated'
);

-- 20261106010000, same shape: the receiver of a daily_pick broadcast re-reads
-- the named day through it, so without the grant every call answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.get_daily_day_by_id(uuid)', 'EXECUTE'),
  'FN-GRANT-020: get_daily_day_by_id is executable by authenticated'
);

-- 20261106020000, same shape: the post-deploy live check clears the bot pair's
-- days through it, so without the grant every call answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.reset_bot_daily_days()', 'EXECUTE'),
  'FN-GRANT-021: reset_bot_daily_days is executable by authenticated'
);

-- 20261107010000, same shape: the Partner page reads the couple's streak through
-- it, so without the grant every call answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.get_couple_streak()', 'EXECUTE'),
  'FN-GRANT-022: get_couple_streak is executable by authenticated'
);

-- 20261107020000, same shape: the Partner page reads the couple's past questions
-- through it, so without the grant every call answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.get_daily_history(date)', 'EXECUTE'),
  'FN-GRANT-023: get_daily_history is executable by authenticated'
);

-- 20261126020000, same shape: the prompt and the waiting screen's Nudge button
-- call it, so without the grant every nudge answers 42501. 20261127000000
-- replaced the one-argument function with (day_id, source default 'button').
select ok(
  has_function_privilege('authenticated', 'public.send_daily_nudge(uuid, text)', 'EXECUTE'),
  'FN-GRANT-024: send_daily_nudge is executable by authenticated'
);

-- 20261128140000: the love_notes insert policy calls it, and a policy runs as the
-- caller, so without the grant every note that names a day answers 42501.
select ok(
  has_function_privilege('authenticated', 'public.couple_day_in_pair(uuid, uuid, uuid)', 'EXECUTE'),
  'FN-GRANT-025: couple_day_in_pair is executable by authenticated'
);

-- ============================================
-- Part 2: the guards themselves
-- ============================================

create temporary table t_ids as
select
  tests.create_test_user('fn-grants-sender@example.com') as sender_id,
  tests.create_test_user('fn-grants-sender2@example.com') as sender2_id,
  tests.create_test_user('fn-grants-recipient@example.com') as recipient_id,
  tests.create_test_user('fn-grants-outsider@example.com') as outsider_id;

-- The later assertions read t_ids after tests.authenticate_as has switched the
-- role away from postgres, so the temp table needs its own grant.
grant select on t_ids to authenticated, anon;

insert into public.users (id, email, display_name)
select sender_id, 'fn-grants-sender@example.com', 'Sender' from t_ids
on conflict (id) do nothing;
insert into public.users (id, email, display_name)
select sender2_id, 'fn-grants-sender2@example.com', 'Sender Two' from t_ids
on conflict (id) do nothing;
insert into public.users (id, email, display_name)
select recipient_id, 'fn-grants-recipient@example.com', 'Recipient' from t_ids
on conflict (id) do nothing;
insert into public.users (id, email, display_name)
select outsider_id, 'fn-grants-outsider@example.com', 'Outsider' from t_ids
on conflict (id) do nothing;

-- Two senders, because idx_partner_requests_unique forbids a second pending
-- request between the same pair.
insert into public.partner_requests (id, from_user_id, to_user_id, status)
select '77777777-0000-0000-0000-000000000001', sender_id, recipient_id, 'pending' from t_ids;
insert into public.partner_requests (id, from_user_id, to_user_id, status)
select '77777777-0000-0000-0000-000000000002', sender2_id, recipient_id, 'pending' from t_ids;

-- accept: a NULL auth.uid() must be denied, not fall through the != guard.
select tests.clear_jwt();
select throws_ok(
  $$select public.accept_partner_request('77777777-0000-0000-0000-000000000001')$$,
  'Authentication required',
  'FN-GUARD-001: accept_partner_request rejects a NULL auth.uid()'
);

-- and the link must not have been created.
select is(
  (select partner_id from public.users where id = (select recipient_id from t_ids)),
  null,
  'FN-GUARD-002: no partner link was created by the unauthenticated accept'
);

select is(
  (select status from public.partner_requests where id = '77777777-0000-0000-0000-000000000001'),
  'pending',
  'FN-GUARD-003: the request is still pending after the unauthenticated accept'
);

-- decline: same.
select throws_ok(
  $$select public.decline_partner_request('77777777-0000-0000-0000-000000000002')$$,
  'Authentication required',
  'FN-GUARD-004: decline_partner_request rejects a NULL auth.uid()'
);

select is(
  (select status from public.partner_requests where id = '77777777-0000-0000-0000-000000000002'),
  'pending',
  'FN-GUARD-005: the request is still pending after the unauthenticated decline'
);

-- A signed-in non-recipient must still be rejected -- the guard has to deny the
-- wrong user as well as the missing one.
select tests.authenticate_as((select outsider_id from t_ids));
select throws_ok(
  $$select public.accept_partner_request('77777777-0000-0000-0000-000000000001')$$,
  'Only the recipient can accept a partner request',
  'FN-GUARD-006: accept_partner_request rejects a signed-in non-recipient'
);

-- ============================================
-- Part 3: the signed-in path to the same forged link
-- ============================================
-- Repairing the NULL guard only stops an anonymous caller. The recipient of a
-- request used to be able to rewrite its from_user_id to an arbitrary victim and
-- then accept it legitimately, because the UPDATE policy had no WITH CHECK and
-- Postgres reuses USING, which constrains to_user_id only. 20260818000000 drops
-- that policy and revokes UPDATE; these pin both halves.

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'partner_requests' and cmd = 'UPDATE'
  ),
  'FN-REQ-001: partner_requests has no UPDATE policy'
);

select ok(
  not has_table_privilege('authenticated', 'public.partner_requests', 'UPDATE'),
  'FN-REQ-002: authenticated cannot UPDATE partner_requests'
);

select ok(
  not has_table_privilege('anon', 'public.partner_requests', 'UPDATE'),
  'FN-REQ-003: anon cannot UPDATE partner_requests'
);

-- The attack itself: the recipient tries to repoint the request at a stranger.
select tests.authenticate_as((select recipient_id from t_ids));
select throws_ok(
  $$update public.partner_requests
      set from_user_id = (select outsider_id from t_ids)
    where id = '77777777-0000-0000-0000-000000000001'$$,
  '42501',
  'permission denied for table partner_requests',
  'FN-REQ-004: the recipient cannot rewrite from_user_id to a third party'
);

-- The real recipient still works, so the fix did not just deny everything.
select tests.authenticate_as((select recipient_id from t_ids));
select lives_ok(
  $$select public.accept_partner_request('77777777-0000-0000-0000-000000000001')$$,
  'FN-GUARD-007: accept_partner_request still succeeds for the recipient'
);

-- ...and it wrote through the SECURITY DEFINER path despite the table-level
-- revoke, which is the property that makes dropping the write path safe.
select is(
  (select partner_id from public.users where id = (select recipient_id from t_ids)),
  (select sender_id from t_ids),
  'FN-GUARD-008: the accepted link points at the original sender'
);

select * from finish();
rollback;
