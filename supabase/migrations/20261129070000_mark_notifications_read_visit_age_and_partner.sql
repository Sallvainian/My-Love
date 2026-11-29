-- ============================================
-- mark_notifications_read: a visit's age, and the partner it was made with
-- ============================================
-- Two optional parameters, both added so the device's own clock and its own
-- idea of who the partner is never decide what the server marks read.
--
-- p_visit_age_ms: how long ago the visit happened, measured on the device
-- with a monotonic clock (performance.now() at the visit and when the call is
-- sent). The server marks up to now() minus that age, never later than now().
-- An online visit sends it instead of its wall-clock moment: a device clock
-- running behind the server's would otherwise leave unread the line the
-- person is looking at, which arrived (server time) after the device's "now".
-- When given it wins over p_seen_at. With neither, the cutoff is now(), as
-- before; a visit kept offline still sends its wall-clock p_seen_at (its age
-- cannot be measured across a reload), clamped to now() as before.
--
-- p_partner_id: the partner the visit was made with. When given and it is
-- not the caller's current partner (get_my_partner_id(), null unlinked), the
-- call marks nothing and returns 0, so a visit kept before a re-link made on
-- another device never reads the new partner's lines. With none given, the
-- behaviour is unchanged.
--
-- The notifications table has never reached the hosted project, so no
-- hosted-only object needs dropping here.
-- ============================================

drop function if exists public.mark_notifications_read(text, timestamptz);

create function public.mark_notifications_read(
  p_kind text,
  p_seen_at timestamptz default null,
  p_visit_age_ms integer default null,
  p_partner_id uuid default null
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner uuid;
  -- The visit's age wins; else p_seen_at, of which a device clock ahead of
  -- the server never reads the future; else now().
  v_cutoff timestamptz := case
    when p_visit_age_ms is not null
      then now() - make_interval(secs => greatest(p_visit_age_ms, 0) / 1000.0)
    else least(coalesce(p_seen_at, now()), now())
  end;
  -- clock_timestamp, not now(): two calls in one transaction stay two
  -- batches in order.
  v_read_at timestamptz := clock_timestamp();
  v_batch uuid := gen_random_uuid();
  v_marked integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_partner := public.get_my_partner_id();
  -- A visit made with another partner (or while linked, now unlinked) reads nothing.
  if p_partner_id is not null and p_partner_id is distinct from v_partner then
    return 0;
  end if;
  -- Unlinked, only a partner request can be read.
  if v_partner is null and p_kind <> 'partner_request' then
    return 0;
  end if;

  update public.notifications n
     set read_at = v_read_at,
         read_batch = v_batch
   where n.user_id = v_uid
     and (n.kind = 'partner_request' or n.partner_id = v_partner)
     and n.kind = p_kind
     and n.read_at is null
     and n.created_at <= v_cutoff;

  get diagnostics v_marked = row_count;

  if v_marked > 0 then
    perform public.trim_notification_history(v_uid, v_partner);
  end if;

  return v_marked;
end;
$$;

comment on function public.mark_notifications_read(text, timestamptz, integer, uuid) is
  'Marks the caller''s unread shown items of one kind as one read batch, up to now() minus p_visit_age_ms when given, else up to p_seen_at clamped to now, else now; then trims to the 50 newest read lines. Given a p_partner_id that is not the current partner, marks nothing. Unlinked, only partner_request can be read. Returns how many it marked.';

revoke execute on function public.mark_notifications_read(text, timestamptz, integer, uuid) from public, anon;
grant execute on function public.mark_notifications_read(text, timestamptz, integer, uuid) to authenticated;
