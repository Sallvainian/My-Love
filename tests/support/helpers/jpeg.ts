/**
 * Reading a JPEG's size from its bytes, for a test that checks what the app
 * uploaded.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel. The module
 * imports nothing of Playwright, so a unit test can load it
 * (`tests/unit/helpers/jpeg.test.ts`).
 */

/**
 * The width and height of a JPEG, read from its start-of-frame segment. For a
 * test that checks what the app uploaded: throws on bytes that are not a JPEG
 * (they do not start FF D8 FF) or that hold no frame.
 */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } {
  const jpeg = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) {
    throw new Error(`jpegSize: not a JPEG (starts ${jpeg.subarray(0, 4).toString('hex')})`);
  }
  // After the start-of-image marker, segments follow one another: FF, a marker
  // byte, then a two-byte length that counts itself and the segment's data.
  let offset = 2;
  while (offset + 9 <= jpeg.length) {
    if (jpeg[offset] !== 0xff) {
      throw new Error(`jpegSize: no segment marker at byte ${offset}`);
    }
    const marker = jpeg[offset + 1];
    // Any marker may follow fill bytes, extra FFs: this FF is one, so step past it.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // A start-of-frame marker is C0 to CF, except C4 (Huffman tables), C8
    // (reserved) and CC (arithmetic conditioning), which share the range.
    const startOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (startOfFrame) {
      // Length (2), sample precision (1), then height and width, two bytes each.
      return { height: jpeg.readUInt16BE(offset + 5), width: jpeg.readUInt16BE(offset + 7) };
    }
    if (marker === 0xda) break; // start of scan: the picture data, past every frame header
    offset += 2 + jpeg.readUInt16BE(offset + 2);
  }
  throw new Error('jpegSize: no start-of-frame segment');
}
