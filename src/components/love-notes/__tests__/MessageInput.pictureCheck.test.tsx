/**
 * MessageInput: a picture the real check refuses is not attached (trace
 * NOTES-11).
 *
 * The picture check (`imageCompressionService.validateImageFile`) is the real
 * one here: `MessageInput.test.tsx` mocks it for the whole file, so its
 * rejection test shows only that a mocked answer's words reach the screen.
 * The composer and the app store are real too; the send, the haptics and the
 * preview's animation are stubbed.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../stores/useAppStore';
import { MessageInput } from '../MessageInput';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('../../../hooks/useLoveNotes', () => ({
  useLoveNotes: () => ({ sendNote: vi.fn() }),
}));

vi.mock('../../../hooks/useVibration', () => ({
  useVibration: () => ({ vibrate: vi.fn() }),
}));

describe('MessageInput with the real picture check', () => {
  beforeEach(() => {
    // The preview a wrongly attached file would draw, so a failure here is the
    // assertion's and not a missing browser API's.
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    useAppStore.setState({
      noteReplyDraft: null,
      noteComposerText: '',
      noteComposerImage: null,
      noteComposerSending: false,
    });
  });

  it("shows the check's own error for a GIF and attaches nothing", async () => {
    // applyAccept: false -- the refused type is the premise; the picker's accept filter would drop it first.
    const user = userEvent.setup({ applyAccept: false });
    render(<MessageInput />);

    await user.upload(
      screen.getByTestId('message-input-file'),
      new File(['GIF89a'], 'moving.gif', { type: 'image/gif' })
    );

    // The check has answered: only now does "no thumbnail" mean it was refused.
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Unsupported file format\. Please select a JPEG, PNG, or WebP image\.$/
    );
    expect(screen.queryByAltText('Selected image preview')).toBeNull();
    expect(useAppStore.getState().noteComposerImage).toBeNull();
  });
});
