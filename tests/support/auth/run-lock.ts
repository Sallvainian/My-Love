/**
 * One live Playwright run per run number, and a free number for a run that asks
 * for none.
 *
 * A run's number picks its worker pairs and its dev server port
 * (worker-pool.ts), so two live runs must never hold the same one.
 * playwright.config.ts calls holdRunNumber() as it loads, before the dev server
 * starts and before global setup touches an account: a run started with
 * PLAYWRIGHT_RUN takes that number or stops, and a run started without it takes
 * the first number no live run holds, so runs started side by side stay apart
 * without anyone choosing numbers.
 *
 * The lock is a file holding the runner's process id, in one folder every
 * checkout on the machine shares. A lock whose process is gone is taken over,
 * so a killed run leaves nothing to clear. It is a file, not a listening port,
 * because the config loads synchronously and a port cannot be taken that way.
 *
 * The config loads again in every worker. The runner marks its environment
 * (PLAYWRIGHT_RUN_HELD), its workers inherit that, and a process that carries
 * the mark uses the runner's number and takes nothing.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RUN_PAIRS, getAuthPoolSize } from './worker-pool';

/** Set by the runner once it holds its number; inherited by its workers. */
export const RUN_HELD_ENV = 'PLAYWRIGHT_RUN_HELD';

/**
 * The folder the lock files live in: fixed, so every checkout and every session
 * of this machine sees the same one. Not os.tmpdir() on macOS and Linux, which a
 * sandboxed session can point somewhere of its own.
 */
export const RUN_LOCK_DIR =
  process.platform === 'win32'
    ? path.join(os.tmpdir(), 'my-love-playwright-runs')
    : '/tmp/my-love-playwright-runs';

export type RunLockOptions = { dir?: string; pid?: number };

function lockFile(run: number, dir: string): string {
  return path.join(dir, `run-${run}.lock`);
}

/** The process id a lock file names, or null when there is no readable one. */
function holderOf(file: string): number | null {
  try {
    const pid = Number.parseInt(fs.readFileSync(file, 'utf8'), 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process exists and belongs to someone else.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** The process that holds run `run`'s lock, or null when no live one does. */
export function runLockHolder(run: number, { dir = RUN_LOCK_DIR }: RunLockOptions = {}): number | null {
  const holder = holderOf(lockFile(run, dir));
  return holder !== null && isAlive(holder) ? holder : null;
}

/**
 * Take run `run`'s lock for process `pid`. True when this process now holds it,
 * false when a live process already does.
 */
export function tryHoldRunLock(
  run: number,
  { dir = RUN_LOCK_DIR, pid = process.pid }: RunLockOptions = {}
): boolean {
  fs.mkdirSync(dir, { recursive: true });
  const file = lockFile(run, dir);
  // The lock is written whole to a file of its own and linked into place: a
  // link fails when the name exists, so the lock is never seen half written.
  const own = `${file}.${pid}.${Date.now()}.tmp`;
  fs.writeFileSync(own, String(pid));
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        fs.linkSync(own, file);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        const holder = holderOf(file);
        if (holder === pid) return true;
        if (holder !== null && isAlive(holder)) return false;
        // Left by a process that is gone. Remove it only if it still names that
        // process: another run may have taken it over since it was read.
        if (holderOf(file) === holder) fs.rmSync(file, { force: true });
        continue;
      }
      // Two runs can both find a dead lock and both replace it. Whoever's id is
      // in the file a moment later holds it; the other one lost.
      sleepSync(25);
      return holderOf(file) === pid;
    }
    return false;
  } finally {
    fs.rmSync(own, { force: true });
  }
}

/** Give run `run`'s lock back, if process `pid` holds it. */
export function releaseRunLock(
  run: number,
  { dir = RUN_LOCK_DIR, pid = process.pid }: RunLockOptions = {}
): void {
  const file = lockFile(run, dir);
  if (holderOf(file) === pid) fs.rmSync(file, { force: true });
}

/**
 * This process's run number, held. Called once, as playwright.config.ts loads.
 *
 * In the runner it takes the lock and writes the number into `env`
 * (PLAYWRIGHT_RUN and the PLAYWRIGHT_RUN_HELD mark), so the dev server, the
 * workers and every helper that reads the number agree; the lock goes back when
 * the process ends (`onExit`). In a process that inherited the mark it returns
 * the runner's number.
 *
 * Throws when PLAYWRIGHT_RUN names a number a live run holds, when it is not a
 * whole number, or when every number is held.
 */
export function holdRunNumber(
  env: NodeJS.ProcessEnv = process.env,
  options: RunLockOptions = {},
  onExit: (release: () => void) => void = (release) => process.once('exit', release)
): number {
  const held = env[RUN_HELD_ENV];
  if (held !== undefined && held !== '') return Number(held);

  const raw = env.PLAYWRIGHT_RUN;
  let run: number;
  if (raw !== undefined && raw !== '') {
    if (!/^\d+$/.test(raw)) {
      throw new Error(`PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`);
    }
    run = Number(raw);
    if (!tryHoldRunLock(run, options)) {
      throw new Error(
        `Run ${run} (PLAYWRIGHT_RUN) is already going on this machine, in process ` +
          `${runLockHolder(run, options) ?? 'unknown'}. Leave PLAYWRIGHT_RUN unset and the run ` +
          'takes the first free number by itself.'
      );
    }
  } else {
    const numbers = Math.floor(getAuthPoolSize() / RUN_PAIRS);
    const free = Array.from({ length: numbers }, (_, n) => n).find((n) =>
      tryHoldRunLock(n, options)
    );
    if (free === undefined) {
      throw new Error(
        `All ${numbers} Playwright run numbers are held by live runs on this machine ` +
          `(${RUN_LOCK_DIR}). Wait for one to end.`
      );
    }
    run = free;
  }

  env.PLAYWRIGHT_RUN = String(run);
  env[RUN_HELD_ENV] = String(run);
  onExit(() => releaseRunLock(run, options));
  return run;
}
