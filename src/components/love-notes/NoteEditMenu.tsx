/**
 * NoteEditMenu: the menu press and hold opens on a note the person sent
 * (epic 18, story 1). Its one item is Edit.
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

export function NoteEditMenu({ rect, onEdit, onClose }: NoteEditMenuProps): ReactElement {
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
            onClick={onEdit}
            data-testid="note-edit-menu-edit"
            className="flex h-11 w-full cursor-pointer items-center px-4 text-left text-[15px] text-ink hover:bg-card2 focus:outline-hidden focus-visible:bg-card2"
          >
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
