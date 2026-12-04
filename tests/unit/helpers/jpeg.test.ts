// @vitest-environment node
// jpegSize runs in Playwright's Node process, never a browser.
import { describe, expect, it } from 'vitest';
import { jpegSize } from '../../support/helpers/jpeg';

/** The two bytes every JPEG starts with. */
const START_OF_IMAGE = [0xff, 0xd8];

/**
 * One segment: FF, its marker byte, a two-byte length that counts itself and
 * the data, then the data.
 */
function segment(marker: number, data: number[]): number[] {
  const length = data.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...data];
}

/** A start-of-frame segment's data: 8-bit samples, the height, the width, one component. */
function frame(width: number, height: number): number[] {
  return [8, height >> 8, height & 0xff, width >> 8, width & 0xff, 1, 1, 0x11, 0];
}

describe('jpegSize', () => {
  it('walks over a segment before the frame and reads the width and height', () => {
    // The first segment's data looks like a frame of 1 by 1: a reader that
    // searched for the marker instead of following the lengths would answer that.
    const bytes = Uint8Array.from([
      ...START_OF_IMAGE,
      ...segment(0xe0, [0xff, 0xc0, 0x00, 0x0b, 8, 0, 1, 0, 1]),
      ...segment(0xc0, frame(2048, 1365)),
    ]);

    expect(jpegSize(bytes)).toEqual({ width: 2048, height: 1365 });
  });

  it('skips the fill bytes a JPEG may put before a marker', () => {
    // Any marker may follow extra FF bytes. A reader that took the byte after
    // the first FF as the marker would read FF as one, and the two bytes after
    // it as a segment's length.
    const bytes = Uint8Array.from([
      ...START_OF_IMAGE,
      0xff,
      0xff,
      ...segment(0xe0, [0, 0]),
      0xff,
      ...segment(0xc0, frame(2048, 1365)),
    ]);

    expect(jpegSize(bytes)).toEqual({ width: 2048, height: 1365 });
  });

  it('throws on bytes that are not a JPEG, naming how they start', () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect(() => jpegSize(png)).toThrow(new Error('jpegSize: not a JPEG (starts 89504e47)'));
  });

  it('throws where a segment should start and none does, naming the byte', () => {
    // After the 6-byte segment at byte 2, byte 8 must be FF and is not.
    const bytes = Uint8Array.from([
      ...START_OF_IMAGE,
      ...segment(0xe0, [0, 0]),
      ...Array.from({ length: 12 }, () => 0x00),
    ]);

    expect(() => jpegSize(bytes)).toThrow(new Error('jpegSize: no segment marker at byte 8'));
  });

  it('throws on a JPEG whose picture data starts with no frame before it', () => {
    // A start-of-scan segment, then picture data that happens to hold a frame's bytes.
    const bytes = Uint8Array.from([
      ...START_OF_IMAGE,
      ...segment(0xda, [1, 1, 0, 0, 0x3f, 0]),
      ...segment(0xc0, frame(2048, 1365)),
    ]);

    expect(() => jpegSize(bytes)).toThrow(new Error('jpegSize: no start-of-frame segment'));
  });
});
