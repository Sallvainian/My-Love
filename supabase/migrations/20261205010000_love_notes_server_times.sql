-- ============================================
-- The server sets a love note's stored time on insert (PR #595 retrospective,
-- finding S2)
--
-- An edit is allowed for 15 minutes from `created_at` (INV-3,
-- 20261205000000_love_notes_edit.sql), but the insert policy checks only the
-- sender, so a sender's own insert through the API could name a
-- `created_at` in the future, and edit the note long after its 15 minutes,
-- or an `edited_at` it never earned. This BEFORE INSERT trigger replaces both
-- on every insert a person makes: `created_at` becomes now() and
-- `edited_at` null. No app path sends either: the composer, the offline
-- queue's drain (notesSlice.drainQueuedNotes, whose written time goes in
-- `written_at`, which love_notes_written_at_guard checks) and a picture's
-- send insert only the sender, the receiver, the words, the picture, the key,
-- the written time and the reply's day (`insertNoteOnce`).
--
-- Inserts made on the server side keep the times they name: the service role
-- (the test suites seed notes at the stored time a case needs, and the 15
-- minutes are tested against those) and the database owners (migrations and
-- the database tests). Every other role, `authenticated` and `anon` among
-- them, gets the server's time, so a role added later is covered too.
--
-- Fires alongside love_notes_written_at_guard, which reads only
-- `written_at`, so their order does not matter. A new trigger, not a
-- replaced object, so there is no hosted-only name to drop.
--
-- Pinned by supabase/tests/database/62_love_notes_edit.sql (LNED-DB-031..).
-- ============================================

begin;

-- SECURITY INVOKER, so current_user is the role that made the insert. It reads
-- nothing and writes only NEW.
create or replace function public.love_notes_server_times()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    new.created_at := pg_catalog.now();
    new.edited_at := null;
  end if;
  return new;
end;
$$;

comment on function public.love_notes_server_times() is
  'BEFORE INSERT on love_notes: for an insert a person makes (any role but service_role, '
  'postgres and supabase_admin), sets created_at to now() and edited_at to null, so the '
  '15 minutes an edit is allowed count from the server''s time. Never rejects the insert.';

-- 18_function_execute_grants.sql pins who may call which function in public;
-- a trigger function needs no grant to fire.
revoke execute on function public.love_notes_server_times() from public, anon, authenticated;

drop trigger if exists love_notes_server_times on public.love_notes;
create trigger love_notes_server_times
  before insert on public.love_notes
  for each row
  execute function public.love_notes_server_times();

commit;
