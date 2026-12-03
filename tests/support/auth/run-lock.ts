/**
 * One live run per run number.
 *
 * A numbered Playwright run (PLAYWRIGHT_RUN, worker-pool.ts) owns its pairs and
 * its dev server port. Playwright refuses to start it while that port answers,
 * but two runs started in the same second both find the port silent: one Vite
 * then fails on --strictPort while the other's starts answering, and Playwright
 * takes whichever happens first, so the second run can carry on against the
 * first run's server and accounts. Global setup therefore holds a lock for the
 * number before it touches an account.
 *
 * The lock is a listening TCP port: the operating system lets one process hold
 * it, on every checkout of this machine, and frees it when that process ends
 * however it ends, so there is no stale lock to clear.
 */
import { createServer, type Server } from 'node:net';

/** Run N's lock port is this plus N. Clear of the dev server ports (5173+N). */
const RUN_LOCK_PORT_BASE = 15173;

export function runLockPort(run: number): number {
  return RUN_LOCK_PORT_BASE + run;
}

/**
 * Hold run `run`'s lock until this process ends, or until the returned release
 * is called. Rejects when another process already holds it.
 */
export function holdRunLock(run: number): Promise<() => Promise<void>> {
  const port = runLockPort(run);
  return new Promise((resolve, reject) => {
    const server: Server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) => {
      reject(
        error.code === 'EADDRINUSE'
          ? new Error(
              `Run ${run} (PLAYWRIGHT_RUN) is already going on this machine: its lock port ` +
                `${port} is held. Give this run a number no live run has.`
            )
          : error
      );
    });
    server.listen(port, '127.0.0.1', () => {
      // The lock must not keep the runner alive once the run is over.
      server.unref();
      resolve(() => new Promise((released) => server.close(() => released())));
    });
  });
}
