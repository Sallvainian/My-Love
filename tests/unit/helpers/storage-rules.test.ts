// @vitest-environment node
// storedObject runs in Playwright's Node process, never a browser.
import { describe, expect, it, vi } from 'vitest';
import type { TypedSupabaseClient } from '../../support/factories';
import { storedObject } from '../../support/helpers/storage-rules';

/** A service client whose bucket lists `objects` for every folder, and the `list` spy. */
function clientListing(objects: { name: string; metadata: { size: number; mimetype: string } }[]) {
  const list = vi.fn().mockResolvedValue({ data: objects, error: null });
  const from = vi.fn().mockReturnValue({ list });
  return { client: { storage: { from } } as unknown as TypedSupabaseClient, from, list };
}

const PNG = { size: 68, mimetype: 'image/png' };

describe('storedObject', () => {
  it("lists a file's own folder for its name", async () => {
    const { client, from, list } = clientListing([{ name: 'picture.png', metadata: PNG }]);

    expect(await storedObject(client, 'photos', 'user-1/album/picture.png')).toEqual(PNG);
    expect(from).toHaveBeenCalledWith('photos');
    expect(list).toHaveBeenCalledWith('user-1/album', { search: 'picture.png' });
  });

  it("lists the bucket's top level for a path with no folder", async () => {
    const { client, list } = clientListing([{ name: 'picture.png', metadata: PNG }]);

    expect(await storedObject(client, 'photos', 'picture.png')).toEqual(PNG);
    expect(list).toHaveBeenCalledWith('', { search: 'picture.png' });
  });

  it('answers null when the folder holds only another file whose name contains this one', async () => {
    const { client } = clientListing([{ name: 'my-picture.png', metadata: PNG }]);

    expect(await storedObject(client, 'photos', 'user-1/picture.png')).toBeNull();
  });
});
