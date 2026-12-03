/**
 * One live Playwright run per run number, and a free number for a run that asks
 * for none.
 *
 * A run's number picks its worker pairs and its dev server port
 * (worker-pool.ts), so two live runs must never hold the same one.
 * playwright.config.ts awaits holdRunNumber() as it loads, before the dev server
 * starts and before global setup touches an account: a run started with
 * PLAYWRIGHT_RUN takes that number or stops, and a run started without it takes
 * the first number no live run holds, so runs started side by side stay apart
 * without anyone choosing numbers.
 *
 * The lock is a listening TCP port, 15173 plus the number. The operating system
 * lets one process hold it, on every checkout of this machine, and frees it
 * when that process ends however it ends, so there is nothing to clear after a
 * killed run and no lock file to go stale.
 *
 * Who holds it, and when:
 *   - `playwright test` holds its number from the moment the config loads, so
 *     two runs started in the same second cannot choose the same one, and gives
 *     it back when global teardown ends or the process does.
 *   - Anything else that loads the config (a unit test that imports it, Knip,
 *     Playwright's MCP server between runs) only looks for a free number and
 *     holds nothing; when such a process does run tests, global setup takes the
 *     number then, or stops if another run took it meanwhile.
 *
 * The config loads again in every worker. The runner marks its environment
 * (PLAYWRIGHT_RUN_HELD) with the number it chose, its workers inherit that, and
 * a process that carries the mark uses that number and takes nothing.
 */
import { connect, createServer, type Server } from 'node:net';
import { RUN_PAIRS, getAuthPoolSize, runPort } from './worker-pool';

/** Set by the runner to the number it chose; inherited by its workers. */
export const RUN_HELD_ENV = 'PLAYWRIGHT_RUN_HELD';

/** Run N's lock port is this plus N. Clear of the dev server ports (5173+N). */
const RUN_LOCK_PORT_BASE = 15173;

export type RunLockOptions = { basePort?: number };

/** The locks this process holds, by port. */
const held = new Map<number, Server>();

export function runLockPort(run: number, { basePort = RUN_LOCK_PORT_BASE }: RunLockOptions = {}) {
  return basePort + run;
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

function close(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

/**
 * Take run `run`'s lock for this process. True when this process now holds it
 * (or already did), false when another process does.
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
  await close(server);
}

/** Whether no other process holds run `run`'s lock right now. Holds nothing. */
export async function isRunLockFree(run: number, options: RunLockOptions = {}): Promise<boolean> {
  const port = runLockPort(run, options);
  if (held.has(port)) return true;
  const server = await listenOn(port);
  if (!server) return false;
  await close(server);
  return true;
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
 * Whether this process is `playwright test`: the command that runs tests and
 * ends, as against anything else that loads the config.
 */
export function isPlaywrightTestCommand(argv: readonly string[] = process.argv): boolean {
  return /playwright/.test(argv[1] ?? '') && argv[2] === 'test';
}

export type HoldRunNumberOptions = RunLockOptions & {
  /** Hold the number now (default: only in `playwright test`); otherwise only find a free one. */
  hold?: boolean;
  /** Whether something already answers on a dev server port. */
  portAnswers?: (port: number) => Promise<boolean>;
};

/**
 * This process's run number. Awaited once, as playwright.config.ts loads.
 *
 * In the runner it chooses the number and writes it into `env` (PLAYWRIGHT_RUN
 * and the PLAYWRIGHT_RUN_HELD mark), so the dev server, the workers and every
 * helper that reads the number agree. In a process that inherited the mark it
 * returns that number.
 *
 * With PLAYWRIGHT_RUN unset it is the first number no live run holds, skipping
 * a number from 1 up whose dev server port already answers: such a run never
 * reuses a server, so Playwright would refuse to start it there.
 *
 * Throws when PLAYWRIGHT_RUN names a number a live run holds, when it is not a
 * whole number, or when no number is free.
 */
export async function holdRunNumber(
  env: NodeJS.ProcessEnv = process.env,
  { hold = isPlaywrightTestCommand(), portAnswers = answersOn, ...lock }: HoldRunNumberOptions = {}
): Promise<number> {
  const marked = env[RUN_HELD_ENV];
  if (marked !== undefined && marked !== '') return Number(marked);

  const take = (candidate: number) =>
    hold ? tryHoldRunLock(candidate, lock) : isRunLockFree(candidate, lock);

  const raw = env.PLAYWRIGHT_RUN;
  let run: number | undefined;
  if (raw !== undefined && raw !== '') {
    if (!/^\d+$/.test(raw)) {
      throw new Error(`PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`);
    }
    run = Number(raw);
    if (!(await take(run))) {
      throw new Error(
        `Run ${run} (PLAYWRIGHT_RUN) is already going on this machine: its lock port ` +
          `${runLockPort(run, lock)} is held. Leave PLAYWRIGHT_RUN unset and the run takes ` +
          'the first free number by itself.'
      );
    }
  } else {
    const numbers = Math.floor(getAuthPoolSize() / RUN_PAIRS);
    for (let candidate = 0; candidate < numbers; candidate++) {
      if (!(await take(candidate))) continue;
      if (candidate > 0 && (await portAnswers(runPort(candidate)))) {
        if (hold) await releaseRunLock(candidate, lock);
        continue;
      }
      run = candidate;
      break;
    }
    if (run === undefined) {
      throw new Error(
        `None of the ${numbers} Playwright run numbers is free on this machine: each is ` +
          'held by a live run, or something already answers on its dev server port ' +
          `(${runPort(1)} to ${runPort(numbers - 1)}). Wait for a run to end.`
      );
    }
  }

  env.PLAYWRIGHT_RUN = String(run);
  env[RUN_HELD_ENV] = String(run);
  return run;
}

/**
 * Hold run `run`'s lock from here on, for global setup: a no-op when this
 * process took it as the config loaded. Throws when another run holds it, which
 * happens only to a process that chose its number without holding it.
 */
export async function ensureRunHeld(run: number, options: RunLockOptions = {}): Promise<void> {
  if (await tryHoldRunLock(run, options)) return;
  throw new Error(
    `Run ${run} was taken by another Playwright run after this one chose it (lock port ` +
      `${runLockPort(run, options)}). Start this run again and it takes a free number.`
  );
}
