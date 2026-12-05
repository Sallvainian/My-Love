/**
 * Shared react-virtuoso helpers for the Love Notes thread tests.
 *
 * Two ways to run `MessageList` without a browser:
 *
 * - The stand-in: `vi.mock('react-virtuoso', async () => (await import('./virtuosoKit')).virtuosoMock)`.
 *   It renders the rows through `itemContent` / `computeItemKey` and
 *   `components` (Header, Footer, List, Item), records the props the list was
 *   last given (`virtuoso.props`) and hands out the handle methods as `vi.fn`.
 *   A scroll is a call to `reportRange`, and the list reaching or leaving the
 *   bottom a call to `reportAtBottom`, as Virtuoso's `rangeChanged` and
 *   `atBottomStateChange` would make it.
 * - The real list in jsdom, which measures nothing: wrap it in
 *   `<ThreadViewport>` (react-virtuoso's own `VirtuosoMockContext`) so rows render.
 */
/* eslint-disable react-refresh/only-export-components -- a test kit exports its stand-in beside its helpers; nothing hot-reloads it */
import { act } from '@testing-library/react';
import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import type { StateSnapshot, VirtuosoHandle } from 'react-virtuoso';
import { vi } from 'vitest';
import type { NoteThreadPlace } from '../../../stores/slices/notesSlice';

// The real package, never the stand-in a spec mocks it with: this file is what
// that mock is made from.
const { VirtuosoMockContext } =
  await vi.importActual<typeof import('react-virtuoso')>('react-virtuoso');

/** The props of `Virtuoso` the stand-in reads and the tests call. */
interface StandInProps {
  data: unknown[];
  context?: unknown;
  firstItemIndex?: number;
  initialTopMostItemIndex?: unknown;
  restoreStateFrom?: StateSnapshot;
  computeItemKey: (index: number, item: unknown, context: unknown) => string | number;
  itemContent: (index: number, item: unknown, context: unknown) => ReactNode;
  components?: {
    Header?: ComponentType<{ context: unknown }>;
    Footer?: ComponentType<{ context: unknown }>;
    List?: ComponentType<Record<string, unknown>>;
    Item?: ComponentType<Record<string, unknown>>;
  };
  followOutput?: (atBottom: boolean) => 'auto' | 'smooth' | false;
  totalListHeightChanged?: (height: number) => void;
  atBottomStateChange?: (atBottom: boolean) => void;
  rangeChanged?: (range: { startIndex: number; endIndex: number }) => void;
}

/** The snapshot the stand-in's `getState` hands to its callback. */
export const SNAPSHOT: StateSnapshot = {
  ranges: [{ startIndex: 0, endIndex: 99, size: 80 }],
  scrollTop: 1234,
};

/**
 * A place a reply's box keeps, at the width the test DOM gives every element
 * (0): a list mounted with it opens from `SNAPSHOT`, as on a Back at the
 * tap's width.
 */
export const KEPT_PLACE: NoteThreadPlace = { snapshot: SNAPSHOT, noteId: 'note-1', width: 0 };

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

/** What the stand-in recorded, shared with the test through `vi.hoisted`-free module state. */
export const virtuoso = {
  /** The props the list was last rendered with */
  props: undefined as StandInProps | undefined,
  /**
   * The data indexes to render, from the data the list has; every row when
   * unset. Rows outside it unmount, as Virtuoso's do once scrolled out of range.
   */
  visibleItems: null as ((data: unknown[]) => number[]) | null,
  /**
   * The style the list part is given, as Virtuoso gives it: `{ visibility:
   * 'hidden' }` while it places the list at the opening note.
   */
  listStyle: undefined as CSSProperties | undefined,
  scrollToIndex: vi.fn(),
  autoscrollToBottom: vi.fn(),
  /** The handle's `getState`: calls back with `SNAPSHOT`, as Virtuoso does with its own. */
  getState: vi.fn((callback: (snapshot: StateSnapshot) => void) => callback(SNAPSHOT)),
};

/** Forget what the last test did. Call from `beforeEach`. */
export function resetVirtuoso() {
  virtuoso.props = undefined;
  virtuoso.visibleItems = null;
  virtuoso.listStyle = undefined;
  virtuoso.scrollToIndex.mockReset();
  virtuoso.autoscrollToBottom.mockReset();
  virtuoso.getState.mockClear();
}

const StandIn = forwardRef(function StandIn(props: StandInProps, ref: Ref<VirtuosoHandle>) {
  // Recorded after each render, which is when a test reads it
  useLayoutEffect(() => {
    virtuoso.props = props;
  });
  useImperativeHandle(ref, () => ({
    scrollToIndex: virtuoso.scrollToIndex,
    autoscrollToBottom: virtuoso.autoscrollToBottom,
    getState: virtuoso.getState,
  }) as unknown as VirtuosoHandle);

  const { data, context, firstItemIndex = 0, computeItemKey, itemContent, components = {} } = props;
  const { Header, Footer } = components;
  const List = components.List ?? 'div';
  const Item = components.Item ?? 'div';
  const shown = virtuoso.visibleItems?.(data) ?? data.map((_, index) => index);

  return (
    <div data-testid="virtuoso-stand-in">
      {Header && <Header context={context} />}
      <List style={virtuoso.listStyle} context={context}>
        {shown.map((dataIndex) => {
          const index = firstItemIndex + dataIndex;
          const item = data[dataIndex];
          return (
            <Item
              key={computeItemKey(index, item, context)}
              data-index={index}
              data-item-index={index}
              item={item}
              context={context}
            >
              {itemContent(index, item, context)}
            </Item>
          );
        })}
      </List>
      {Footer && <Footer context={context} />}
    </div>
  );
});

/** The module `vi.mock('react-virtuoso', ...)` returns. */
export const virtuosoMock = { Virtuoso: StandIn };

/**
 * The reader's view now starts `row` rows below the oldest note (0 is the top),
 * as Virtuoso reports a scroll with `rangeChanged`: indexes are absolute, so
 * the first note's `firstItemIndex` is subtracted back out by the list.
 */
export function reportRange(row: number, rowsShown = 6) {
  const { props } = virtuoso;
  if (!props) throw new Error('the list has not rendered');
  const startIndex = (props.firstItemIndex ?? 0) + row;
  act(() => props.rangeChanged?.({ startIndex, endIndex: startIndex + rowsShown - 1 }));
}

/** The list reaches the bottom (true) or the reader leaves it (false). */
export function reportAtBottom(atBottom: boolean) {
  const { props } = virtuoso;
  if (!props) throw new Error('the list has not rendered');
  act(() => props.atBottomStateChange?.(atBottom));
}

/** What `followOutput` answers for a thread that is, or is not, at the bottom. */
export function followOutputAt(atBottom: boolean) {
  return virtuoso.props?.followOutput?.(atBottom);
}

/** `firstItemIndex` as the list last gave it to Virtuoso. */
export function firstItemIndex(): number {
  return virtuoso.props?.firstItemIndex ?? 0;
}

/**
 * Gives the real `Virtuoso` a size in jsdom, which measures nothing: without it
 * the list renders no rows.
 */
export function ThreadViewport({ children }: { children: ReactNode }) {
  return (
    <VirtuosoMockContext.Provider value={{ viewportHeight: 600, itemHeight: 100 }}>
      {children}
    </VirtuosoMockContext.Provider>
  );
}
