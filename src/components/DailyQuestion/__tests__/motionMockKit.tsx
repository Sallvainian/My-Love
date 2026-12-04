/**
 * The `motion/react` stand-in the +1 screen's test files share
 * (StreakUp.test.tsx, DailyQuestion.celebration.test.tsx).
 *
 * Load it in a test file with
 * `vi.mock('motion/react', async () => (await import('./motionMockKit')).motionMock(motion))`,
 * where `motion` is that file's own `vi.hoisted(() => ({ reduce: false }))`.
 */
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';

const DROPPED = new Set(['exit', 'transition']);

/**
 * Every `m.<tag>` renders the plain tag, marked `data-motion` so a test can see
 * whether a motion component was used at all, and keeps where it starts and
 * where it ends readable, as JSON in `data-initial` and `data-animate` (absent
 * when it has none): a test reads the direction of a movement, never a timer.
 * `useReducedMotion` reads `motion.reduce` at each call, so a test sets Reduce
 * Motion by setting the flag before it renders.
 */
export function motionMock(motion: { reduce: boolean }) {
  const byTag = new Map<string, ComponentType>();
  const motionFor = (tag: string) => {
    let component = byTag.get(tag);
    if (!component) {
      component = forwardRef<HTMLElement, Record<string, unknown>>(function Motion(
        { children, initial, animate, ...props },
        ref
      ) {
        const rest = Object.fromEntries(Object.entries(props).filter(([key]) => !DROPPED.has(key)));
        return createElement(
          tag,
          {
            ...rest,
            'data-motion': 'true',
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
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
    useReducedMotion: () => motion.reduce,
  };
}
