-- ============================================
-- Notification bell: the late-answer line's date is YYYY-MM-DD under any
-- DateStyle (DW-588, epic 12 retrospective finding E3)
--
-- add_late_answer_notification (20261129020000) wrote the item's detail as
-- `v_day.day::text`, whose format follows the session's DateStyle. That is ISO
-- on Supabase today, so the device reads YYYY-MM-DD; under another DateStyle it
-- could not parse the date, the line would read "{partner} answered an earlier
-- question" and its tap would open Past questions at the top.
--
-- This writes the date with to_char(..., 'YYYY-MM-DD'), as
-- add_both_answered_notification has done since 20261129050000. Nothing else
-- changes: the recipient, the sender, the source (the day's id), the rule that
-- the date is before the recipient's current date, the trigger and its WHEN
-- clause, and the swallowing of every error.
--
-- Items already written keep their detail; under the ISO DateStyle they were
-- written in, it is the same text.
--
-- == Hosted catalog ==
-- This only replaces a function that 20261129020000 created; it adds, renames
-- and drops nothing, so there are no hosted-only names to drop here.
--
-- pgTAP: supabase/tests/database/61_late_answer_date_format.sql.
-- ============================================

begin;

create or replace function public.add_late_answer_notification()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_day record;
  v_recipient uuid;
begin
  begin
    select d.user_a, d.user_b, d.day into v_day from public.couple_days d where d.id = new.day_id;
    if found then
      -- The pair's other member: the second picker is the sender and the first
      -- picker the recipient.
      v_recipient := case
        when new.user_id = v_day.user_a then v_day.user_b
        when new.user_id = v_day.user_b then v_day.user_a
        else null
      end;
      -- Only a question whose date the recipient has already moved past.
      if v_recipient is not null
         and v_day.day < public.user_local_date(v_recipient, now()) then
        insert into public.notifications (user_id, partner_id, kind, source_id, detail)
        values (v_recipient, new.user_id, 'daily_late_answer', new.day_id, to_char(v_day.day, 'YYYY-MM-DD'))
        on conflict do nothing;
      end if;
    end if;
  exception when others then
    raise warning 'add_late_answer_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_late_answer_notification() is
  'AFTER INSERT trigger on daily_picks (is_second): adds the first picker''s unread late-answer item, with the question''s date (YYYY-MM-DD) as detail, only when that date is before their current date. Swallows every error.';

revoke execute on function public.add_late_answer_notification() from public, anon, authenticated;

commit;
