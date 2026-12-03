import { beforeEach, describe, expect, it, vi } from 'vitest';
import { seedPairDays } from '../../support/factories/daily-question';
import type { TypedSupabaseClient } from '../../support/factories';

const psql = vi.hoisted(() => ({ scripts: [] as string[] }));

vi.mock('../../support/helpers/migration-replay', () => ({
  runPsql: (stdin: string) => {
    psql.scripts.push(stdin);
    return Promise.resolve({ code: 0, stdout: '', stderr: '' });
  },
}));

const PAIR = {
  userId: '11111111-1111-4111-8111-111111111111',
  partnerId: '22222222-2222-4222-8222-222222222222',
};

/** An admin client whose `couple_days` read answers `count` rows. */
function adminWithDays(count: number): TypedSupabaseClient {
  const rows = Array.from({ length: count }, (_, index) => ({ id: `day-${index}` }));
  const answer = { data: rows, error: null };
  const query = {
    select: () => query,
    eq: () => query,
    then: (resolve: (value: typeof answer) => void) => resolve(answer),
  };
  return { from: () => query } as unknown as TypedSupabaseClient;
}

describe('seedPairDays', () => {
  beforeEach(() => {
    psql.scripts.length = 0;
  });

  it("writes both partners' zone rows before it takes the pair's lock", async () => {
    await seedPairDays(adminWithDays(2), PAIR, [
      { daysAgo: 1, picks: 'both' },
      { daysAgo: 0, picks: 'user' },
    ]);

    expect(psql.scripts).toHaveLength(1);
    const statements = psql.scripts[0].split('\n');
    const zoneRows = statements.flatMap((statement, index) =>
      statement.startsWith('insert into public.user_time_zones') ? [index] : []
    );
    const firstLock = statements.findIndex((statement) =>
      statement.includes('public.assign_couple_day(')
    );

    // get_daily_day writes the caller's zone row, then takes the pair's lock in
    // assign_couple_day: the seed must take them in the same order or the two deadlock.
    expect(statements[0]).toBe('begin;');
    expect(zoneRows).toEqual([1, 2]);
    expect(statements[1]).toContain(PAIR.userId);
    expect(statements[2]).toContain(PAIR.partnerId);
    expect(firstLock).toBe(3);
    expect(statements.at(-2)).toBe('commit;');
  });
});
