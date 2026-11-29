-- ============================================
-- Notification bell, story 12.4: the partner answered an earlier day's question
--
-- A partner can answer a question after the person's day has moved on: their
-- clock or zone is behind, or an answer made before midnight reached the server
-- after it. Daily then shows the new day's question, so the person would never
-- learn the earlier day's result is ready. This adds one kind of bell line for
-- it, `daily_late_answer`, written by a new AFTER INSERT trigger on
-- `daily_picks` beside story 12.2's both-answered trigger (AD-10: the same
-- insert as the answer).
--
-- == The rule, decided at insert ==
-- For a daily_picks row with is_second, the recipient is the pair's other member
-- (couple_days.user_a / user_b, as add_both_answered_notification computes it).
-- An item is added only when the question's date is before the recipient's
-- current date, `couple_days.day < user_local_date(recipient, now())`. It holds
-- user_id = the recipient, partner_id = the picker, kind = 'daily_late_answer',
-- source_id = the pick's day_id (couple_days.id) and detail = the question's
-- date as YYYY-MM-DD text. (user_id, kind, source_id) is already unique, so
-- there is one line per question. The device words the line with the weekday of
-- `detail` and opens Past questions scrolled to that date.
--
-- == What does not change ==
-- add_both_answered_notification, its trigger and its push stay as they are: a
-- late answer therefore adds two lines, "You both answered {Weekday}'s
-- question" and this one. get_notification_lines, mark_notifications_read and
-- the trim already treat every kind but love_note and photo as one line per
-- item, so this kind needs no change in them.
--
-- The new function swallows every error with `raise warning` and inserts `on
-- conflict do nothing`, as add_both_answered_notification does: a line is never
-- worth a lost answer.
--
-- == Hosted catalog ==
-- public.notifications is story 12.1's table, created by a migration that
-- deploy.yml applies in order; the hosted project holds no object of its own
-- making for it, so there are no hosted-only names to drop here.
--
-- pgTAP: supabase/tests/database/56_late_answer_notification.sql; the trigger
-- name is also pinned in 55_notification_kinds.sql (NOTIF-KIND-001).
-- ============================================

begin;

-- --------------------------------------------
-- The kind
-- --------------------------------------------
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind in (
    'love_note', 'photo', 'partner_request', 'partner_accept', 'event',
    'anniversary', 'date_reminder', 'daily_nudge', 'daily_both_answered',
    'daily_late_answer'
  ));

comment on column public.notifications.detail is
  'What the line says beyond the partner: an event''s or anniversary''s title, a date reminder''s text, the weekday of an earlier question for daily_both_answered, or the earlier question''s date (YYYY-MM-DD) for daily_late_answer.';

-- --------------------------------------------
-- The trigger
-- --------------------------------------------
create function public.add_late_answer_notification()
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
        values (v_recipient, new.user_id, 'daily_late_answer', new.day_id, v_day.day::text)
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

create trigger daily_picks_late_answer_notification_after_insert
  after insert on public.daily_picks
  for each row
  when (new.is_second)
  execute function public.add_late_answer_notification();

commit;
