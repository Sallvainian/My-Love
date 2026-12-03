import { createServer, type Server } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RUN_HELD_ENV,
  RUN_WORKERS_ENV,
  answersOn,
  ensureRunsHeld,
  configLoader,
  holdRunNumber,
  holdRunWorkers,
  releaseRunLock,
  runLockPort,
  runNumberCount,
  tryHoldRunLock,
} from '../../support/auth/run-lock';

/** A listener on `port` that this file opens outside the lock module, as another process would. */
function occupy(port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

const closeAll = (servers: Server[]) =>
  Promise.all(servers.map((server) => new Promise((done) => server.close(done))));

/** How many lock ports one test may touch: numbers 0 to 4. */
const NUMBERS = 5;

/**
 * A base whose NUMBERS ports are all free right now, far from the real lock
 * ports (15173 and up), so this file never takes or meets the lock of a live
 * Playwright run, nor a port something else on the machine listens on.
 */
async function freeBasePort(): Promise<number> {
  for (;;) {
    const base = 20_000 + Math.floor(Math.random() * 20_000);
    const taken: Server[] = [];
    try {
      for (let offset = 0; offset < NUMBERS; offset++) taken.push(await occupy(base + offset));
      return base;
    } catch {
      // Something listens in this stretch: try another.
    } finally {
      await closeAll(taken);
    }
  }
}

describe('run lock', () => {
  let basePort: number;
  let others: Server[];
  const lock = () => ({ basePort });
  const heldByAnother = async (run: number) => others.push(await occupy(basePort + run));
  /** Passes only while another process could take the number, and takes it as one would. */
  const expectNotHeldHere = (run: number) => heldByAnother(run);
  const expectHeldHere = (run: number) =>
    expect(occupy(basePort + run)).rejects.toMatchObject({ code: 'EADDRINUSE' });
  const nothingAnswers = async () => false;

  beforeEach(async () => {
    basePort = await freeBasePort();
    others = [];
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '8');
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    for (let run = 0; run < NUMBERS; run++) await releaseRunLock(run, lock());
    await closeAll(others);
  });

  it("puts run N's lock on port 15173+N", () => {
    expect([0, 1, 2, 3].map((run) => runLockPort(run))).toEqual([15173, 15174, 15175, 15176]);
  });

  it.each([
    ['8', 4],
    ['10', 5],
    ['3', 1],
    ['1', 1],
  ])('has one number for every two pairs of a pool of %s, and at least one', (pool, numbers) => {
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', pool);
    expect(runNumberCount()).toBe(numbers);
  });

  describe('tryHoldRunLock', () => {
    it('takes a free number, and then no other process can', async () => {
      expect(await tryHoldRunLock(1, lock())).toBe(true);
      await expectHeldHere(1);
    });

    it('refuses a number another process holds', async () => {
      await heldByAnother(1);
      expect(await tryHoldRunLock(1, lock())).toBe(false);
    });

    it('holds each number apart', async () => {
      await heldByAnother(1);
      expect(await tryHoldRunLock(2, lock())).toBe(true);
      expect(await tryHoldRunLock(1, lock())).toBe(false);
    });

    it('is true again for the process that already holds the number', async () => {
      expect(await tryHoldRunLock(1, lock())).toBe(true);
      expect(await tryHoldRunLock(1, lock())).toBe(true);
    });
  });

  describe('releaseRunLock', () => {
    it('gives the number back, so another process can take it', async () => {
      await tryHoldRunLock(1, lock());
      await releaseRunLock(1, lock());
      await expectNotHeldHere(1);
    });

    it("leaves another process's hold alone", async () => {
      await heldByAnother(1);
      await releaseRunLock(1, lock());
      expect(await tryHoldRunLock(1, lock())).toBe(false);
    });
  });

  describe('answersOn', () => {
    it('is true for a port something listens on and false for a silent one', async () => {
      await heldByAnother(4);
      expect(await answersOn(basePort + 4)).toBe(true);
      expect(await answersOn(basePort + 3)).toBe(false);
    });
  });

  describe('configLoader', () => {
    it.each([
      [['node', '/repo/node_modules/@playwright/test/cli.js', 'test'], 'test-run'],
      [['node', '/repo/node_modules/.bin/playwright', 'test', '--list'], 'test-run'],
      [['node', '/repo/node_modules/.bin/playwright', 'run-test-mcp-server'], 'playwright-tool'],
      [['node', 'node_modules/@playwright/test/cli.js', 'test-server', '-c', 'playwright.config.ts'], 'playwright-tool'],
      [['node', '/repo/node_modules/.bin/playwright', 'show-report'], 'playwright-tool'],
      [['node', '/repo/node_modules/vitest/vitest.mjs', 'run'], 'reader'],
      [['node', '/repo/node_modules/vitest/vitest.mjs', 'test'], 'reader'],
      [['node', '/repo/node_modules/.bin/knip'], 'reader'],
      [['node', '/ext/node_modules/@knip/language-server/index.js', '--node-ipc'], 'reader'],
      [['node'], 'reader'],
    ])('%j is a %s', (argv, expected) => {
      expect(configLoader(argv)).toBe(expected);
    });
  });

  describe('holdRunNumber in playwright test', () => {
    const options = () => ({ ...lock(), loader: 'test-run' as const, portAnswers: nothingAnswers });

    it('gives a run started with no number run 0 when nothing else is going, and holds it', async () => {
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunNumber(env, options())).toBe(0);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '0', [RUN_HELD_ENV]: '0' });
      await expectHeldHere(0);
    });

    it('gives it the first number no live run holds', async () => {
      await heldByAnother(0);
      await heldByAnother(1);
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '' };
      expect(await holdRunNumber(env, options())).toBe(2);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '2', [RUN_HELD_ENV]: '2' });
      await expectHeldHere(2);
    });

    it('passes over every number whose dev server port already answers, run 0 included, holding nothing there', async () => {
      const asked: number[] = [];
      const portAnswers = async (port: number) => {
        asked.push(port);
        return port === 5173 || port === 5174;
      };
      expect(await holdRunNumber({}, { ...lock(), loader: 'test-run' as const, portAnswers })).toBe(2);
      expect(asked).toEqual([5173, 5174, 5175]);
      await expectNotHeldHere(0);
      await expectNotHeldHere(1);
      await expectHeldHere(2);
    });

    it('stops when no number is free: held, or its dev server port answering', async () => {
      for (const run of [0, 1, 2]) await heldByAnother(run);
      const env: NodeJS.ProcessEnv = {};
      const portAnswers = async (port: number) => port === 5176;
      await expect(
        holdRunNumber(env, { ...lock(), loader: 'test-run' as const, portAnswers })
      ).rejects.toThrow(
        'None of the Playwright run numbers 0 to 3 is free on this machine: each is held by a ' +
          'live run, or something already answers on its dev server port (5173 to 5176; a killed ' +
          'run can leave its dev server there).'
      );
      expect(env).toEqual({});
      await expectNotHeldHere(3);
    });

    it('takes the number PLAYWRIGHT_RUN names, past lower free ones', async () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '3' };
      expect(await holdRunNumber(env, options())).toBe(3);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '3', [RUN_HELD_ENV]: '3' });
      await expectNotHeldHere(0);
      await expectHeldHere(3);
    });

    it('stops a run whose PLAYWRIGHT_RUN names a number a live run holds', async () => {
      await heldByAnother(1);
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '1' };
      await expect(holdRunNumber(env, options())).rejects.toThrow(
        `Run 1 (PLAYWRIGHT_RUN) is already going on this machine: its lock port ${basePort + 1} ` +
          'is held. Leave PLAYWRIGHT_RUN unset and the run takes the first free number by itself.'
      );
      expect(env).toEqual({ PLAYWRIGHT_RUN: '1' });
    });

    it.each(['one', '-1', '1.5'])('refuses PLAYWRIGHT_RUN "%s" and takes nothing', async (raw) => {
      await expect(holdRunNumber({ PLAYWRIGHT_RUN: raw }, options())).rejects.toThrow(
        `PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`
      );
      await expectNotHeldHere(0);
    });

    it("uses the runner's number in a process that inherited its mark, and takes nothing", async () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '2', [RUN_HELD_ENV]: '2' };
      expect(await holdRunNumber(env, options())).toBe(2);
      await expectNotHeldHere(2);
    });
  });

  describe("holdRunNumber in Playwright's other commands", () => {
    const options = () => ({
      ...lock(),
      loader: 'playwright-tool' as const,
      portAnswers: nothingAnswers,
    });

    it('takes the highest number and holds it, leaving run 0 and the numbers next to it', async () => {
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunNumber(env, options())).toBe(3);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '3', [RUN_HELD_ENV]: '3' });
      await expectHeldHere(3);
      for (const run of [0, 1, 2]) await expectNotHeldHere(run);
    });

    it('takes the next one down when the highest is held', async () => {
      await heldByAnother(3);
      expect(await holdRunNumber({}, options())).toBe(2);
      await expectHeldHere(2);
      await expectNotHeldHere(1);
    });

    it('never takes run 0: with every other number held it gets the highest without holding it, and does not stop', async () => {
      for (const run of [1, 2, 3]) await heldByAnother(run);
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunNumber(env, options())).toBe(3);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '3', [RUN_HELD_ENV]: '3' });
      await expectNotHeldHere(0);
    });

    it('still stops on a PLAYWRIGHT_RUN a live run holds', async () => {
      await heldByAnother(1);
      await expect(holdRunNumber({ PLAYWRIGHT_RUN: '1' }, options())).rejects.toThrow(
        'Run 1 (PLAYWRIGHT_RUN) is already going on this machine'
      );
    });
  });

  describe('holdRunNumber in a process that only reads the config', () => {
    const asked: number[] = [];
    const options = () => ({
      ...lock(),
      loader: 'reader' as const,
      portAnswers: async (port: number) => {
        asked.push(port);
        return false;
      },
    });

    beforeEach(() => {
      asked.length = 0;
    });

    it('gets run 0 and takes, asks and writes nothing', async () => {
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunNumber(env, options())).toBe(0);
      expect(env).toEqual({});
      expect(asked).toEqual([]);
      for (const run of [0, 1, 2, 3]) await expectNotHeldHere(run);
    });

    it('gets the number PLAYWRIGHT_RUN names, even one a live run holds, and takes nothing', async () => {
      await heldByAnother(2);
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '2' };
      expect(await holdRunNumber(env, options())).toBe(2);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '2' });
    });

    it('still refuses a PLAYWRIGHT_RUN that is not a whole number', async () => {
      await expect(holdRunNumber({ PLAYWRIGHT_RUN: 'one' }, options())).rejects.toThrow(
        'PLAYWRIGHT_RUN must be a whole number of 0 or more, got "one".'
      );
    });
  });

  describe('holdRunWorkers', () => {
    const options = () => ({ ...lock(), loader: 'test-run' as const });

    it('makes a local run 0 four workers wide and takes the next number with it', async () => {
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunWorkers(0, env, options())).toBe(4);
      expect(env).toEqual({ [RUN_WORKERS_ENV]: '4' });
      await expectHeldHere(1);
      await expectNotHeldHere(2);
    });

    it('keeps a local run 0 at two workers when a live run holds the next number', async () => {
      await heldByAnother(1);
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunWorkers(0, env, options())).toBe(2);
      expect(env).toEqual({ [RUN_WORKERS_ENV]: '2' });
    });

    it.each([1, 2, 3])('gives run %i two workers and takes nothing', async (run) => {
      expect(await holdRunWorkers(run, {}, options())).toBe(2);
      for (const number of [0, 1, 2, 3]) await expectNotHeldHere(number);
    });

    it('is two in CI, whatever PLAYWRIGHT_WORKERS says, and takes nothing', async () => {
      const env: NodeJS.ProcessEnv = { CI: 'true', PLAYWRIGHT_WORKERS: '6' };
      expect(await holdRunWorkers(0, env, options())).toBe(2);
      await expectNotHeldHere(1);
    });

    it('is what PLAYWRIGHT_WORKERS says locally, and leaves the numbers to global setup', async () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_WORKERS: '3' };
      expect(await holdRunWorkers(0, env, options())).toBe(3);
      expect(env).toEqual({ PLAYWRIGHT_WORKERS: '3', [RUN_WORKERS_ENV]: '3' });
      await expectNotHeldHere(1);
    });

    it('falls back to two for a PLAYWRIGHT_WORKERS that is not a number', async () => {
      await heldByAnother(1);
      expect(await holdRunWorkers(0, { PLAYWRIGHT_WORKERS: 'many' }, options())).toBe(2);
    });

    it('stays at two when the pool has one run number only', async () => {
      vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '2');
      expect(await holdRunWorkers(0, {}, options())).toBe(2);
      await expectNotHeldHere(1);
    });

    it("uses the runner's count in a process that inherited it, and takes nothing", async () => {
      const env: NodeJS.ProcessEnv = { [RUN_WORKERS_ENV]: '4' };
      expect(await holdRunWorkers(0, env, options())).toBe(4);
      await expectNotHeldHere(1);
    });

    it('is two, taking and writing nothing, in a process that only reads the config', async () => {
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunWorkers(0, env, { ...lock(), loader: 'reader' })).toBe(2);
      expect(env).toEqual({});
      await expectNotHeldHere(1);
    });
  });

  describe('ensureRunsHeld', () => {
    it('takes every number it is given that this process does not hold yet', async () => {
      await tryHoldRunLock(0, lock());
      await ensureRunsHeld([0, 1], lock());
      await expectHeldHere(0);
      await expectHeldHere(1);
    });

    it('stops when a live run holds one of them, naming it', async () => {
      await tryHoldRunLock(0, lock());
      await heldByAnother(1);
      await expect(ensureRunsHeld([0, 1], lock())).rejects.toThrow(
        'This run needs the worker pairs of run 1, and a live Playwright run holds that number ' +
          `(lock port ${basePort + 1}). Run it with 2 workers or fewer, or wait for that run to end.`
      );
    });
  });
});
