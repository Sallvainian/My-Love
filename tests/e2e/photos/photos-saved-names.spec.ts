/**
 * E2E: Photos shows the saved names on its first frame (epic 15, story 15.5;
 * backlog bug 9).
 *
 * `PhotoGallery` used to read both display names from the server when it
 * opened, so until the reads answered the subtitle had no "· shared with
 * <name>" and the badges read "Y" and "P" -- and offline, or with the reads
 * failing, they never filled in, although the store already held both names
 * from the saved `profile` and `partner` copies. Photos now reads the names
 * from the store and makes no read of its own.
 *
 * Measured frame by frame (`first-frames.ts`, `expectPhotoNamesAtOnce`): from
 * the first frame after the action, the subtitle reads
 * "2 photos · shared with <the partner's name>" and each tile's badge carries
 * its owner's initial. Each way saves a screenshot as Photos first shows.
 *
 * One fixture: two photos of the worker pair, the newer the partner's and the
 * older the worker's own. The pool's names ("Test Worker N" and
 * "Test Worker N Partner") both start with "T", so the fallbacks "Y" and "P"
 * can never pass for a name; they are read from `users`, never typed here.
 * Every test first primes the device: Photos is opened online until both
 * photos show and the `profile` and `partner` copies hold both names.
 *
 * 1. The dock from Home online, with every read of `users` held unanswered.
 * 2. A reload on Photos with every read of `users` aborted, then offline.
 * 3. A reload on Home with every read of `users` aborted, then offline, then
 *    the dock.
 *
 * playwright-utils deviation: the held and aborted requests use `page.route`,
 * which `interceptNetworkCall` cannot hold in place before a reload.
 */
import type { Page } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import { resolveOwnPair } from '../../support/helpers/events';
import { homeShown, reviewShot, type ShotWaits } from '../../support/helpers/first-frame-steps';
import {
  expectPhotoNamesAtOnce,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import {
  expectAlbumIsSeeded,
  reloadWithoutServerThenGoOffline,
  seedPhotos,
  tile,
  type SeededPhoto,
} from '../../support/helpers/photos';
import { USERS_READS } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

interface Fixture {
  /** Newest first: the partner's photo, then the worker's own */
  album: SeededPhoto[];
  ownName: string;
  partnerName: string;
}

const test = base.extend<Fixture>({
  ownName: async ({ supabaseAdmin }, use) => {
    const { userId } = await resolveOwnPair(supabaseAdmin);
    await use(await displayNameOf(supabaseAdmin, userId));
  },
  partnerName: async ({ supabaseAdmin }, use) => {
    const { partnerId } = await resolveOwnPair(supabaseAdmin);
    await use(await displayNameOf(supabaseAdmin, partnerId));
  },
  album: async ({ page, supabaseAdmin, cleanup }, use) => {
    await dismissWelcomeSplash(page);
    await installFirstFrames(page);
    const album = await seedPhotos(supabaseAdmin, cleanup, 2, 'names');
    await expectAlbumIsSeeded(supabaseAdmin, album);
    await use(album);
  },
});

async function displayNameOf(
  supabaseAdmin: Parameters<typeof resolveOwnPair>[0],
  id: string
): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('users')
    .select('display_name')
    .eq('id', id)
    .single();
  expect(error).toBeNull();
  const name = data?.display_name?.trim();
  expect(name, `premise: user ${id} has a chosen display name`).toBeTruthy();
  return name!;
}

/** First code point, upper-cased: the badge's initial. */
function initialOf(name: string): string {
  return Array.from(name)[0].toUpperCase();
}

/** What every way expects on screen. */
function expected(f: Pick<Fixture, 'album' | 'ownName' | 'partnerName'>) {
  return {
    subtitle: `2 photos · shared with ${f.partnerName}`,
    initials: {
      [f.album[0].caption]: initialOf(f.partnerName),
      [f.album[1].caption]: initialOf(f.ownName),
    },
  };
}

/**
 * Open Photos from a fresh load and wait until the device holds the names:
 * both photos show, and the `profile` and `partner` copies carry both.
 */
async function prime(page: Page, f: Fixture) {
  await page.goto('/photos');
  for (const photo of f.album) await expect(tile(page, photo.caption)).toBeVisible();
  await expect
    .poll(
      async () =>
        (await savedLocalCopy<{ displayName: string | null }>(page, 'profile'))?.displayName,
      'premise: the profile copy holds the own name'
    )
    .toBe(f.ownName);
  await expect
    .poll(
      async () =>
        (await savedLocalCopy<{ partner?: { displayName: string } }>(page, 'partner'))?.partner
          ?.displayName,
      'premise: the partner copy holds the partner name'
    )
    .toBe(f.partnerName);
}

/** What a screenshot of Photos as it first shows waits for: the grid with the album's photos. */
function albumShown(page: Page, album: SeededPhoto[]): ShotWaits {
  return { shows: album.map((photo) => tile(page, photo.caption)) };
}

/** The late frames of the opening are in the recording. */
async function lateFramesIn(page: Page) {
  await letFramesPass(page, 40);
}

test.describe('Photos shows the saved names at the first frame', () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] the dock online, every read of users held', async ({
    page,
    album,
    ownName,
    partnerName,
  }, testInfo) => {
    const f = { album, ownName, partnerName };
    await prime(page, f);
    await navigateTo(page, 'home');
    await homeShown(page);

    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    // playwright-utils deviation: see the file header.
    await page.route(USERS_READS, async (route) => {
      await released;
      await route.continue();
    });
    try {
      await startFrames(page);
      await navigateTo(page, 'photos');
      await reviewShot(page, testInfo, 'first-frame-dock-users-held', albumShown(page, album));
      await lateFramesIn(page);

      expectPhotoNamesAtOnce(await stopRecording(page), expected(f));
    } finally {
      release();
      await page.unroute(USERS_READS);
    }
  });

  test('[P0] a reload on Photos with the reads of users aborted, then offline', async ({
    page,
    album,
    ownName,
    partnerName,
  }, testInfo) => {
    const f = { album, ownName, partnerName };
    await prime(page, f);

    await page.route(USERS_READS, (route) => route.abort());
    await startFramesOnNextLoad(page);
    await reloadWithoutServerThenGoOffline(page);
    await reviewShot(
      page,
      testInfo,
      'first-frame-reload-users-aborted-offline',
      albumShown(page, album)
    );
    await lateFramesIn(page);

    expectPhotoNamesAtOnce(await stopRecording(page), { ...expected(f), reload: true });
  });

  test('[P0] the dock offline after a reload on Home with the reads of users aborted', async ({
    page,
    album,
    ownName,
    partnerName,
  }, testInfo) => {
    const f = { album, ownName, partnerName };
    await prime(page, f);

    let aborted = 0;
    await page.route(USERS_READS, (route) => {
      aborted += 1;
      return route.abort();
    });
    await page.goto('/');
    await homeShown(page);
    await expect
      .poll(() => aborted, 'premise: the start read users and was refused')
      .toBeGreaterThan(0);
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');

    await startFrames(page);
    await navigateTo(page, 'photos');
    await reviewShot(
      page,
      testInfo,
      'first-frame-dock-offline-users-aborted',
      albumShown(page, album)
    );
    await lateFramesIn(page);

    expectPhotoNamesAtOnce(await stopRecording(page), expected(f));
  });
});
