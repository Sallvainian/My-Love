/**
 * PhotoUpload with the real picture check (trace PHOTO-03 and PHOTO-04).
 *
 * The dialog's sibling tests replace `imageCompressionService` with a stand-in
 * that answers whatever the test tells it, so they show the dialog prints the
 * check's answer, not which pictures the check accepts. Here the service is
 * not mocked: a GIF, a WebP and JPEGs on both sides of 25 MB go through the
 * real `validateImageFile`, and the preview step's size line, caption cap and
 * countdown, and the storage warning the store holds, are read off the dialog.
 * The real shrink runs too: with a canvas that gives no drawing context it
 * answers the chosen file, and Upload refuses that file when it is over the 10
 * MB the Photos bucket stores, before anything is sent (DW-692). That error
 * offers Choose in place of Retry, and a photo chosen from it replaces the
 * refused one with the caption kept (DW-706).
 *
 * Every expected figure is written out (25 MB as `25 * 1024 * 1024`, 10 MB as
 * `10 * 1024 * 1024`, the cap as 500), never read from the app's constants,
 * so a changed constant fails.
 *
 * The check reads a file's `type` and `size` alone, so the files hold zeros.
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

vi.mock('motion/react', () => {
  const div = ({ children, ...props }: MotionDivProps) => {
    const { initial: _i, animate: _a, exit: _e, transition: _t, ...rest } = props as Record<
      string,
      unknown
    >;
    return <div {...(rest as HTMLAttributes<HTMLDivElement>)}>{children}</div>;
  };
  return {
    m: { div },
    motion: { div },
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

/** What the dialog reads from the store; a test sets the warning before it renders. */
const store = vi.hoisted(() => ({ storageWarning: null as string | null, uploadPhoto: vi.fn() }));
vi.mock('../../../stores/useAppStore', () => ({
  useAppStore: () => ({ uploadPhoto: store.uploadPhoto, storageWarning: store.storageWarning }),
}));

import { PhotoUpload } from '../PhotoUpload';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const UNSUPPORTED = 'Unsupported file format. Please select a JPEG, PNG, or WebP image.';
const TOO_LARGE = 'File is too large (25.0 MB). Maximum file size is 25 MB.';
const STORAGE_WARNING = 'Storage 80% full - consider deleting old photos';
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
const TOO_LARGE_TO_UPLOAD = 'This photo is too large to upload. Choose a smaller one.';

beforeEach(() => {
  store.storageWarning = null;
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** A file of `size` zero bytes that says it is a `type`. */
function picture(name: string, type: string, size: number): File {
  return new File([new Uint8Array(size)], name, { type });
}

/**
 * Open the dialog and choose `file`. `applyAccept` is off so a GIF reaches the
 * dialog's own check instead of being dropped by the input's accept list.
 */
async function choose(file: File) {
  const user = userEvent.setup({ applyAccept: false });
  const view = render(<PhotoUpload isOpen onClose={vi.fn()} />);
  await user.upload(screen.getByTestId('photo-upload-file-input'), file);
  return { user, dialog: within(screen.getByRole('dialog')), unmount: view.unmount };
}

describe('PhotoUpload: the real picture check', () => {
  it('refuses a GIF with the reason and stays on the select step, and takes a WebP', async () => {
    const { user, dialog } = await choose(picture('scan.gif', 'image/gif', 1024));

    expect(dialog.getByRole('alert')).toHaveTextContent(UNSUPPORTED);
    expect(dialog.getByRole('alert')).toHaveAttribute('data-testid', 'photo-upload-error');
    expect(dialog.getByTestId('photo-upload-select-button')).toBeInTheDocument();
    expect(dialog.queryByTestId('photo-upload-preview-image')).toBeNull();

    await user.upload(
      dialog.getByTestId('photo-upload-file-input'),
      picture('beach.webp', 'image/webp', 1024)
    );

    expect(dialog.getByTestId('photo-upload-preview-image')).toBeInTheDocument();
    expect(dialog.queryByRole('alert')).toBeNull();
  });

  it('takes a JPEG of exactly 25 MB and refuses one byte more', async () => {
    const atLimit = picture('at-limit.jpg', 'image/jpeg', MAX_FILE_SIZE_BYTES);
    expect(atLimit.size).toBe(26_214_400);
    const first = await choose(atLimit);

    expect(first.dialog.getByTestId('photo-upload-preview-image')).toBeInTheDocument();
    expect(first.dialog.queryByRole('alert')).toBeNull();
    first.unmount();

    const overLimit = picture('over-limit.jpg', 'image/jpeg', MAX_FILE_SIZE_BYTES + 1);
    expect(overLimit.size).toBe(26_214_401);
    const { dialog } = await choose(overLimit);

    expect(dialog.getByRole('alert')).toHaveTextContent(TOO_LARGE);
    expect(dialog.getByTestId('photo-upload-select-button')).toBeInTheDocument();
    expect(dialog.queryByTestId('photo-upload-preview-image')).toBeNull();
  });

  it("shows the chosen picture's size and the size it will be shrunk to", async () => {
    // 2.5 MB: the second figure is a tenth of it, in KB.
    const { dialog } = await choose(picture('beach.jpg', 'image/jpeg', 2_621_440));

    expect(dialog.getByTestId('photo-upload-preview-image')).toBeInTheDocument();
    const original = dialog.getByText('Original size: 2.50 MB');
    const shrunk = dialog.getByText('Will compress to ~256 KB');
    // One line holding the two figures and nothing else.
    expect(shrunk.parentElement).toBe(original.parentElement);
    expect(original.parentElement).toHaveTextContent(
      /^Original size: 2\.50 MB\s*Will compress to ~256 KB$/
    );
  });

  it('counts the caption down from 500 and stops it at 500 characters', async () => {
    const { user, dialog } = await choose(picture('beach.jpg', 'image/jpeg', 1024));
    const caption = dialog.getByTestId('photo-upload-caption-input');

    expect(caption).toHaveValue('');
    expect(dialog.getByText('500 characters remaining')).toBeInTheDocument();

    await user.type(caption, 'abcdefghij');

    expect(caption).toHaveValue('abcdefghij');
    expect(dialog.getByText('490 characters remaining')).toBeInTheDocument();

    await user.clear(caption);
    expect(caption).toHaveValue('');
    // 600 characters whose 500th and 501st differ, so the cut is seen exactly.
    const pasted = 'a'.repeat(499) + 'Z' + 'b'.repeat(100);
    expect(pasted).toHaveLength(600);
    await user.click(caption);
    await user.paste(pasted);

    expect(caption).toHaveValue('a'.repeat(499) + 'Z');
    expect((caption as HTMLTextAreaElement).value).toHaveLength(500);
    expect(dialog.getByText('0 characters remaining')).toBeInTheDocument();
  });
});

describe('PhotoUpload: a picture the shrink left over the size the Photos bucket stores', () => {
  beforeEach(() => {
    // The test browser loads no picture: this one reports loaded as soon as it
    // is given a source, for the dialog's own load and the shrink's.
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        width = 4000;
        height = 3000;
        naturalWidth = 4000;
        naturalHeight = 3000;
        private source = '';
        get src() {
          return this.source;
        }
        set src(value: string) {
          this.source = value;
          queueMicrotask(() => this.onload?.());
        }
      }
    );
    // The shrink fails as it does where the canvas gives no drawing context,
    // and the real service then answers the chosen file.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    store.uploadPhoto.mockResolvedValue({ success: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('refuses one byte over 10 MB with the reason, and sends nothing', async () => {
    const overLimit = picture('over-bucket.jpg', 'image/jpeg', PHOTO_MAX_BYTES + 1);
    expect(overLimit.size).toBe(10_485_761);
    const { user, dialog } = await choose(overLimit);

    await user.click(dialog.getByTestId('photo-upload-submit-button'));

    // The error step, with the reason: the signal that Upload has settled.
    expect(await dialog.findByRole('alert')).toHaveTextContent(TOO_LARGE_TO_UPLOAD);
    expect(dialog.getByRole('alert').textContent).toBe(TOO_LARGE_TO_UPLOAD);
    expect(dialog.getByRole('alert')).toHaveAttribute('data-testid', 'photo-upload-error');
    expect(dialog.getByText('Upload failed')).toBeInTheDocument();
    // The shrink did fail and answer the original
    expect(console.warn).toHaveBeenCalledWith(
      '[Compression] Using fallback - returning original file'
    );
    expect(store.uploadPhoto).not.toHaveBeenCalled();
  });

  it('offers Choose in place of Retry, and a photo chosen there replaces the refused one', async () => {
    URL.createObjectURL = vi.fn((file: Blob | MediaSource) => `blob:${(file as File).name}`);
    const refused = picture('over-bucket.jpg', 'image/jpeg', PHOTO_MAX_BYTES + 1);
    const { user, dialog } = await choose(refused);
    await user.type(dialog.getByTestId('photo-upload-caption-input'), 'Our trip');
    await user.click(dialog.getByTestId('photo-upload-submit-button'));
    expect(await dialog.findByRole('alert')).toHaveTextContent(TOO_LARGE_TO_UPLOAD);

    // The too-large error: Cancel and Choose, no Retry.
    const chooseButton = dialog.getByRole('button', { name: 'Choose' });
    expect(chooseButton).toBeVisible();
    expect(chooseButton).toHaveAttribute('data-testid', 'photo-upload-choose');
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(dialog.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(dialog.queryByTestId('photo-upload-retry')).toBeNull();

    // Choose opens the file picker.
    const input = dialog.getByTestId('photo-upload-file-input') as HTMLInputElement;
    const opened = vi.spyOn(input, 'click');
    await user.click(chooseButton);
    expect(opened).toHaveBeenCalledTimes(1);

    // The person picks a smaller photo: the preview shows it, the caption stays.
    const smaller = picture('smaller.jpg', 'image/jpeg', 1024 * 1024);
    await user.upload(input, smaller);

    expect(dialog.queryByRole('alert')).toBeNull();
    expect(dialog.getByText('Add details and upload')).toBeInTheDocument();
    expect(dialog.getByTestId('photo-upload-preview-image')).toHaveAttribute('src', 'blob:smaller.jpg');
    expect(dialog.getByText('Original size: 1.00 MB')).toBeInTheDocument();
    expect(dialog.getByTestId('photo-upload-caption-input')).toHaveValue('Our trip');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:over-bucket.jpg');

    // Upload now sends the new photo, with the caption.
    await user.click(dialog.getByTestId('photo-upload-submit-button'));
    await waitFor(() => expect(store.uploadPhoto).toHaveBeenCalledTimes(1));
    expect(store.uploadPhoto).toHaveBeenCalledWith(
      expect.objectContaining({ file: smaller, filename: 'smaller.jpg', caption: 'Our trip' })
    );
    expect(await dialog.findByText('Photo uploaded!')).toBeInTheDocument();
  });

  it('keeps Choose after a pick from it is rejected, and a valid pick then reaches the preview', async () => {
    URL.createObjectURL = vi.fn((file: Blob | MediaSource) => `blob:${(file as File).name}`);
    const { user, dialog } = await choose(
      picture('over-bucket.jpg', 'image/jpeg', PHOTO_MAX_BYTES + 1)
    );
    await user.type(dialog.getByTestId('photo-upload-caption-input'), 'Our trip');
    await user.click(dialog.getByTestId('photo-upload-submit-button'));
    expect(await dialog.findByRole('alert')).toHaveTextContent(TOO_LARGE_TO_UPLOAD);

    // A GIF picked from Choose is rejected with its own reason.
    await user.click(dialog.getByRole('button', { name: 'Choose' }));
    await user.upload(
      dialog.getByTestId('photo-upload-file-input'),
      picture('scan.gif', 'image/gif', 1024)
    );
    expect(dialog.getByRole('alert').textContent).toBe(UNSUPPORTED);

    // Choose stays, so the person can pick again; Retry does not come back.
    const chooseAgain = dialog.getByRole('button', { name: 'Choose' });
    expect(chooseAgain).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(dialog.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(dialog.queryByTestId('photo-upload-retry')).toBeNull();

    // A valid photo picked then reaches the preview, with the caption kept.
    await user.click(chooseAgain);
    await user.upload(
      dialog.getByTestId('photo-upload-file-input'),
      picture('smaller.jpg', 'image/jpeg', 1024 * 1024)
    );

    expect(dialog.queryByRole('alert')).toBeNull();
    expect(dialog.getByText('Add details and upload')).toBeInTheDocument();
    expect(dialog.getByTestId('photo-upload-preview-image')).toHaveAttribute('src', 'blob:smaller.jpg');
    expect(dialog.getByText('Original size: 1.00 MB')).toBeInTheDocument();
    expect(dialog.getByTestId('photo-upload-caption-input')).toHaveValue('Our trip');
    expect(dialog.getByTestId('photo-upload-submit-button')).toBeVisible();
  });

  it('uploads one of exactly 10 MB as it is', async () => {
    const atLimit = picture('at-bucket.jpg', 'image/jpeg', PHOTO_MAX_BYTES);
    expect(atLimit.size).toBe(10_485_760);
    const { user, dialog } = await choose(atLimit);

    await user.click(dialog.getByTestId('photo-upload-submit-button'));

    await waitFor(() => expect(store.uploadPhoto).toHaveBeenCalledTimes(1));
    expect(console.warn).toHaveBeenCalledWith(
      '[Compression] Using fallback - returning original file'
    );
    expect(store.uploadPhoto).toHaveBeenCalledWith(
      expect.objectContaining({ file: atLimit, filename: 'at-bucket.jpg', mimeType: 'image/jpeg' })
    );
    expect(await dialog.findByText('Photo uploaded!')).toBeInTheDocument();
    expect(dialog.queryByRole('alert')).toBeNull();
  });
});

describe('PhotoUpload: the storage warning', () => {
  it("shows the store's warning in the dialog, and no banner without one", async () => {
    const first = render(<PhotoUpload isOpen onClose={vi.fn()} />);

    // The dialog is on screen before the banner is checked absent.
    expect(screen.getByRole('dialog', { name: 'Upload Photo' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Upload Photo' })).toBeInTheDocument();
    expect(screen.queryByTestId('storage-warning-banner')).toBeNull();
    first.unmount();

    store.storageWarning = STORAGE_WARNING;
    render(<PhotoUpload isOpen onClose={vi.fn()} />);

    const dialog = within(screen.getByRole('dialog', { name: 'Upload Photo' }));
    expect(dialog.getByTestId('storage-warning-banner')).toHaveTextContent(STORAGE_WARNING);
    expect(dialog.getByTestId('storage-warning-banner').textContent).toBe(STORAGE_WARNING);
  });
});
