-- ============================================
-- An edit never adds words to a note sent without any (PR #595 retrospective,
-- finding S3)
--
-- record_love_note_edit checked the new words but never the stored ones, so a
-- direct call of edit_love_note could give words to a picture sent alone,
-- which the epic's Boundaries rule out; only the app stopped it. It now
-- refuses a note whose stored words are empty or only whitespace, with 22023,
-- after the sender check (a partner's call still reads as a missing note) and
-- before the new words are read. Otherwise unchanged: same signature, grants
-- and order of the other refusals. edit_love_note calls it and needs no change.
--
-- Pinned by supabase/tests/database/62_love_notes_edit.sql (LNED-DB-035..).
-- ============================================

begin;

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

  -- A picture sent with no words stays a picture with no words: the edit
  -- changes words, never adds them (the epic's Boundaries)
  if v_note.content is null or v_note.content ~ '^[[:space:]]*$' then
    raise exception 'A love note sent without words cannot be edited' using errcode = '22023';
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
  'in this order: P0002 unless the note exists and `p_editor` sent it, 22023 for a note stored '
  'with no words (a picture sent alone) and for words only of whitespace or over 1,000 '
  'characters, LN001 once `p_at` is later than created_at + 15 minutes (repeat '
  'edits allowed; the window never restarts). Takes the note row FOR UPDATE. Returns the note''s '
  'id, content and edited_at. Reads no clock but `p_at`. Internal.';

revoke execute on function public.record_love_note_edit(uuid, uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.record_love_note_edit(uuid, uuid, text, timestamptz) to service_role;

commit;
