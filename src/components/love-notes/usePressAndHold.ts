/**
 * Press and hold on an element, from pointer events (epic 18, story 1).
 *
 * A pointer held down for `HOLD_MS` without moving more than
 * `HOLD_MOVE_TOLERANCE` px calls `onHold` with the element's box and the
 * element itself (which the Edit menu follows, DW-725); `onHold`
 * answers whether the hold opened something. Lifting the pointer, a cancelled
 * pointer, the pointer leaving the element or a larger move ends the press
 * first and calls nothing. After a hold that opened something the click its
 * release can send is swallowed, so a hold on a note's picture does not also
 * open the picture viewer; a quick tap, and a hold that opened nothing, still
 * click as before. A hold that opened something plays the light haptic
 * (`playHaptic`, 'selection'), as Apple Messages taps on its press and hold;
 * one that opened nothing plays none. The browser's context menu is kept from opening only while
 * a press runs and after a hold that opened something, until the next press:
 * a right-click (which starts no press) and a hold that offered nothing keep
 * the browser's own menu.
 *
 * Returns no handlers when `onHold` is absent, so an element that offers no
 * hold (a partner's note, an unsent note) keeps the browser's own context menu
 * and gets no listeners at all. iOS's own text selection and callout on a
 * long press are not this hook's: the note's bubble turns them off with CSS
 * (`select-none`, `-webkit-touch-callout: none`) while it offers Edit
 * (`LoveNoteMessage`, epic 18, story 3).
 */
import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { playHaptic } from '../../utils/haptics';

/** How long a press lasts before it is a hold. */
export const HOLD_MS = 500;

/** How far, in CSS px, the pointer may move during a press that is still a hold. */
export const HOLD_MOVE_TOLERANCE = 10;

export interface PressAndHoldHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
}

export function usePressAndHold(
  onHold: ((rect: DOMRect, element: HTMLElement) => boolean) | undefined
): PressAndHoldHandlers | null {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  // Set when a hold opens something; the next click is the release's, and is swallowed
  const swallowClick = useRef(false);
  // The last hold opened something; kept until the next press
  const holdOpened = useRef(false);
  // The latest callback, so a press in progress calls the one current when it fires
  const onHoldRef = useRef(onHold);
  useEffect(() => {
    onHoldRef.current = onHold;
  }, [onHold]);

  const endPress = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }, []);

  // A press still running when the element goes away calls nothing
  useEffect(() => endPress, [endPress]);

  if (!onHold) return null;

  return {
    onPointerDown: (event) => {
      swallowClick.current = false;
      holdOpened.current = false;
      // The main button of a mouse; any touch or pen contact
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      endPress();
      start.current = { x: event.clientX, y: event.clientY };
      const element = event.currentTarget;
      timer.current = setTimeout(() => {
        timer.current = null;
        start.current = null;
        const opened = onHoldRef.current?.(element.getBoundingClientRect(), element) ?? false;
        swallowClick.current = opened;
        holdOpened.current = opened;
        if (opened) playHaptic(10, 'selection');
      }, HOLD_MS);
    },
    onPointerMove: (event) => {
      const from = start.current;
      if (!from) return;
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > HOLD_MOVE_TOLERANCE) {
        endPress();
      }
    },
    onPointerUp: endPress,
    onPointerCancel: endPress,
    onPointerLeave: endPress,
    onClickCapture: (event) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onContextMenu: (event) => {
      if (timer.current !== null || holdOpened.current) event.preventDefault();
    },
  };
}
