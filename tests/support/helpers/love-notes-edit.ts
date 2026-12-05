/**
 * Helpers for the specs of a love note's edit (epic 18, story 1):
 * `love-notes-edit`, `love-notes-edit-refusals`, `love-notes-edit-layout` and
 * `love-notes-edit-first-frame`; and of the partner's side of it (story 2):
 * `love-notes-partner-edit`, `love-notes-partner-edit-place` and
 * `love-notes-partner-edit-first-frame`.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * A note's stored time (`created_at`) decides its 15 minutes, so the specs
 * seed notes through the service client with the stored time they need: near
 * real time for an edit the server must accept (the server reads its own
 * clock), or relative to the page clock for a check the app makes alone (the
 * offer of Edit, read from the page's clock at the hold). Every spec that
 * presses and holds installs the page clock before its first navigation, at
 * or behind real time (`clockAnchor()`), so `pressAndHold` can end the hold
 * with `page.clock.runFor` rather than a pause.
 */
import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { HOLD_MS } from '../../../src/components/love-notes/usePressAndHold';
import type { TypedSupabaseClient } from '../factories';
import type { Cleanup } from '../fixtures/cleanup';
import { expect } from '../merged-fixtures';
import { resolveOwnPair } from './events';
import { firstCountedFrame, type Recording } from './first-frames';
import { noteBubble } from './love-notes';

export { HOLD_MS };

/** The menu a hold opens, its one item, and the field an Edit opens. */
export const editMenu = (page: Page) => page.getByRole('menu', { name: 'Note actions' });
export const editMenuItem = (page: Page) => page.getByRole('menuitem', { name: 'Edit' });
export const editField = (page: Page) => page.getByTestId('love-note-edit-field');
export const saveEdit = (page: Page) => page.getByRole('button', { name: 'Save edit' });
export const cancelEdit = (page: Page) => page.getByRole('button', { name: 'Cancel edit' });

/** The sentences a person sees for an edit that did not save. */
export const EDIT_OFFLINE = 'You are offline. Edits need a connection to save.';
export const EDIT_TOO_LATE = 'This note can no longer be edited.';
export const EDIT_FAILED = "Couldn't save your edit. Try again.";
export const CONNECTION_FAILED = "Couldn't reach the server. Check your connection and try again.";

/**
 * A note to seed: whose it is, its words, when the server stored it, a picture,
 * and when it was written (`written_at`, for a note delivered late; it must be
 * at or before real time and within 30 days, or the insert guard drops it).
 */
export interface EditSeed {
  content: string;
  createdAt: Date;
  mine?: boolean;
  imagePath?: string;
  writtenAt?: Date;
}

/**
 * Store a note in this worker's pair's thread with the stored time it needs,
 * through the service client, and delete it at teardown. Returns its id and
 * the key it was composed with, which its row in the thread carries
 * (`data-row-key`, see `noteRow`).
 */
export async function seedOwnNoteAt(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  seed: EditSeed
): Promise<{ id: string; key: string }> {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const mine = seed.mine ?? true;
  const key = randomUUID();
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .insert({
      from_user_id: mine ? userId : partnerId,
      to_user_id: mine ? partnerId : userId,
      content: seed.content,
      image_url: seed.imagePath ?? null,
      written_at: seed.writtenAt?.toISOString() ?? null,
      idempotency_key: key,
      created_at: seed.createdAt.toISOString(),
    })
    .select('id')
    .single();
  expect(error, `premise: "${seed.content}" is stored`).toBeNull();
  const id = data!.id;
  cleanup.defer(`delete the seeded note "${seed.content}"`, async () => {
    const { error: deleteError } = await supabaseAdmin.from('love_notes').delete().eq('id', id);
    if (deleteError) throw deleteError;
  });
  return { id, key };
}

/** The thread's row of the note composed with `key`: for a note with no words to find it by. */
export const noteRow = (page: Page, key: string) =>
  page.locator(`[data-row-key="${key}"]`).getByTestId('love-note-message');

/** The stored row of a note: its words, when it was stored and when it was last edited. */
export async function storedNote(supabaseAdmin: TypedSupabaseClient, id: string) {
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .select('content, created_at, edited_at, image_url')
    .eq('id', id)
    .single();
  expect(error).toBeNull();
  return data!;
}

/**
 * Press and hold `target` with the mouse as a finger would: down at its centre,
 * the page clock run on past the hold's length (the positive signal that the
 * hold has ended, whatever it opened), then up. The page clock must be
 * installed.
 */
export async function pressAndHold(page: Page, target: Locator): Promise<void> {
  const box = await target.boundingBox();
  expect(box, 'premise: the held element is on screen').not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.clock.runFor(HOLD_MS + 50);
  await page.mouse.up();
}

/** The bubble of the note whose text carries `content`. */
export const bubbleOf = (page: Page, content: string) =>
  noteBubble(page, content).getByTestId('love-note-bubble');

/** Hold the note carrying `content` and choose Edit: its field opens holding its words. */
export async function openEdit(page: Page, content: string): Promise<void> {
  await pressAndHold(page, bubbleOf(page, content));
  await expect(editMenu(page)).toBeVisible();
  await editMenuItem(page).click();
  await expect(editMenu(page)).toHaveCount(0);
  await expect(editField(page)).toHaveValue(content);
}

/** What the store holds for a note: its words and when it was edited. */
export function noteInStore(page: Page, id: string) {
  return page.evaluate((noteId) => {
    const note = window.__APP_STORE__?.getState().notes.find((n) => n.id === noteId);
    return note ? { content: note.content, edited_at: note.edited_at ?? null } : null;
  }, id);
}

/**
 * Every counted frame of a reload (from the first with the dock) that shows
 * the note shows it edited: its text is `edited` and its caption ends
 * "· Edited"; no frame shows `sent`, the words before the edit; and the first
 * counted frame shows the note.
 */
export function expectEditedOnEveryFrame(recording: Recording, sent: string, edited: string) {
  const first = firstCountedFrame(recording, true);
  const faults: string[] = [];
  recording.frames.slice(first).forEach((frame, index) => {
    for (const note of frame.notes) {
      if (note.text === sent) faults.push(`frame ${first + index}: the words before the edit`);
      if (note.text === edited && !note.caption.endsWith(' · Edited')) {
        faults.push(`frame ${first + index}: caption "${note.caption}" has no "Edited"`);
      }
    }
  });
  expect(faults, 'every frame shows the edited note as edited').toEqual([]);
  expect(
    recording.frames[first].notes.some((note) => note.drawn && note.text === edited),
    'the first frame after start-up shows the edited note'
  ).toBe(true);
}

/** The edit shows on screen: the words, and "Edited" in the caption. */
export async function expectEditShown(page: Page, edited: string) {
  await expect(page.getByTestId('love-note-text').filter({ hasText: edited })).toBeVisible();
  await expect(
    page
      .getByTestId('love-note-message')
      .filter({ hasText: edited })
      .getByTestId('love-note-caption')
  ).toHaveText(/ · Edited$/);
}
