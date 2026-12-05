/**
 * PhotoUpload offline (ticket 11, CAP-4): Upload is refused before the image
 * is compressed or any request goes out, with the reason in the dialog's error
 * block. Retry returns to the preview with the same file.
 *
 * The offline refusal and a failed upload keep Retry, where sending the same
 * photo again is right; only the too-large error offers Choose instead
 * (DW-706, PhotoUpload.realCheck.test.tsx).
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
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

const uploadPhoto = vi.hoisted(() => vi.fn());
vi.mock('../../../stores/useAppStore', () => ({
  useAppStore: () => ({ uploadPhoto, storageWarning: null }),
}));

const compressImage = vi.hoisted(() => vi.fn());
vi.mock('../../../services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: () => ({ valid: true }),
    compressImage,
  },
}));

import { PhotoUpload } from '../PhotoUpload';

const OFFLINE = 'You are offline. Photos need a connection to upload.';

async function pickPhoto(user: UserEvent) {
  const input = screen.getByTestId('photo-upload-file-input') as HTMLInputElement;
  await user.upload(input, new File(['x'], 'beach.jpg', { type: 'image/jpeg' }));
}

/** Pick a photo, go offline, and press Upload. */
async function refuseOffline(user: UserEvent) {
  render(<PhotoUpload isOpen onClose={vi.fn()} />);
  await pickPhoto(user);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

  await user.click(screen.getByTestId('photo-upload-submit-button'));
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PhotoUpload offline', () => {
  it('refuses Upload with the offline reason; nothing is compressed or uploaded', async () => {
    const user = userEvent.setup();
    await refuseOffline(user);

    expect(screen.getByTestId('photo-upload-error')).toHaveTextContent(OFFLINE);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(compressImage).not.toHaveBeenCalled();
    expect(uploadPhoto).not.toHaveBeenCalled();
  });

  it('Retry after an offline refusal returns to the preview with the same photo', async () => {
    const user = userEvent.setup();
    await refuseOffline(user);
    expect(screen.getByTestId('photo-upload-error')).toHaveTextContent(OFFLINE);

    // Retry returns to the preview with the same photo, ready to upload.
    await user.click(screen.getByTestId('photo-upload-retry'));
    expect(screen.queryByTestId('photo-upload-error')).not.toBeInTheDocument();
    expect(screen.getByTestId('photo-upload-preview-image')).toBeInTheDocument();
  });

  it('the offline refusal shows Retry, not Choose', async () => {
    const user = userEvent.setup();
    await refuseOffline(user);
    expect(screen.getByTestId('photo-upload-error')).toHaveTextContent(OFFLINE);

    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Choose' })).toBeNull();
    expect(screen.queryByTestId('photo-upload-choose')).toBeNull();
  });

  it('a failed upload shows Retry, not Choose, and Retry keeps the same photo', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    compressImage.mockResolvedValue({ blob: new Blob(['x'], { type: 'image/jpeg' }), width: 1, height: 1 });
    uploadPhoto.mockResolvedValue({ success: false, error: 'Upload failed - no photo returned' });
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        naturalWidth = 1;
        naturalHeight = 1;
        set src(_v: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
    );
    try {
      render(<PhotoUpload isOpen onClose={vi.fn()} />);
      await pickPhoto(user);
      await user.click(screen.getByTestId('photo-upload-submit-button'));

      expect(await screen.findByTestId('photo-upload-error')).toHaveTextContent(
        'Upload failed - no photo returned'
      );
      expect(uploadPhoto).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Choose' })).toBeNull();
      expect(screen.queryByTestId('photo-upload-choose')).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(screen.queryByTestId('photo-upload-error')).not.toBeInTheDocument();
      expect(screen.getByTestId('photo-upload-preview-image')).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('online, Upload compresses and uploads as before', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    compressImage.mockResolvedValue({ blob: new Blob(['x'], { type: 'image/jpeg' }), width: 1, height: 1 });
    uploadPhoto.mockResolvedValue({ success: true });
    // The component waits for the preview image to load before compressing.
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        naturalWidth = 1;
        naturalHeight = 1;
        set src(_v: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
    );
    try {
      render(<PhotoUpload isOpen onClose={vi.fn()} />);
      await pickPhoto(user);

      await user.click(screen.getByTestId('photo-upload-submit-button'));

      await waitFor(() => expect(uploadPhoto).toHaveBeenCalledTimes(1));
      expect(compressImage).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('photo-upload-error')).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
