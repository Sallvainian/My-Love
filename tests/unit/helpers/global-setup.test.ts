import type { FullConfig } from '@playwright/test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import globalSetup from '../../support/auth/global-setup';
import {
  ROW_AUDIT_BASELINE_ENV,
  countedSlots,
  parseRowCounts,
} from '../../support/helpers/row-audit';

const fake = vi.hoisted(() => ({
  /** Every email global setup asked the auth server to create, in order. */
  created: [] as string[],
  /** Every `users` row id global setup wrote a partner link on. */
  linked: [] as string[],
  /** Every identifier a storage-state folder was prepared for. */
  storageInit: [] as string[],
  /** Every run number global setup asked to hold, and how many accounts existed then. */
  held: [] as { run: number; createdBefore: number }[],
  /** Set to make the hold fail, as it does when another run took the number. */
  takenByAnother: false,
}));

/** A service-role client: every account is new, every profile resolves, every count is 0. */
function fakeAdmin() {
  return {
    auth: {
      admin: {
        createUser: async ({ email }: { email: string }) => {
          fake.created.push(email);
          return { error: null };
        },
      },
    },
    from(table: string) {
      if (table === 'users') {
        return {
          select: () => ({
            eq: (_column: string, email: string) => ({
              single: async () => ({ data: { id: `id-${email}` }, error: null }),
            }),
          }),
          update: () => ({
            eq: async (_column: string, id: string) => {
              fake.linked.push(id);
              return { error: null };
            },
          }),
        };
      }
      return { select: () => ({ or: async () => ({ count: 0, error: null }) }) };
    },
  };
}

vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeAdmin() }));
vi.mock('../../support/auth/run-lock', () => ({
  ensureRunHeld: async (run: number) => {
    fake.held.push({ run, createdBefore: fake.created.length });
    if (fake.takenByAnother) throw new Error(`Run ${run} was taken by another Playwright run`);
  },
}));
vi.mock('@seontechnologies/playwright-utils/auth-session', () => ({
  setAuthProvider: () => {},
  getStorageStatePath: () => '',
  saveStorageState: () => {},
  authStorageInit: ({ userIdentifier }: { userIdentifier: string }) => {
    fake.storageInit.push(userIdentifier);
  },
}));

const LEGACY = ['testuser1@test.example.com', 'testuser2@test.example.com'];
const pair = (slot: number) => [
  `testworker${slot}@test.example.com`,
  `testworker${slot}-partner@test.example.com`,
];
const withWorkers = (workers: number) => ({ workers }) as FullConfig;

describe('globalSetup', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fake.created.length = 0;
    fake.linked.length = 0;
    fake.storageInit.length = 0;
    fake.held.length = 0;
    fake.takenByAnother = false;
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '8');
    vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role');
    // Stubbed so unstubAllEnvs takes back the baseline global setup writes.
    vi.stubEnv(ROW_AUDIT_BASELINE_ENV, '');
    log = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    log.mockRestore();
  });

  it('touches the legacy accounts and the first pairs, one per worker, in an unnumbered run', async () => {
    vi.stubEnv('PLAYWRIGHT_RUN', undefined);
    await globalSetup(withWorkers(2));

    expect(fake.created).toEqual([...LEGACY, ...pair(0), ...pair(1)]);
    expect(fake.linked).toEqual([...LEGACY, ...pair(0), ...pair(1)].map((email) => `id-${email}`));
    expect(fake.storageInit).toEqual([
      'default',
      'worker-0',
      'worker-0-partner',
      'worker-1',
      'worker-1-partner',
    ]);
    expect(countedSlots(parseRowCounts(process.env[ROW_AUDIT_BASELINE_ENV]) ?? {})).toEqual([0, 1]);
    expect(log).toHaveBeenCalledWith(
      '[global-setup] Run 0: provisioned worker pairs 0, 1 + legacy users'
    );
  });

  it("touches only a numbered run's own pairs: never another run's, never the legacy accounts", async () => {
    vi.stubEnv('PLAYWRIGHT_RUN', '1');
    await globalSetup(withWorkers(2));

    expect(fake.created).toEqual([...pair(2), ...pair(3)]);
    expect(fake.linked).toEqual([...pair(2), ...pair(3)].map((email) => `id-${email}`));
    expect(fake.storageInit).toEqual([
      'worker-2',
      'worker-2-partner',
      'worker-3',
      'worker-3-partner',
    ]);
    expect(countedSlots(parseRowCounts(process.env[ROW_AUDIT_BASELINE_ENV]) ?? {})).toEqual([2, 3]);
    expect(log).toHaveBeenCalledWith('[global-setup] Run 1: provisioned worker pairs 2, 3');
  });

  it.each([
    ['an unnumbered run', undefined, 0],
    ['a numbered run', '2', 2],
  ])("holds %s's number before it touches an account", async (_, raw, run) => {
    vi.stubEnv('PLAYWRIGHT_RUN', raw);
    await globalSetup(withWorkers(2));
    expect(fake.held).toEqual([{ run, createdBefore: 0 }]);
    expect(fake.created.length).toBeGreaterThan(0);
  });

  it('touches no account when another run took the number', async () => {
    vi.stubEnv('PLAYWRIGHT_RUN', '2');
    fake.takenByAnother = true;
    await expect(globalSetup(withWorkers(2))).rejects.toThrow(
      'Run 2 was taken by another Playwright run'
    );
    expect(fake.created).toEqual([]);
    expect(fake.linked).toEqual([]);
    expect(fake.storageInit).toEqual([]);
  });

  it('refuses a numbered run with more workers than its pairs before touching an account', async () => {
    vi.stubEnv('PLAYWRIGHT_RUN', '1');
    await expect(globalSetup(withWorkers(3))).rejects.toThrow(
      'Run 1 (PLAYWRIGHT_RUN) has 3 workers but a numbered run owns only 2 worker pairs.'
    );
    expect(fake.created).toEqual([]);
    expect(fake.linked).toEqual([]);
    expect(fake.storageInit).toEqual([]);
  });
});
