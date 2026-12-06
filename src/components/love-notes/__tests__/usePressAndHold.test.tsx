/**
 * usePressAndHold (epic 18, story 1): a pointer held `HOLD_MS` on the element
 * calls `onHold` with its box and the element itself (DW-725); lifting, leaving or moving more than
 * `HOLD_MOVE_TOLERANCE` px first calls nothing; the click a hold's release
 * sends is swallowed when the hold opened something, never after a quick tap
 * or a hold that opened nothing; the context menu is kept from opening only
 * while a press runs and after a hold that opened something, so a right-click
 * and a hold that offered nothing keep it; with no `onHold` nothing is
 * attached, so the browser's own context menu stays. A hold that opened
 * something plays the light haptic; a tap and a hold that opened nothing don't.
 *
 * Only the timers the hold uses are faked; the events are fired directly.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playHaptic } from '../../../utils/haptics';
import { HOLD_MOVE_TOLERANCE, HOLD_MS, usePressAndHold } from '../usePressAndHold';

vi.mock('../../../utils/haptics', () => ({ playHaptic: vi.fn() }));

function Holdable({
  onHold,
  onClick,
}: {
  onHold?: (rect: DOMRect, element: HTMLElement) => boolean;
  onClick?: () => void;
}) {
  const handlers = usePressAndHold(onHold);
  return (
    <div data-testid="holdable" {...handlers}>
      <button type="button" onClick={onClick}>
        picture
      </button>
    </div>
  );
}

const target = () => screen.getByTestId('holdable');
const press = (x = 10, y = 10) =>
  fireEvent.pointerDown(target(), { pointerType: 'touch', button: 0, clientX: x, clientY: y });
/** A right-click: the mouse's secondary button, which starts no press. */
const rightClick = () => {
  fireEvent.pointerDown(target(), { pointerType: 'mouse', button: 2, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(target(), { pointerType: 'mouse', button: 2 });
  return fireEvent.contextMenu(target());
};
/** A hold whose `onHold` opened something, and one whose did not. */
const opens = () => vi.fn(() => true);
const offersNothing = () => vi.fn(() => false);
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('usePressAndHold', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(playHaptic).mockClear();
  });

  it('plays the light haptic when a hold opens something, and none for a tap or a hold that opened nothing', async () => {
    const { unmount } = render(<Holdable onHold={opens()} />);
    press();
    fireEvent.pointerUp(target());
    await wait(HOLD_MS);
    expect(playHaptic).not.toHaveBeenCalled();

    press();
    await wait(HOLD_MS);
    expect(playHaptic).toHaveBeenCalledTimes(1);
    expect(playHaptic).toHaveBeenCalledWith(10, 'selection');
    unmount();

    vi.mocked(playHaptic).mockClear();
    render(<Holdable onHold={offersNothing()} />);
    press();
    await wait(HOLD_MS);
    expect(playHaptic).not.toHaveBeenCalled();
  });

  it('calls onHold with the element box and the element once the press has lasted HOLD_MS, not before', async () => {
    const onHold = opens();
    render(<Holdable onHold={onHold} />);
    const box = new DOMRect(5, 6, 70, 40);
    vi.spyOn(target(), 'getBoundingClientRect').mockReturnValue(box);

    press();
    await wait(HOLD_MS - 1);
    expect(onHold).not.toHaveBeenCalled();
    await wait(1);

    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onHold).toHaveBeenCalledWith(box, target());
  });

  it.each([
    ['the pointer lifts', () => fireEvent.pointerUp(target())],
    ['the press is cancelled', () => fireEvent.pointerCancel(target())],
    ['the pointer leaves', () => fireEvent.pointerLeave(target())],
    [
      'the pointer moves past the tolerance',
      () => fireEvent.pointerMove(target(), { clientX: 10 + HOLD_MOVE_TOLERANCE + 1, clientY: 10 }),
    ],
  ])('calls nothing when %s first', async (_name, end) => {
    const onHold = opens();
    render(<Holdable onHold={onHold} />);

    press();
    await wait(HOLD_MS / 2);
    end();
    await wait(HOLD_MS * 2);

    expect(onHold).not.toHaveBeenCalled();
  });

  it('still holds through a move within the tolerance', async () => {
    const onHold = opens();
    render(<Holdable onHold={onHold} />);

    press();
    fireEvent.pointerMove(target(), { clientX: 10 + HOLD_MOVE_TOLERANCE, clientY: 10 });
    await wait(HOLD_MS);

    expect(onHold).toHaveBeenCalledTimes(1);
  });

  it('swallows the click a hold that opened something releases, and lets a quick tap click', async () => {
    const onHold = opens();
    const onClick = vi.fn();
    render(<Holdable onHold={onHold} onClick={onClick} />);
    const picture = screen.getByRole('button', { name: 'picture' });

    // A hold, then its release's click
    press();
    await wait(HOLD_MS);
    fireEvent.pointerUp(target());
    fireEvent.click(picture);
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();

    // A quick tap
    press();
    await wait(100);
    fireEvent.pointerUp(target());
    fireEvent.click(picture);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onHold).toHaveBeenCalledTimes(1);
  });

  it('lets the click through after a hold that opened nothing', async () => {
    const onHold = offersNothing();
    const onClick = vi.fn();
    render(<Holdable onHold={onHold} onClick={onClick} />);

    press();
    await wait(HOLD_MS);
    fireEvent.pointerUp(target());
    fireEvent.click(screen.getByRole('button', { name: 'picture' }));

    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps the context menu from opening while a press runs', async () => {
    render(<Holdable onHold={offersNothing()} />);

    press();
    await wait(HOLD_MS / 2);

    expect(fireEvent.contextMenu(target())).toBe(false);
  });

  it('keeps the context menu from opening after a hold that opened something, until the next press', async () => {
    render(<Holdable onHold={opens()} />);

    press();
    await wait(HOLD_MS);
    expect(fireEvent.contextMenu(target())).toBe(false);
    fireEvent.pointerUp(target());

    // A later right-click is the browser's again
    expect(rightClick()).toBe(true);
  });

  it('leaves the context menu to the browser after a hold that offered nothing', async () => {
    render(<Holdable onHold={offersNothing()} />);

    press();
    await wait(HOLD_MS);

    expect(fireEvent.contextMenu(target())).toBe(true);
  });

  it('leaves the context menu to the browser on a right-click, which starts no press', () => {
    const onHold = opens();
    render(<Holdable onHold={onHold} />);

    expect(rightClick()).toBe(true);
    expect(onHold).not.toHaveBeenCalled();
  });

  it('attaches nothing with no onHold: no hold, and the context menu stays', async () => {
    const onClick = vi.fn();
    render(<Holdable onClick={onClick} />);

    press();
    await wait(HOLD_MS * 2);
    fireEvent.click(screen.getByRole('button', { name: 'picture' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(fireEvent.contextMenu(target())).toBe(true);
  });
});
