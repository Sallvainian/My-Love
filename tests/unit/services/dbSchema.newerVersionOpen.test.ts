/**
 * dbSchema Unit Tests — a newer version open in another window (DW-610)
 *
 * A second website window on a newer build raises `DB_VERSION`. In the older
 * window `openMyLoveDB` closes its handle, and its later opens are refused with
 * a `VersionError`; both mark `newerVersionOpen`, which shows that window the
 * Refresh message. A delete of the database is not a newer version and marks
 * nothing. Uses fake-indexeddb; the newer window is a raw `openDB` one version up.
 *
 * Each test loads dbSchema and newerVersionOpen afresh, so the flag starts unset.
 *
 * @see src/services/dbSchema.ts
 * @see src/services/newerVersionOpen.ts
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { deleteDB, openDB } from 'idb';
import { deleteDatabase, withinTimeout } from './dbSchemaFixtures';

type Modules = {
  schema: typeof import('../../../src/services/dbSchema');
  flag: typeof import('../../../src/services/newerVersionOpen');
};

async function load(): Promise<Modules> {
  vi.resetModules();
  const schema = await import('../../../src/services/dbSchema');
  const flag = await import('../../../src/services/newerVersionOpen');
  return { schema, flag };
}

describe('dbSchema: a newer version open in another window', () => {
  const openDbs: Array<{ close: () => void }> = [];

  beforeEach(async () => {
    await deleteDatabase();
  });

  afterEach(() => {
    for (const db of openDbs) db.close();
    openDbs.length = 0;
  });

  it('marks it when another window upgrades past this build under an open handle', async () => {
    const { schema, flag } = await load();
    const holder = await schema.openMyLoveDB();
    openDbs.push(holder);
    const told = vi.fn();
    flag.subscribeNewerVersionOpen(told);
    expect(flag.getNewerVersionOpen()).toBe(false);

    // The newer build's open: it succeeds only because this window let go.
    const newer = await withinTimeout(
      openDB(schema.DB_NAME, schema.DB_VERSION + 1),
      'open DB_VERSION+1'
    );
    openDbs.push(newer);

    expect(flag.getNewerVersionOpen()).toBe(true);
    expect(told).toHaveBeenCalledTimes(1);
  });

  it('marks it when a later open is refused because the stored version is higher', async () => {
    const { schema, flag } = await load();
    const newer = await openDB(schema.DB_NAME, schema.DB_VERSION + 1);
    newer.close();
    expect(flag.getNewerVersionOpen()).toBe(false);

    await expect(schema.openMyLoveDB()).rejects.toHaveProperty('name', 'VersionError');

    expect(flag.getNewerVersionOpen()).toBe(true);
  });

  it('leaves it unset when the database is deleted under an open handle', async () => {
    const { schema, flag } = await load();
    const holder = await schema.openMyLoveDB();
    openDbs.push(holder);
    let deleteBlocked = false;

    // The delete finishing is the signal: it waits on this window's handle closing.
    await withinTimeout(
      deleteDB(schema.DB_NAME, {
        blocked() {
          deleteBlocked = true;
        },
      }),
      'delete the database'
    );

    expect(deleteBlocked).toBe(false);
    expect(flag.getNewerVersionOpen()).toBe(false);
  });

  it('leaves it unset after an open that succeeds at this build', async () => {
    const { schema, flag } = await load();
    const db = await schema.openMyLoveDB();
    openDbs.push(db);

    expect(db.version).toBe(schema.DB_VERSION);
    expect(flag.getNewerVersionOpen()).toBe(false);
  });
});
