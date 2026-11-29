-- ============================================
-- A love note can name the daily-question day it replies to (AD-14)
--
-- love_notes.couple_day_id points at the day, never at copied question text:
-- the question and both picks are read back through get_daily_day_by_id.
-- on delete set null, so a day that is removed (reset_bot_daily_days) leaves
-- an ordinary note behind.
--
-- The pair check is added to the existing partner-only insert policy with
-- ALTER POLICY, never as a second permissive policy (two permissive policies
-- are OR-ed, which would let the looser one win). It calls a definer helper,
-- couple_day_in_pair, because `authenticated` holds no privilege on
-- couple_days (AD-15) and a policy runs with the caller's rights.
--
-- The helper takes the pair as arguments, so the policy passes the row's own
-- from_user_id and to_user_id; the existing clauses already pin those to the
-- caller and the caller's partner. It also answers true only for a pair the
-- caller belongs to: it is executable by `authenticated`, so it is callable as
-- an RPC, and without that check any account could test whether a day id
-- belongs to any pair.
--
-- love_notes_visible is recreated: its `select n.*` froze the column list at
-- creation, and 17_love_note_removals.sql fails when it is left behind.
-- ============================================

begin;

alter table public.love_notes
  add column couple_day_id uuid null
  references public.couple_days(id) on delete set null;

create index love_notes_couple_day_id_idx
  on public.love_notes (couple_day_id)
  where couple_day_id is not null;

comment on column public.love_notes.couple_day_id is
  'The daily-question day this note replies to, or null. Pair-checked by the insert policy '
  'through couple_day_in_pair; the question text is read through get_daily_day_by_id, never stored here.';

create function public.couple_day_in_pair(
  couple_day_id uuid,
  from_user_id uuid,
  to_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.couple_days cd
    where cd.id = couple_day_in_pair.couple_day_id
      and (select auth.uid()) in (couple_day_in_pair.from_user_id, couple_day_in_pair.to_user_id)
      and cd.user_a = least(couple_day_in_pair.from_user_id, couple_day_in_pair.to_user_id)
      and cd.user_b = greatest(couple_day_in_pair.from_user_id, couple_day_in_pair.to_user_id)
  );
$$;

comment on function public.couple_day_in_pair(uuid, uuid, uuid) is
  'True when the couple_days row belongs to the pair of the two users, in either order, and the '
  'caller is one of them. Reads couple_days for the love_notes insert policy, which runs as a role '
  'with no privilege on it.';

revoke execute on function public.couple_day_in_pair(uuid, uuid, uuid) from public, anon;
grant execute on function public.couple_day_in_pair(uuid, uuid, uuid) to authenticated;

alter policy "love_notes_sender_to_partner_insert"
  on public.love_notes
  with check (
    from_user_id = (select auth.uid())
    and to_user_id = public.get_my_partner_id()
    and (
      couple_day_id is null
      or public.couple_day_in_pair(couple_day_id, from_user_id, to_user_id)
    )
  );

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

commit;
