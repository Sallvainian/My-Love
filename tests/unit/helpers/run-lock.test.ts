import { afterEach, describe, expect, it } from 'vitest';
import { holdRunLock, runLockPort } from '../../support/auth/run-lock';

// Run numbers far above any a person gives a run, so this file never takes the
// lock of a Playwright run going on the same machine.
const RUN = 4100;
const OTHER_RUN = 4101;

describe('holdRunLock', () => {
  const held: (() => Promise<void>)[] = [];
  const hold = async (run: number) => {
    const release = await holdRunLock(run);
    held.push(release);
    return release;
  };

  afterEach(async () => {
    await Promise.all(held.splice(0).map((release) => release()));
  });

  it('gives each run number a lock port of its own, clear of the dev server ports', () => {
    expect([0, 1, 2, 3].map(runLockPort)).toEqual([15173, 15174, 15175, 15176]);
  });

  it('refuses a second hold of a number that is already held', async () => {
    await hold(RUN);
    await expect(holdRunLock(RUN)).rejects.toThrow(
      `Run ${RUN} (PLAYWRIGHT_RUN) is already going on this machine: its lock port ` +
        `${runLockPort(RUN)} is held. Give this run a number no live run has.`
    );
  });

  it('lets two different numbers be held at once', async () => {
    await hold(RUN);
    await expect(hold(OTHER_RUN)).resolves.toBeTypeOf('function');
  });

  it('can be held again once released', async () => {
    const release = await holdRunLock(RUN);
    await release();
    await expect(hold(RUN)).resolves.toBeTypeOf('function');
  });
});
