-- ============================================
-- Drop what the hosted database carries that no migration made (DW-497)
--
-- A read-only comparison of the hosted catalog with a local stack built from
-- every migration (2026-11-28: tables, columns, constraints, indexes, policies,
-- grants, functions, triggers, buckets, publications, schemas and cron jobs)
-- found these five differences and nothing else. Each was made by hand, so no
-- migration recorded it, and nothing in the app uses it:
--
--   1. Storage bucket `user-data` (hosted only): empty, no storage policy names
--      it, and no code reads or writes it.
--   2. public.love_notes in the `supabase_realtime` publication (hosted only):
--      love notes travel over Broadcast (useRealtimeMessages), and only
--      public.interactions is subscribed with postgres_changes.
--   3. Index public.moods_created_at_idx (hosted only): moods are read through
--      idx_moods_user_created and moods_user_id_created_at_key.
--   4. Index public.idx_photos_storage_path (made by 20251203190800, already
--      gone from the hosted database): an exact copy of the unique index
--      photos_storage_path_key on the same column.
--   5. Schema `backup` (hosted only): a hand-made safety copy of the moods
--      table and the migration history, taken on 2026-07-26 before the moods
--      dedupe (20260726000000) and the migration-history repair. Both have
--      long since run, and no API role has USAGE on the schema.
--
-- Every step is guarded, so on a stack that never had the object it does
-- nothing, and every stack ends the same.
-- ============================================

begin;

-- 1. The empty bucket. Storage refuses a direct delete unless
-- storage.allow_delete_query is set; it is set for this transaction only. The
-- bucket must still be empty: a file in it stops the migration rather than
-- being orphaned.
do $$
begin
  if exists (select 1 from storage.buckets where id = 'user-data') then
    if exists (select 1 from storage.objects where bucket_id = 'user-data') then
      raise exception 'storage bucket user-data is not empty; not dropping it';
    end if;
    perform set_config('storage.allow_delete_query', 'true', true);
    delete from storage.buckets where id = 'user-data';
  end if;
end;
$$;

-- 2. Stop streaming love_notes changes nobody subscribes to.
do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'love_notes'
  ) then
    alter publication supabase_realtime drop table public.love_notes;
  end if;
end;
$$;

-- 3 and 4. The two extra indexes.
drop index if exists public.moods_created_at_idx;
drop index if exists public.idx_photos_storage_path;

-- 5. The hand-made backup copies.
drop schema if exists backup cascade;

commit;
