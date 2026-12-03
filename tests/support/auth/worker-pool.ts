/**
 * Worker Pool Identity
 *
 * Single source for the "which test users does this parallel worker own?"
 * mapping. The pool-size logic below previously existed as two byte-identical
 * copies — tests/support/fixtures/auth.ts and tests/support/auth/global-setup.ts —
 * and the seeding factory needed the same answer. Three copies that must agree
 * is three chances to disagree silently, so it lives here once.
 *
 * ## Which index this keys on, and why it matters
 *
 * Playwright exposes two per-worker numbers, and they are not interchangeable:
 *
 *   workerIndex   (env TEST_WORKER_INDEX)   — unique per worker *process*.
 *                                             A restarted worker gets a NEW one.
 *   parallelIndex (env TEST_PARALLEL_INDEX) — the slot, 0..workers-1.
 *                                             A restarted worker KEEPS its old one.
 *
 * Everything keys on parallelIndex: the browser's signed-in identity
 * (fixtures/auth.ts, from `workerInfo.parallelIndex`) and every seeding helper
 * (through getWorkerPairEmails(), from TEST_PARALLEL_INDEX). The two read the
 * same number in the same process, so a retried test signs in and seeds as the
 * same pair. Never mix the two indexes: a helper that followed workerIndex
 * while auth followed parallelIndex would seed another worker's pair on
 * exactly the runs that are already failing.
 *
 * workerIndex used to be the key, folded into the pool with a modulo. It grows
 * without bound, and not only on retries: Playwright starts a fresh worker
 * whenever the next file needs different worker-scoped options, and `trace`
 * and `video` are worker-scoped, so every `test.use({ trace: 'off' })` file
 * restarts one. A single run reached workerIndex 20 with no failure at all,
 * and once an index passes the pool size the modulo lands a new worker on a
 * pair a live worker is still using — two tests writing one couple's rows.
 * parallelIndex cannot do that: no two live workers ever hold the same slot.
 *
 * ## The pool must cover every slot
 *
 * Slots run 0..workers-1, so the pool needs at least `workers` pairs. Global
 * setup refuses to start a run whose worker count exceeds the pool, and
 * poolSlot() throws rather than wrapping an out-of-range slot, so a
 * misconfigured run fails loudly instead of quietly sharing accounts.
 *
 * ## Several runs at once on the one local stack
 *
 * Two Playwright runs going at the same time must not share pairs or a dev
 * server. Every run holds a number (run-lock.ts: the one PLAYWRIGHT_RUN names,
 * or the first one no live run holds), and the number picks both:
 *
 *   run 0:            pairs from 0, dev server on 5173 — the first run going
 *   run 1:            pairs 2-3,    dev server on 5174
 *   run 2:            pairs 4-5,    dev server on 5175
 *   run 3:            pairs 6-7,    dev server on 5176
 *
 * A worker's pair is `run * RUN_PAIRS + parallelIndex`. A run numbered 1 or
 * more has at most RUN_PAIRS workers, so it never reaches the next run's pairs;
 * run 0 may use more workers, as it always could, and then reaches into the next
 * runs' pairs, so global setup holds those runs' numbers too and stops if one is
 * going (runsCovering(), ensureRunsHeld in run-lock.ts). Global
 * setup provisions, and the row audit counts, only the run's own pairs
 * (runSlots()), because touching another run's accounts while it is mid-test is
 * the collision this exists to prevent. The two legacy accounts, which no spec
 * signs in as, are run 0's: a run numbered 1 or more never touches them.
 *
 * Every checkout running at the same time must have this numbering: a checkout
 * from before it provisions and audits the whole pool and holds no number, so a
 * run here cannot see it.
 */
import { cpus } from 'node:os';

export const MIN_AUTH_POOL_SIZE = 8;

/** Pairs a run numbered 1 or more owns, and so the most workers it may have. */
export const RUN_PAIRS = 2;

/** The dev server port of run 0; run N listens on this plus N. */
const RUN_ZERO_PORT = 5173;

/**
 * This run's number, from PLAYWRIGHT_RUN; 0 when unset or empty. Inside a
 * Playwright run it is always set: the runner writes the number it holds there
 * before any worker starts (holdRunNumber in run-lock.ts).
 *
 * Throws on anything but a whole number of 0 or more. Do not fall back to 0: a
 * mistyped number would quietly put the run on run 0's pairs and dev server.
 */
export function resolveRunNumber(): number {
  const raw = process.env.PLAYWRIGHT_RUN;
  if (raw === undefined || raw === '') return 0;
  if (!/^\d+$/.test(raw)) {
    throw new Error(`PLAYWRIGHT_RUN must be a whole number of 0 or more, got "${raw}".`);
  }
  return Number(raw);
}

/** The port run `run`'s dev server listens on. */
export function runPort(run: number): number {
  return RUN_ZERO_PORT + run;
}

/**
 * The dev server Playwright starts for run `run`, as `webServer` in
 * playwright.config.ts takes it.
 *
 * --strictPort: without it Vite moves to the next free port when its own is
 * taken, which is another run's. No run reuses a server: one already on the
 * port is another checkout's, or one a killed run left behind, and the tests
 * would run against that code. A run given no number never lands on such a
 * port (holdRunNumber in run-lock.ts passes over it); for a run forced onto
 * one, Playwright refuses to start.
 */
export function runWebServer(run: number): {
  command: string;
  url: string;
  reuseExistingServer: boolean;
} {
  const port = runPort(run);
  return {
    command: `npx vite --mode test --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  };
}

/** The run numbers whose pairs `slots` covers: its own, and more only for a run 0 with many workers. */
export function runsCovering(slots: readonly number[]): number[] {
  return [...new Set(slots.map((slot) => Math.floor(slot / RUN_PAIRS)))].sort((a, b) => a - b);
}

/**
 * The app's origin for this run: BASE_URL when set, else this run's dev server.
 * Signed-in storage state is saved under this origin, so everything that opens
 * the app or builds a storage state reads it from here.
 */
export function appBaseUrl(run: number = resolveRunNumber()): string {
  return process.env.BASE_URL || `http://localhost:${runPort(run)}`;
}

/**
 * The pool pairs a run with `workers` workers owns: one per worker, starting at
 * the run's first pair. Throws when a run numbered 1 or more asks for more workers than
 * RUN_PAIRS, or when the pairs would pass the end of the pool.
 */
export function runSlots(run: number, workers: number, poolSize: number): number[] {
  if (run > 0 && workers > RUN_PAIRS) {
    throw new Error(
      `Run ${run} has ${workers} workers but a run numbered 1 or more owns only ` +
        `${RUN_PAIRS} worker pairs. Run it with ${RUN_PAIRS} workers or fewer, or start it when ` +
        'no other run is going, so it is run 0.'
    );
  }
  const first = run * RUN_PAIRS;
  if (first + workers > poolSize) {
    throw new Error(
      `Run ${run} with ${workers} workers needs worker pairs ${first} to ${first + workers - 1} ` +
        `but the auth pool has only ${poolSize} pairs. Run with fewer workers or raise ` +
        'PLAYWRIGHT_AUTH_POOL_SIZE.'
    );
  }
  return Array.from({ length: workers }, (_, index) => first + index);
}

/**
 * Number of worker user pairs in the pool: the upper bound on a worker's pair.
 * A run provisions only its own pairs (runSlots()), not the whole pool.
 */
export function getAuthPoolSize(): number {
  const cpuCount = cpus().length;
  const defaultAuthPoolSize = Number.isFinite(cpuCount)
    ? Math.max(MIN_AUTH_POOL_SIZE, cpuCount)
    : MIN_AUTH_POOL_SIZE;

  const raw = process.env.PLAYWRIGHT_AUTH_POOL_SIZE;
  if (!raw) return defaultAuthPoolSize;

  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 1) return defaultAuthPoolSize;

  return parsed;
}

/**
 * The pool pair a parallel slot owns in run `run`: the run's first pair plus the
 * slot. Throws when the pair is outside the pool rather than wrapping, because
 * wrapping is what put two live workers on one pair, and when a run numbered 1 or more's
 * slot is past its own RUN_PAIRS, because that pair is the next run's.
 */
export function poolSlot(parallelIndex: number, poolSize: number, run: number): number {
  if (!Number.isInteger(parallelIndex) || parallelIndex < 0) {
    throw new Error(`Worker slot ${parallelIndex} is not a slot.`);
  }
  if (run > 0 && parallelIndex >= RUN_PAIRS) {
    throw new Error(
      `Worker slot ${parallelIndex} is outside run ${run}'s ${RUN_PAIRS} worker pairs. ` +
        `A run numbered 1 or more takes ${RUN_PAIRS} workers or fewer.`
    );
  }
  const pair = run * RUN_PAIRS + parallelIndex;
  if (pair >= poolSize) {
    throw new Error(
      `Worker slot ${parallelIndex} of run ${run} is outside the auth pool of ${poolSize} pairs. ` +
        'Run with fewer workers or raise PLAYWRIGHT_AUTH_POOL_SIZE.'
    );
  }
  return pair;
}

export function getWorkerEmail(slot: number): string {
  return `testworker${slot}@test.example.com`;
}

export function getWorkerPartnerEmail(slot: number): string {
  return `testworker${slot}-partner@test.example.com`;
}

/**
 * This process's parallel slot, or null when there isn't one.
 *
 * Playwright sets TEST_PARALLEL_INDEX only inside worker processes
 * (playwright/lib/worker/workerProcessEntry.js). It is absent in globalSetup, in
 * reporters, and in any ad-hoc script that imports these helpers.
 *
 * Returns null in that case — NOT 0. Do not "simplify" this to `?? 0`:
 * slot 0 is a real worker's identity, so defaulting to it would make
 * global-setup or a hand-run script operate on slot 0's accounts while
 * that worker is mid-test. Callers must handle null as "no worker identity" and
 * fall back to whatever their non-worker-scoped behaviour was.
 */
export function resolveParallelIndexFromEnv(): number | null {
  const raw = process.env.TEST_PARALLEL_INDEX;
  if (raw === undefined || raw === '') return null;

  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 0) return null;

  return parsed;
}

/**
 * The email pair this worker owns, or null when not running inside a worker.
 *
 * Null means "no worker identity" — see resolveParallelIndexFromEnv(). Callers
 * must not substitute a default pair.
 */
export function getWorkerPairEmails(): { user1Email: string; user2Email: string } | null {
  const parallelIndex = resolveParallelIndexFromEnv();
  if (parallelIndex === null) return null;

  const index = poolSlot(parallelIndex, getAuthPoolSize(), resolveRunNumber());
  return {
    user1Email: getWorkerEmail(index),
    user2Email: getWorkerPartnerEmail(index),
  };
}
