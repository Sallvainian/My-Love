/**
 * MessageInput kept-draft tests
 *
 * The composer's text, picture and in-flight flag live in `notesSlice`, so
 * leaving Love Notes (a reply's question box opens Daily) and coming back
 * finds the half-written note as it was left.
 */

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signedOutState } from '../../../stores/slices/authSlice';
import { useAppStore } from '../../../stores/useAppStore';
import type { NoteReplyDraft } from '../../../types/models';
import { MessageInput } from '../MessageInput';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

const mockSendNote = vi.fn();
vi.mock('../../../hooks/useLoveNotes', () => ({
  useLoveNotes: () => ({ sendNote: mockSendNote }),
}));

vi.mock('../../../hooks/useVibration', () => ({
  useVibration: () => ({ vibrate: vi.fn() }),
}));

vi.mock('../../../services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    estimateCompressedSize: vi.fn((file: File) => Math.round(file.size * 0.1)),
  },
}));

vi.stubGlobal('URL', {
  createObjectURL: vi.fn(() => 'blob:mock-url'),
  revokeObjectURL: vi.fn(),
});

const REPLY_DRAFT: NoteReplyDraft = {
  dayId: 'day-1',
  day: '2026-11-05',
  question: { this: 'Coffee', that: 'Tea' },
  myChoice: 'this',
  partnerChoice: 'that',
};

const jpegFile = () => new File(['test'], 'photo.jpg', { type: 'image/jpeg' });

const textbox = () => screen.getByRole('textbox', { name: /love note message input/i });
const sendButton = () => screen.getByRole('button', { name: /send message/i });

/** Leave Love Notes and come back: the composer unmounts and mounts anew. */
function leaveAndReturn(unmount: () => void) {
  unmount();
  return render(<MessageInput replyPartnerName="Jessie" />);
}

describe('MessageInput kept draft', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendNote.mockResolvedValue(undefined);
    useAppStore.setState({
      userId: 'user-1',
      authSessionVersion: 1,
      noteReplyDraft: null,
      noteComposerText: '',
      noteComposerImage: null,
      noteComposerSending: false,
    });
  });

  it('keeps the text and the picture preview across an unmount and remount', async () => {
    const user = userEvent.setup();
    const first = render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'half a thought');
    await user.upload(screen.getByTestId('message-input-file'), jpegFile());
    await screen.findByAltText('Selected image preview');

    leaveAndReturn(first.unmount);

    expect(textbox()).toHaveValue('half a thought');
    expect(await screen.findByAltText('Selected image preview')).toBeInTheDocument();
  });

  it('keeps the note when the reply bar shows, and the bar stays', async () => {
    const user = userEvent.setup();
    useAppStore.setState({ noteReplyDraft: REPLY_DRAFT });
    const first = render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'about the coffee');
    await user.upload(screen.getByTestId('message-input-file'), jpegFile());
    await screen.findByAltText('Selected image preview');

    leaveAndReturn(first.unmount);

    expect(screen.getByTestId('note-reply-bar')).toBeInTheDocument();
    expect(textbox()).toHaveValue('about the coffee');
    expect(await screen.findByAltText('Selected image preview')).toBeInTheDocument();
  });

  it('sends the kept note once with its text and picture, then empties the composer', async () => {
    const user = userEvent.setup();
    const picture = jpegFile();
    const first = render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'kept words');
    await user.upload(screen.getByTestId('message-input-file'), picture);
    await screen.findByAltText('Selected image preview');
    leaveAndReturn(first.unmount);

    await user.click(sendButton());

    await waitFor(() => expect(textbox()).toHaveValue(''));
    expect(mockSendNote).toHaveBeenCalledTimes(1);
    expect(mockSendNote).toHaveBeenCalledWith('kept words', picture);
    expect(screen.queryByAltText('Selected image preview')).toBeNull();
    expect(useAppStore.getState().noteComposerImage).toBeNull();
  });

  it('keeps text and picture when the send fails', async () => {
    const user = userEvent.setup();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSendNote.mockRejectedValueOnce(new Error('boom'));
    render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'still here');
    await user.upload(screen.getByTestId('message-input-file'), jpegFile());

    await user.click(sendButton());

    await screen.findByText('Failed to send. Try again.');
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(Error));
    expect(textbox()).toHaveValue('still here');
    expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
    expect(useAppStore.getState().noteComposerSending).toBe(false);
  });

  it('shows the spinner and disabled inputs after a remount mid-send, and cannot send twice', async () => {
    const user = userEvent.setup();
    let resolveSend: () => void = () => {};
    mockSendNote.mockReturnValueOnce(new Promise<void>((resolve) => (resolveSend = resolve)));
    const first = render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'in flight');
    await user.click(sendButton());
    await waitFor(() => expect(useAppStore.getState().noteComposerSending).toBe(true));

    leaveAndReturn(first.unmount);

    expect(screen.getByTestId('message-input-send-spinner')).toBeInTheDocument();
    expect(textbox()).toBeDisabled();
    expect(sendButton()).toBeDisabled();
    expect(mockSendNote).toHaveBeenCalledTimes(1);

    await act(async () => resolveSend());

    await waitFor(() => expect(textbox()).toHaveValue(''));
    expect(textbox()).toBeEnabled();
    expect(useAppStore.getState().noteComposerSending).toBe(false);
  });

  it('refuses a second send while one is in flight', () => {
    const first = useAppStore.getState().beginNoteComposerSend();
    const second = useAppStore.getState().beginNoteComposerSend();

    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(useAppStore.getState().noteComposerSending).toBe(true);
  });

  it('shows an empty composer for the next account after sign-out', async () => {
    const user = userEvent.setup();
    const first = render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'private writing');
    await user.upload(screen.getByTestId('message-input-file'), jpegFile());
    await screen.findByAltText('Selected image preview');
    first.unmount();

    // Sign-out's state change, without `clearAuth`'s background work (account-data
    // deletes, push teardown); signOutClearsAccountState.test.ts proves `clearAuth` applies it.
    act(() => {
      useAppStore.setState({
        ...signedOutState(),
        authSessionVersion: useAppStore.getState().authSessionVersion + 1,
      });
    });
    render(<MessageInput replyPartnerName="Jessie" />);

    expect(textbox()).toHaveValue('');
    expect(screen.queryByAltText('Selected image preview')).toBeNull();
    expect(useAppStore.getState().noteComposerSending).toBe(false);
  });

  it("leaves the new session's draft alone when an old send resolves after a sign-out", async () => {
    const user = userEvent.setup();
    let resolveSend: () => void = () => {};
    mockSendNote.mockReturnValueOnce(new Promise<void>((resolve) => (resolveSend = resolve)));
    const first = render(<MessageInput replyPartnerName="Jessie" />);
    await user.type(textbox(), 'old account note');
    await user.click(sendButton());
    await waitFor(() => expect(useAppStore.getState().noteComposerSending).toBe(true));

    // Sign-out then sign-in as another account, as state changes only (see the test above).
    act(() => {
      useAppStore.setState({
        ...signedOutState(),
        authSessionVersion: useAppStore.getState().authSessionVersion + 1,
      });
      useAppStore.setState({ userId: 'user-2' });
      useAppStore.getState().setNoteComposerText('new account draft');
      useAppStore.getState().setNoteComposerSending(true);
    });
    await act(async () => resolveSend());

    expect(useAppStore.getState().noteComposerText).toBe('new account draft');
    // The old send's `finally` must not clear the new session's flag either.
    expect(useAppStore.getState().noteComposerSending).toBe(true);
    first.unmount();
  });
});
