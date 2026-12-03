/**
 * One live Playwright run per run number, and a free number for a run that asks
 * for none.
 *
 * A run's number picks its worker pairs and its dev server port
 * (worker-pool.ts), so two live runs must never hold the same one.
 * playwright.config.ts awaits holdRunNumber() as it loads, before the dev server
 * starts and before global setup touches an account: a run started with
 * PLAYWRIGHT_RUN takes that number or stops, and a run started without it takes
 * the first free number, so runs started side by side stay apart without anyone
 * choosing numbers.
 *
 * The lock is a listening TCP port, 15173 plus the number. The operating system
 * lets one process hold it, on every checkout of this machine, and frees it
 * when that process ends however it ends, so no lock is left behind by a killed
 * run. A process holds its number for as long as it lives.
 *
 * A number is free when no process holds its lock and nothing answers on its
 * dev server port. The second half matters because no run ever reuses a dev
 * server: a server already on the port is another checkout's, or one a killed
 * run left behind (Playwright stops its server only when it ends normally), and
 * tests run against it would test that code, not this checkout's.
 *
 * Who takes a number depends on what loaded the config (configLoader):
 *   - `playwright test` looks for one from 0 up.
 *   - Playwright's other commands that can run tests and stay alive (the
 *     `test-server` an editor's Playwright extension starts, the MCP test
 *     server) look from the highest number down and never take 0. An idle one
 *     then sits as far as it can from run 0 and from the numbers next to it,
 *     which a run 0 with more than two workers needs for itself.
 *   - Anything else only reads the config (Knip and its editor language server,
 *     a unit test that imports it) and takes nothing: it never runs a test, and
 *     an editor helper would otherwise hold a number for as long as the editor
 *     is open.
 *
 * The config loads again in every worker. The runner marks its environment
 * (PLAYWRIGHT_RUN_HELD) with the number it holds, its workers inherit that, and
 * a process that carries the mark uses that number and takes nothing.
 */
import { connect, createServer, type Server } from 'node:net';
import { RUN_PAIRS, getAuthPoolSize, runPort } from './worker-pool';

/** Set by the runner to the number it holds; inherited by its workers. */
export const RUN_HELD_ENV = 'PLAYWRIGHT_RUN_HELD';

/** Run N's lock port is this plus N. Clear of the dev server ports (5173+N). */
const RUN_LOCK_PORT_BASE = 15173;

export type RunLockOptions = { basePort?: number };

/** The locks this process holds, by port. */
const held = new Map<number, Server>();

export function runLockPort(run: number, { basePort = RUN_LOCK_PORT_BASE }: RunLockOptions = {}) {
  return basePort + run;
}

/** How many run numbers there are: one for every RUN_PAIRS pairs of the pool, and at least one. */
export function runNumberCount(): number {
  return Math.max(1, Math.floor(getAuthPoolSize() / RUN_PAIRS));
}

/** A server listening on `port`, or null when another process already is. */
function listenOn(port: number): Promise<Server | null> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') resolve(null);
      else reject(error);
    });
    server.listen(port, '127.0.0.1', () => {
      // A held lock must not keep the process alive once its work is over.
      server.unref();
      resolve(server);
    });
  });
}

/**
 * Take run `run`'s lock for this process, for as long as it lives. True when
 * this process now holds it (or already did), false when another process does.
 */
export async function tryHoldRunLock(run: number, options: RunLockOptions = {}): Promise<boolean> {
  const port = runLockPort(run, options);
  if (held.has(port)) return true;
  const server = await listenOn(port);
  if (!server) return false;
  held.set(port, server);
  return true;
}

/** Give run `run`'s lock back, if this process holds it. */
export async function releaseRunLock(run: number, options: RunLockOptions = {}): Promise<void> {
  const port = runLockPort(run, options);
  const server = held.get(port);
  if (!server) return;
  held.delete(port);
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

/** Whether something accepts connections on localhost:`port`. */
export function answersOn(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host: 'localhost', port });
    const settle = (answer: boolean) => {
      socket.destroy();
      resolve(answer);
    };
    socket.setTimeout(500, () => settle(false));
    socket.once('connect', () => settle(true));
    socket.once('error', () => settle(false));
  });
}

/**
 * What loaded the config: `playwright test` ('test-run'), another Playwright
 * command ('playwright-tool'), or something that only reads it ('reader').
 */
export type ConfigLoader = 'test-run' | 'playwright-tool' | 'reader';

export function configLoader(argv: readonly string[] = process.argv): ConfigLoader {
  if (!/playwright/.test(argv[1] ?? '')) return 'reader';
  return argv[2] === 'test' ? 'test-run' : 'playwright-tool';
}

export type HoldRunNumberOptions = RunLockOptions & {
  /** What loaded the config (default: read from the command line). */
  loader?: ConfigLoader;
  /** Whether something already answers on a dev server port. */
  portAnswers?: (port: number) => Promise<boolean>;
};

/**
 * This process's run number, held. Awaited once, as playwright.config.ts loads.
 *
 * In the runner it takes the number and writes it into `env` (PLAYWRIGHT_RUN
 * and the PLAYWRIGHT_RUN_HELD mark), so the dev server, the workers and every
 * helper that reads the number agree. In a process that inherited the mark it
 * returns that number.
 *
 * A process that only reads the config gets the number PLAYWRIGHT_RUN names, or
 * 0, and takes and writes nothing.
 *
 * Throws when PLAYWRIGHT_RUN is not a whole number, when it names a number a
 * live run holds, and when `playwright test` finds no number free. Another
 * Playwright command that finds none free gets the highest number without
 * holding it; global setup then refuses to run tests on it (ensureRunsHeld).
 */
export async function holdRunNumber(
  env: NodeJS.ProcessEnv = process.env,
  options: HoldRunNumberOptions = {}
): Promise<number> {
  const marked = env[RUN_HELD_ENV];
  if (marked !== undefined && marked !== '') return Number(marked);

  const { loader = configLoader(), portAnswers = answersOn, ...lock } = options;
  const testCommand = loader === 'test-run';

  const raw = env.PLAYWRIGHT_RUN;
  const named = raw !== undefined && raw !== '';
  if (named && !/^\d+$/.test(raw)) {
    throw new Error(`PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`);
  }
  if (loader === 'reader') return named ? Number(raw) : 0;

  let run: number | undefined;
  if (named) {
    run = Number(raw);
    if (!(await tryHoldRunLock(run, lock))) {
      throw new Error(
        `Run ${run} (PLAYWRIGHT_RUN) is already going on this machine: its lock port ` +
          `${runLockPort(run, lock)} is held. Leave PLAYWRIGHT_RUN unset and the run takes ` +
          'the first free number by itself.'
      );
    }
  } else {
    const numbers = runNumberCount();
    const all = Array.from({ length: numbers }, (_, number) => number);
    // A test run from 0 up; a tool from the top down, and never 0.
    const candidates = testCommand ? all : all.slice(1).reverse();
    for (const candidate of candidates) {
      if (!(await tryHoldRunLock(candidate, lock))) continue;
      if (await portAnswers(runPort(candidate))) {
        await releaseRunLock(candidate, lock);
        continue;
      }
      run = candidate;
      break;
    }
    if (run === undefined) {
      if (testCommand) {
        throw new Error(
          `None of the Playwright run numbers 0 to ${numbers - 1} is free on this ` +
            'machine: each is held by a live run, or something already answers on its dev ' +
            `server port (${runPort(0)} to ${runPort(numbers - 1)}; a killed run can leave ` +
            'its dev server there). Wait for a run to end, or stop what answers on those ports.'
        );
      }
      run = Math.max(1, numbers - 1);
    }
  }

  env.PLAYWRIGHT_RUN = String(run);
  env[RUN_HELD_ENV] = String(run);
  return run;
}

/** Set by the runner to its worker count; inherited by its workers. */
export const RUN_WORKERS_ENV = 'PLAYWRIGHT_RUN_WORKERS';

/** Workers of a run that shares the machine, and of every run in CI. */
export const SHARED_RUN_WORKERS = RUN_PAIRS;

/** Workers of a local run 0 that could also take the next run's pairs. */
export const WIDE_RUN_WORKERS = 2 * RUN_PAIRS;

export type HoldRunWorkersOptions = RunLockOptions & {
  /** What loaded the config (default: read from the command line). */
  loader?: ConfigLoader;
};

/**
 * How many workers this run has. Awaited once, as playwright.config.ts loads,
 * after holdRunNumber().
 *
 * In CI it is SHARED_RUN_WORKERS, where a runner has 4 cores for the browsers,
 * the local stack and Vite. Locally PLAYWRIGHT_WORKERS decides when it is set;
 * otherwise any run but 0 has SHARED_RUN_WORKERS, and run 0 is as wide as the
 * numbers it can hold:
 * WIDE_RUN_WORKERS when the next run's number is free, which it takes so that
 * no later run is handed pairs this one's workers are signed in as, and
 * SHARED_RUN_WORKERS when a live run holds it. (The full suite took 13.2
 * minutes with 2 workers and 6.4 with 4 on a 10-core, 16 GB Mac, 2026-12-03.)
 *
 * The runner writes the count into `env` (PLAYWRIGHT_RUN_WORKERS) and a process
 * that inherited it returns it. A process that only reads the config takes
 * nothing.
 */
export async function holdRunWorkers(
  run: number,
  env: NodeJS.ProcessEnv = process.env,
  { loader = configLoader(), ...lock }: HoldRunWorkersOptions = {}
): Promise<number> {
  const marked = env[RUN_WORKERS_ENV];
  if (marked !== undefined && marked !== '') return Number(marked);

  let workers = SHARED_RUN_WORKERS;
  const asked = Number(env.PLAYWRIGHT_WORKERS);
  if (env.CI) {
    // CI's count is fixed, whatever PLAYWRIGHT_WORKERS says.
  } else if (asked) {
    workers = asked;
  } else if (run === 0 && loader !== 'reader') {
    const extra = Array.from(
      { length: WIDE_RUN_WORKERS / RUN_PAIRS - 1 },
      (_, index) => index + 1
    ).filter((number) => number < runNumberCount());
    const took: number[] = [];
    for (const number of extra) {
      if (!(await tryHoldRunLock(number, lock))) break;
      took.push(number);
    }
    if (took.length === extra.length && extra.length > 0) {
      workers = WIDE_RUN_WORKERS;
    } else {
      for (const number of took) await releaseRunLock(number, lock);
    }
  }

  if (loader !== 'reader') env[RUN_WORKERS_ENV] = String(workers);
  return workers;
}

/**
 * Hold every run number in `runs` from here on, for global setup: the run's
 * own, which this process usually took as the config loaded, and, for a run 0
 * with more than RUN_PAIRS workers, the numbers whose pairs it reaches into.
 * Throws when a live run holds one of them.
 */
export async function ensureRunsHeld(
  runs: readonly number[],
  options: RunLockOptions = {}
): Promise<void> {
  for (const run of runs) {
    if (await tryHoldRunLock(run, options)) continue;
    throw new Error(
      `This run needs the worker pairs of run ${run}, and a live Playwright run holds that ` +
        `number (lock port ${runLockPort(run, options)}). Run it with ${RUN_PAIRS} workers or ` +
        'fewer, or wait for that run to end.'
    );
  }
}
