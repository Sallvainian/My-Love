/**
 * LoveNoteMessage — held pictures (epic 15, story 15.2)
 *
 * A picture saved on this device is held loaded in memory (`heldImages.ts`), so
 * a row that mounts starts with it: the picture on its first render, no loading
 * box, no cache read. A picture the row fetches itself shows through a URL of
 * the row's own, revoked on unmount, and is also held for the rows that mount
 * later. Sign-out releases every held picture.
 *
 * `Image` is a stand-in a test loads (`heldImagesFixture.ts`): a held picture
 * is answered only once it has loaded (DW-632), and no test environment loads
 * a blob.
 */

import { act, render, screen, waitFor } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FakeImage,
  holdLoadedImage,
  loadImages,
  stubImage,
} from '../../../../tests/unit/services/heldImagesFixture';
import { heldImageUrl, holdImage, releaseAllImages } from '../../../services/heldImages';
import type { LoveNote } from '../../../types/models';
import { LoveNoteMessage } from '../LoveNoteMessage';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

const mockGetSignedImageUrl = vi.fn();
const mockDownloadLoveNoteImage = vi.fn();
vi.mock('../../../services/loveNoteImageService', () => ({
  getSignedImageUrl: (...args: unknown[]) => mockGetSignedImageUrl(...args),
  downloadLoveNoteImage: (path: string) => mockDownloadLoveNoteImage(path),
}));

const mockReadCachedImage = vi.fn();
const mockWriteCachedImage = vi.fn();
vi.mock('../../../services/imageCache', () => ({
  readCachedImage: (userId: string, path: string) => mockReadCachedImage(userId, path),
  writeCachedImage: (userId: string, path: string, blob: Blob) =>
    mockWriteCachedImage(userId, path, blob),
}));

const storeState = { userId: null as string | null, authSessionVersion: 1 };
vi.mock('../../../stores/useAppStore', () => ({
  useAppStore: Object.assign(
    (selector: (state: typeof storeState) => unknown) => selector(storeState),
    { subscribe: () => () => {} }
  ),
}));

vi.mock('../FullScreenImageViewer', () => ({ FullScreenImageViewer: () => null }));

/** A promise the test settles by hand, at the point it chooses. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('LoveNoteMessage held pictures', () => {
  const USER = 'user-123';
  const PATH = 'partner-456/1705315800000-uuid.jpg';
  const imageMessage: LoveNote = {
    id: 'msg-1',
    from_user_id: 'partner-456',
    to_user_id: USER,
    content: 'Hello love!',
    created_at: '2024-01-15T10:30:00Z',
    image_url: PATH,
  };
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    // The held pictures are module state: a test never inherits the last one's
    releaseAllImages();
    stubImage();
    storeState.userId = USER;
    storeState.authSessionVersion = 1;
    createObjectURL = vi.fn(() => 'blob:http://localhost/cached-image');
    revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectURL as unknown as typeof URL.revokeObjectURL;
    mockReadCachedImage.mockResolvedValue(null);
    mockWriteCachedImage.mockResolvedValue(undefined);
    mockDownloadLoveNoteImage.mockRejectedValue(new Error('Failed to download image'));
    mockGetSignedImageUrl.mockResolvedValue({
      url: 'https://storage.example.com/signed.jpg',
      expiresAt: 0,
    });
  });

  afterEach(() => {
    releaseAllImages();
    vi.unstubAllGlobals();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it('revokes its own URL when the note unmounts, and keeps the held picture', async () => {
    // The row shows the blob through a URL of its own; the held one is the
    // module's, for the rows that mount later
    createObjectURL
      .mockReturnValueOnce('blob:http://localhost/row-image')
      .mockReturnValueOnce('blob:http://localhost/held-image');
    mockReadCachedImage.mockResolvedValue(new Blob(['cached']));

    const { unmount } = render(
      <LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />
    );
    // The row holds the blob, and the held picture then loads
    await waitFor(() => expect(FakeImage.all).toHaveLength(1));
    loadImages();
    expect(heldImageUrl(USER, PATH)).not.toBeNull();
    expect(screen.getByRole('img', { name: /image from partner/i })).toHaveAttribute(
      'src',
      'blob:http://localhost/row-image'
    );

    unmount();

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/row-image');
    expect(revokeObjectURL).not.toHaveBeenCalledWith('blob:http://localhost/held-image');
    expect(heldImageUrl(USER, PATH)).toBe('blob:http://localhost/held-image');
  });

  it('a picture a row held is revoked and forgotten by releaseAllImages', async () => {
    createObjectURL
      .mockReturnValueOnce('blob:http://localhost/row-image')
      .mockReturnValueOnce('blob:http://localhost/held-image');
    mockReadCachedImage.mockResolvedValue(new Blob(['cached']));

    render(<LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />);
    await waitFor(() => expect(FakeImage.all).toHaveLength(1));
    loadImages();
    expect(heldImageUrl(USER, PATH)).not.toBeNull();

    releaseAllImages();

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/held-image');
    expect(heldImageUrl(USER, PATH)).toBeNull();
  });

  it('starts a held picture on its first render: no loading box, no read', async () => {
    holdLoadedImage(USER, PATH, new Blob(['cached']));

    render(<LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />);

    // Synchronously, before any effect or promise has settled: the held URL, not
    // deferred, and decoded off the frame, never synchronously: a held picture is
    // the full-size original, and WebKit decodes a `decoding="sync"` one on the
    // main thread inside the frame that draws it, so a tap waited for it
    const picture = screen.getByRole('img', { name: /image from partner/i });
    expect(picture).toHaveAttribute('src', 'blob:http://localhost/cached-image');
    expect(picture).toHaveAttribute('decoding', 'async');
    expect(picture).not.toHaveAttribute('loading');
    expect(screen.queryByTestId('love-note-image-loading')).not.toBeInTheDocument();

    // And the effect has nothing to do: no cache read, download or signed URL
    await act(async () => {});
    expect(mockReadCachedImage).not.toHaveBeenCalled();
    expect(mockDownloadLoveNoteImage).not.toHaveBeenCalled();
    expect(mockGetSignedImageUrl).not.toHaveBeenCalled();
    expect(screen.getByRole('img', { name: /image from partner/i })).toBeInTheDocument();
  });

  it('starts a picture that is not held on the loading box, then reads the cache', async () => {
    const read = deferred<Blob | null>();
    mockReadCachedImage.mockReturnValue(read.promise);

    render(<LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />);

    // On the first render: the box, no picture, while the cache is read
    expect(screen.getByTestId('love-note-image-loading')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /image from partner/i })).not.toBeInTheDocument();
    expect(mockReadCachedImage).toHaveBeenCalledWith(USER, PATH);

    await act(async () => {
      read.resolve(new Blob(['cached']));
      await read.promise;
    });
    expect(await screen.findByRole('img', { name: /image from partner/i })).toBeInTheDocument();
    expect(screen.queryByTestId('love-note-image-loading')).not.toBeInTheDocument();
  });

  it('starts a held picture that is still loading on the loading box (DW-632)', async () => {
    holdImage(USER, PATH, new Blob(['cached']));
    const read = deferred<Blob | null>();
    mockReadCachedImage.mockReturnValue(read.promise);
    createObjectURL.mockReturnValue('blob:http://localhost/row-image');

    render(<LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />);

    // On the first render: the box and no picture, as for one that is not held
    expect(screen.getByTestId('love-note-image-loading')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /image from partner/i })).not.toBeInTheDocument();
    expect(mockReadCachedImage).toHaveBeenCalledWith(USER, PATH);

    // The row then shows the blob through its own URL, on its usual path
    await act(async () => {
      read.resolve(new Blob(['cached']));
      await read.promise;
    });
    const picture = await screen.findByRole('img', { name: /image from partner/i });
    expect(picture).toHaveAttribute('src', 'blob:http://localhost/row-image');
    expect(picture).toHaveAttribute('loading', 'lazy');
    expect(screen.queryByTestId('love-note-image-loading')).not.toBeInTheDocument();
    // One held picture still: the row's read did not hold it a second time
    expect(FakeImage.all).toHaveLength(1);
  });

  it("never starts on another account's held picture", async () => {
    holdLoadedImage('someone-else', PATH, new Blob(['theirs']));
    const read = deferred<Blob | null>();
    mockReadCachedImage.mockReturnValue(read.promise);

    render(<LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />);

    expect(screen.getByTestId('love-note-image-loading')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /image from partner/i })).not.toBeInTheDocument();
    expect(mockReadCachedImage).toHaveBeenCalledWith(USER, PATH);
    await act(async () => {
      read.resolve(null);
      await read.promise;
    });
  });

  it('holds the downloaded picture too, so the next row for it starts with it', async () => {
    mockDownloadLoveNoteImage.mockResolvedValue(new Blob(['downloaded']));
    createObjectURL
      .mockReturnValueOnce('blob:http://localhost/row-image')
      .mockReturnValueOnce('blob:http://localhost/held-image');

    const { unmount } = render(
      <LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />
    );

    expect(await screen.findByRole('img', { name: /image from partner/i })).toBeInTheDocument();
    loadImages();
    expect(heldImageUrl(USER, PATH)).toBe('blob:http://localhost/held-image');
    unmount();

    // The next row for it starts on the held picture, with no read or download
    mockDownloadLoveNoteImage.mockClear();
    render(<LoveNoteMessage message={imageMessage} isOwnMessage={false} senderName="Partner" />);
    expect(screen.getByRole('img', { name: /image from partner/i })).toHaveAttribute(
      'src',
      'blob:http://localhost/held-image'
    );
    expect(screen.queryByTestId('love-note-image-loading')).not.toBeInTheDocument();
    expect(mockDownloadLoveNoteImage).not.toHaveBeenCalled();
  });
});
