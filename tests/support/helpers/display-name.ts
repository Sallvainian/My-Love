/**
 * A person's profile name, read with the service role: the name the app shows for them.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { TypedSupabaseClient } from '../factories';
import { expect } from '../merged-fixtures';

/**
 * `users.display_name` of `userId`, trimmed, or `''` when they have none. The caller says
 * what an empty name means: a premise that fails, or the app's own "Your partner".
 */
export async function displayNameOf(
  supabaseAdmin: TypedSupabaseClient,
  userId: string
): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('users')
    .select('display_name')
    .eq('id', userId)
    .single();
  expect(error).toBeNull();
  return data?.display_name?.trim() ?? '';
}
