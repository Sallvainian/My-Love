/**
 * MessageInput Component Tests
 *
 * Unit tests for the message input component with image picker functionality.
 * Tests text input, image selection, validation, and send behavior.
 *
 * Love Notes Images: Task 11 - Component tests (AC-1 through AC-6, AC-10, AC-11)
 */

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NOTE_REFUSED_MESSAGE,
  NoteRefusedError,
  NoteRefusedOfflineError,
} from '../../../stores/slices/notesSlice';
import { useAppStore } from '../../../stores/useAppStore';
import type { NoteReplyDraft } from '../../../types/models';
import { MessageInput } from '../MessageInput';
import { jpegFile } from './loveNotesTestKit';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

// Mock Motion
vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

// Mock useLoveNotes hook
const mockSendNote = vi.fn();
vi.mock('../../../hooks/useLoveNotes', () => ({
  useLoveNotes: () => ({
    sendNote: mockSendNote,
  }),
}));

// Mock useVibration hook
const mockVibrate = vi.fn();
vi.mock('../../../hooks/useVibration', () => ({
  useVibration: () => ({
    vibrate: mockVibrate,
  }),
}));

// Mock image compression service
vi.mock('../../../services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    estimateCompressedSize: vi.fn((file: File) => Math.round(file.size * 0.1)),
  },
}));

// Mock URL methods
vi.stubGlobal('URL', {
  createObjectURL: vi.fn(() => 'blob:mock-url'),
  revokeObjectURL: vi.fn(),
});

/** The error haptic's buzz-pause-buzz, as MessageInput passes it to `vibrate`. */
const ERROR_HAPTIC = [100, 50, 100];

const REPLY_DRAFT: NoteReplyDraft = {
  dayId: 'day-1',
  day: '2026-11-05',
  question: { this: 'Coffee', that: 'Tea' },
  myChoice: 'this',
  partnerChoice: 'that',
};

describe('MessageInput', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendNote.mockResolvedValue(undefined);
    useAppStore.setState({
      noteReplyDraft: null,
      noteComposerText: '',
      noteComposerImage: null,
      noteComposerSending: false,
    });
  });

  describe('Reply bar', () => {
    it('shows no bar without a draft', () => {
      render(<MessageInput replyPartnerName="Jessie" />);

      expect(screen.queryByTestId('note-reply-bar')).toBeNull();
    });

    it('shows the bar inside the measured composer, above the input row, naming the partner', () => {
      useAppStore.setState({ noteReplyDraft: REPLY_DRAFT });
      render(<MessageInput replyPartnerName="Jessie" />);

      const composer = screen.getByTestId('message-composer');
      const bar = screen.getByTestId('note-reply-bar');
      expect(composer).toContainElement(bar);
      expect(
        bar.compareDocumentPosition(screen.getByRole('textbox')) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      expect(screen.getByTestId('note-reply-bar-question')).toHaveTextContent('Coffee or Tea?');
      expect(screen.getByTestId('note-reply-bar-mine')).toHaveTextContent('You: Coffee');
      expect(screen.getByTestId('note-reply-bar-partner')).toHaveTextContent('Jessie: Tea');
    });

    it('the X stops replying', async () => {
      const user = userEvent.setup();
      useAppStore.setState({ noteReplyDraft: REPLY_DRAFT });
      render(<MessageInput replyPartnerName="Jessie" />);

      await user.click(screen.getByTestId('note-reply-stop'));

      expect(useAppStore.getState().noteReplyDraft).toBeNull();
      expect(screen.queryByTestId('note-reply-bar')).toBeNull();
    });
  });

  describe('Text Input', () => {
    it('should render textarea with placeholder', () => {
      render(<MessageInput />);

      expect(screen.getByPlaceholderText('Send a love note...')).toBeInTheDocument();
    });

    it('should update content when typing', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Hello love');

      expect(textarea).toHaveValue('Hello love');
    });

    it('should show character counter at 900+ characters', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      const longText = 'a'.repeat(905);
      await user.click(textarea);
      await user.paste(longText);

      expect(screen.getByTestId('message-input-counter')).toHaveTextContent(/^905\/1000$/);
    });

    it('shows no counter at 899 characters, and "900/1000" at 900', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.click(textarea);
      await user.paste('a'.repeat(899));

      // The box holds the 899: only now does "no counter" mean it is below the start.
      expect(textarea).toHaveValue('a'.repeat(899));
      expect(screen.queryByTestId('message-input-counter')).toBeNull();

      await user.keyboard('a');

      expect(textarea).toHaveValue('a'.repeat(900));
      expect(screen.getByTestId('message-input-counter')).toHaveTextContent(/^900\/1000$/);
    });

    it('should show warning color at 950+ characters', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      const longText = 'a'.repeat(955);
      await user.click(textarea);
      await user.paste(longText);

      const counter = screen.getByTestId('message-input-counter');
      expect(counter).toHaveTextContent(/^955\/1000$/);
      expect(counter).toHaveClass('text-ink', 'font-medium');
    });

    it('should show error message when over 1000 characters', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      const longText = 'a'.repeat(1005);
      await user.click(textarea);
      await user.paste(longText);

      expect(screen.getByRole('alert')).toHaveTextContent('Message is too long');
    });
  });

  describe('Image Picker', () => {
    it('should render image picker button', () => {
      render(<MessageInput />);

      const imageButton = screen.getByRole('button', { name: /attach image/i });
      expect(imageButton).toBeInTheDocument();
    });

    it('lets the picker choose only JPEG, PNG and WebP images', () => {
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      expect(fileInput).toBeInTheDocument();
      expect(fileInput).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
      expect(fileInput).toHaveClass('hidden');
    });

    it('should show ImagePreview when image is selected', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });
    });

    it('should show error for invalid image file', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({
        valid: false,
        error: 'Unsupported file format',
      });

      // applyAccept: false -- the rejected type is the premise; the accept filter would drop it first.
      const user = userEvent.setup({ applyAccept: false });
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = new File(['test'], 'doc.pdf', { type: 'application/pdf' });

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Unsupported file format');
      });

      // Should trigger error haptic
      expect(mockVibrate).toHaveBeenCalledWith(ERROR_HAPTIC, 'error');
    });

    it('should trigger selection haptic when valid image selected', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(mockVibrate).toHaveBeenCalledWith(30, 'selection');
      });
    });

    it('should change placeholder when image is selected', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByPlaceholderText('Add a caption...')).toBeInTheDocument();
      });
    });

    it('should remove image when remove button clicked in preview', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });

      const removeButton = screen.getByRole('button', { name: /remove selected image/i });
      await user.click(removeButton);

      await waitFor(() => {
        expect(screen.queryByAltText('Selected image preview')).not.toBeInTheDocument();
      });
    });
  });

  describe('Send Button', () => {
    it('should be disabled when no text and no image', () => {
      render(<MessageInput />);

      const sendButton = screen.getByRole('button', { name: /send message/i });
      expect(sendButton).toBeDisabled();
    });

    it('should be enabled when text is entered', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Hello');

      const sendButton = screen.getByRole('button', { name: /send message/i });
      expect(sendButton).toBeEnabled();
    });

    it('should be enabled when only image is selected (no text)', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        const sendButton = screen.getByRole('button', { name: /send message/i });
        expect(sendButton).toBeEnabled();
      });
    });

    it('should be disabled when text exceeds limit', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      const longText = 'a'.repeat(1005);
      await user.click(textarea);
      await user.paste(longText);

      const sendButton = screen.getByRole('button', { name: /send message/i });
      expect(sendButton).toBeDisabled();
    });
  });

  describe('Send Behavior', () => {
    it('should show a spinner in the disabled Send button while the send is in flight', async () => {
      let resolveSend: () => void = () => {};
      mockSendNote.mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveSend = resolve;
        })
      );
      const user = userEvent.setup();
      render(<MessageInput />);

      await user.type(screen.getByRole('textbox'), 'In flight');
      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(within(sendButton).getByTestId('message-input-send-spinner')).toBeInTheDocument();
      });
      expect(sendButton).toBeDisabled();

      resolveSend();

      await waitFor(() => {
        expect(within(sendButton).queryByTestId('message-input-send-spinner')).not.toBeInTheDocument();
      });
    });

    it('sends the typed text as a note', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'I love you');

      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(mockSendNote).toHaveBeenCalledWith('I love you', undefined);
      });
    });

    it('sends a selected picture with no caption', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();

      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });

      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(mockSendNote).toHaveBeenCalledWith('', mockFile);
      });
    });

    it('sends a picture whose caption is only spaces as a picture with no text', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      const mockFile = jpegFile();
      await user.upload(screen.getByTestId('message-input-file') as HTMLInputElement, mockFile);
      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });
      await user.type(screen.getByRole('textbox'), '   ');

      await user.click(screen.getByRole('button', { name: /send message/i }));

      await waitFor(() => {
        expect(mockSendNote).toHaveBeenCalledWith('', mockFile);
      });
    });

    it('sends the caption together with the selected picture', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      // Select image
      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();
      await user.upload(fileInput, mockFile);

      // Type caption
      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Look at this!');

      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });

      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(mockSendNote).toHaveBeenCalledWith('Look at this!', mockFile);
      });
    });

    it('should clear input and image after successful send', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      // Add text
      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Test message');

      // Add image
      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();
      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });

      // Send
      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(textarea).toHaveValue('');
        expect(screen.queryByAltText('Selected image preview')).not.toBeInTheDocument();
      });
    });

    it('should trigger success haptic on send', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Hello');

      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(mockVibrate).toHaveBeenCalledWith(50, 'success');
      });
    });

    it('should trigger error haptic on send failure', async () => {
      mockSendNote.mockRejectedValueOnce(new Error('Network error'));

      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Hello');

      const sendButton = screen.getByRole('button', { name: /send message/i });
      await user.click(sendButton);

      await waitFor(() => {
        expect(mockVibrate).toHaveBeenCalledWith(ERROR_HAPTIC, 'error');
      });
    });
  });

  describe('Offline refusal (ticket 11)', () => {
    async function sendPictureNote(user: UserEvent) {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });
      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      await user.upload(fileInput, jpegFile());
      await user.type(screen.getByRole('textbox'), 'Look!');
      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });
      await user.click(screen.getByRole('button', { name: /send message/i }));
    }

    /** Sends a picture note that the slice refuses because the device is offline. */
    async function sendRefusedPictureNote() {
      // The slice has already put the reason in the page banner.
      mockSendNote.mockRejectedValueOnce(
        new NoteRefusedOfflineError('You are offline. Notes with a picture need a connection to send.')
      );
      const user = userEvent.setup();
      render(<MessageInput />);

      await sendPictureNote(user);

      await waitFor(() => expect(mockSendNote).toHaveBeenCalledTimes(1));
    }

    it('keeps the text and picture and shows no "Failed to send" of its own', async () => {
      await sendRefusedPictureNote();

      // The composer is locked while the send is in flight and unlocks only once
      // the refusal has been handled, so the absence below cannot run early.
      await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('textbox')).toHaveValue('Look!');
      expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
    });

    it('still fires the error haptic on an offline refusal', async () => {
      await sendRefusedPictureNote();

      await waitFor(() => expect(mockVibrate).toHaveBeenCalledWith(ERROR_HAPTIC, 'error'));
    });

    it('any other failure, such as a failed save to the offline queue, still shows it', async () => {
      mockSendNote.mockRejectedValueOnce(new Error('Failed to save the note'));
      const user = userEvent.setup();
      render(<MessageInput />);

      await user.type(screen.getByRole('textbox'), 'Hello');
      await user.click(screen.getByRole('button', { name: /send message/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/^Failed to send\. Try again\.$/);
      expect(screen.getByRole('textbox')).toHaveValue('Hello');
    });
  });

  describe('A picture note the database refused (bug ticket 3)', () => {
    it('keeps the text and picture, buzzes the error haptic and shows no message of its own', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });
      // The slice has already taken the note out and put the reason in the banner.
      mockSendNote.mockRejectedValueOnce(
        new NoteRefusedError(NOTE_REFUSED_MESSAGE)
      );
      const user = userEvent.setup();
      render(<MessageInput />);

      await user.upload(screen.getByTestId('message-input-file') as HTMLInputElement, jpegFile());
      await user.type(screen.getByRole('textbox'), 'Look!');
      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });
      await user.click(screen.getByRole('button', { name: /send message/i }));

      await waitFor(() => expect(mockVibrate).toHaveBeenCalledWith(ERROR_HAPTIC, 'error'));
      // The composer unlocks only once the refusal has been handled, so the
      // absences below cannot run early.
      await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
      expect(mockVibrate).not.toHaveBeenCalledWith(50, 'success');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('textbox')).toHaveValue('Look!');
      expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
    });
  });

  describe('Keyboard Shortcuts', () => {
    it('should send on Enter (without Shift)', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Hello');
      await user.keyboard('{Enter}');

      await waitFor(() => {
        expect(mockSendNote).toHaveBeenCalledWith('Hello', undefined);
      });
      expect(mockSendNote).toHaveBeenCalledTimes(1);
    });

    it('should add newline on Shift+Enter', async () => {
      const user = userEvent.setup();
      render(<MessageInput />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Line 1');
      await user.keyboard('{Shift>}{Enter}{/Shift}');
      await user.keyboard('Line 2');

      expect(textarea).toHaveValue('Line 1\nLine 2');
      expect(mockSendNote).not.toHaveBeenCalled();
    });

    it('should clear input and image on Escape', async () => {
      const { imageCompressionService } = await import('../../../services/imageCompressionService');
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValue({ valid: true });

      const user = userEvent.setup();
      render(<MessageInput />);

      // Add text
      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'Test');

      // Add image
      const fileInput = screen.getByTestId('message-input-file') as HTMLInputElement;
      const mockFile = jpegFile();
      await user.upload(fileInput, mockFile);

      await waitFor(() => {
        expect(screen.getByAltText('Selected image preview')).toBeInTheDocument();
      });

      // Press Escape
      await user.click(textarea);
      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(textarea).toHaveValue('');
        expect(screen.queryByAltText('Selected image preview')).not.toBeInTheDocument();
      });
    });
  });
});
