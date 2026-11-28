-- ============================================
-- pgTAP: the hosted-only leftovers stay gone (20261128000000, DW-497)
--
-- The migration drops five objects that were made by hand on the hosted
-- database or duplicate another. These checks keep any of them from coming
-- back through a later migration, and keep what they duplicated in place.
-- ============================================

begin;

select plan(9);

select hasnt_index('public', 'photos', 'idx_photos_storage_path',
  'HL-DB-001: photos has no second index on storage_path');

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.photos'::regclass
      and conname = 'photos_storage_path_key'
      and contype = 'u'
  ),
  'HL-DB-002: photos keeps its unique key on storage_path'
);

select hasnt_index('public', 'moods', 'moods_created_at_idx',
  'HL-DB-003: moods has no index on created_at alone');

select has_index('public', 'moods', 'idx_moods_user_created',
  'HL-DB-004: moods keeps its per-user created_at index');

select ok(
  not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'love_notes'
  ),
  'HL-DB-005: public.love_notes is not in the supabase_realtime publication'
);

select ok(
  exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'interactions'
  ),
  'HL-DB-006: public.interactions is still in the supabase_realtime publication'
);

select ok(
  not exists (select 1 from storage.buckets where id = 'user-data'),
  'HL-DB-007: there is no user-data storage bucket'
);

select ok(
  (select count(*) from storage.buckets where id in ('photos', 'love-notes-images')) = 2,
  'HL-DB-008: the photos and love-notes-images buckets remain'
);

select hasnt_schema('backup', 'HL-DB-009: there is no backup schema');

select * from finish();

rollback;
