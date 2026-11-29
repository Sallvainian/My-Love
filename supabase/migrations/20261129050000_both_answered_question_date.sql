-- ============================================
-- Notification bell: the both-answered line keeps its question's date
--
-- Story 12.2's add_both_answered_notification decided the line's wording at
-- insert: detail = null ("today's") while the question's date was the
-- recipient's current date, and the weekday (to_char 'FMDay') once it was an
-- earlier one. A line in Old therefore kept saying "You both answered today's
-- question" after that day had passed (epic 12 retrospective, B1).
--
-- This makes it work like story 12.4's late-answer line: detail is always the
-- question's date as YYYY-MM-DD (to_char, so it does not follow the session's
-- DateStyle), and the device words it when it shows the line: "today's" while
-- that date is the device's date, the weekday after. Nothing else changes: the
-- recipient, the sender, the source (the pick), the trigger and its WHEN
-- clause, and the swallowing of every error.
--
-- Lines written before this migration keep their detail (null or a weekday);
-- the device still words them (NotificationsBell's bothAnsweredText). No
-- backfill: the history tables have not reached the hosted project yet.
--
-- == Hosted catalog ==
-- add_both_answered_notification is 20261129010000's function on the same
-- branch; the hosted project has no object of its own making for it.
--
-- pgTAP: NOTIF-KIND-021..023 in 55_notification_kinds.sql and NOTIF-LATE-007
-- and -013 in 56_late_answer_notification.sql pin the new detail.
-- ============================================

begin;

create or replace function public.add_both_answered_notification()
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
      -- The pair's other member, as send-push does: the second picker is the
      -- sender and the first picker the recipient.
      v_recipient := case
        when new.user_id = v_day.user_a then v_day.user_b
        when new.user_id = v_day.user_b then v_day.user_a
        else null
      end;
      if v_recipient is not null then
        -- The question's date; the device words it when the line is shown.
        insert into public.notifications (user_id, partner_id, kind, source_id, detail)
        values (v_recipient, new.user_id, 'daily_both_answered', new.id, to_char(v_day.day, 'YYYY-MM-DD'))
        on conflict do nothing;
      end if;
    end if;
  exception when others then
    raise warning 'add_both_answered_notification: %', sqlerrm;
  end;

  return null;
end;
$$;

comment on function public.add_both_answered_notification() is
  'AFTER INSERT trigger on daily_picks (is_second): adds the first picker''s unread both-answered item, with the question''s date (YYYY-MM-DD) as detail. Swallows every error.';

revoke execute on function public.add_both_answered_notification() from public, anon, authenticated;

comment on column public.notifications.detail is
  'What the line says beyond the partner: an event''s or anniversary''s title, a date reminder''s text, or the question''s date (YYYY-MM-DD) for daily_both_answered and daily_late_answer (a daily_both_answered item written before 20261129050000 holds null or a weekday).';

commit;
