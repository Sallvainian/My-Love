-- ============================================
-- Give both picture buckets their own upload limits (DW-673, DW-674)
--
-- The app only ever stores pictures: JPEG, PNG and WebP in `photos`, and, in
-- `love-notes-images`, whatever the upload-love-note-image function accepts,
-- which is at most 5 MiB and one of JPEG, PNG, WebP or GIF. Until now only the
-- app and that function held those rules. Storage itself took any type in
-- `photos` (up to that bucket's 10 MiB), and in `love-notes-images` any type
-- up to the stack-wide 50 MiB, from a signed-in account that called Storage
-- directly instead of going through the app.
--
--   1. `photos` gets the list the album row's `valid_mime_type` check already
--      has. Its 10 MiB `file_size_limit` (20251203190800) stays as it is.
--   2. `love-notes-images` gets the function's own cap and the function's own
--      four types (`CONFIG.MAX_FILE_SIZE_BYTES` and `CONFIG.ALLOWED_MIME_TYPES`
--      in supabase/functions/upload-love-note-image/handler.ts). GIF is in the
--      list because the function stores a GIF as image/gif: without it, a GIF
--      the function accepts would fail at the function's own upload.
--
-- Storage compares the type the caller states, not the file's contents, so
-- this stops an honestly labelled wrong type and an oversized file. Looking
-- inside a love-note picture, and the 10-a-minute count, stay with the
-- function. No policy changes.
--
-- Both statements set fixed values, so running them again changes nothing.
-- ============================================

begin;

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'photos';

update storage.buckets
set
  file_size_limit = 5242880, -- 5 MiB
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'love-notes-images';

commit;
