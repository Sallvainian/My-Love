import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RUN_PAIRS,
  appBaseUrl,
  getWorkerPairEmails,
  poolSlot,
  resolveRunNumber,
  runPort,
  runSlots,
  runWebServer,
} from '../../support/auth/worker-pool';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('resolveRunNumber', () => {
  it.each([
    ['unset', undefined, 0],
    ['empty', '', 0],
    ['0', '0', 0],
    ['1', '1', 1],
    ['3', '3', 3],
  ])('reads PLAYWRIGHT_RUN %s as run %i', (_, raw, run) => {
    vi.stubEnv('PLAYWRIGHT_RUN', raw as string | undefined);
    expect(resolveRunNumber()).toBe(run);
  });

  it.each(['one', '-1', '1.5', ' 1', '1a'])('refuses PLAYWRIGHT_RUN "%s"', (raw) => {
    vi.stubEnv('PLAYWRIGHT_RUN', raw);
    expect(() => resolveRunNumber()).toThrow(
      `PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`
    );
  });
});

describe('runPort / appBaseUrl', () => {
  it('gives each run its own dev server port, 5173 for run 0', () => {
    expect([0, 1, 2, 3].map(runPort)).toEqual([5173, 5174, 5175, 5176]);
  });

  it("is this run's dev server when BASE_URL is unset", () => {
    vi.stubEnv('BASE_URL', undefined);
    vi.stubEnv('PLAYWRIGHT_RUN', undefined);
    expect(appBaseUrl()).toBe('http://localhost:5173');
    vi.stubEnv('PLAYWRIGHT_RUN', '2');
    expect(appBaseUrl()).toBe('http://localhost:5175');
  });

  it('is BASE_URL when that is set, whatever the run', () => {
    vi.stubEnv('BASE_URL', 'http://127.0.0.1:9000');
    vi.stubEnv('PLAYWRIGHT_RUN', '2');
    expect(appBaseUrl()).toBe('http://127.0.0.1:9000');
  });
});

describe('runWebServer', () => {
  it('reuses a server on 5173 for run 0 outside CI, as before', () => {
    expect(runWebServer(0, false)).toEqual({
      command: 'npx vite --mode test --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
    });
  });

  it('never reuses a server in CI', () => {
    expect(runWebServer(0, true).reuseExistingServer).toBe(false);
  });

  it('gives a numbered run its own port and never a server already there', () => {
    expect(runWebServer(2, false)).toEqual({
      command: 'npx vite --mode test --port 5175 --strictPort',
      url: 'http://localhost:5175',
      reuseExistingServer: false,
    });
  });
});

describe('poolSlot', () => {
  it('is the slot itself in run 0, for any slot inside the pool', () => {
    expect([0, 1, 5, 7].map((slot) => poolSlot(slot, 8, 0))).toEqual([0, 1, 5, 7]);
  });

  it("starts each numbered run at its own first pair, so no two runs' workers share one", () => {
    const pairs = [0, 1, 2, 3].flatMap((run) =>
      Array.from({ length: RUN_PAIRS }, (_, slot) => poolSlot(slot, 8, run))
    );
    expect(pairs).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("refuses a numbered run's slot past its own pairs, which is the next run's pair", () => {
    expect(() => poolSlot(2, 8, 1)).toThrow(
      "Worker slot 2 is outside run 1's 2 worker pairs. A numbered run (PLAYWRIGHT_RUN) takes 2 workers or fewer."
    );
  });

  it('refuses a pair past the end of the pool rather than wrapping', () => {
    expect(() => poolSlot(8, 8, 0)).toThrow(
      'Worker slot 8 of run 0 is outside the auth pool of 8 pairs.'
    );
    expect(() => poolSlot(0, 8, 4)).toThrow(
      'Worker slot 0 of run 4 is outside the auth pool of 8 pairs.'
    );
  });

  it.each([-1, 1.5, Number.NaN])('refuses %s as a slot', (slot) => {
    expect(() => poolSlot(slot, 8, 0)).toThrow(`Worker slot ${slot} is not a slot.`);
  });
});

describe('runSlots', () => {
  it('gives one pair per worker from the first pair of the run', () => {
    expect(runSlots(0, 2, 8)).toEqual([0, 1]);
    expect(runSlots(1, 2, 8)).toEqual([2, 3]);
    expect(runSlots(3, 2, 8)).toEqual([6, 7]);
    expect(runSlots(2, 1, 8)).toEqual([4]);
  });

  it('lets run 0 take more workers than a numbered run may, as it always could', () => {
    expect(runSlots(0, 4, 8)).toEqual([0, 1, 2, 3]);
  });

  it('refuses a numbered run with more workers than its pairs', () => {
    expect(() => runSlots(1, 3, 8)).toThrow(
      'Run 1 (PLAYWRIGHT_RUN) has 3 workers but a numbered run owns only 2 worker pairs. ' +
        'Run it with 2 workers or fewer.'
    );
  });

  it('refuses a run whose pairs pass the end of the pool', () => {
    expect(() => runSlots(4, 2, 8)).toThrow(
      'Run 4 with 2 workers needs worker pairs 8 to 9 but the auth pool has only 8 pairs.'
    );
    expect(() => runSlots(0, 9, 8)).toThrow(
      'Run 0 with 9 workers needs worker pairs 0 to 8 but the auth pool has only 8 pairs.'
    );
  });
});

describe('getWorkerPairEmails', () => {
  it("is the worker's own slot's pair in an unnumbered run", () => {
    vi.stubEnv('PLAYWRIGHT_RUN', undefined);
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '8');
    vi.stubEnv('TEST_PARALLEL_INDEX', '1');
    expect(getWorkerPairEmails()).toEqual({
      user1Email: 'testworker1@test.example.com',
      user2Email: 'testworker1-partner@test.example.com',
    });
  });

  it("is the numbered run's own pair, the one the signed-in fixture uses", () => {
    vi.stubEnv('PLAYWRIGHT_RUN', '1');
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '8');
    vi.stubEnv('TEST_PARALLEL_INDEX', '1');
    expect(getWorkerPairEmails()).toEqual({
      user1Email: 'testworker3@test.example.com',
      user2Email: 'testworker3-partner@test.example.com',
    });
  });

  it('is null outside a worker, whatever the run', () => {
    vi.stubEnv('PLAYWRIGHT_RUN', '1');
    vi.stubEnv('TEST_PARALLEL_INDEX', undefined);
    expect(getWorkerPairEmails()).toBeNull();
  });
});
