/**
 * imageCompressionService: the real picture check and the real shrinking
 * (trace NOTES-11, NOTES-12).
 *
 * Nothing of the service is mocked. The check reads only a file's type and
 * size, so its files are built with real bytes. The shrinking needs a browser
 * to decode a picture and draw it, which the unit environment cannot do, so
 * only that is stood in: `Image` (it "loads" at a size the test names),
 * `URL.createObjectURL` and `URL.revokeObjectURL` (the address the picture is
 * loaded from), the canvas's 2D context and its `toBlob`. The size arithmetic,
 * the output type and the quality all come from the real `compressImage`; a
 * real browser runs the whole of it in
 * `tests/e2e/notes/love-notes-picture-shrink.spec.ts`.
 *
 * Every expected value is a literal, never the app's constant: a constant
 * that moved would move the test with it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageCompressionService } from '../imageCompressionService';

const MB = 1024 * 1024;

/** A file of `size` zero bytes: the check reads the type and the size alone. */
const fileOf = (type: string, name: string, size = 4) =>
  new File([new Uint8Array(size)], name, { type });

/**
 * Stands in for the browser decoding a picture: an `Image` that loads, one
 * microtask after its `src` is set, at the size given.
 */
function imageOf(width: number, height: number) {
  return class {
    width = width;
    height = height;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    #src = '';
    get src() {
      return this.#src;
    }
    set src(value: string) {
      this.#src = value;
      queueMicrotask(() => this.onload?.());
    }
  };
}

describe('imageCompressionService.validateImageFile', () => {
  it('accepts a JPEG, a PNG and a WebP, and refuses a GIF with the unsupported-format sentence', () => {
    expect(imageCompressionService.validateImageFile(fileOf('image/jpeg', 'p.jpg'))).toEqual({
      valid: true,
    });
    expect(imageCompressionService.validateImageFile(fileOf('image/png', 'p.png'))).toEqual({
      valid: true,
    });
    expect(imageCompressionService.validateImageFile(fileOf('image/webp', 'p.webp'))).toEqual({
      valid: true,
    });

    expect(imageCompressionService.validateImageFile(fileOf('image/gif', 'p.gif'))).toEqual({
      valid: false,
      error: 'Unsupported file format. Please select a JPEG, PNG, or WebP image.',
    });
  });

  it('accepts a JPEG of exactly 25 MB and refuses one a byte larger with the too-large sentence', () => {
    const atLimit = fileOf('image/jpeg', 'limit.jpg', 25 * 1024 * 1024);
    const overLimit = fileOf('image/jpeg', 'over.jpg', 25 * 1024 * 1024 + 1);
    expect(atLimit.size).toBe(26_214_400);
    expect(overLimit.size).toBe(26_214_401);

    const accepted = imageCompressionService.validateImageFile(atLimit);
    expect(accepted.valid).toBe(true);
    expect(accepted.error).toBeUndefined();

    expect(imageCompressionService.validateImageFile(overLimit)).toEqual({
      valid: false,
      error: 'File is too large (25.0 MB). Maximum file size is 25 MB.',
    });
  });
});

describe('imageCompressionService.compressImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the canvas once for a JPEG at quality 0.8, on a canvas at most 2048 pixels a side', async () => {
    const picture = fileOf('image/png', 'big.png', 3 * MB);
    const canvasBlob = new Blob(['what the canvas made'], { type: 'image/jpeg' });
    /** The canvas's size at each `toBlob` call. */
    const canvasSizes: Array<{ width: number; height: number }> = [];
    const drawImage = vi.fn();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:picture');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation(function (this: HTMLCanvasElement, callback: BlobCallback) {
        canvasSizes.push({ width: this.width, height: this.height });
        callback(canvasBlob);
      });

    // A 4000 by 3000 picture: the wider side comes down to 2048.
    vi.stubGlobal('Image', imageOf(4000, 3000));
    const wide = await imageCompressionService.compressImage(picture);

    expect(toBlob).toHaveBeenCalledTimes(1);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8);
    expect(canvasSizes).toEqual([{ width: 2048, height: 1536 }]);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2048, 1536);
    expect(wide.blob).toBe(canvasBlob);
    expect(wide).toEqual({
      blob: canvasBlob,
      width: 2048,
      height: 1536,
      originalSize: 3 * MB,
      compressedSize: canvasBlob.size,
    });
    expect(wide.fallbackUsed).toBeUndefined();

    // A 3000 by 4000 picture: the taller side comes down to 2048.
    toBlob.mockClear();
    vi.stubGlobal('Image', imageOf(3000, 4000));
    const tall = await imageCompressionService.compressImage(picture);

    expect(toBlob).toHaveBeenCalledTimes(1);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8);
    expect(canvasSizes).toEqual([
      { width: 2048, height: 1536 },
      { width: 1536, height: 2048 },
    ]);
    expect(tall.blob).toBe(canvasBlob);
    expect(tall).toMatchObject({ width: 1536, height: 2048 });
    expect(tall.fallbackUsed).toBeUndefined();
    // The fallback, which hands the file back untouched, logs its failure.
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
