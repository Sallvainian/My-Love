/**
 * ImagePreview Component
 *
 * Shows a preview of the selected image before sending in MessageInput.
 * Displays thumbnail, file size estimate, and compression indicator.
 *
 * Props:
 * - file: The selected image file
 * - onRemove: Callback to remove the selected image
 * - isCompressing: Whether compression is in progress
 */

import { motion } from 'motion/react';
import { LoaderCircle, X } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import { IMAGE_VALIDATION } from '../../config/images';
import { imageCompressionService } from '../../services/imageCompressionService';

interface ImagePreviewProps {
  file: File;
  onRemove: () => void;
  isCompressing?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ImagePreviewComponent({ file, onRemove, isCompressing = false }: ImagePreviewProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Create preview URL from file with error handling
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;

    const schedulePreviewUpdate = (nextUrl: string | null) => {
      queueMicrotask(() => {
        if (!cancelled) {
          setPreviewUrl(nextUrl);
        }
      });
    };

    try {
      url = URL.createObjectURL(file);
      schedulePreviewUpdate(url);
    } catch (error) {
      console.error('[ImagePreview] Failed to create preview URL:', error);
      schedulePreviewUpdate(null);
    }

    return () => {
      cancelled = true;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [file]);

  // Calculate sizes
  const originalSize = file.size;
  const estimatedCompressedSize = useMemo(
    () => imageCompressionService.estimateCompressedSize(file),
    [file]
  );

  // Determine if file is large enough to show compression indicator
  const showCompressionIndicator =
    originalSize > IMAGE_VALIDATION.COMPRESSION_INDICATOR_THRESHOLD_BYTES;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      // `self-start`: the composer is a flex column, which would stretch this to
      // the row's width
      className="relative inline-block self-start"
      data-testid="image-preview"
    >
      {/* Image thumbnail. `w-fit`: the box is the picture's size, also under a
          size line wider than a narrow picture. `min-h-8 min-w-8`: a picture
          drawn narrower or flatter than the remove button (24px, 4px from the
          edge) sits in the middle of a box that still holds the button, which
          the box would otherwise cut off. */}
      <div className="relative flex min-h-8 w-fit min-w-8 items-center justify-center overflow-hidden rounded-[14px] border border-line bg-card2">
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Selected image preview"
            className="max-h-37.5 max-w-50 object-cover"
          />
        )}

        {/* Remove button */}
        <button
          type="button"
          onClick={onRemove}
          disabled={isCompressing}
          aria-label="Remove selected image"
          className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white transition-colors hover:bg-black/80 focus:ring-2 focus:ring-white focus:outline-hidden disabled:opacity-50"
        >
          <X size={16} aria-hidden="true" />
        </button>

        {/* Compression/uploading overlay: the spinner alone, which fits the
            narrowest picture. Its word is on the size line below, outside
            this box, which cuts off what does not fit. */}
        {isCompressing && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-black/40 text-white"
            aria-hidden="true"
          >
            <LoaderCircle className="animate-spin" size={16} />
          </div>
        )}
      </div>

      {/* File size info */}
      <div className="mt-1 flex items-center gap-2 text-xs text-muted">
        <span data-testid="image-preview-original-size">{formatFileSize(originalSize)}</span>
        <span>→</span>
        <span className="text-good" data-testid="image-preview-compressed-size">
          ~{formatFileSize(estimatedCompressedSize)}
        </span>
        {showCompressionIndicator && !isCompressing && (
          <span className="text-muted" data-testid="image-preview-large-file">
            (large file)
          </span>
        )}
        {isCompressing && (
          <span role="status" aria-live="polite">
            Compressing...
          </span>
        )}
      </div>
    </motion.div>
  );
}

export const ImagePreview = memo(ImagePreviewComponent);
