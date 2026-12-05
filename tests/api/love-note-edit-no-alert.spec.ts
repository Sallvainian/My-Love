/**
 * Epic 18, story 1 (INV-4): an accepted edit of a love note raises no alert.
 *
 * The edit (`edit_love_note`) adds no trigger: the note's push
 * (`love_notes_push_after_insert`) and its bell line
 * (`love_notes_notification_after_insert`) fire AFTER INSERT only. Over the
 * wire against the local stack:
 *
 * 1. the sender sends a note and the push sender records its request for the
 *    partner's device; the partner has its one bell line for it;
 * 2. the sender edits the note: right after the edit's answer the partner's
 *    bell lines are exactly as before;
 * 3. the sender sends a later note, and once the push sender has recorded that
 *    note's request (the sign that it has worked through everything posted
 *    before it), the edited note still has only the request its sending made.
 *
 * Path under test: the `love_notes` insert -> pg_net -> Kong -> the `send-push`
 * Edge Function -> `push_requests`, as in `push-love-note-trigger.spec.ts`. CI
 * cannot reach APNs, so the sender records the request it would have sent.
 * Requires `supabase start` with the edge runtime serving `send-push`
 * (`needs-edge-functions` in CI) and `supabase/seed.sql`'s sender settings.
 *
 * Test data: this worker's own pair (the sender its account, the recipient its
 * linked partner); the notes and the device token are removed at the end.
 * Nothing links, unlinks or resets the pair.
 */
import { randomUUID } from 'node:crypto';
import type { TypedSupabaseClient } from '../support/factories';
import { resolveOwnPair } from '../support/helpers/events';
import { awaitRequests, clientFor, newToken, requestsFor } from '../support/helpers/push-requests';
import { test, expect } from '../support/merged-fixtures';

/** The partner's bell lines, as stored: one row per line. */
async function bellLines(supabaseAdmin: TypedSupabaseClient, partnerId: string) {
  const { data, error } = await supabaseAdmin
    .from('notifications')
    .select('id, kind, love_note_id, created_at, read_at')
    .eq('user_id', partnerId)
    .order('id');
  expect(error).toBeNull();
  return data ?? [];
}

test.describe('Editing a love note raises no alert', () => {
  test('[P0] INV-4: an accepted edit adds no bell line and no push request', async ({
    supabaseAdmin,
    supabaseAsUser,
    cleanup,
  }) => {
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    const partner = await clientFor(supabaseAdmin, partnerId);
    const phone = newToken();
    const keys = [randomUUID(), randomUUID()];
    cleanup.defer('remove the push device and the notes', async () => {
      await supabaseAdmin.from('push_devices').delete().eq('token', phone);
      await supabaseAdmin.from('love_notes').delete().in('idempotency_key', keys);
    });
    expect(
      (await partner.rpc('register_push_device', { p_token: phone, p_environment: 'sandbox' }))
        .error
    ).toBeNull();

    const send = async (content: string, key: string) => {
      const { data, error } = await supabaseAsUser
        .from('love_notes')
        .insert({ from_user_id: userId, to_user_id: partnerId, content, idempotency_key: key })
        .select('id')
        .single();
      expect(error).toBeNull();
      return data!.id;
    };

    // GIVEN: a note sent, its push recorded and its bell line in place
    const edited = await send('before the edit', keys[0]);
    const sentRequests = await awaitRequests(supabaseAdmin, edited, 'note_id', 1);
    expect(sentRequests.map((row) => row.token)).toEqual([phone]);
    const linesBefore = await bellLines(supabaseAdmin, partnerId);
    expect(
      linesBefore.filter((line) => line.love_note_id === edited),
      "premise: the note's sending gave the partner one bell line"
    ).toHaveLength(1);

    // WHEN: the sender edits it
    const edit = await supabaseAsUser.rpc('edit_love_note', {
      p_note_id: edited,
      p_content: 'after the edit',
    });
    expect(edit.error).toBeNull();
    expect(edit.data).toEqual([
      { id: edited, content: 'after the edit', edited_at: expect.any(String) },
    ]);

    // THEN: the partner's bell lines are exactly as before
    expect(await bellLines(supabaseAdmin, partnerId)).toEqual(linesBefore);

    // AND: once a later note's push is recorded, the edited note has only its sending's request
    const later = await send('a later note', keys[1]);
    await awaitRequests(supabaseAdmin, later, 'note_id', 1);
    expect(await requestsFor(supabaseAdmin, edited)).toEqual(sentRequests);
  });
});
