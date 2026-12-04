-- ============================================
-- pgTAP: who may create, read, accept and decline a partner request, and a
-- request reaching a linked account's bell, REQ-RULE-001 ..
--
-- The refusals the whole-app trace (2026-12-03) found no server test for:
--   * AUTH-29: a request is created only as oneself (REQ-RULE-001 to 003), a
--     second pending request to the same person is refused (004 to 006), and
--     the table read directly shows a person only the requests they sent or
--     received (007 to 009).
--   * AUTH-30: a signed-in person who is not the recipient cannot decline
--     (010 to 013), a request already accepted or declined can be neither
--     accepted nor declined (014 to 021), and accepting is refused while the
--     sender or the recipient has a partner (022 to 025).
--   * SHELL-12: a linked account's bell lines hold a partner request from
--     someone who is not its partner (026), and still hold it once that
--     account has read it (027).
--
-- Each refusal names its exact code and message and sits beside the same act
-- succeeding where the rule allows it. Every case has its own users and
-- requests, so one broken rule turns one case red.
--
-- Pinned elsewhere, not repeated here: the signed-out accept and decline, the
-- signed-in non-recipient ACCEPT and the no-update rule
-- (18_function_execute_grants.sql), the pending-requests list
-- (32_my_pending_partner_requests.sql), the pushes (35_push_devices.sql) and
-- the bell items and an unlinked account's lines (55_notification_kinds.sql).
--
-- Helpers are declared inline: 00_helpers.sql rolls back before later files
-- run.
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

create or replace function tests.clear_jwt()
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', '', true);
end; $$;

grant execute on all functions in schema tests to authenticated, anon;

-- One set of users per case, named for it.
create temporary table t_ids as
select
  -- AUTH-29a: A forges a request from B; C is who A may ask.
  tests.create_test_user('reqrule-forge-a@example.com', 'Forge A') as forge_a,
  tests.create_test_user('reqrule-forge-b@example.com', 'Forge B') as forge_b,
  tests.create_test_user('reqrule-forge-c@example.com', 'Forge C') as forge_c,
  -- AUTH-29b: A asks B twice.
  tests.create_test_user('reqrule-twice-a@example.com', 'Twice A') as twice_a,
  tests.create_test_user('reqrule-twice-b@example.com', 'Twice B') as twice_b,
  -- AUTH-29c: A asked B, C asked D.
  tests.create_test_user('reqrule-read-a@example.com', 'Read A') as read_a,
  tests.create_test_user('reqrule-read-b@example.com', 'Read B') as read_b,
  tests.create_test_user('reqrule-read-c@example.com', 'Read C') as read_c,
  tests.create_test_user('reqrule-read-d@example.com', 'Read D') as read_d,
  -- AUTH-30a: A and D each asked B; C is a stranger.
  tests.create_test_user('reqrule-decline-a@example.com', 'Decline A') as decline_a,
  tests.create_test_user('reqrule-decline-b@example.com', 'Decline B') as decline_b,
  tests.create_test_user('reqrule-decline-c@example.com', 'Decline C') as decline_c,
  tests.create_test_user('reqrule-decline-d@example.com', 'Decline D') as decline_d,
  -- AUTH-30b: B accepts A's request, D declines C's.
  tests.create_test_user('reqrule-settled-a@example.com', 'Settled A') as settled_a,
  tests.create_test_user('reqrule-settled-b@example.com', 'Settled B') as settled_b,
  tests.create_test_user('reqrule-settled-c@example.com', 'Settled C') as settled_c,
  tests.create_test_user('reqrule-settled-d@example.com', 'Settled D') as settled_d,
  -- AUTH-30c: A (partner P) asked B; C asked D (partner Q).
  tests.create_test_user('reqrule-linked-a@example.com', 'Linked A') as linked_a,
  tests.create_test_user('reqrule-linked-p@example.com', 'Linked P') as linked_p,
  tests.create_test_user('reqrule-linked-b@example.com', 'Linked B') as linked_b,
  tests.create_test_user('reqrule-linked-c@example.com', 'Linked C') as linked_c,
  tests.create_test_user('reqrule-linked-d@example.com', 'Linked D') as linked_d,
  tests.create_test_user('reqrule-linked-q@example.com', 'Linked Q') as linked_q,
  -- SHELL-12: A and B are partners; C asks A.
  tests.create_test_user('reqrule-bell-a@example.com', 'Bell A') as bell_a,
  tests.create_test_user('reqrule-bell-b@example.com', 'Bell B') as bell_b,
  tests.create_test_user('reqrule-bell-c@example.com', 'Bell C') as bell_c;

grant select on t_ids to authenticated, anon;

-- ============================================
-- AUTH-29a: a request is created only as oneself
-- ============================================
select tests.authenticate_as((select forge_a from t_ids));

select lives_ok(
  $$insert into public.partner_requests (from_user_id, to_user_id)
    select forge_a, forge_c from t_ids$$,
  'REQ-RULE-001: a signed-in person creates a request as themselves'
);
select throws_ok(
  $$insert into public.partner_requests (from_user_id, to_user_id)
    select forge_b, forge_a from t_ids$$,
  '42501',
  'new row violates row-level security policy for table "partner_requests"',
  'REQ-RULE-002: a request in someone else''s name is refused'
);

reset role;
select tests.clear_jwt();

select is(
  (select count(*)::int from public.partner_requests
    where from_user_id = (select forge_b from t_ids)),
  0,
  'REQ-RULE-003: and no request from that person was added'
);

-- ============================================
-- AUTH-29b: one pending request to the same person
-- ============================================
select tests.authenticate_as((select twice_a from t_ids));

select lives_ok(
  $$insert into public.partner_requests (from_user_id, to_user_id)
    select twice_a, twice_b from t_ids$$,
  'REQ-RULE-004: the first request to a person is created'
);
select throws_ok(
  $$insert into public.partner_requests (from_user_id, to_user_id)
    select twice_a, twice_b from t_ids$$,
  '23505',
  'duplicate key value violates unique constraint "idx_partner_requests_unique"',
  'REQ-RULE-005: a second pending request to the same person is refused'
);

reset role;
select tests.clear_jwt();

select is(
  (select count(*)::int from public.partner_requests
    where from_user_id = (select twice_a from t_ids) and to_user_id = (select twice_b from t_ids)),
  1,
  'REQ-RULE-006: and one request remains'
);

-- ============================================
-- AUTH-29c: the table shows a person only the requests they sent or received
-- ============================================
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000001', read_a, read_b from t_ids;
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000002', read_c, read_d from t_ids;

select tests.authenticate_as((select read_c from t_ids));
select is(
  (select array_agg(r.id order by r.id) from public.partner_requests r),
  array['59000000-0000-4000-8000-000000000002'::uuid],
  'REQ-RULE-007: a third person reads their own request and none of another pair''s'
);

select tests.authenticate_as((select read_a from t_ids));
select is(
  (select array_agg(r.id order by r.id) from public.partner_requests r),
  array['59000000-0000-4000-8000-000000000001'::uuid],
  'REQ-RULE-008: the sender reads the request they sent and no other'
);

select tests.authenticate_as((select read_b from t_ids));
select is(
  (select array_agg(r.id order by r.id) from public.partner_requests r),
  array['59000000-0000-4000-8000-000000000001'::uuid],
  'REQ-RULE-009: the recipient reads the request they received and no other'
);

reset role;
select tests.clear_jwt();

-- ============================================
-- AUTH-30a: a signed-in person who is not the recipient cannot decline
-- ============================================
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000003', decline_a, decline_b from t_ids;
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000004', decline_d, decline_b from t_ids;

select tests.authenticate_as((select decline_c from t_ids));
select throws_ok(
  $$select public.decline_partner_request('59000000-0000-4000-8000-000000000003')$$,
  'P0001',
  'Only the recipient can decline a partner request',
  'REQ-RULE-010: a stranger''s decline is refused'
);

reset role;
select tests.clear_jwt();
select is(
  (select status from public.partner_requests where id = '59000000-0000-4000-8000-000000000003'),
  'pending',
  'REQ-RULE-011: and the request is still pending'
);

select tests.authenticate_as((select decline_b from t_ids));
select lives_ok(
  $$select public.decline_partner_request('59000000-0000-4000-8000-000000000004')$$,
  'REQ-RULE-012: the recipient declines another request sent to them'
);

reset role;
select tests.clear_jwt();
select is(
  (select status from public.partner_requests where id = '59000000-0000-4000-8000-000000000004'),
  'declined',
  'REQ-RULE-013: and that request is declined'
);

-- ============================================
-- AUTH-30b: a request already accepted or declined is settled
-- ============================================
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000005', settled_a, settled_b from t_ids;
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000006', settled_c, settled_d from t_ids;

-- Each recipient settles their request, then tries both acts on it again.
select tests.authenticate_as((select settled_b from t_ids));
select lives_ok(
  $$select public.accept_partner_request('59000000-0000-4000-8000-000000000005')$$,
  'REQ-RULE-014: the recipient accepts a pending request'
);
select throws_ok(
  $$select public.accept_partner_request('59000000-0000-4000-8000-000000000005')$$,
  'P0001',
  'Partner request is not pending',
  'REQ-RULE-015: accepting an accepted request is refused'
);
select throws_ok(
  $$select public.decline_partner_request('59000000-0000-4000-8000-000000000005')$$,
  'P0001',
  'Partner request not found or already processed',
  'REQ-RULE-016: declining an accepted request is refused'
);

select tests.authenticate_as((select settled_d from t_ids));
select lives_ok(
  $$select public.decline_partner_request('59000000-0000-4000-8000-000000000006')$$,
  'REQ-RULE-017: the recipient declines a pending request'
);
select throws_ok(
  $$select public.accept_partner_request('59000000-0000-4000-8000-000000000006')$$,
  'P0001',
  'Partner request is not pending',
  'REQ-RULE-018: accepting a declined request is refused'
);
select throws_ok(
  $$select public.decline_partner_request('59000000-0000-4000-8000-000000000006')$$,
  'P0001',
  'Partner request not found or already processed',
  'REQ-RULE-019: declining a declined request is refused'
);

reset role;
select tests.clear_jwt();

select is(
  (select string_agg(r.status, ', ' order by r.id) from public.partner_requests r
    where r.id in ('59000000-0000-4000-8000-000000000005', '59000000-0000-4000-8000-000000000006')),
  'accepted, declined',
  'REQ-RULE-020: the accepted request is still accepted and the declined one still declined'
);
select ok(
  (select a.partner_id = settled_b and b.partner_id = settled_a
          and c.partner_id is null and d.partner_id is null
     from t_ids
     join public.users a on a.id = settled_a
     join public.users b on b.id = settled_b
     join public.users c on c.id = settled_c
     join public.users d on d.id = settled_d),
  'REQ-RULE-021: the accepted pair is still linked and the declined pair still is not'
);

-- ============================================
-- AUTH-30c: accepting is refused while either person has a partner
-- ============================================
update public.users set partner_id = (select linked_p from t_ids) where id = (select linked_a from t_ids);
update public.users set partner_id = (select linked_a from t_ids) where id = (select linked_p from t_ids);
update public.users set partner_id = (select linked_q from t_ids) where id = (select linked_d from t_ids);
update public.users set partner_id = (select linked_d from t_ids) where id = (select linked_q from t_ids);

insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000007', linked_a, linked_b from t_ids;
insert into public.partner_requests (id, from_user_id, to_user_id)
select '59000000-0000-4000-8000-000000000008', linked_c, linked_d from t_ids;

select tests.authenticate_as((select linked_b from t_ids));
select throws_ok(
  $$select public.accept_partner_request('59000000-0000-4000-8000-000000000007')$$,
  'P0001',
  'One or both users already have a partner',
  'REQ-RULE-022: accepting is refused when the sender has a partner'
);

select tests.authenticate_as((select linked_d from t_ids));
select throws_ok(
  $$select public.accept_partner_request('59000000-0000-4000-8000-000000000008')$$,
  'P0001',
  'One or both users already have a partner',
  'REQ-RULE-023: accepting is refused when the recipient has a partner'
);

reset role;
select tests.clear_jwt();

select ok(
  (select a.partner_id = linked_p and p.partner_id = linked_a and b.partner_id is null
          and c.partner_id is null and d.partner_id = linked_q and q.partner_id = linked_d
     from t_ids
     join public.users a on a.id = linked_a
     join public.users p on p.id = linked_p
     join public.users b on b.id = linked_b
     join public.users c on c.id = linked_c
     join public.users d on d.id = linked_d
     join public.users q on q.id = linked_q),
  'REQ-RULE-024: neither refused accept changed anyone''s partner'
);
select is(
  (select string_agg(r.status, ', ' order by r.id) from public.partner_requests r
    where r.id in ('59000000-0000-4000-8000-000000000007', '59000000-0000-4000-8000-000000000008')),
  'pending, pending',
  'REQ-RULE-025: and both requests are still pending'
);

-- ============================================
-- SHELL-12: a linked account's bell holds a request from someone else
-- ============================================
update public.users set partner_id = (select bell_b from t_ids) where id = (select bell_a from t_ids);
update public.users set partner_id = (select bell_a from t_ids) where id = (select bell_b from t_ids);

insert into public.partner_requests (from_user_id, to_user_id)
select bell_c, bell_a from t_ids;

select tests.authenticate_as((select bell_a from t_ids));
select is(
  (select string_agg(l.kind || ' from ' || l.partner_name || ', ' || l.item_count || ' item, '
                     || case when l.is_read then 'read' else 'unread' end
                     || case when l.partner_id = (select bell_c from t_ids) then '' else ', wrong sender' end,
                     '; ' order by l.latest_at, l.line_key)
     from public.get_notification_lines() l),
  'partner_request from Bell C, 1 item, unread',
  'REQ-RULE-026: a linked account''s lines are the one unread partner request from a person who is not its partner'
);

-- The account reads its request lines with the call the app makes on a visit.
-- get_notification_lines filters read lines in a second place.
select public.mark_notifications_read('partner_request');
select is(
  (select string_agg(l.kind || ' from ' || l.partner_name || ', ' || l.item_count || ' item, '
                     || case when l.is_read then 'read' else 'unread' end
                     || case when l.partner_id = (select bell_c from t_ids) then '' else ', wrong sender' end,
                     '; ' order by l.latest_at, l.line_key)
     from public.get_notification_lines() l),
  'partner_request from Bell C, 1 item, read',
  'REQ-RULE-027: and once that account has read it, its lines still hold that one request, now read'
);

reset role;
select tests.clear_jwt();

select * from finish();
rollback;
