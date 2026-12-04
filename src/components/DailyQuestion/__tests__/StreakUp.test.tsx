/**
 * The +1 screen (StreakUp.tsx) on its own: the ring's flame and the number
 * slot. When it plays, and the milestone screen after it, are in
 * DailyQuestion.celebration.test.tsx.
 *
 * `motion/react` is mocked so each `m.<tag>` renders the plain tag and keeps
 * where it starts and where it ends readable, as JSON in `data-initial` and
 * `data-animate`: the tests read the direction of a movement, never a timer.
 */
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { doneTodayStreak } from '../../../../tests/unit/stores/dailyQuestionFixture';

const motion = vi.hoisted(() => ({ reduce: false }));

vi.mock('motion/react', () => {
  const dropped = new Set(['exit', 'transition']);
  const byTag = new Map<string, ComponentType>();
  const motionFor = (tag: string) => {
    let component = byTag.get(tag);
    if (!component) {
      component = forwardRef<HTMLElement, Record<string, unknown>>(function Motion(
        { children, initial, animate, ...props },
        ref
      ) {
        const rest = Object.fromEntries(Object.entries(props).filter(([key]) => !dropped.has(key)));
        return createElement(
          tag,
          {
            ...rest,
            'data-initial': JSON.stringify(initial),
            'data-animate': JSON.stringify(animate),
            ref,
          },
          children as ReactNode
        );
      }) as unknown as ComponentType;
      byTag.set(tag, component);
    }
    return component;
  };
  return {
    m: new Proxy({}, { get: (_target, tag: string) => motionFor(tag) }),
    useReducedMotion: () => motion.reduce,
  };
});

import { StreakUp } from '../StreakUp';

type MotionState = Record<string, string | number | undefined>;

/** Where a motion element starts (`initial`) or ends (`animate`); empty when it has none. */
function motionState(element: Element | null, which: 'initial' | 'animate'): MotionState {
  return JSON.parse(element?.getAttribute(`data-${which}`) ?? '{}') as MotionState;
}

/** A `y` offset such as `'-100%'` as a number: under 0 is above its place, over 0 below it. */
function offset(y: string | number | undefined): number {
  return Number.parseFloat(String(y));
}

function renderStreakUp() {
  render(
    <StreakUp
      streak={doneTodayStreak(5)}
      partnerName="Jessie"
      showReveal={false}
      onContinue={vi.fn()}
    />
  );
}

/** The ring's flames, bottom layer first: both layers fill the ring, so the last is on top. */
function ringFlames(): Element[] {
  return [...screen.getByTestId('daily-streak-up-ring').querySelectorAll('svg.lucide-flame')];
}

beforeEach(() => {
  motion.reduce = false;
});

describe('StreakUp', () => {
  it.each([
    { mode: 'with motion', reduce: false, flames: 2 },
    { mode: 'with Reduce Motion, where it is the only flame', reduce: true, flames: 1 },
  ])(
    "the ring's top flame is filled and orange on an orange layer: $mode",
    ({ reduce, flames }) => {
      motion.reduce = reduce;

      renderStreakUp();

      const inRing = ringFlames();
      expect(inRing).toHaveLength(flames);
      const top = inRing[inRing.length - 1];
      expect(top).toHaveClass('fill-current', 'text-fire');
      expect(top.parentElement).toHaveClass('bg-fire-tint');
    }
  );

  it('with motion, the orange layer goes from hidden to shown over an unfilled grey flame', () => {
    renderStreakUp();

    const inRing = ringFlames();
    expect(inRing).toHaveLength(2);
    const [under, top] = inRing;
    expect(under).toHaveClass('text-ash-ink');
    expect(under).not.toHaveClass('fill-current');
    expect(under.parentElement).toHaveClass('bg-ash-tint');
    expect(top).toHaveClass('fill-current', 'text-fire');
    expect(motionState(top.parentElement, 'initial').opacity).toBe(0);
    expect(motionState(top.parentElement, 'animate').opacity).toBe(1);
  });

  it('with motion, the old total leaves upward, hidden from readers, and the new one comes up from below', () => {
    renderStreakUp();

    const held = screen.getByTestId('daily-streak-up-held');
    const slot = held.parentElement as HTMLElement;
    expect(slot.children).toHaveLength(2);
    const [outgoing, incoming] = [...slot.children];

    expect(outgoing).toHaveTextContent(/^4$/);
    expect(outgoing).toHaveAttribute('aria-hidden', 'true');
    expect(offset(motionState(outgoing, 'initial').y)).toBe(0);
    expect(motionState(outgoing, 'initial').opacity).toBe(1);
    expect(offset(motionState(outgoing, 'animate').y)).toBeLessThan(0);
    expect(motionState(outgoing, 'animate').opacity).toBe(0);

    expect(incoming).toBe(held);
    expect(incoming).toHaveTextContent(/^5$/);
    expect(offset(motionState(incoming, 'initial').y)).toBeGreaterThan(0);
    expect(motionState(incoming, 'initial').opacity).toBe(0);
    expect(offset(motionState(incoming, 'animate').y)).toBe(0);
    expect(motionState(incoming, 'animate').opacity).toBe(1);
  });
});
