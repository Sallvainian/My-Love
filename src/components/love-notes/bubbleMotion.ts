/**
 * The edited bubble's change of width (epic 18, story 3), as Apple Messages
 * does it: on Edit the bubble widens from its own width into the field, and
 * when the field closes the field narrows back to the bubble's width for the
 * words it now shows. Under Reduce Motion the bubble fades in instead, at its
 * final width.
 *
 * Width, not a layout transform: Motion's `layout` animates with `scale`,
 * which squashes the text, buttons and corners on the way; a width change
 * reflows them. The end width is never computed: it is the width the bubble's
 * own classes give it (`w-full` for the field, `max-w-[78%]` and its words for
 * the bubble), read before the animation starts. The bubble's max-width is
 * lifted while it runs, so a field wider than 78% of the row narrows from its
 * own width rather than jumping to 78% first.
 *
 * Motion's `animate` drives a plain number and writes it to the element on
 * every frame: an opacity animation given to the element would run on the
 * browser's own animation clock (WAAPI), which a test's page clock cannot
 * step. While it runs the element carries `data-animating="true"`; at the end
 * every style it wrote is removed, so the bubble is left as its classes draw
 * it.
 */
import { animate } from 'motion/react';

/** Where a note's bubble starts its change of width: the note, and the width in px. */
export interface WidthStart {
  noteId: string;
  width: number;
}

/** How long the bubble takes to widen or narrow, or to fade in, and its easing. */
export const BUBBLE_RESIZE_TRANSITION = { duration: 0.25, ease: 'easeOut' } as const;

/**
 * Play the change on `el`, from `from` px to the width its classes give it
 * now, or, with `reduce`, a fade in at that width. Returns a stop that ends it
 * at once and removes every style it wrote; `onDone` is called only when it
 * runs to its end.
 */
export function playBubbleResize(
  el: HTMLElement,
  from: number,
  reduce: boolean,
  onDone?: () => void
): () => void {
  let settled = false;
  const restore = () => {
    el.style.removeProperty('width');
    el.style.removeProperty('max-width');
    el.style.removeProperty('opacity');
    delete el.dataset.animating;
  };

  el.dataset.animating = 'true';
  let controls: ReturnType<typeof animate>;
  if (reduce) {
    el.style.opacity = '0';
    controls = animate(0, 1, {
      ...BUBBLE_RESIZE_TRANSITION,
      onUpdate: (value) => {
        el.style.opacity = String(value);
      },
    });
  } else {
    // Read with no style of ours on it: the width its classes give it
    const to = el.getBoundingClientRect().width;
    el.style.maxWidth = 'none';
    el.style.width = `${from}px`;
    controls = animate(from, to, {
      ...BUBBLE_RESIZE_TRANSITION,
      onUpdate: (value) => {
        el.style.width = `${value}px`;
      },
    });
  }

  void controls.then(() => {
    if (settled) return;
    settled = true;
    restore();
    onDone?.();
  });

  return () => {
    if (settled) return;
    settled = true;
    controls.stop();
    restore();
  };
}
