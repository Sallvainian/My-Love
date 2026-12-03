/**
 * Seed the worker pair's couple dates and birthdays for a spec that asserts
 * them, and put them back at teardown.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { TypedSupabaseClient } from '../factories';
import { orderedPair } from '../factories/daily-question';
import type { WorkerPairIds } from '../factories/events';
import type { Cleanup } from '../fixtures/cleanup';
import { throwCollected } from './collected-failures';
import { resolveOwnPair } from './events';
import { deferCoupleRowRemovalIfNew } from './teardown';

/** The dates to seed; a key left out is neither written nor restored. */
export type PairDates = {
  /** The signed-in half's `users.birthday`, as `YYYY-MM-DD`. */
  ownBirthday?: string;
  /** The partner's `users.birthday`, as `YYYY-MM-DD`. */
  partnerBirthday?: string;
  /** `couple_settings.relationship_start`, an ISO instant (the column is a `timestamptz`). */
  relationshipStart?: string;
  /** `couple_settings.wedding_date`, as `YYYY-MM-DD`. */
  weddingDate?: string;
};

type CoupleDates = {
  relationship_start?: string | null;
  wedding_date?: string | null;
  updated_at?: string;
};

const failed = (what: string, reason: string) => new Error(`seedPairDates: ${what}: ${reason}`);

/**
 * Write `dates` onto this worker's own pool pair and return the pair's ids.
 *
 * Each column about to be written is read first, and one restore of those
 * values is deferred before any write, so a seed that fails half-way is still
 * undone and the rows end as they were: a value another spec's failed run left
 * is put back, not cleared. The restore is an update, never an upsert, so it
 * cannot create a `couple_settings` row; a row the seed itself creates is
 * deleted after the restore (`deferCoupleRowRemovalIfNew`). Any failed read or
 * write throws, so call this before the page signs in.
 *
 * Each write sends `updated_at` as the app's own saves do (`profileService`,
 * `coupleSettingsService`; no trigger keeps the column), and the restore puts
 * the earlier one back. Without it a seeded date reads as long-standing to the
 * local stack's `date-reminder-lines` job (every 5 minutes), which on the days
 * around a seeded date would write the pair a bell reminder that no teardown
 * removes; the job passes over a date changed after the reminder's 9:00.
 */
export async function seedPairDates(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  dates: PairDates
): Promise<WorkerPairIds> {
  const pair = await resolveOwnPair(supabaseAdmin);
  const [user_a, user_b] = orderedPair(pair);

  const birthdays: { id: string; whose: string; birthday: string }[] = [];
  if (dates.ownBirthday !== undefined) {
    birthdays.push({ id: pair.userId, whose: 'own', birthday: dates.ownBirthday });
  }
  if (dates.partnerBirthday !== undefined) {
    birthdays.push({ id: pair.partnerId, whose: "the partner's", birthday: dates.partnerBirthday });
  }
  const couple: CoupleDates = {};
  if (dates.relationshipStart !== undefined) couple.relationship_start = dates.relationshipStart;
  if (dates.weddingDate !== undefined) couple.wedding_date = dates.weddingDate;
  const seedsCouple = Object.keys(couple).length > 0;
  const seededAt = new Date().toISOString();

  // The values to put back, read before anything is written
  const priorBirthdays: {
    id: string;
    whose: string;
    birthday: string | null;
    updated_at: string | null;
  }[] = [];
  for (const { id, whose } of birthdays) {
    const { data, error } = await supabaseAdmin
      .from('users')
      .select('birthday, updated_at')
      .eq('id', id)
      .single();
    if (error) throw failed(`reading ${whose} birthday`, error.message);
    priorBirthdays.push({ id, whose, birthday: data.birthday, updated_at: data.updated_at });
  }
  const priorCouple: CoupleDates = {};
  if (seedsCouple) {
    const { data, error } = await supabaseAdmin
      .from('couple_settings')
      .select('relationship_start, wedding_date, updated_at')
      .eq('user_a', user_a)
      .eq('user_b', user_b)
      .maybeSingle();
    if (error) throw failed("reading the pair's couple dates", error.message);
    // With no row yet there is nothing to put back: the row is deleted instead
    if ('relationship_start' in couple) {
      priorCouple.relationship_start = data?.relationship_start ?? null;
    }
    if ('wedding_date' in couple) priorCouple.wedding_date = data?.wedding_date ?? null;
    if (data) priorCouple.updated_at = data.updated_at;
    // Deferred first, so the delete of a row this seed creates runs after the restore
    await deferCoupleRowRemovalIfNew(supabaseAdmin, cleanup, pair.userId, pair.partnerId);
  }

  // Deferred before the writes; every write is attempted before any failure is reported
  cleanup.defer("put the pair's seeded dates back as they were", async () => {
    const failures: unknown[] = [];
    for (const { id, whose, birthday, updated_at } of priorBirthdays) {
      const { data, error } = await supabaseAdmin
        .from('users')
        .update({ birthday, updated_at })
        .eq('id', id)
        .select('id');
      if (error) failures.push(failed(`restoring ${whose} birthday`, error.message));
      else if (data.length !== 1) {
        failures.push(failed(`restoring ${whose} birthday`, `${data.length} rows updated`));
      }
    }
    if (seedsCouple) {
      const { error } = await supabaseAdmin
        .from('couple_settings')
        .update(priorCouple)
        .eq('user_a', user_a)
        .eq('user_b', user_b);
      if (error) failures.push(failed("restoring the pair's couple dates", error.message));
    }
    throwCollected(failures, `${failures.length} of the pair's seeded dates were not restored`);
  });

  for (const { id, whose, birthday } of birthdays) {
    const { data, error } = await supabaseAdmin
      .from('users')
      .update({ birthday, updated_at: seededAt })
      .eq('id', id)
      .select('id');
    if (error) throw failed(`seeding ${whose} birthday`, error.message);
    if (data.length !== 1) throw failed(`seeding ${whose} birthday`, `${data.length} rows updated`);
  }
  if (seedsCouple) {
    // Only the seeded dates and `updated_at` are sent, so a date left out keeps its value
    const { data, error } = await supabaseAdmin
      .from('couple_settings')
      .upsert({ user_a, user_b, ...couple, updated_at: seededAt }, { onConflict: 'user_a,user_b' })
      .select('user_a');
    if (error) throw failed("seeding the pair's couple dates", error.message);
    if (data.length !== 1) {
      throw failed("seeding the pair's couple dates", `${data.length} rows written`);
    }
  }

  return pair;
}
