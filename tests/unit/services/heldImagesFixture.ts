/**
 * A stand-in `Image` for the unit tests that use the real held images
 * (`src/services/heldImages.ts`). No test environment loads a blob, and a held
 * picture is answered only once it has loaded, so each stand-in is recorded and
 * a test says when, and whether, it loads.
 */
import { vi } from 'vitest';
import { holdImage } from '../../../src/services/heldImages';

/** The stand-in: `FakeImage.all` holds the ones made so far, in order. */
export class FakeImage {
  static all: FakeImage[] = [];
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  src = '';
  constructor() {
    FakeImage.all.push(this);
  }
}

/**
 * Replace `Image` with the stand-in and forget the ones made so far. A file
 * that calls it undoes it with `vi.unstubAllGlobals()` in `afterEach`.
 */
export function stubImage(): void {
  FakeImage.all = [];
  vi.stubGlobal('Image', FakeImage);
}

/** Load every picture stubbed so far, as the browser does once it has the blob. */
export function loadImages(): void {
  FakeImage.all.forEach((image) => image.onload?.());
}

/** Hold `blob` and load it at once: a picture a row or a tile can start on. */
export function holdLoadedImage(
  userId: string,
  path: string,
  blob: Blob
): ReturnType<typeof holdImage> {
  const held = holdImage(userId, path, blob);
  loadImages();
  return held;
}
