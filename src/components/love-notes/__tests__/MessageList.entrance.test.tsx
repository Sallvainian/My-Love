/**
 * MessageList — a note's bubble fades in when it arrives, not whenever its
 * row mounts, and never when the thread appears (backlog bug 9: the notes
 * Love Notes opens with show at once, on the dock, Back and a reload alike).
 *
 * The bubble's entrance (opacity 0, 10px low) plays when LoveNoteMessage
 * mounts. A virtualized list mounts rows for other reasons, whenever the
 * reader scrolls them into range, and an older page puts more rows on the
 * screen: going by the mount alone, every note scrolled into view fades in.
 *
 * TanStack Virtual's `useVirtualizer` is stood in for by the kit's, which
 * draws the rows the test puts in view (`showKeys`, by the list's own
 * `getItemKey`), and LoveNoteMessage by one that records each mount and
 * whether it animates.
 */
import { act, render } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { KEPT_PLACE, resetThread, showKeys } from './threadListKit';

vi.mock('motion/react', () => {
  const strip = ({
    initial: _initial,
    animate: _animate,
    exit: _exit,
    transition: _transition,
    ...props
  }: Record<string, unknown>) => props;
  return {
    motion: {
      div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
        <div {...strip(props)}>{children}</div>
      ),
      button: ({
        children,
        ...props
      }: HTMLAttributes<HTMLButtonElement> & { children?: ReactNode }) => (
        <button {...strip(props)}>{children}</button>
      ),
    },
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

const view = vi.hoisted(() => ({
  /** Every LoveNoteMessage mount, in order */
  mounts: [] as Array<{ content: string; animateEntrance: boolean | undefined }>,
}));

vi.mock('../LoveNoteMessage', async () => {
  const { Component } = await import('react');
  type Props = { message: LoveNote; animateEntrance?: boolean };
  class LoveNoteMessage extends Component<Props> {
    componentDidMount() {
      view.mounts.push({
        content: this.props.message.content,
        animateEntrance: this.props.animateEntrance,
      });
    }
    render() {
      return <p data-testid="note">{this.props.message.content}</p>;
    }
  }
  return { LoveNoteMessage };
});

vi.mock('@tanstack/react-virtual', async () => (await import('./threadListKit')).virtualizerMock);

import { MessageList } from '../MessageList';

/** Notes `from`..`to` (inclusive), oldest first, as the store holds them. */
function notesBetween(from: number, to: number): LoveNote[] {
  const notes: LoveNote[] = [];
  for (let n = from; n <= to; n++) {
    notes.push({
      id: `note-${n}`,
      from_user_id: 'partner',
      to_user_id: 'me',
      content: `note ${n}`,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
    });
  }
  return notes;
}

function list(
  notes: LoveNote[],
  { hasMore = true, restored = false }: { hasMore?: boolean; restored?: boolean } = {}
) {
  return (
    <MessageList
      notes={notes}
      currentUserId="me"
      partnerName="Partner"
      userName="Me"
      isLoading={false}
      hasMore={hasMore}
      onLoadMore={vi.fn()}
      restoreFrom={restored ? KEPT_PLACE : null}
    />
  );
}

/** Lets the list's queued state updates land. */
async function settle() {
  await act(async () => {});
}

/** The mounts since `from`, as "content:animates" */
function mountsSince(from: number): string[] {
  return view.mounts.slice(from).map((m) => `${m.content}:${String(m.animateEntrance)}`);
}

/** A note of mine still sending: no server row yet, keyed by its tempId. */
const sending: LoveNote = {
  id: 'temp-1',
  tempId: 'temp-1',
  from_user_id: 'me',
  to_user_id: 'partner',
  content: 'my note',
  created_at: new Date(Date.UTC(2026, 0, 2)).toISOString(),
  sending: true,
};

/**
 * Only the notes with these contents are on screen; the list mounts and
 * unmounts rows to match. The rows are picked by their note ids ("note 96" is
 * `note-96`; "my note" is the sending note's id and its committed row's).
 */
function showOnly(...contents: string[]) {
  showKeys(
    ...contents.flatMap((content) =>
      content === 'my note' ? [sending.id, 'server-id-1'] : [content.replace(' ', '-')]
    )
  );
}

/** "note 96".."note 100" */
const newest = ['note 96', 'note 97', 'note 98', 'note 99', 'note 100'];

beforeEach(() => {
  resetThread();
  view.mounts = [];
});

describe('MessageList entrance animation', () => {
  it('shows the notes on screen at once when the thread appears, with no fade', async () => {
    showOnly(...newest);
    render(list(notesBetween(51, 100)));
    await settle();

    expect(mountsSince(0)).toEqual(newest.map((content) => `${content}:false`));
  });

  it('a restored list fades none of its notes, only a note its Back refresh brings', async () => {
    // Back from a reply's question box: the list opens where the reader was
    showOnly('note 80', 'note 81', 'note 82', 'note 83');
    const { rerender } = render(list(notesBetween(51, 100), { restored: true }));
    await settle();
    expect(mountsSince(0)).toEqual([
      'note 80:false',
      'note 81:false',
      'note 82:false',
      'note 83:false',
    ]);
    const before = view.mounts.length;

    // The refresh brings a note that arrived while the reader was away; the
    // reader goes down to it (the New message button)
    showOnly(...newest.slice(1), 'note 101');
    rerender(list(notesBetween(51, 101), { restored: true }));
    await settle();

    expect(mountsSince(before)).toEqual([
      ...newest.slice(1).map((content) => `${content}:false`),
      'note 101:true',
    ]);
  });

  it('does not fade in the notes scrolled into view after an older page lands', async () => {
    showOnly(...newest);
    const { rerender } = render(list(notesBetween(51, 100)));
    await settle();
    // The reader scrolls up to notes 53..56.
    showOnly('note 53', 'note 54', 'note 55', 'note 56');
    rerender(list(notesBetween(51, 100)));
    await settle();
    const landed = view.mounts.length;

    // The older page lands: the rows on screen keep their notes and do not mount again
    rerender(list(notesBetween(1, 100)));
    await settle();
    expect(mountsSince(landed)).toEqual([]);

    // The reader scrolls up into the older notes: they mount, and do not fade in.
    showOnly('note 3', 'note 4', 'note 5', 'note 6');
    rerender(list(notesBetween(1, 100)));
    await settle();
    expect(mountsSince(landed)).toEqual([
      'note 3:false',
      'note 4:false',
      'note 5:false',
      'note 6:false',
    ]);

    // And back down to the notes the reader was on: mounted again, still no fade
    const scrolledUp = view.mounts.length;
    showOnly('note 53', 'note 54', 'note 55', 'note 56');
    rerender(list(notesBetween(1, 100)));
    await settle();
    expect(mountsSince(scrolledUp)).toEqual([
      'note 53:false',
      'note 54:false',
      'note 55:false',
      'note 56:false',
    ]);
  });

  it('fades in a note received while the reader is at the bottom', async () => {
    showOnly(...newest);
    const { rerender } = render(list(notesBetween(51, 100)));
    await settle();
    const before = view.mounts.length;

    // The note arrives; following it puts its row in view.
    showOnly(...newest.slice(1), 'note 101');
    rerender(list(notesBetween(51, 101)));
    await settle();

    expect(mountsSince(before)).toEqual(['note 101:true']);
  });

  it('fades in a note I send once, and keeps its row when the server confirms it', async () => {
    showOnly(...newest.slice(1), 'my note');
    const { rerender } = render(list(notesBetween(51, 100), { hasMore: false }));
    await settle();
    const before = view.mounts.length;

    rerender(list([...notesBetween(51, 100), sending], { hasMore: false }));
    await settle();
    // Its send state changes before the list has followed it to the bottom
    const queued = { ...sending, sending: false, queued: true };
    rerender(list([...notesBetween(51, 100), queued], { hasMore: false }));
    await settle();
    // The committed row replaces it, carrying its tempId as idempotency_key.
    const confirmed = {
      ...sending,
      id: 'server-id-1',
      tempId: undefined,
      sending: false,
      idempotency_key: sending.tempId,
    } as LoveNote;
    rerender(list([...notesBetween(51, 100), confirmed], { hasMore: false }));
    await settle();

    expect(mountsSince(before)).toEqual(['my note:true']);
  });

  it('shows the first note of a thread that was empty at once, and fades in the next', async () => {
    const { rerender } = render(list([], { hasMore: false }));
    await settle();
    expect(mountsSince(0)).toEqual([]);

    // My first note: the thread appears with it, as it does with saved notes
    rerender(list([sending], { hasMore: false }));
    await settle();
    expect(mountsSince(0)).toEqual(['my note:false']);

    // The partner's answer arrives in the thread now on screen
    rerender(list([sending, ...notesBetween(1, 1)], { hasMore: false }));
    await settle();
    expect(mountsSince(0)).toEqual(['my note:false', 'note 1:true']);
  });

  it('fades in a partner note that arrives above an unsent note of mine', async () => {
    const unsent = { ...sending, sending: false, error: true };
    showOnly('note 99', 'note 100', 'my note');
    const { rerender } = render(list([...notesBetween(51, 100), unsent], { hasMore: false }));
    await settle();
    const before = view.mounts.length;

    // A refresh puts the server's page, now with note 101, ahead of the unsent
    // note; the unsent note keeps its row, the new one gets its own.
    showOnly('note 100', 'note 101', 'my note');
    rerender(list([...notesBetween(51, 101), unsent], { hasMore: false }));
    await settle();

    expect(mountsSince(before)).toEqual(['note 101:true']);
  });
});
