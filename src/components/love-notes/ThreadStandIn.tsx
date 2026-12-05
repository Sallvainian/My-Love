/**
 * ThreadStandIn: the thread as a plain list while react-virtuoso places its own.
 *
 * Virtuoso keeps its list `visibility: hidden` while it moves to the note the
 * thread opens at (the newest note, or the reader's place on Back): about four
 * animation frames and a scroll, 165-200 ms at 60 Hz, on every opening
 * (react-virtuoso 4.18.24 `dist/index.mjs`, lines 1221-1278 and 2595; no prop
 * skips it, backlog bug 9). Over that hidden list this draws the same rows,
 * where Virtuoso is about to show them, so Love Notes shows its notes from its
 * first frame; `MessageList` removes it in the commit in which Virtuoso shows
 * its list (the list's own `style` stops saying hidden), with no visible change.
 *
 * - At the newest note: the last rows, laid out bottom up (a column-reverse
 *   scroller starts at its end), above the same footer space. A thread shorter
 *   than the screen sits under the header at the top, as Virtuoso draws it.
 * - At a kept place: the rows from the one at the top of the reader's view,
 *   moved up by Virtuoso's own snapshot (`getState`): its scroll position and
 *   the measured row sizes, which Virtuoso restores from the same snapshot.
 * - At a tapped note (Back at another width than the tap's, where Virtuoso
 *   opens with `initialTopMostItemIndex: { index, align: 'start' }`): the
 *   tapped note's row at the top of the view, as Virtuoso puts it, with no
 *   measurement. The rows from it are a block that never shrinks, under the
 *   rows before it in a block that shrinks from the top: rows from the tapped
 *   one taller than the view push the block above out of sight; fewer end at
 *   the bottom of the view with the last rows before it above, as Virtuoso
 *   clamps a place too near the end to the list's bottom; and a thread shorter
 *   than the view sits under the header from the top.
 *
 * Its rows have no side effects (`renderRow` draws them `drawOnly`): a picture
 * shows from the image cache or as its loading box, and nothing is downloaded,
 * cached or signed, since Virtuoso's own rows load the pictures they show.
 *
 * It is drawn in a closed shadow root, carrying a copy of the page's styles: the
 * rows are the thread's own (`LoveNoteMessage`), and a second copy of every
 * note's text and test id in the page would make each locator that finds one
 * note find two. Nothing in it can be tapped, and it is hidden from assistive
 * technology; it lives for a fraction of a second.
 */
import { useCallback, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { StateSnapshot } from 'react-virtuoso';
import type { LoveNote } from '../../types/models';

/** Each host's closed shadow root: a host can attach only one, and only once. */
const shadowRoots = new WeakMap<Element, ShadowRoot>();

/** At most this many rows are drawn: more than any screen holds. */
const MAX_ROWS = 40;

/**
 * Inside the iOS shell no view draws a scroll bar (`index.css`, `:root[data-native]`,
 * set by `utils/nativeShell.ts`), but that rule cannot reach into the shadow
 * root, so the stand-in's scroller drops its own bar there. The website keeps
 * its bar, as Virtuoso's list does.
 */
const NO_SCROLL_BAR = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/**
 * The page's styles as one sheet a shadow root can adopt, rebuilt when the page's
 * sheets differ from the ones it was built from (one added, removed or swapped).
 */
let pageStyles: { sources: CSSStyleSheet[]; sheet: CSSStyleSheet } | null = null;

function pageStyleSheet(): CSSStyleSheet | null {
  if (typeof CSSStyleSheet === 'undefined' || !('replaceSync' in CSSStyleSheet.prototype)) {
    return null;
  }
  const sheets = Array.from(document.styleSheets);
  if (
    pageStyles?.sources.length === sheets.length &&
    sheets.every((sheet, index) => sheet === pageStyles?.sources[index])
  ) {
    return pageStyles.sheet;
  }
  const css = sheets
    .map((sheet) => {
      try {
        return Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n');
      } catch {
        // A sheet from another origin cannot be read; the app has none
        return '';
      }
    })
    .join('\n');
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  pageStyles = { sources: sheets, sheet };
  return sheet;
}

/** The top of row `index` from the top of the first row, from Virtuoso's measured sizes. */
function rowTop(index: number, ranges: StateSnapshot['ranges']): number {
  let top = 0;
  for (const range of ranges) {
    if (range.startIndex >= index) break;
    top += (Math.min(range.endIndex, index - 1) - range.startIndex + 1) * range.size;
  }
  return top;
}

/**
 * Where the thread opens: from Virtuoso's snapshot of the reader's place, or
 * with the note `noteId` at the top of the view.
 */
export type StandInPlace = { snapshot: StateSnapshot } | { noteId: string };

export interface ThreadStandInProps {
  notes: LoveNote[];
  /** Where Virtuoso opens the thread; absent, at its newest note. */
  place: StandInPlace | null;
  /** The list's header, as Virtuoso draws it above the first note */
  header: ReactNode;
  headerHeight: number;
  /** The space under the newest note */
  footerHeight: number;
  /** One note's row, drawn only (`LoveNoteMessage`'s `drawOnly`): no download or cache write */
  renderRow: (note: LoveNote, index: number) => ReactNode;
}

export function ThreadStandIn({
  notes,
  place,
  header,
  headerHeight,
  footerHeight,
  renderRow,
}: ThreadStandInProps): ReactNode {
  const [root, setRoot] = useState<ShadowRoot | null>(null);

  // Attached as the host is committed, so the rows are drawn in the first frame
  const attach = useCallback((host: HTMLDivElement | null) => {
    if (!host) return;
    let shadow = shadowRoots.get(host);
    if (!shadow) {
      const sheet = pageStyleSheet();
      if (!sheet || typeof host.attachShadow !== 'function') return;
      shadow = host.attachShadow({ mode: 'closed' });
      shadow.adoptedStyleSheets = [sheet];
      shadowRoots.set(host, shadow);
    }
    setRoot(shadow);
  }, []);

  const footer = <div style={{ height: footerHeight }} />;
  const scrollBar = document.documentElement.hasAttribute('data-native') ? ` ${NO_SCROLL_BAR}` : '';
  const tapped = place && 'noteId' in place ? notes.findIndex((n) => n.id === place.noteId) : -1;
  let content: ReactNode;
  if (place && 'snapshot' in place) {
    const snapshot = place.snapshot;
    // The row at the top of the reader's view, and everything Virtuoso
    // measured above it as one space
    let first = 0;
    while (first + 1 < notes.length && rowTop(first + 1, snapshot.ranges) <= snapshot.scrollTop) {
      first++;
    }
    const last = Math.min(notes.length, first + MAX_ROWS);
    content = (
      <div className={`h-full overflow-y-auto${scrollBar}`}>
        <div style={{ marginTop: -(headerHeight + snapshot.scrollTop) }}>
          {header}
          <div style={{ height: rowTop(first, snapshot.ranges) }} />
          {notes.slice(first, last).map((note, offset) => renderRow(note, first + offset))}
          {last === notes.length && footer}
        </div>
      </div>
    );
  } else if (tapped >= 0) {
    // Rows before the tapped one, ending at its top, and the rows from it. At
    // index 0 Virtuoso opens at the very top, so the header leads the rows
    // from the tapped one instead (its `$e` reads that place as none). The box
    // always reserves a scroll bar, so its rows are as wide as Virtuoso's list
    // on a browser whose bars take space (none in the shell, `NO_SCROLL_BAR`).
    const first = Math.max(0, tapped - MAX_ROWS);
    const last = Math.min(notes.length, tapped + MAX_ROWS);
    content = (
      <div
        className={`flex h-full flex-col overflow-y-scroll${scrollBar}`}
        data-stand-in-at-note=""
      >
        <div className="flex min-h-0 shrink flex-col justify-end overflow-hidden">
          {/* One child that never shrinks: rows taller than the block overflow at its top */}
          <div className="shrink-0">
            {first === 0 && tapped > 0 && header}
            {notes.slice(first, tapped).map((note, offset) => renderRow(note, first + offset))}
          </div>
        </div>
        <div className="shrink-0" data-stand-in-from-note="">
          {tapped === 0 && header}
          {notes.slice(tapped, last).map((note, offset) => renderRow(note, tapped + offset))}
          {last === notes.length && footer}
        </div>
      </div>
    );
  } else {
    const first = Math.max(0, notes.length - MAX_ROWS);
    content = (
      <div className={`flex h-full flex-col-reverse overflow-y-auto${scrollBar}`}>
        <div className="flex-1" />
        <div className="shrink-0">
          {first === 0 && header}
          {notes.slice(first).map((note, offset) => renderRow(note, first + offset))}
          {footer}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={attach}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1]"
      data-thread-stand-in=""
    >
      {root && createPortal(<div className="h-full bg-page">{content}</div>, root)}
    </div>
  );
}
