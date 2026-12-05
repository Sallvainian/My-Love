/**
 * Epic 18, story 1 (INV-1, INV-3): every route to a stored love note's words,
 * over the wire against the local stack, with real user JWTs.
 *
 * The one write path is the `edit_love_note` RPC
 * (`supabase/migrations/20261205000000_love_notes_edit.sql`); `love_notes`
 * still has no UPDATE policy, so a direct PATCH of the table matches no row
 * for anyone. `supabase/tests/database/62_love_notes_edit.sql` pins the same
 * rules in pgTAP; this file proves they hold through PostgREST, the layer the
 * app speaks to:
 *
 * - the partner's RPC is refused as a note not found, and the partner's PATCH
 *   changes nothing;
 * - a caller who is not signed in cannot run the RPC;
 * - the sender's own PATCH changes nothing;
 * - the sender's RPC on a note stored 16 minutes ago is refused as too late
 *   (`LN001`), on the server's own clock;
 * - the sender's RPC inside the 15 minutes is accepted, and writes only the
 *   words and the edited time.
 *
 * Every refusal is followed by a read of the whole row through the service
 * client: a refused request that nevertheless wrote, or a silent zero-row
 * PATCH, would otherwise pass on its answer alone.
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown. Nothing is linked, unlinked or reset.
 */
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/database.types';
import type { TypedSupabaseClient } from '../support/factories';
import type { Cleanup } from '../support/fixtures/cleanup';
import { resolveOwnPair } from '../support/helpers/events';
import { clientFor } from '../support/helpers/push-requests';
import { test, expect } from '../support/merged-fixtures';
import { INSUFFICIENT_PRIVILEGE } from '../support/sqlstate';

const MINUTE = 60_000;
/** The function's refusal of a note the caller did not send, or that does not exist. */
const NOT_FOUND = 'P0002';
/** The function's refusal more than 15 minutes after the note was stored. */
const TOO_LATE = 'LN001';

/** Every column of a note, read through the service client. */
async function wholeRow(supabaseAdmin: TypedSupabaseClient, id: string) {
  const { data, error } = await supabaseAdmin.from('love_notes').select('*').eq('id', id).single();
  expect(error).toBeNull();
  return data!;
}

/** A note the worker's own account sent its partner, stored `ago` ms before now, deleted at teardown. */
async function seedSent(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  content: string,
  ago: number
): Promise<string> {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .insert({
      from_user_id: userId,
      to_user_id: partnerId,
      content,
      idempotency_key: randomUUID(),
      created_at: new Date(Date.now() - ago).toISOString(),
    })
    .select('id')
    .single();
  expect(error).toBeNull();
  cleanup.defer('delete the seeded note', async () => {
    const { error: deleteError } = await supabaseAdmin
      .from('love_notes')
      .delete()
      .eq('id', data!.id);
    if (deleteError) throw deleteError;
  });
  return data!.id;
}

test.describe('Editing a love note: who may, and when', () => {
  test('[P0] INV-1: the partner can neither edit the note nor change it directly', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { partnerId } = await resolveOwnPair(supabaseAdmin);
    const id = await seedSent(supabaseAdmin, cleanup, 'written by the sender', MINUTE);
    const before = await wholeRow(supabaseAdmin, id);
    const partner = await clientFor(supabaseAdmin, partnerId);

    const edit = await partner.rpc('edit_love_note', {
      p_note_id: id,
      p_content: 'partner was here',
    });
    expect(edit.data).toBeNull();
    expect(edit.error?.code).toBe(NOT_FOUND);

    const patch = await partner
      .from('love_notes')
      .update({ content: 'partner was here' })
      .eq('id', id)
      .select('id');
    expect(patch.error).toBeNull();
    expect(patch.data).toEqual([]);

    expect(await wholeRow(supabaseAdmin, id)).toEqual(before);
  });

  test('[P0] INV-1: a caller who is not signed in cannot edit the note', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const id = await seedSent(supabaseAdmin, cleanup, 'written by the sender', MINUTE);
    const before = await wholeRow(supabaseAdmin, id);
    const anon = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const edit = await anon.rpc('edit_love_note', { p_note_id: id, p_content: 'nobody was here' });
    expect(edit.data).toBeNull();
    expect(edit.error?.code).toBe(INSUFFICIENT_PRIVILEGE);

    const patch = await anon
      .from('love_notes')
      .update({ content: 'nobody was here' })
      .eq('id', id)
      .select('id');
    expect(patch.data ?? []).toEqual([]);

    expect(await wholeRow(supabaseAdmin, id)).toEqual(before);
  });

  test("[P0] INV-1: the sender's direct change to the row changes nothing", async ({
    supabaseAdmin,
    supabaseAsUser,
    cleanup,
  }) => {
    const id = await seedSent(supabaseAdmin, cleanup, 'written by the sender', MINUTE);
    const before = await wholeRow(supabaseAdmin, id);

    const patch = await supabaseAsUser
      .from('love_notes')
      .update({ content: 'changed directly', edited_at: new Date().toISOString() })
      .eq('id', id)
      .select('id');
    expect(patch.error).toBeNull();
    expect(patch.data).toEqual([]);

    expect(await wholeRow(supabaseAdmin, id)).toEqual(before);
  });

  test("[P0] INV-3: the sender's edit of a note stored 16 minutes ago is refused as too late", async ({
    supabaseAdmin,
    supabaseAsUser,
    cleanup,
  }) => {
    const id = await seedSent(supabaseAdmin, cleanup, 'stored a while ago', 16 * MINUTE);
    const before = await wholeRow(supabaseAdmin, id);

    const edit = await supabaseAsUser.rpc('edit_love_note', {
      p_note_id: id,
      p_content: 'too late now',
    });
    expect(edit.data).toBeNull();
    expect(edit.error?.code).toBe(TOO_LATE);
    expect(edit.error?.message).toBe('love note can no longer be edited');

    expect(await wholeRow(supabaseAdmin, id)).toEqual(before);
  });

  test("[P0] INV-1/INV-2: the sender's edit inside the 15 minutes changes only the words and the edited time", async ({
    supabaseAdmin,
    supabaseAsUser,
    cleanup,
  }) => {
    const id = await seedSent(supabaseAdmin, cleanup, 'as first written', MINUTE);
    const before = await wholeRow(supabaseAdmin, id);
    expect(before.edited_at, 'premise: never edited').toBeNull();

    const edit = await supabaseAsUser.rpc('edit_love_note', {
      p_note_id: id,
      p_content: 'as edited',
    });
    expect(edit.error).toBeNull();
    expect(edit.data).toEqual([{ id, content: 'as edited', edited_at: expect.any(String) }]);

    const after = await wholeRow(supabaseAdmin, id);
    expect(after).toEqual({ ...before, content: 'as edited', edited_at: edit.data![0].edited_at });
  });
});
