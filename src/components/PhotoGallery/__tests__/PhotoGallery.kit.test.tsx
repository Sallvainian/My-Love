/**
 * PhotoGallery on the kit: the story's matrix rows.
 *
 * Grid -> title, count + partner subtitle, header Upload pill carrying the old
 * FAB's testid; the exact count while tiles are still unrevealed; singular; no
 * partner name; empty state without the header Upload; loading header + a
 * skeleton in the grid's exact layout; load error card with retry; owner
 * badges. The gallery renders the store's list (`fakePhotoStore`).
 *
 * The names come from the store (`ownProfile`, `partner`), saved "Casey" and
 * "Riley" by default. The `supabaseClient` mock below still answers *different*
 * names ("Jessie", "Harper"), as the gallery's own server read once did, so a
 * gallery that went back to reading names from the server fails every name
 * assertion here instead of passing on a coincidence.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPhotoWithUrls } from '../../../../tests/support/factories/photos';
import type { PhotoWithUrls } from '../../../services/photoService';

const names = vi.hoisted(() => ({
  own: vi.fn<() => Promise<string | null>>(),
  partner: vi.fn<() => Promise<string | null>>(),
}));

vi.mock('../../../api/supabaseClient', () => ({
  getOwnDisplayName: names.own,
  getPartnerDisplayName: names.partner,
}));
vi.mock('../../../stores/useAppStore', async () => ({
  useAppStore: (await import('./fakePhotoStore')).fakePhotoStore,
}));
vi.mock('../../../hooks/usePhotoImage', async () => ({
  usePhotoImage: (await import('./fakePhotoStore')).fakeUsePhotoImage,
}));

import { PhotoGallery } from '../PhotoGallery';
import { fakePhotoStore, listPhotos, resetFakePhotoStore } from './fakePhotoStore';

function photo(index: number, isOwn = true): PhotoWithUrls {
  const owner = isOwn ? 'me' : 'partner';
  return createPhotoWithUrls(
    {
      id: `photo-${index}`,
      user_id: owner,
      storage_path: `${owner}/${index}.jpg`,
      caption: null,
      mime_type: 'image/jpeg',
      created_at: '2026-09-01T10:00:00.000Z',
    },
    isOwn
  );
}

function page(count: number, ownEvery = true): PhotoWithUrls[] {
  return Array.from({ length: count }, (_, i) => photo(i, ownEvery ? true : i % 2 === 0));
}

/** Render and let the photo and name reads settle. */
async function renderGallery(onUploadClick = vi.fn()) {
  render(<PhotoGallery onUploadClick={onUploadClick} />);
  await act(async () => {});
  return onUploadClick;
}

beforeEach(() => {
  resetFakePhotoStore();
  names.own.mockResolvedValue('Jessie');
  names.partner.mockResolvedValue('Harper');
  listPhotos.mockResolvedValue(page(12));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PhotoGallery grid', () => {
  it('renders the title and the count subtitle with the partner name', async () => {
    await renderGallery();

    expect(screen.getByRole('heading', { level: 1, name: 'Photos' })).toBeTruthy();
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe(
      '12 photos · shared with Riley'
    );
  });

  it('shows a labelled header Upload pill that is not fixed', async () => {
    await renderGallery();

    const upload = screen.getByTestId('photo-gallery-upload-fab');
    expect(upload.getAttribute('aria-label')).toBe('Upload photo');
    expect(upload).not.toHaveClass(/\bfixed\b/);
    expect(upload.textContent).toBe('Upload');
  });

  it('asks for the upload dialog once when the header Upload pill is pressed', async () => {
    const user = userEvent.setup();
    const onUploadClick = await renderGallery();

    const upload = screen.getByTestId('photo-gallery-upload-fab');
    await user.click(upload);
    expect(onUploadClick).toHaveBeenCalledTimes(1);
  });

  it('lays the grid out in three columns at every width', async () => {
    await renderGallery();

    const grid = screen.getByTestId('photo-gallery-grid');
    expect(grid).toHaveClass('grid-cols-3', 'gap-1.5');
    expect(grid).not.toHaveClass(/(sm|md|lg):grid-cols/);
  });

  it('gives the upload dialog the header Upload button to return focus to', async () => {
    const uploadButtonRef = createRef<HTMLButtonElement>();
    render(<PhotoGallery onUploadClick={vi.fn()} uploadButtonRef={uploadButtonRef} />);
    await act(async () => {});

    expect(uploadButtonRef.current).toBe(screen.getByTestId('photo-gallery-upload-fab'));
  });

  it('counts every photo while only the first 20 tiles are shown', async () => {
    listPhotos.mockResolvedValue(page(25));
    await renderGallery();

    // The whole list is held, so the count is exact, never "20+".
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe(
      '25 photos · shared with Riley'
    );
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(20);
  });

  it('says "1 photo" for a single photo', async () => {
    listPhotos.mockResolvedValue(page(1));
    await renderGallery();

    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe(
      '1 photo · shared with Riley'
    );
  });

  it('drops the "shared with" clause when there is no partner name', async () => {
    fakePhotoStore.setState({ partner: null });
    listPhotos.mockResolvedValue(page(3));
    await renderGallery();

    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('3 photos');
  });

  it.each([
    ['the "Partner" placeholder', 'Partner'],
    ['a blank name', '   '],
  ])('drops the "shared with" clause for %s', async (_label, displayName) => {
    fakePhotoStore.setState({ partner: { displayName } });
    listPhotos.mockResolvedValue([photo(0, false)]);
    await renderGallery();

    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('1 photo');
    const badge = screen.getByTestId('photo-grid-item-owner-badge');
    expect(badge.textContent).toBe('PUploaded by your partner');
  });

  it('keeps the own badge "Y" when the own profile or its name is missing', async () => {
    listPhotos.mockResolvedValue([photo(0, true)]);
    fakePhotoStore.setState({ ownProfile: null });
    await renderGallery();
    expect(screen.getByTestId('photo-grid-item-owner-badge').textContent).toBe('YUploaded by you');

    cleanup();
    fakePhotoStore.setState({ ownProfile: { displayName: null, birthday: null } });
    await renderGallery();
    expect(screen.getByTestId('photo-grid-item-owner-badge').textContent).toBe('YUploaded by you');
  });

  it('shows the saved names and makes no server read for them', async () => {
    listPhotos.mockResolvedValue([photo(0, true), photo(1, false)]);
    render(<PhotoGallery onUploadClick={vi.fn()} />);
    await act(async () => {});

    expect(names.own).not.toHaveBeenCalled();
    expect(names.partner).not.toHaveBeenCalled();
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe(
      '2 photos · shared with Riley'
    );
  });

  it('follows a changed own or partner name while it is open', async () => {
    listPhotos.mockResolvedValue([photo(0, true), photo(1, false)]);
    await renderGallery();
    const initials = () =>
      screen.getAllByTestId('photo-grid-item-owner-initial').map((el) => el.textContent);
    expect(initials()).toEqual(['C', 'R']);

    act(() => {
      fakePhotoStore.setState({
        ownProfile: { displayName: 'Jordan', birthday: null },
        partner: { displayName: 'Sam' },
      });
    });

    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe(
      '2 photos · shared with Sam'
    );
    expect(initials()).toEqual(['J', 'S']);
  });

  it('falls back when neither name is known', async () => {
    fakePhotoStore.setState({ ownProfile: null, partner: null });
    listPhotos.mockResolvedValue([photo(0, true), photo(1, false)]);
    await renderGallery();

    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe('2 photos');
    const [own, partner] = screen.getAllByTestId('photo-grid-item-owner-badge');
    expect(own.textContent).toBe('YUploaded by you');
    expect(partner.textContent).toBe('PUploaded by your partner');
  });
});

describe('PhotoGallery owner badge', () => {
  it('shows the own / partner initial on fill / partner, with sr-only text', async () => {
    listPhotos.mockResolvedValue([photo(0, true), photo(1, false)]);
    await renderGallery();

    const [own, partner] = screen.getAllByTestId('photo-grid-item-owner-badge');

    expect(own).toHaveClass('bg-fill', 'text-white', 'h-5', 'w-5', 'left-1.5', 'bottom-1.5');
    expect(within(own).getByTestId('photo-grid-item-owner-initial').textContent).toBe('C');
    const ownText = within(own).getByTestId('photo-grid-item-owner-text');
    expect(ownText.textContent).toBe('Uploaded by you');
    expect(ownText).toHaveClass('sr-only');

    expect(partner).toHaveClass('bg-partner', 'text-card');
    expect(partner).not.toHaveClass(/text-white/);
    expect(within(partner).getByTestId('photo-grid-item-owner-initial').textContent).toBe('R');
    const partnerText = within(partner).getByTestId('photo-grid-item-owner-text');
    expect(partnerText.textContent).toBe('Uploaded by Riley');
    expect(partnerText).toHaveClass('sr-only');

    // The tile's aria-label wins over its content, so the uploader reaches
    // assistive tech through aria-describedby.
    const [ownTile, partnerTile] = screen.getAllByTestId('photo-grid-item');
    expect(ownTile).toHaveAccessibleDescription('Uploaded by you');
    expect(partnerTile).toHaveAccessibleDescription('Uploaded by Riley');
  });

  it('keeps a name that opens with an emoji whole on the badge', async () => {
    fakePhotoStore.setState({ partner: { displayName: '🌸Riley' } });
    listPhotos.mockResolvedValue([photo(0, false)]);
    await renderGallery();

    const badge = screen.getByTestId('photo-grid-item-owner-badge');
    expect(within(badge).getByTestId('photo-grid-item-owner-initial').textContent).toBe('🌸');
  });
});

describe('PhotoGallery empty', () => {
  it('shows the empty card and no header Upload', async () => {
    listPhotos.mockResolvedValue([]);
    await renderGallery();

    const empty = screen.getByTestId('photo-gallery-empty-state');
    expect(within(empty).getByRole('heading', { level: 1, name: 'Photos' })).toBeTruthy();
    expect(within(empty).getByTestId('photo-gallery-subtitle').textContent).toBe(
      'Your shared album'
    );
    expect(within(empty).getByRole('heading', { name: 'No photos yet' })).toBeTruthy();
    expect(screen.queryByTestId('photo-gallery-upload-fab')).toBeNull();
    // Not nested inside `photo-gallery`: the E2E `.or()` would match both.
    expect(screen.queryByTestId('photo-gallery')).toBeNull();

    const button = within(empty).getByTestId('photo-gallery-empty-upload-button');
    expect(button.textContent).toBe('Upload a photo');
    expect(button).toHaveClass('bg-fill');
  });

  it('asks for the upload dialog once when the empty-state Upload button is pressed', async () => {
    const user = userEvent.setup();
    listPhotos.mockResolvedValue([]);
    const onUploadClick = await renderGallery();

    const button = within(screen.getByTestId('photo-gallery-empty-state')).getByTestId(
      'photo-gallery-empty-upload-button'
    );
    await user.click(button);
    expect(onUploadClick).toHaveBeenCalledTimes(1);
  });
});

describe('PhotoGallery loading', () => {
  it('shows the empty-state header and a skeleton in the grid layout', async () => {
    let resolve: (value: PhotoWithUrls[]) => void = () => {};
    listPhotos.mockImplementation(() => new Promise((r) => (resolve = r)));
    render(<PhotoGallery onUploadClick={vi.fn()} />);

    const wrapper = screen.getByTestId('photo-gallery');
    expect(within(wrapper).getByRole('heading', { level: 1, name: 'Photos' })).toBeTruthy();
    expect(within(wrapper).getByTestId('photo-gallery-subtitle').textContent).toBe(
      'Your shared album'
    );
    expect(screen.queryByTestId('photo-gallery-upload-fab')).toBeNull();

    const skeletonGrid = screen.getByTestId('photo-gallery-skeleton-grid');
    const [tile] = screen.getAllByTestId('photo-grid-skeleton');
    expect(tile).toHaveClass('rounded-[14px]', 'bg-card2', 'animate-pulse');

    await act(async () => resolve(page(4)));

    const grid = screen.getByTestId('photo-gallery-grid');
    expect(grid).toHaveClass(skeletonGrid.className, { exact: true });
    const [item] = screen.getAllByTestId('photo-grid-item');
    expect(item).toHaveClass('rounded-[14px]');
  });
});

describe('PhotoGallery load error', () => {
  it('shows the header and a kit error card with a working retry', async () => {
    const user = userEvent.setup();
    listPhotos.mockRejectedValueOnce(new Error('Network down'));
    await renderGallery();

    const errorState = screen.getByTestId('photo-gallery-error-state');
    expect(within(errorState).getByRole('heading', { level: 1, name: 'Photos' })).toBeTruthy();
    const alert = within(errorState).getByRole('alert');
    expect(alert.textContent).toBe('Network down');
    expect(alert).toHaveClass('bg-dtint', 'text-danger');
    expect(screen.queryByTestId('photo-gallery-upload-fab')).toBeNull();

    await user.click(within(errorState).getByTestId('photo-gallery-error-retry-button'));
    await act(async () => {});

    expect(screen.queryByTestId('photo-gallery-error-state')).toBeNull();
    expect(screen.getByTestId('photo-gallery-subtitle').textContent).toBe(
      '12 photos · shared with Riley'
    );
  });

  // Trace PHOTO-02: the card's own words. The read fails with other words
  // ("Network down"), so the heading is the card's and not the read's message:
  // `fakePhotoStore` falls back to the very sentence the heading uses.
  it('heads the error card "Failed to load photos"', async () => {
    listPhotos.mockRejectedValueOnce(new Error('Network down'));
    await renderGallery();

    const errorState = screen.getByTestId('photo-gallery-error-state');
    const heading = within(errorState).getByRole('heading', { level: 2 });
    expect(heading.textContent).toBe('Failed to load photos');
    expect(within(errorState).getByRole('alert').textContent).toBe('Network down');
  });

  it('offers a "Try Again" button, which reads the list again and shows it', async () => {
    const user = userEvent.setup();
    listPhotos.mockRejectedValueOnce(new Error('Network down'));
    await renderGallery();

    const errorState = screen.getByTestId('photo-gallery-error-state');
    expect(listPhotos).toHaveBeenCalledTimes(1);
    const retry = within(errorState).getByRole('button', { name: 'Try Again' });
    expect(retry.textContent).toBe('Try Again');

    await user.click(retry);
    await act(async () => {});

    // The second read was asked for once and its 12 photos show, before the
    // error state is checked gone.
    expect(listPhotos).toHaveBeenCalledTimes(2);
    expect(screen.getAllByTestId('photo-grid-item')).toHaveLength(12);
    expect(screen.queryByTestId('photo-gallery-error-state')).toBeNull();
  });
});
