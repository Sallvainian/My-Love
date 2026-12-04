/**
 * A grid tile whose saved image is held in memory (epic 15, story 15.4) draws
 * it from its first render: the held URL at full opacity, with no loading
 * placeholder and no cache read. A tile whose image is not held keeps today's
 * path (the hook's states, the fade after a load).
 *
 * Real `heldImages`; the hook and the store are fakes. `Image` is a stand-in
 * a test loads (`heldImagesFixture.ts`), since no test environment loads a
 * blob and a held image is answered only once it has loaded (DW-632).
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const imageFor = vi.hoisted(() =>
  vi.fn<
    (
      path: string | null | undefined,
      options?: { enabled?: boolean }
    ) => { status: string; url: string | null }
  >()
);
vi.mock('../../../hooks/usePhotoImage', () => ({
  usePhotoImage: (path: string | null | undefined, options?: { enabled?: boolean }) =>
    imageFor(path, options),
}));

const session = vi.hoisted(() => ({ userId: 'USER-A' as string | null }));
vi.mock('../../../stores/useAppStore', () => ({
  useAppStore: (select: (state: { userId: string | null }) => unknown) =>
    select({ userId: session.userId }),
}));

import { createPhotoWithUrls } from '../../../../tests/support/factories/photos';
import {
  holdLoadedImage,
  loadImages,
  stubImage,
} from '../../../../tests/unit/services/heldImagesFixture';
import {
  heldImageUrl,
  holdImage,
  releaseAllImages,
  releaseImages,
} from '../../../services/heldImages';
import { PhotoGridItem } from '../PhotoGridItem';

const PATH = 'me/0.jpg';
const PHOTO = createPhotoWithUrls({
  id: 'photo-0',
  user_id: 'me',
  storage_path: PATH,
  caption: 'cap-0',
  mime_type: 'image/jpeg',
  created_at: '2026-09-01T10:00:00.000Z',
});

/** Every tile is in view at once. */
class VisibleObserver {
  constructor(private callback: IntersectionObserverCallback) {}
  observe() {
    this.callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
  unobserve() {}
  disconnect() {}
}

const originalObserver = window.IntersectionObserver;
let urlCount = 0;

const tileElement = () => (
  <PhotoGridItem
    photo={PHOTO}
    ownInitial="Y"
    partnerInitial="P"
    partnerName={null}
    onPhotoClick={vi.fn()}
  />
);

function renderTile() {
  render(tileElement());
  return screen.getByTestId('photo-grid-item');
}

beforeEach(() => {
  window.IntersectionObserver = VisibleObserver as unknown as typeof IntersectionObserver;
  urlCount = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:held/${++urlCount}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  session.userId = 'USER-A';
  imageFor.mockReset();
  imageFor.mockReturnValue({ status: 'loading', url: null });
  releaseAllImages();
  stubImage();
});

afterEach(() => {
  cleanup();
  releaseAllImages();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.IntersectionObserver = originalObserver;
});

describe('PhotoGridItem with a held image', () => {
  it('draws the held URL on its first render at full opacity, with no placeholder', () => {
    const { url } = holdLoadedImage('USER-A', PATH, new Blob(['x']));
    const tile = renderTile();
    const image = within(tile).getByTestId('photo-grid-item-image');

    expect(image).toHaveAttribute('src', url);
    expect(image).toHaveStyle({ opacity: '1' });
    expect(image).toHaveAttribute('decoding', 'sync');
    expect(image).not.toHaveAttribute('loading');
    expect(within(tile).queryByTestId('photo-grid-item-loading')).not.toBeInTheDocument();
    expect(within(tile).queryByTestId('photo-grid-item-not-saved')).not.toBeInTheDocument();
  });

  it('turns the hook off, so nothing is read from the cache or downloaded', () => {
    holdLoadedImage('USER-A', PATH, new Blob(['x']));

    renderTile();

    expect(imageFor).toHaveBeenCalled();
    for (const [path, options] of imageFor.mock.calls) {
      expect(path).toBe(PATH);
      expect(options).toEqual({ enabled: false });
    }
  });

  it('shows the held image even while the hook would say unavailable or error', () => {
    holdLoadedImage('USER-A', PATH, new Blob(['x']));
    imageFor.mockReturnValue({ status: 'unavailable', url: null });

    const tile = renderTile();

    expect(within(tile).queryByTestId('photo-grid-item-not-saved')).not.toBeInTheDocument();
    expect(within(tile).getByTestId('photo-grid-item-image')).toHaveStyle({ opacity: '1' });
  });

  it("never reads another account's held image", () => {
    holdLoadedImage('USER-B', PATH, new Blob(['x']));

    const tile = renderTile();

    expect(within(tile).getByTestId('photo-grid-item-image')).not.toHaveAttribute('src');
    expect(within(tile).getByTestId('photo-grid-item-loading')).toBeInTheDocument();
    expect(imageFor).toHaveBeenCalledWith(PATH, { enabled: true });
  });

  it('reads no held image when signed out', () => {
    holdLoadedImage('USER-A', PATH, new Blob(['x']));
    session.userId = null;

    const tile = renderTile();

    expect(within(tile).getByTestId('photo-grid-item-image')).not.toHaveAttribute('src');
  });

  it('goes back to the hook once its held image is released', () => {
    holdLoadedImage('USER-A', PATH, new Blob(['x']));
    const { rerender } = render(tileElement());
    const image = screen.getByTestId('photo-grid-item-image');
    expect(image).toHaveAttribute('src', 'blob:held/1');

    releaseImages('USER-A', [PATH]);
    imageFor.mockReturnValue({ status: 'ready', url: 'blob:own/1' });
    rerender(tileElement());

    expect(image).toHaveAttribute('src', 'blob:own/1');
    expect(imageFor).toHaveBeenLastCalledWith(PATH, { enabled: true });
  });
});

describe('PhotoGridItem without a held image', () => {
  it('keeps today’s path: the loading placeholder, the hook on, opacity 0 until it loads', () => {
    const tile = renderTile();

    expect(within(tile).getByTestId('photo-grid-item-loading')).toBeInTheDocument();
    expect(within(tile).getByTestId('photo-grid-item-image')).toHaveStyle({ opacity: '0' });
    expect(within(tile).getByTestId('photo-grid-item-image')).toHaveAttribute('loading', 'lazy');
    expect(imageFor).toHaveBeenLastCalledWith(PATH, { enabled: true });
  });

  it('fades a downloaded image in on its load, as before', async () => {
    imageFor.mockReturnValue({ status: 'ready', url: 'blob:own/1' });
    const tile = renderTile();
    const image = within(tile).getByTestId('photo-grid-item-image');
    expect(image).toHaveStyle({ opacity: '0' });

    await act(async () => {
      image.dispatchEvent(new Event('load'));
    });

    expect(image).toHaveStyle({ opacity: '1' });
    expect(within(tile).queryByTestId('photo-grid-item-loading')).not.toBeInTheDocument();
  });

  it('is not switched to an image held after it mounted', () => {
    const { rerender } = render(tileElement());
    const tile = screen.getByTestId('photo-grid-item');
    holdLoadedImage('USER-A', PATH, new Blob(['x']));
    expect(heldImageUrl('USER-A', PATH)).not.toBeNull();
    rerender(tileElement());

    expect(within(tile).getByTestId('photo-grid-item-image')).not.toHaveAttribute('src');
  });

  it('keeps today’s path when its held image is still loading as it mounts (DW-632)', () => {
    holdImage('USER-A', PATH, new Blob(['x']));

    const { rerender } = render(tileElement());
    const tile = screen.getByTestId('photo-grid-item');
    const image = within(tile).getByTestId('photo-grid-item-image');

    // Not an empty card at full opacity: the loading box, the hook on, the fade to come
    expect(image).not.toHaveAttribute('src');
    expect(image).toHaveStyle({ opacity: '0' });
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).not.toHaveAttribute('decoding');
    expect(within(tile).getByTestId('photo-grid-item-loading')).toBeInTheDocument();
    expect(imageFor).toHaveBeenLastCalledWith(PATH, { enabled: true });

    // And the held image finishing its load does not switch the tile to it
    loadImages();
    expect(heldImageUrl('USER-A', PATH)).not.toBeNull();
    rerender(tileElement());

    expect(image).not.toHaveAttribute('src');
    expect(image).toHaveStyle({ opacity: '0' });
    expect(imageFor).toHaveBeenLastCalledWith(PATH, { enabled: true });
  });

  it('shows the not-saved placeholder when the hook says so', () => {
    imageFor.mockReturnValue({ status: 'unavailable', url: null });

    const tile = renderTile();

    expect(within(tile).getByTestId('photo-grid-item-not-saved')).toBeInTheDocument();
  });
});
