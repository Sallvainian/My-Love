import { createServer, type Server } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RUN_HELD_ENV,
  answersOn,
  ensureRunHeld,
  holdRunNumber,
  isPlaywrightTestCommand,
  isRunLockFree,
  releaseRunLock,
  runLockPort,
  tryHoldRunLock,
} from '../../support/auth/run-lock';

/** A port another process would hold: a listener this file opens outside the lock module. */
function occupy(port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

describe('run lock', () => {
  // A base of its own for every test, far from the real lock ports (15173 and
  // up), so this file never takes or meets the lock of a live Playwright run.
  let basePort: number;
  let others: Server[];
  const lock = () => ({ basePort });
  const heldByAnother = async (run: number) => others.push(await occupy(basePort + run));
  const nothingAnswers = async () => false;

  beforeEach(() => {
    basePort = 20_000 + Math.floor(Math.random() * 20_000);
    others = [];
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '8');
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await Promise.all([0, 1, 2, 3, 4].map((run) => releaseRunLock(run, lock())));
    await Promise.all(others.map((server) => new Promise((done) => server.close(done))));
  });

  it("puts run N's lock on port 15173+N", () => {
    expect([0, 1, 2, 3].map((run) => runLockPort(run))).toEqual([15173, 15174, 15175, 15176]);
  });

  describe('tryHoldRunLock', () => {
    it('takes a free number, and then no other listener can', async () => {
      expect(await tryHoldRunLock(1, lock())).toBe(true);
      await expect(occupy(basePort + 1)).rejects.toMatchObject({ code: 'EADDRINUSE' });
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
      await heldByAnother(1);
      expect(await tryHoldRunLock(1, lock())).toBe(false);
    });

    it('does nothing for a number this process does not hold', async () => {
      await heldByAnother(1);
      await releaseRunLock(1, lock());
      expect(await isRunLockFree(1, lock())).toBe(false);
    });
  });

  describe('isRunLockFree', () => {
    it('says a free number is free and leaves it free', async () => {
      expect(await isRunLockFree(1, lock())).toBe(true);
      await heldByAnother(1);
    });

    it('says a number another process holds is not free', async () => {
      await heldByAnother(1);
      expect(await isRunLockFree(1, lock())).toBe(false);
    });
  });

  describe('answersOn', () => {
    it('is true for a port something listens on and false for a silent one', async () => {
      await heldByAnother(4);
      expect(await answersOn(basePort + 4)).toBe(true);
      expect(await answersOn(basePort + 3)).toBe(false);
    });
  });

  describe('isPlaywrightTestCommand', () => {
    it.each([
      [['node', '/repo/node_modules/@playwright/test/cli.js', 'test'], true],
      [['node', '/repo/node_modules/.bin/playwright', 'test', '--list'], true],
      [['node', '/repo/node_modules/.bin/playwright', 'run-test-mcp-server'], false],
      [['node', '/repo/node_modules/.bin/playwright', 'show-report'], false],
      [['node', '/repo/node_modules/vitest/vitest.mjs', 'run'], false],
      [['node', '/repo/node_modules/.bin/knip'], false],
      [['node'], false],
    ])('%j is %s', (argv, expected) => {
      expect(isPlaywrightTestCommand(argv)).toBe(expected);
    });
  });

  describe('holdRunNumber in playwright test', () => {
    const options = () => ({ ...lock(), hold: true, portAnswers: nothingAnswers });

    it('gives a run started with no number run 0 when nothing else is going, and holds it', async () => {
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunNumber(env, options())).toBe(0);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '0', [RUN_HELD_ENV]: '0' });
      await expect(occupy(basePort)).rejects.toMatchObject({ code: 'EADDRINUSE' });
    });

    it('gives it the first number no live run holds', async () => {
      await heldByAnother(0);
      await heldByAnother(1);
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '' };
      expect(await holdRunNumber(env, options())).toBe(2);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '2', [RUN_HELD_ENV]: '2' });
      await expect(occupy(basePort + 2)).rejects.toMatchObject({ code: 'EADDRINUSE' });
    });

    it('passes over a number from 1 up whose dev server port already answers, holding nothing there', async () => {
      await heldByAnother(0);
      const asked: number[] = [];
      const portAnswers = async (port: number) => {
        asked.push(port);
        return port === 5174;
      };
      expect(await holdRunNumber({}, { ...lock(), hold: true, portAnswers })).toBe(2);
      expect(asked).toEqual([5174, 5175]);
      expect(await isRunLockFree(1, lock())).toBe(true);
      await heldByAnother(1);
    });

    it('takes run 0 whatever answers on 5173: a run on its own reuses that server', async () => {
      const asked: number[] = [];
      const portAnswers = async (port: number) => {
        asked.push(port);
        return true;
      };
      expect(await holdRunNumber({}, { ...lock(), hold: true, portAnswers })).toBe(0);
      expect(asked).toEqual([]);
    });

    it('stops when no number is free: one for each two pairs of the pool', async () => {
      for (const run of [0, 1, 2, 3]) await heldByAnother(run);
      const env: NodeJS.ProcessEnv = {};
      await expect(holdRunNumber(env, options())).rejects.toThrow(
        'None of the 4 Playwright run numbers is free on this machine'
      );
      expect(env).toEqual({});
      expect(await isRunLockFree(4, lock())).toBe(true);
    });

    it('takes the number PLAYWRIGHT_RUN names, past lower free ones', async () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '3' };
      expect(await holdRunNumber(env, options())).toBe(3);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '3', [RUN_HELD_ENV]: '3' });
      expect(await isRunLockFree(0, lock())).toBe(true);
      await expect(occupy(basePort + 3)).rejects.toMatchObject({ code: 'EADDRINUSE' });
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
      expect(await isRunLockFree(0, lock())).toBe(true);
    });

    it("uses the runner's number in a process that inherited its mark, and takes nothing", async () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '2', [RUN_HELD_ENV]: '2' };
      expect(await holdRunNumber(env, options())).toBe(2);
      await heldByAnother(2);
    });
  });

  describe('holdRunNumber anywhere else', () => {
    const options = () => ({ ...lock(), hold: false, portAnswers: nothingAnswers });

    it('finds the first free number and holds nothing', async () => {
      await heldByAnother(0);
      const env: NodeJS.ProcessEnv = {};
      expect(await holdRunNumber(env, options())).toBe(1);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '1', [RUN_HELD_ENV]: '1' });
      await heldByAnother(1);
    });

    it('still stops on a PLAYWRIGHT_RUN a live run holds', async () => {
      await heldByAnother(1);
      await expect(holdRunNumber({ PLAYWRIGHT_RUN: '1' }, options())).rejects.toThrow(
        'Run 1 (PLAYWRIGHT_RUN) is already going on this machine'
      );
    });
  });

  describe('ensureRunHeld', () => {
    it('takes a number this process only chose', async () => {
      await ensureRunHeld(1, lock());
      await expect(occupy(basePort + 1)).rejects.toMatchObject({ code: 'EADDRINUSE' });
    });

    it('is a no-op for a number this process already holds', async () => {
      await tryHoldRunLock(1, lock());
      await expect(ensureRunHeld(1, lock())).resolves.toBeUndefined();
    });

    it('stops when another run took the number meanwhile', async () => {
      await heldByAnother(1);
      await expect(ensureRunHeld(1, lock())).rejects.toThrow(
        `Run 1 was taken by another Playwright run after this one chose it (lock port ${basePort + 1}). ` +
          'Start this run again and it takes a free number.'
      );
    });
  });
});
