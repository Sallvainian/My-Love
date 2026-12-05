-- ============================================
-- The sender edits a love note's words for 15 minutes (epic 18, story 1)
--
-- love_notes still has no UPDATE policy: 20260727000000 left it out on purpose,
-- so that nobody can rewrite a note they sent, and this migration keeps that
-- true for every direct write. The one way to change a stored note is
-- edit_love_note, a definer function that writes exactly two columns,
-- `content` and the new `edited_at`, and only:
--   - for the note's sender (INV-1): a partner, a missing note and a caller
--     who is not signed in are refused;
--   - for words that are not only whitespace (spaces, newlines, tabs) and at
--     most 1,000 characters (INV-2);
--   - up to 15 minutes after the server stored the note, `created_at`, never
--     `written_at` or a previous edit's `edited_at` (INV-3). Repeat edits are
--     allowed and the window never restarts.
-- An UPDATE policy could not do this: row level security cannot limit which
-- columns change.
--
-- No trigger is added (INV-4): love_notes_push_after_insert and
-- love_notes_notification_after_insert are AFTER INSERT only, so an edit
-- sends no push and adds no bell line.
--
-- record_love_note_edit takes the instant as an argument, so the database
-- tests can pass one either side of the 15 minutes; it is executable by
-- service_role only. edit_love_note is the client's thin wrapper at now().
--
-- love_notes_visible is recreated: its `select n.*` froze the column list at
-- creation, and 17_love_note_removals.sql fails when it is left behind.
-- ============================================

begin;

alter table public.love_notes
  add column edited_at timestamptz null;

comment on column public.love_notes.edited_at is
  'Server time of the last accepted edit of the note''s words (edit_love_note), or null for a '
  'note never edited. Written only by record_love_note_edit; the 15-minute window counts from '
  'created_at, never from this.';

-- The read path, recreated to carry the new column. Unchanged otherwise.
create or replace view public.love_notes_visible
  with (security_invoker = true)
  as
select n.*
from public.love_notes n
where not exists (
  select 1
  from public.love_note_removals r
  where r.note_id = n.id
    and r.user_id = (select auth.uid())
);

comment on view public.love_notes_visible is
  'love_notes minus the rows the calling user has removed for themselves. '
  'security_invoker, so love_notes RLS still applies and the partner''s view is '
  'unaffected. Read paths select from here instead of love_notes so the exclusion '
  'happens before the LIMIT and notesHasMore stays honest. NOTE: `select n.*` '
  'freezes the column list at creation -- a migration that adds a column to '
  'love_notes must recreate this view, and 17_love_note_removals.sql fails if it '
  'does not.';

revoke all on public.love_notes_visible from anon, authenticated;
grant select on public.love_notes_visible to authenticated;

-- --------------------------------------------
-- record_love_note_edit (internal)
-- --------------------------------------------
create or replace function public.record_love_note_edit(
  p_editor uuid,
  p_note_id uuid,
  p_content text,
  p_at timestamptz
)
returns table (id uuid, content text, edited_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_note public.love_notes;
begin
  -- The sender is in the WHERE clause, so nobody else ever takes the row lock,
  -- and a partner's edit reads exactly like a missing note.
  select * into v_note
  from public.love_notes n
  where n.id = p_note_id
    and n.from_user_id = p_editor
  for update;
  if not found then
    raise exception 'Love note not found' using errcode = 'P0002';
  end if;

  if p_content is null
     or p_content ~ '^[[:space:]]*$'
     or char_length(p_content) > 1000
  then
    raise exception 'A love note''s words must be 1 to 1000 characters' using errcode = '22023';
  end if;

  if p_at > v_note.created_at + interval '15 minutes' then
    raise exception 'love note can no longer be edited' using errcode = 'LN001';
  end if;

  return query
    update public.love_notes n
       set content = p_content,
           edited_at = p_at
     where n.id = v_note.id
    returning n.id, n.content, n.edited_at;
end;
$$;

comment on function public.record_love_note_edit(uuid, uuid, text, timestamptz) is
  'Sets a love note''s content and edited_at = `p_at`, and nothing else, for its sender. Refuses '
  'in this order: P0002 unless the note exists and `p_editor` sent it, 22023 for words only of '
  'whitespace or over 1,000 characters, LN001 once `p_at` is later than created_at + 15 minutes (repeat '
  'edits allowed; the window never restarts). Takes the note row FOR UPDATE. Returns the note''s '
  'id, content and edited_at. Reads no clock but `p_at`. Internal.';

revoke execute on function public.record_love_note_edit(uuid, uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.record_love_note_edit(uuid, uuid, text, timestamptz) to service_role;

-- --------------------------------------------
-- edit_love_note (client RPC): a thin wrapper
-- --------------------------------------------
create or replace function public.edit_love_note(p_note_id uuid, p_content text)
returns table (id uuid, content text, edited_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
    select e.id, e.content, e.edited_at
    from public.record_love_note_edit(v_uid, p_note_id, p_content, pg_catalog.now()) e;
end;
$$;

comment on function public.edit_love_note(uuid, text) is
  'Edits the words of a love note the caller sent, through record_love_note_edit at now(): '
  'P0002 for a note the caller did not send or that does not exist, 22023 for words only of '
  'whitespace or over 1,000 characters, LN001 more than 15 minutes after the note was stored. Returns '
  'the note''s id, content and edited_at. The only write path to a stored love note.';

revoke execute on function public.edit_love_note(uuid, text) from public, anon;
grant execute on function public.edit_love_note(uuid, text) to authenticated;

commit;
