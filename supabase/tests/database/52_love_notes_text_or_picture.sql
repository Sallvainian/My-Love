-- love_notes_content_check: text, a picture, or both (LNP-DB-001 .. 006)
--
-- 20261128120000 lets a note with a picture and no text store `content ''`,
-- keeps the 1000-character limit, and still refuses a note with neither.
--
-- Helpers are declared inline rather than pulled from 00_helpers.sql: that file
-- creates its schema inside a transaction that rolls back, so the objects do
-- not exist by the time this file runs.

begin;

select plan(6);

create schema if not exists tests;

create or replace function tests.create_test_user(p_email text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated',
          'authenticated', p_email, '', now(), now(), now());
  insert into public.users (id, email) values (v_id, p_email)
    on conflict (id) do nothing;
  return v_id;
end;
$$;

do $$
begin
  perform set_config('tests.sender', tests.create_test_user('lnp-sender@test.local')::text, false);
  perform set_config('tests.recipient', tests.create_test_user('lnp-recipient@test.local')::text, false);
end
$$;

select lives_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, image_url, idempotency_key)
    values (current_setting('tests.sender')::uuid, current_setting('tests.recipient')::uuid,
            '', current_setting('tests.sender') || '/picture.jpg', 'lnp-picture-only')$$,
  'LNP-DB-001: a picture with no text is accepted'
);

select is(
  (select content from public.love_notes where idempotency_key = 'lnp-picture-only'),
  '',
  'LNP-DB-002: a picture-only note stores an empty content'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, image_url, idempotency_key)
    values (current_setting('tests.sender')::uuid, current_setting('tests.recipient')::uuid,
            '', null, 'lnp-neither-null')$$,
  '23514',
  null,
  'LNP-DB-003: no text and no picture (image_url null) is refused'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, image_url, idempotency_key)
    values (current_setting('tests.sender')::uuid, current_setting('tests.recipient')::uuid,
            '', '', 'lnp-neither-empty')$$,
  '23514',
  null,
  'LNP-DB-004: no text and an empty image_url is refused'
);

select throws_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, image_url, idempotency_key)
    values (current_setting('tests.sender')::uuid, current_setting('tests.recipient')::uuid,
            repeat('a', 1001), current_setting('tests.sender') || '/long.jpg', 'lnp-too-long')$$,
  '23514',
  null,
  'LNP-DB-005: 1001 characters are refused, picture or not'
);

select lives_ok(
  $$insert into public.love_notes (from_user_id, to_user_id, content, image_url, idempotency_key)
    values (current_setting('tests.sender')::uuid, current_setting('tests.recipient')::uuid,
            'Look!', current_setting('tests.sender') || '/captioned.jpg', 'lnp-captioned')$$,
  'LNP-DB-006: a picture with a caption is accepted'
);

select * from finish();

rollback;
