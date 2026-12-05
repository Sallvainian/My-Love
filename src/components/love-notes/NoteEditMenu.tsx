/**
 * NoteEditMenu: the menu press and hold opens on a note the person sent
 * (epic 18, story 1). Its items are Copy, then Edit. Copy puts the note's
 * words on the clipboard and closes the menu, with nothing shown, as Apple
 * Messages does: a bubble that offers Edit has the system's text selection
 * off (story 3), so this is how its words are copied. The web clipboard is
 * written inside the tap, the user gesture Safari and the iOS shell's web view
 * require.
 *
 * Rendered by LoveNotes outside the thread's rows, as the removal dialog is:
 * a row sits in Virtuoso's overflow-hidden list under a Motion transform,
 * either of which would trap a fixed-position overlay inside it.
 *
 * A transparent layer over the whole screen closes the menu on a tap outside
 * it and changes nothing. It closes only on a press that starts on the layer:
 * the release of the hold that opened the menu can land on the layer (it
 * appears under the finger), and that release must not close it.
 *
 * The panel sits just above the held bubble, at its trailing edge, or below
 * it when there is no room above, and is kept inside a box that clears all
 * four safe-area insets, the side column's dock (`--dock-left`,
 * `--dock-right`) and the bottom dock's top (`--dock-top`), all read from CSS,
 * never typed as offsets here.
 */
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';

export interface NoteEditMenuProps {
  /** The held bubble's box, in viewport px */
  rect: DOMRect;
  /** The held note's words, as Copy puts them on the clipboard */
  words: string;
  onEdit: () => void;
  onClose: () => void;
}

/** Space between the bubble and the panel, in CSS px. */
const GAP = 8;

/**
 * The area the panel stays inside: the screen less the safe areas, the side
 * column's dock and the bottom dock (whose top is `--dock-top` above the
 * screen's bottom; in the column form that is the home-indicator band).
 */
const CLEAR_BOX_STYLE = {
  top: 'env(safe-area-inset-top)',
  left: 'max(env(safe-area-inset-left), var(--dock-left))',
  right: 'max(env(safe-area-inset-right), var(--dock-right))',
  bottom: 'max(env(safe-area-inset-bottom), var(--dock-top))',
} as const;

/** The classes of each item: a row at least 44px tall. */
const ITEM_CLASS =
  'flex h-11 w-full cursor-pointer items-center px-4 text-left text-[15px] text-ink hover:bg-card2 focus:outline-hidden focus-visible:bg-card2';

export function NoteEditMenu({ rect, words, onEdit, onClose }: NoteEditMenuProps): ReactElement {
  const boxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  // A press began on the layer itself, so the click that ends it is a tap outside
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const box = boxRef.current?.getBoundingClientRect();
    const panel = panelRef.current?.getBoundingClientRect();
    if (!box || !panel) return;
    const clamp = (value: number, min: number, max: number) =>
      Math.max(min, Math.min(value, Math.max(min, max)));
    // Only the person's own notes offer Edit: they sit on the right
    const wantedLeft = rect.right - panel.width;
    const above = rect.top - GAP - panel.height;
    const wantedTop = above >= box.top ? above : rect.bottom + GAP;
    setPlace({
      left: clamp(wantedLeft, box.left, box.right - panel.width) - box.left,
      top: clamp(wantedTop, box.top, box.bottom - panel.height) - box.top,
    });
  }, [rect]);

  return (
    <div
      className="fixed inset-0 z-50"
      data-testid="note-edit-menu-layer"
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget || !pressedOutside.current) return;
        pressedOutside.current = false;
        onClose();
      }}
    >
      <div
        ref={boxRef}
        className="pointer-events-none absolute"
        style={CLEAR_BOX_STYLE}
        data-testid="note-edit-menu-box"
      >
        <div
          ref={panelRef}
          role="menu"
          aria-label="Note actions"
          data-testid="note-edit-menu"
          className="pointer-events-auto absolute min-w-36 overflow-hidden rounded-[14px] bg-card py-1 shadow-float outline-1 -outline-offset-1 outline-line"
          style={
            place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: 'hidden' }
          }
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              navigator.clipboard?.writeText(words).catch((error: unknown) => {
                console.warn('[NoteEditMenu] Copy failed:', error);
              });
              onClose();
            }}
            data-testid="note-edit-menu-copy"
            className={ITEM_CLASS}
          >
            Copy
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onEdit}
            data-testid="note-edit-menu-edit"
            className={ITEM_CLASS}
          >
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
