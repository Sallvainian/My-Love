/**
 * Shared TanStack Virtual helpers for the Love Notes thread tests.
 *
 * Two ways to run `MessageList` without a browser:
 *
 * - The fake:
 *   `vi.mock('@tanstack/react-virtual', async () => (await import('./threadListKit')).virtualizerMock)`.
 *   Its `useVirtualizer` records the options of every render (`thread.options`,
 *   `thread.renders`) and returns one fake instance per test (`thread.instance`,
 *   reset by `resetThread` in `beforeEach`). The instance draws the rows a test
 *   puts in view (`showKeys`, every row by default), keyed with the list's own
 *   `getItemKey`, and hands out its methods as `vi.fn`. A scroll is a call to
 *   `reportRange`, and the list reaching or leaving its end a call to
 *   `reportAtEnd`: both call the list's `onChange` as the library does, with
 *   the instance's `range` and `isAtEnd()` as they then stand.
 * - The real library in the test DOM, which lays nothing out: `stubThreadSize()`
 *   gives the scroller a height and each row one, so the library draws its rows.
 */
import { act } from '@testing-library/react';
import type { VirtualItem, Virtualizer } from '@tanstack/react-virtual';
import { onTestFinished, vi } from 'vitest';
import type { NoteThreadPlace } from '../../../stores/slices/notesSlice';

/** The options of `useVirtualizer` the fake reads and the tests check. */
export interface ThreadOptions {
  count: number;
  getItemKey: (index: number) => string | number | bigint;
  paddingStart?: number;
  paddingEnd?: number;
  anchorTo?: 'start' | 'end';
  followOnAppend?: unknown;
  enabled?: boolean;
  initialOffset?: number | (() => number);
  initialMeasurementsCache?: VirtualItem[];
  onChange?: (instance: Virtualizer<HTMLDivElement, Element>, sync: boolean) => void;
}

/** The height the fake gives every row. */
const ROW_HEIGHT = 80;

/** The measured rows the fake's `takeSnapshot` hands back. */
export const MEASUREMENTS: VirtualItem[] = [
  { key: 'note-1', index: 0, start: 120, end: 200, size: 80, lane: 0 },
  { key: 'note-2', index: 1, start: 200, end: 280, size: 80, lane: 0 },
];

/** The scroll offset the fake reports until a test sets another. */
export const SCROLL_OFFSET = 1234;

/**
 * A place a reply's box keeps, at the width the test DOM gives every element
 * (0): a list mounted with it opens from its offset and measured rows, as on a
 * Back at the tap's width.
 */
export const KEPT_PLACE: NoteThreadPlace = {
  offset: SCROLL_OFFSET,
  measurements: MEASUREMENTS,
  noteId: 'note-1',
  width: 0,
};

function makeInstance() {
  const instance = {
    /** The rows in view, from 0 at the oldest note, as `onChange` reads it */
    range: null as { startIndex: number; endIndex: number } | null,
    scrollOffset: SCROLL_OFFSET as number | null,
    /** What `isAtEnd()` answers */
    atEnd: false,
    isAtEnd: vi.fn(() => instance.atEnd),
    scrollToEnd: vi.fn(),
    scrollToIndex: vi.fn(),
    takeSnapshot: vi.fn(() => MEASUREMENTS),
    measureElement: vi.fn(),
    /** Written by the list, as the library's docs show */
    shouldAdjustScrollPositionOnItemSizeChange: undefined as unknown,
    getVirtualItems(): VirtualItem[] {
      const options = thread.options;
      if (!options || options.enabled === false) return [];
      const start = options.paddingStart ?? 0;
      const items: VirtualItem[] = [];
      for (let index = 0; index < options.count; index++) {
        const key = options.getItemKey(index) as VirtualItem['key'];
        if (thread.visibleKeys && !thread.visibleKeys.has(key)) continue;
        const top = start + index * ROW_HEIGHT;
        items.push({ key, index, start: top, end: top + ROW_HEIGHT, size: ROW_HEIGHT, lane: 0 });
      }
      return items;
    },
    getTotalSize() {
      const options = thread.options;
      if (!options) return 0;
      return (
        (options.paddingStart ?? 0) + options.count * ROW_HEIGHT + (options.paddingEnd ?? 0)
      );
    },
  };
  return instance;
}

/** The fake instance `useVirtualizer` returns. */
export type FakeVirtualizer = ReturnType<typeof makeInstance>;

/** What the fake recorded, shared with the test through module state. */
export const thread = {
  /** The options the list was last rendered with */
  options: undefined as ThreadOptions | undefined,
  /** The options of every render, in order */
  renders: [] as ThreadOptions[],
  /** The one instance of this test */
  instance: makeInstance(),
  /**
   * The row keys (`getItemKey`) to draw; every row when null. Rows outside it
   * unmount, as the library's do once scrolled out of range.
   */
  visibleKeys: null as Set<string | number | bigint> | null,
};

/** Forget what the last test did. Call from `beforeEach`. */
export function resetThread() {
  thread.options = undefined;
  thread.renders = [];
  thread.instance = makeInstance();
  thread.visibleKeys = null;
}

/**
 * Only the rows of these keys (note ids) are in view; the list mounts and
 * unmounts rows to match.
 */
export function showKeys(...keys: string[]) {
  thread.visibleKeys = new Set(keys);
}

function useVirtualizer(options: ThreadOptions) {
  thread.options = options;
  thread.renders.push(options);
  return thread.instance;
}

/** The module `vi.mock('@tanstack/react-virtual', ...)` returns. */
export const virtualizerMock = { useVirtualizer };

/** The library's report of a change, with the instance's range and end as they now stand. */
function reportChange() {
  const { options } = thread;
  if (!options) throw new Error('the list has not rendered');
  const instance = thread.instance as unknown as Virtualizer<HTMLDivElement, Element>;
  act(() => options.onChange?.(instance, false));
}

/**
 * The reader's view now starts `row` rows below the oldest note (0 is the top),
 * as the library reports a scroll: `range` from 0 at the oldest note, through
 * `onChange`.
 */
export function reportRange(row: number, rowsShown = 6) {
  thread.instance.range = { startIndex: row, endIndex: row + rowsShown - 1 };
  reportChange();
}

/** The list reaches its end (true) or the reader leaves it (false), as `isAtEnd()` reports it. */
export function reportAtEnd(atEnd: boolean) {
  thread.instance.atEnd = atEnd;
  reportChange();
}

/** The `followOnAppend` the list was last rendered with. */
export function followOnAppendNow() {
  return thread.options?.followOnAppend;
}

/**
 * Gives the thread's wrapper (`virtualized-list`) a width, which the test
 * DOM leaves at 0, for a Back at another width than the tap's. Undone by
 * `vi.restoreAllMocks()`, or alone by the returned spy's `mockRestore()`.
 */
export function stubThreadWidth(width: number) {
  const clientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
  return vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement
  ) {
    if (this.dataset.testid === 'virtualized-list') return width;
    return clientWidth?.get?.call(this) ?? 0;
  });
}

/**
 * A stand-in `ResizeObserver` that can fire (the test setup's never does), for
 * the list's own observer of its wrapper. Undone by `vi.unstubAllGlobals()`.
 */
const observed = new Map<Element, Set<ResizeObserverCallback>>();

export function stubResizeObserver() {
  observed.clear();
  class StandInResizeObserver {
    private readonly targets = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.targets.add(target);
      if (!observed.has(target)) observed.set(target, new Set());
      observed.get(target)!.add(this.callback);
    }
    unobserve(target: Element) {
      this.targets.delete(target);
      observed.get(target)?.delete(this.callback);
    }
    disconnect() {
      for (const target of this.targets) observed.get(target)?.delete(this.callback);
      this.targets.clear();
    }
  }
  vi.stubGlobal('ResizeObserver', StandInResizeObserver);
}

/**
 * The thread's wrapper changes height (the on-screen keyboard, the partner
 * row's "Connected" line): every observer of it is told.
 */
export function resizeThread() {
  const wrapper = document.querySelector('[data-testid="virtualized-list"]');
  if (!wrapper) throw new Error('the list is not on screen');
  const callbacks = [...(observed.get(wrapper) ?? [])];
  if (callbacks.length === 0) throw new Error('nothing observes the list');
  act(() => {
    for (const callback of callbacks) callback([], {} as ResizeObserver);
  });
}

/**
 * Gives the real library sizes in the test DOM, which lays nothing out: the
 * scroller (`thread-scroller`) a height and every row (`data-item-index`) one;
 * without them the library draws no rows. Undone when the test ends.
 */
export function stubThreadSize({ height = 600, rowHeight = 100 } = {}) {
  const clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
  const offsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
  const scroller = vi
    .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
    .mockImplementation(function (this: HTMLElement) {
      if (this.dataset.testid === 'thread-scroller') return height;
      return clientHeight?.get?.call(this) ?? 0;
    });
  const rows = vi
    .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
    .mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-item-index')) return rowHeight;
      return offsetHeight?.get?.call(this) ?? 0;
    });
  onTestFinished(() => {
    scroller.mockRestore();
    rows.mockRestore();
  });
}
