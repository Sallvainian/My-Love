/**
 * Photo tile image — the reduced copy of a photo that a gallery tile draws.
 *
 * A photo is stored at up to 2048 px a side (`imageCompressionService.ts`), but
 * a tile is a third of the gallery's width. A tile that starts on a held
 * picture draws it in the frame it is inserted (`decoding="sync"` in
 * `PhotoGridItem.tsx`, so a saved photo never shows grey or fades in), and
 * WebKit (Safari and the iOS shell) decodes such a picture on the main thread
 * inside that frame. Twenty 2048 x 1536 originals held up the frame that opens
 * Photos; copies whose shorter side is `TILE_SHORT_SIDE` do not.
 *
 * `TILE_SHORT_SIDE` covers the largest tile the app draws at full sharpness: a
 * tile on the unfolded iPhone Duo in landscape is about 270 pt square, 810
 * device pixels at 3x, and a 4:3 photo is cropped to its shorter side.
 *
 * - `makeTileImage(blob)` — the tile copy of a photo's image: a JPEG whose
 *   shorter side is `TILE_SHORT_SIDE`, or `blob` itself when it is no larger
 *   than that already or is not a JPEG (a PNG's transparency would turn black).
 *   `null` when the browser cannot make one (no decode or canvas, as in unit
 *   tests, or a picture that does not decode): the caller then uses the
 *   original. Never throws.
 *
 * The copy is saved beside the original in its image-cache row
 * (`imageCache.ts`), so it is made once per photo; `photoTileCopy.ts` reads
 * and saves it.
 */
import { logger } from '../utils/logger';

/** The shorter side, in pixels, of the copy a tile draws. */
export const TILE_SHORT_SIDE = 768;

/** JPEG quality of the copy. */
const TILE_QUALITY = 0.85;

export async function makeTileImage(blob: Blob): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  if (blob.type !== 'image/jpeg') return blob;
  const image = new Image();
  if (typeof image.decode !== 'function') return null;
  const url = URL.createObjectURL(blob);
  let canvas: HTMLCanvasElement | null = null;
  try {
    image.src = url;
    // Decoded before it is drawn, off the main thread where the browser can.
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) return null;
    const scale = TILE_SHORT_SIDE / Math.min(width, height);
    if (scale >= 1) return blob;
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const drawn = canvas;
    return await new Promise<Blob | null>((resolve) => {
      drawn.toBlob(resolve, 'image/jpeg', TILE_QUALITY);
    });
  } catch (error) {
    logger.debug('[photoTileImage] Could not make a tile image', error);
    return null;
  } finally {
    URL.revokeObjectURL(url);
    // Let go of the canvas's pixels now rather than when it is collected.
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
