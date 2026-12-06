/**
 * An Image whose load always succeeds, so a component that reads a picked
 * file's size through `new Image()` reaches its next step. Installed with
 * `vi.stubGlobal('Image', LoadingImage)`. It imports nothing, so a Vitest test
 * loads it as it does `love-note-sentences.ts`.
 */
export class LoadingImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 10;
  naturalHeight = 10;
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}
