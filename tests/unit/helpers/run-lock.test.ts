import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RUN_HELD_ENV,
  holdRunNumber,
  releaseRunLock,
  runLockHolder,
  tryHoldRunLock,
} from '../../support/auth/run-lock';

/** A process id that is live for the whole test and is not this process: the parent's. */
const OTHER_LIVE = process.ppid;

/** The id of a process that has already ended. */
function deadPid(): number {
  const { pid } = spawnSync(process.execPath, ['-e', '']);
  return pid;
}

describe('run lock', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-lock-test-'));
    vi.stubEnv('PLAYWRIGHT_AUTH_POOL_SIZE', '8');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  describe('tryHoldRunLock', () => {
    it('takes a free number and names the holder', () => {
      expect(tryHoldRunLock(1, { dir })).toBe(true);
      expect(runLockHolder(1, { dir })).toBe(process.pid);
      expect(fs.readdirSync(dir)).toEqual(['run-1.lock']);
    });

    it('refuses a number a live process holds, and leaves that lock as it is', () => {
      expect(tryHoldRunLock(1, { dir, pid: OTHER_LIVE })).toBe(true);
      expect(tryHoldRunLock(1, { dir })).toBe(false);
      expect(runLockHolder(1, { dir })).toBe(OTHER_LIVE);
      expect(fs.readdirSync(dir)).toEqual(['run-1.lock']);
    });

    it('holds each number apart', () => {
      expect(tryHoldRunLock(1, { dir, pid: OTHER_LIVE })).toBe(true);
      expect(tryHoldRunLock(2, { dir })).toBe(true);
      expect(runLockHolder(1, { dir })).toBe(OTHER_LIVE);
      expect(runLockHolder(2, { dir })).toBe(process.pid);
    });

    it('takes over a lock whose process is gone', () => {
      fs.writeFileSync(path.join(dir, 'run-1.lock'), String(deadPid()));
      expect(runLockHolder(1, { dir })).toBeNull();
      expect(tryHoldRunLock(1, { dir })).toBe(true);
      expect(runLockHolder(1, { dir })).toBe(process.pid);
    });

    it('takes over a lock file that names no process', () => {
      fs.writeFileSync(path.join(dir, 'run-1.lock'), 'not a pid');
      expect(tryHoldRunLock(1, { dir })).toBe(true);
      expect(runLockHolder(1, { dir })).toBe(process.pid);
    });

    it('is true again for the process that already holds the number', () => {
      expect(tryHoldRunLock(1, { dir })).toBe(true);
      expect(tryHoldRunLock(1, { dir })).toBe(true);
    });
  });

  describe('releaseRunLock', () => {
    it("gives back this process's lock", () => {
      tryHoldRunLock(1, { dir });
      releaseRunLock(1, { dir });
      expect(runLockHolder(1, { dir })).toBeNull();
      expect(fs.readdirSync(dir)).toEqual([]);
    });

    it("leaves another process's lock alone", () => {
      tryHoldRunLock(1, { dir, pid: OTHER_LIVE });
      releaseRunLock(1, { dir });
      expect(runLockHolder(1, { dir })).toBe(OTHER_LIVE);
    });
  });

  describe('holdRunNumber', () => {
    let releases: (() => void)[];
    const onExit = (release: () => void) => releases.push(release);

    beforeEach(() => {
      releases = [];
    });

    it('gives a run started with no number run 0 when nothing else is going', () => {
      const env: NodeJS.ProcessEnv = {};
      expect(holdRunNumber(env, { dir }, onExit)).toBe(0);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '0', [RUN_HELD_ENV]: '0' });
      expect(runLockHolder(0, { dir })).toBe(process.pid);
    });

    it('gives it the first number no live run holds', () => {
      tryHoldRunLock(0, { dir, pid: OTHER_LIVE });
      tryHoldRunLock(1, { dir, pid: OTHER_LIVE });
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '' };
      expect(holdRunNumber(env, { dir }, onExit)).toBe(2);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '2', [RUN_HELD_ENV]: '2' });
      expect(runLockHolder(0, { dir })).toBe(OTHER_LIVE);
      expect(runLockHolder(2, { dir })).toBe(process.pid);
    });

    it('gives it a number whose run was killed', () => {
      fs.writeFileSync(path.join(dir, 'run-0.lock'), String(deadPid()));
      expect(holdRunNumber({}, { dir }, onExit)).toBe(0);
    });

    it('stops it when every number is held: one for each two pairs of the pool', () => {
      for (const run of [0, 1, 2, 3]) tryHoldRunLock(run, { dir, pid: OTHER_LIVE });
      expect(() => holdRunNumber({}, { dir }, onExit)).toThrow(
        'All 4 Playwright run numbers are held by live runs on this machine'
      );
      expect(releases).toEqual([]);
    });

    it('takes the number PLAYWRIGHT_RUN names, past lower free ones', () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '3' };
      expect(holdRunNumber(env, { dir }, onExit)).toBe(3);
      expect(env).toEqual({ PLAYWRIGHT_RUN: '3', [RUN_HELD_ENV]: '3' });
      expect(fs.readdirSync(dir)).toEqual(['run-3.lock']);
    });

    it('stops a run whose PLAYWRIGHT_RUN names a number a live run holds, naming that process', () => {
      tryHoldRunLock(1, { dir, pid: OTHER_LIVE });
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '1' };
      expect(() => holdRunNumber(env, { dir }, onExit)).toThrow(
        `Run 1 (PLAYWRIGHT_RUN) is already going on this machine, in process ${OTHER_LIVE}. ` +
          'Leave PLAYWRIGHT_RUN unset and the run takes the first free number by itself.'
      );
      expect(env).toEqual({ PLAYWRIGHT_RUN: '1' });
      expect(runLockHolder(1, { dir })).toBe(OTHER_LIVE);
    });

    it.each(['one', '-1', '1.5'])('refuses PLAYWRIGHT_RUN "%s" and takes nothing', (raw) => {
      expect(() => holdRunNumber({ PLAYWRIGHT_RUN: raw }, { dir }, onExit)).toThrow(
        `PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`
      );
      expect(fs.readdirSync(dir)).toEqual([]);
    });

    it("uses the runner's number in a process that inherited its mark, and takes nothing", () => {
      const env: NodeJS.ProcessEnv = { PLAYWRIGHT_RUN: '2', [RUN_HELD_ENV]: '2' };
      expect(holdRunNumber(env, { dir }, onExit)).toBe(2);
      expect(fs.readdirSync(dir)).toEqual([]);
      expect(releases).toEqual([]);
    });

    it('gives the number back when the process ends', () => {
      holdRunNumber({}, { dir }, onExit);
      expect(releases).toHaveLength(1);
      releases[0]();
      expect(runLockHolder(0, { dir })).toBeNull();
    });
  });
});
