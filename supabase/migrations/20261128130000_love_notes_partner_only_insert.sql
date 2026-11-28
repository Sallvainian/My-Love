-- ============================================
-- Partner-only love notes
--
-- The love_notes INSERT policy "Users can insert their own messages"
-- (20251206024345_remote_schema.sql:246) checked only
-- `auth.uid() = from_user_id`. Nothing tied `to_user_id` to the caller's
-- partner, so any signed-in account that had learned another account's id
-- could store a note addressed to it, and the love_notes_push_after_insert
-- trigger then pushed that note, with the stranger's name and text, to the
-- recipient's phone (send-push addresses a note to its `to_user_id`). The
-- app's thread read and unread count only ever look at the couple's own pair,
-- so such a note showed nowhere but the push.
--
-- This is the rule 20260912020000_partner_only_immutable_interactions.sql gave
-- interactions: the sender is the caller and the recipient is the caller's
-- current partner, resolved through public.get_my_partner_id() (never a read
-- of public.users inside a policy on it, which raises 42P17).
--
-- Plain `=` with no null guard: get_my_partner_id() is NULL for an unlinked
-- caller, `x = NULL` is NULL, and RLS admits a row only on TRUE, so an
-- unlinked caller can store no note. A note to oneself is refused the same
-- way, since users.partner_id never equals users.id.
--
-- `to authenticated` rather than PUBLIC: anon holds no EXECUTE on
-- get_my_partner_id, so a PUBLIC policy would fail an anon request with a
-- function-permission error instead of a clean row-level-security denial.
--
-- The SELECT policy is untouched: a note history with a former partner stays
-- readable by both. The hosted catalog was read on 2026-11-28 and carries the
-- same two love_notes policies as every local stack.
-- ============================================

begin;

drop policy if exists "Users can insert their own messages" on public.love_notes;
drop policy if exists "love_notes_sender_to_partner_insert" on public.love_notes;

create policy "love_notes_sender_to_partner_insert"
  on public.love_notes
  as permissive
  for insert
  to authenticated
  with check (
    from_user_id = (select auth.uid())
    and to_user_id = public.get_my_partner_id()
  );

commit;
