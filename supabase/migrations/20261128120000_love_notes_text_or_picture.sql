-- ============================================
-- A love note needs text, a picture, or both
--
-- love_notes_content_check was `char_length(content) between 1 and 1000`
-- (20251206024345_remote_schema.sql; the hosted database has the same
-- definition, read 2026-11-28). The composer sends a picture with no text as
-- `content ''`, so every picture-only note was refused with 23514.
--
-- The new rule keeps the 1000-character limit and accepts an empty `content`
-- only when the note carries a picture. `coalesce(char_length(image_url), 0)`
-- rather than `image_url is not null`: an empty `image_url` is no picture,
-- and a CHECK that evaluates to NULL passes, so a NULL `image_url` must count
-- as 0, not as unknown. A note with neither is still refused.
-- ============================================

begin;

alter table public.love_notes drop constraint if exists love_notes_content_check;

alter table public.love_notes add constraint love_notes_content_check check (
  char_length(content) <= 1000
  and (char_length(content) >= 1 or coalesce(char_length(image_url), 0) >= 1)
);

commit;
