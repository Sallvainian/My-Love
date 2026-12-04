/**
 * PhotoGallery's revealed list against the viewer and the scroll trigger.
 *
 * Since spec-unified-data-storage story 10 the gallery renders the store's
 * whole list (every photo, kept offline) and reveals 20 more tiles per scroll
 * step; it never pages the server itself.
 *
 * DW-176: a delete confirmed in the viewer must leave the grid, the count and
 * the viewer itself on the photos that still exist.
 * DW-181: the viewer's "Photo N of M" counts the whole album, not the tiles
 * revealed so far (the gallery hands it the store's whole list).
 * DW-201: an upload (the store's newest row) shows at once, and scrolling the
 * album is never snapped back to its first 20 tiles.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import type { HTMLAttributes, ImgHTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPhotoWithUrls } from '../../../../tests/support/factories/photos';
import type { PhotoWithUrls } from '../../../services/photoService';

type DivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: DivProps) => <div {...props}>{children}</div>,
    img: (props: ImgHTMLAttributes<HTMLImageElement>) => <img {...props} alt={props.alt ?? ''} />,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useMotionValue: () => ({ get: () => 0, set: () => {}, on: () => () => {} }),
}));

vi.mock('../../../stores/useAppStore', async () => ({
  useAppStore: (await import('./fakePhotoStore')).fakePhotoStore,
}));
vi.mock('../../../hooks/usePhotoImage', async () => ({
  usePhotoImage: (await import('./fakePhotoStore')).fakeUsePhotoImage,
}));

import { PhotoGallery } from '../PhotoGallery';
import {
  deletePhotoOnServer,
  fakePhotoStore,
  holdPhotoPage,
  listPhotos,
  releasePhotoPages,
  resetFakePhotoStore,
} from './fakePhotoStore';

// A controllable IntersectionObserver: the setup file's mock never calls back.
const observers: Array<{ fire: () => void; observing: boolean }> = [];
class ControlledObserver {
  private entry: { fire: () => void; observing: boolean };
  // Same signature as the real constructor, so a scanner that resolves
  // IntersectionObserver to this class does not flag the options argument.
  constructor(callback: IntersectionObserverCallback, _options?: IntersectionObserverInit) {
    this.entry = {
      observing: false,
      fire: () =>
        callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver
        ),
    };
    observers.push(this.entry);
  }
  observe() {
    this.entry.observing = true;
  }
  unobserve() {
    this.entry.observing = false;
  }
  disconnect() {
    this.entry.observing = false;
  }
}

/** Scroll the trigger into view: fire every observer still watching it. */
async function scrollToTrigger() {
  await act(async () => {
    observers.filter((o) => o.observing).forEach((o) => o.fire());
  });
}

function photo(index: number): PhotoWithUrls {
  return createPhotoWithUrls({
    id: `photo-${index}`,
    user_id: 'me',
    storage_path: `me/${index}.jpg`,
    caption: `cap-${index}`,
    mime_type: 'image/jpeg',
    created_at: '2026-09-01T10:00:00.000Z',
  });
}

function page(count: number, from = 0): PhotoWithUrls[] {
  return Array.from({ length: count }, (_, i) => photo(from + i));
}

async function renderGallery() {
  render(<PhotoGallery onUploadClick={vi.fn()} />);
  await act(async () => {});
}

async function openAndDelete(user: UserEvent, caption: string) {
  await user.click(within(screen.getByTestId('photo-gallery-grid')).getByLabelText(caption));
  const overlay = screen.getByTestId('photo-viewer-overlay');
  await user.click(within(overlay).getByLabelText('Delete photo'));
  await user.click(within(overlay).getByRole('button', { name: 'Delete' }));
}

const originalObserver = window.IntersectionObserver;

beforeEach(() => {
  observers.length = 0;
  window.IntersectionObserver = ControlledObserver as unknown as typeof IntersectionObserver;
  resetFakePhotoStore();
  // These tests are about the tiles and the count; no names keeps the subtitle to the count.
  fakePhotoStore.setState({ ownProfile: null, partner: null });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.IntersectionObserver = originalObserver;
});

describe('PhotoGallery: deleting from the viewer (DW-176)', () => {
  it('drops the photo from the grid and the count, and shows the next photo', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue(page(3));
    await renderGallery();

    await openAndDelete(user, 'cap-1');

    expect(deletePhotoOnServer).toHaveBeenCalledWith('photo-1');
    const grid = screen.getByTestId('photo-gallery-grid');
    expect(within(grid).queryByLabelText('cap-1')).toBeNull();
    expect(within(grid).getAllByTestId('photo-grid-item')).toHaveLength(2);
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('2 photos');

    const overlay = screen.getByTestId('photo-viewer-overlay');
    expect(within(overlay).getByAltText('cap-2')).toBeTruthy();
    expect(within(overlay).getByTestId('photo-viewer-position').textContent).toBe(
      'Photo 2 of 2 • Your photo'
    );
  });

  it('steps back to the previous photo when the last one is deleted', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue(page(3));
    await renderGallery();

    await openAndDelete(user, 'cap-2');

    const overlay = screen.getByTestId('photo-viewer-overlay');
    expect(within(overlay).getByAltText('cap-1')).toBeTruthy();
    expect(within(overlay).getByTestId('photo-viewer-position').textContent).toBe(
      'Photo 2 of 2 • Your photo'
    );
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('2 photos');
  });

  it('closes the viewer and shows the empty state when the only photo is deleted', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue(page(1));
    await renderGallery();

    await openAndDelete(user, 'cap-0');

    expect(screen.queryByTestId('photo-viewer-overlay')).toBeNull();
    expect(screen.getByTestId('photo-gallery-empty-state')).toBeTruthy();
  });

  it('does not reopen the viewer on the next upload after a refresh empties the album', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue([photo(0)]);
    await renderGallery();
    await user.click(within(screen.getByTestId('photo-gallery-grid')).getByLabelText('cap-0'));
    expect(screen.getByTestId('photo-viewer-overlay')).toBeTruthy();

    // Deleted on another device: a refresh empties the list while it is open.
    await act(async () => {
      fakePhotoStore.setState({ photos: [] });
    });
    expect(screen.getByTestId('photo-gallery-empty-state')).toBeTruthy();

    await act(async () => {
      fakePhotoStore.setState({ photos: [photo(1)] });
    });

    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(1);
    expect(screen.queryByTestId('photo-viewer-overlay')).toBeNull();
  });

  it('keeps the photo in the grid and the viewer when the delete fails', async () => {
    const user = userEvent.setup();
    deletePhotoOnServer.mockResolvedValue(false);
    listPhotos.mockResolvedValue(page(3));
    await renderGallery();

    await openAndDelete(user, 'cap-1');

    const grid = screen.getByTestId('photo-gallery-grid');
    expect(within(grid).getByLabelText('cap-1')).toBeTruthy();
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('3 photos');
    const overlay = screen.getByTestId('photo-viewer-overlay');
    expect(within(overlay).getByAltText('cap-1')).toBeTruthy();
    expect(within(overlay).getByTestId('photo-viewer-position').textContent).toBe(
      'Photo 2 of 3 • Your photo'
    );
  });
});

describe('PhotoGallery: revealing the list', () => {
  it('asks the store for a fresh read when it opens, and never pages the server itself', async () => {
    listPhotos.mockResolvedValue(page(45));
    await renderGallery();
    await scrollToTrigger();
    await scrollToTrigger();

    expect(listPhotos).toHaveBeenCalledTimes(1);
  });

  it('reveals 20 more tiles per scroll step, then the end of the album', async () => {
    listPhotos.mockResolvedValue(page(45));
    await renderGallery();
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(20);
    expect(screen.queryByTestId('photo-gallery-end-message')).toBeNull();

    await scrollToTrigger();
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(40);

    await scrollToTrigger();
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(45);
    expect(screen.queryByTestId('photo-gallery-load-trigger')).toBeNull();
    expect(screen.getByTestId('photo-gallery-end-message')).toBeTruthy();
  });

  // Trace PHOTO-01: the words of the end marker, which the test above only finds.
  it('ends the album with "You\'ve reached the end of your memories"', async () => {
    listPhotos.mockResolvedValue(page(45));
    await renderGallery();
    await scrollToTrigger();
    await scrollToTrigger();

    // Scrolled past the last tile: all 45 are revealed.
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(45);
    expect(screen.getByTestId('photo-gallery-end-message').textContent).toBe(
      "You've reached the end of your memories"
    );
  });

  it('holds the next page before it reveals it, one reveal at a time', async () => {
    listPhotos.mockResolvedValue(page(65));
    await renderGallery();
    let holdDone: () => void = () => {};
    holdPhotoPage.mockReturnValueOnce(new Promise<void>((resolve) => (holdDone = resolve)));

    // The trigger is reached twice while the first page's hold is pending
    await scrollToTrigger();
    await scrollToTrigger();

    expect(holdPhotoPage).toHaveBeenCalledTimes(1);
    expect(holdPhotoPage).toHaveBeenCalledWith(20);
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(20);

    await act(async () => holdDone());
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(40);

    // The next reveal holds the page after the one just revealed
    await scrollToTrigger();
    expect(holdPhotoPage).toHaveBeenLastCalledWith(40);
    expect(holdPhotoPage).toHaveBeenCalledTimes(2);
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(60);
  });

  it('reveals the page even when its hold gave up (the store resolves on a timeout)', async () => {
    listPhotos.mockResolvedValue(page(30));
    await renderGallery();
    holdPhotoPage.mockResolvedValueOnce(undefined);

    await scrollToTrigger();

    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(30);
  });

  it('releases the later pages on unmount, and reveals nothing after it', async () => {
    listPhotos.mockResolvedValue(page(65));
    const view = render(<PhotoGallery onUploadClick={vi.fn()} />);
    await act(async () => {});
    let holdDone: () => void = () => {};
    holdPhotoPage.mockReturnValueOnce(new Promise<void>((resolve) => (holdDone = resolve)));
    await scrollToTrigger();
    expect(releasePhotoPages).not.toHaveBeenCalled();

    view.unmount();
    expect(releasePhotoPages).toHaveBeenCalledTimes(1);
    // The hold lands after the unmount: nothing is revealed, nothing throws,
    // and the page it just held is released again
    await act(async () => holdDone());
    expect(releasePhotoPages).toHaveBeenCalledTimes(2);

    expect(screen.queryByTestId('photo-gallery-grid')).toBeNull();
  });

  it('shows the saved list at once and keeps it when the refresh fails', async () => {
    fakePhotoStore.setState({ photos: page(3), photosLoaded: true });
    listPhotos.mockRejectedValue(new Error('Failed to fetch'));
    await renderGallery();

    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(3);
    expect(screen.queryByTestId('photo-gallery-error-state')).toBeNull();
  });
});

describe('PhotoGallery: the store\'s newest row (DW-201)', () => {
  it('shows a photo that arrives as the store\'s newest row', async () => {
    listPhotos.mockResolvedValue(page(50));
    await renderGallery();

    const uploaded: PhotoWithUrls = { ...photo(99), id: 'photo-new', caption: 'cap-new' };
    await act(async () => {
      fakePhotoStore.setState((state) => ({ photos: [uploaded, ...state.photos] }));
    });

    const grid = screen.getByTestId('photo-gallery-grid');
    expect(within(grid).getByLabelText('cap-new')).toBeTruthy();
    expect(within(grid).getAllByTestId('photo-grid-item')[0]).toBe(
      within(grid).getByLabelText('cap-new').closest('[data-testid="photo-grid-item"]')
    );
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('51 photos');
  });

  it('switches an empty album to the grid on its first upload', async () => {
    await renderGallery();
    expect(screen.getByTestId('photo-gallery-empty-state')).toBeTruthy();

    await act(async () => {
      fakePhotoStore.setState({ photos: [photo(0)] });
    });

    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(1);
  });

  it('keeps the revealed tiles when the newest photo is deleted', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue(page(60));
    await renderGallery();
    await scrollToTrigger();

    await openAndDelete(user, 'cap-0');

    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(40);
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('59 photos');
  });
});

describe('PhotoViewer: "Photo N of M" (DW-181)', () => {
  it('is handed the whole album by the gallery, not just the revealed tiles', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue(page(25));
    await renderGallery();

    await user.click(screen.getByLabelText('cap-3'));
    const overlay = screen.getByTestId('photo-viewer-overlay');
    expect(within(overlay).getByTestId('photo-viewer-position').textContent).toBe(
      'Photo 4 of 25 • Your photo'
    );
  });
});
