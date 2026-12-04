/**
 * MessageInput: a send refused before its note reaches the thread keeps the
 * words and the picture in the box (E17-REQ-33, 35, 42).
 *
 * The composer, the app store, the `useLoveNotes` send, the notes slice and
 * the note queue (on fake-indexeddb) are real. The Supabase client module is
 * faked, with the answers the real `lookupPartnerId` gives; the haptics and
 * the preview's animation are stubbed. The two "as before" tests at the end
 * also fake the picture's compression and upload, which need a browser canvas
 * and the network.
 */

import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookupPartnerId, type PartnerLookup } from '../../../api/supabaseClient';
import { openMyLoveDB } from '../../../services/dbSchema';
import { uploadCompressedBlob } from '../../../services/loveNoteImageService';
import { listQueuedNotes } from '../../../services/noteQueue';
import { signedOutState } from '../../../stores/slices/authSlice';
import {
  IMAGE_NOTE_NEEDS_CONNECTION,
  NoteRefusedError,
} from '../../../stores/slices/notesSlice';
import { useAppStore } from '../../../stores/useAppStore';
import { MessageInput } from '../MessageInput';
import { jpegFile, sendButton, textbox } from './loveNotesTestKit';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

const USER_ID = 'user-1';
const PARTNER_ID = 'partner-1';

const client = vi.hoisted(() => ({
  lookup: { status: 'unlinked' } as PartnerLookup,
  /** Every table a request went to. */
  requests: [] as string[],
}));

vi.mock('../../../api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      client.requests.push(table);
      throw new Error(`unmodelled table ${table}`);
    },
    auth: {},
    channel: vi.fn(),
    removeChannel: vi.fn(),
    rpc: vi.fn(),
  },
  lookupPartnerId: vi.fn(async () => client.lookup),
  // As the real one: a lookup that did not answer `linked` is no partner.
  getPartnerId: vi.fn(async () =>
    client.lookup.status === 'linked' ? client.lookup.partnerId : null
  ),
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('../../../hooks/useVibration', () => ({
  useVibration: () => ({ vibrate: vi.fn() }),
}));

vi.mock('../../../services/imageCompressionService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/imageCompressionService')>();
  return {
    imageCompressionService: {
      validateImageFile: (file: File) => actual.imageCompressionService.validateImageFile(file),
      estimateCompressedSize: (file: File) =>
        actual.imageCompressionService.estimateCompressedSize(file),
      compressImage: vi.fn(async (file: Blob) => ({
        blob: file,
        originalSize: 4,
        compressedSize: 4,
      })),
    },
  };
});

vi.mock('../../../services/loveNoteImageService', () => ({
  uploadCompressedBlob: vi.fn(),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

/**
 * What a `users` read that got no answer from the server gives: the browser's
 * own error text as the reason, marked unreachable.
 */
const LOOKUP_FAILED: PartnerLookup = {
  status: 'error',
  reason: 'TypeError: Failed to fetch',
  unreachable: true,
};
/** The banner for it (`CONNECTION_FAILED_MESSAGE`). */
const SERVER_UNREACHABLE = "Couldn't reach the server. Check your connection and try again.";

/** The lookup found the device offline: the connection dropped after Send. */
const LOOKUP_OFFLINE: PartnerLookup = { status: 'error', reason: 'offline', offline: true };
/** The offline sentence for a text note (`NOTES_SEND_NEEDS_CONNECTION` in the slice). */
const TEXT_NOTE_NEEDS_CONNECTION = 'You are offline. Love notes need a connection to send.';

const COMPOSER_MESSAGE = 'Failed to send. Try again.';

const thumbnail = () => screen.queryByAltText('Selected image preview');

async function attachPicture(user: UserEvent) {
  await user.upload(screen.getByTestId('message-input-file'), jpegFile());
  await screen.findByAltText('Selected image preview');
}

/** The send has settled: the slice logged its failure and the composer is idle again. */
async function sendSettled(errorSpy: ReturnType<typeof vi.spyOn>) {
  await waitFor(() => {
    expect(errorSpy).toHaveBeenCalledWith('[NotesSlice] Error sending note:', expect.any(Error));
    expect(useAppStore.getState().noteComposerSending).toBe(false);
  });
}

/** After a settled send: nothing joined the thread, nothing was queued, no request went out. */
async function expectNothingSent() {
  expect(useAppStore.getState().notes).toEqual([]);
  expect(await listQueuedNotes(USER_ID)).toEqual([]);
  expect(uploadCompressedBlob).not.toHaveBeenCalled();
  expect(client.requests).toEqual([]);
}

describe('MessageInput: a send refused before the note reaches the thread', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    const db = await openMyLoveDB();
    await db.clear('note-queue');
    db.close();
    vi.clearAllMocks();
    client.lookup = { status: 'unlinked' };
    client.requests = [];
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    useAppStore.setState({
      userId: USER_ID,
      authSessionVersion: 1,
      partner: null,
      notes: [],
      notesError: null,
      sentMessageTimestamps: [],
      noteReplyDraft: null,
      noteComposerText: '',
      noteComposerImage: null,
      noteComposerSending: false,
    });
  });

  afterEach(() => {
    // Ends the session, so nothing a test started writes into the next one.
    useAppStore.setState({
      ...signedOutState(),
      authSessionVersion: useAppStore.getState().authSessionVersion + 1,
    });
  });

  it('keeps the words and the picture when the partner lookup fails during a picture send', async () => {
    const user = userEvent.setup();
    client.lookup = LOOKUP_FAILED;
    render(<MessageInput />);
    await user.type(textbox(), 'look at this');
    await attachPicture(user);

    await user.click(sendButton());
    await sendSettled(errorSpy);

    expect(useAppStore.getState().notesError).toBe(SERVER_UNREACHABLE);
    expect(lookupPartnerId).toHaveBeenCalledTimes(1);
    expect(textbox()).toHaveValue('look at this');
    expect(thumbnail()).toBeInTheDocument();
    expect(useAppStore.getState().noteComposerImage).not.toBeNull();
    // The banner's is the only message: the composer shows none of its own.
    expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(NoteRefusedError));
    await expectNothingSent();
  });

  it('keeps the words when the partner lookup fails during a text send with no partner loaded', async () => {
    const user = userEvent.setup();
    client.lookup = LOOKUP_FAILED;
    render(<MessageInput />);
    await user.type(textbox(), 'keep these words');

    await user.click(sendButton());
    await sendSettled(errorSpy);

    expect(useAppStore.getState().notesError).toBe(SERVER_UNREACHABLE);
    expect(textbox()).toHaveValue('keep these words');
    expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(NoteRefusedError));
    await expectNothingSent();
  });

  it('keeps the words and the picture when the lookup finds the device offline during a picture send', async () => {
    const user = userEvent.setup();
    client.lookup = LOOKUP_OFFLINE;
    render(<MessageInput />);
    await user.type(textbox(), 'look at this');
    await attachPicture(user);

    await user.click(sendButton());
    await sendSettled(errorSpy);

    expect(IMAGE_NOTE_NEEDS_CONNECTION).toBe(
      'You are offline. Notes with a picture need a connection to send.'
    );
    expect(useAppStore.getState().notesError).toBe(IMAGE_NOTE_NEEDS_CONNECTION);
    // The lookup's answer refused it, not the up-front offline check.
    expect(lookupPartnerId).toHaveBeenCalledTimes(1);
    expect(textbox()).toHaveValue('look at this');
    expect(thumbnail()).toBeInTheDocument();
    expect(useAppStore.getState().noteComposerImage).not.toBeNull();
    expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(NoteRefusedError));
    await expectNothingSent();
  });

  it('keeps the words when the lookup finds the device offline during a text send with no partner loaded', async () => {
    const user = userEvent.setup();
    client.lookup = LOOKUP_OFFLINE;
    render(<MessageInput />);
    await user.type(textbox(), 'keep these words');

    await user.click(sendButton());
    await sendSettled(errorSpy);

    expect(useAppStore.getState().notesError).toBe(TEXT_NOTE_NEEDS_CONNECTION);
    // The lookup's answer refused it, not the up-front offline check.
    expect(lookupPartnerId).toHaveBeenCalledTimes(1);
    expect(textbox()).toHaveValue('keep these words');
    expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(NoteRefusedError));
    await expectNothingSent();
  });

  it('keeps a text note, then a picture note, when the account has no partner', async () => {
    const user = userEvent.setup();
    client.lookup = { status: 'unlinked' };
    render(<MessageInput />);
    await user.type(textbox(), 'nobody yet');

    await user.click(sendButton());
    await sendSettled(errorSpy);

    expect(useAppStore.getState().notesError).toBe('Partner not configured');
    expect(textbox()).toHaveValue('nobody yet');
    expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(NoteRefusedError));
    await expectNothingSent();

    // The same note with a picture: the banner is closed first, so the second
    // send is what raises it again.
    useAppStore.getState().clearNotesError();
    errorSpy.mockClear();
    await attachPicture(user);

    await user.click(sendButton());
    await sendSettled(errorSpy);

    expect(useAppStore.getState().notesError).toBe('Partner not configured');
    expect(textbox()).toHaveValue('nobody yet');
    expect(thumbnail()).toBeInTheDocument();
    expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Failed to send message:', expect.any(NoteRefusedError));
    await expectNothingSent();
  });

  describe('as before', () => {
    it('a send refused for the rate limit keeps the note and shows the composer message', async () => {
      const user = userEvent.setup();
      client.lookup = { status: 'linked', partnerId: PARTNER_ID };
      useAppStore.setState({
        sentMessageTimestamps: Array.from({ length: 10 }, () => Date.now()),
      });
      render(<MessageInput />);
      await user.type(textbox(), 'one too many');

      await user.click(sendButton());

      expect(await screen.findByText(COMPOSER_MESSAGE)).toBeInTheDocument();
      expect(useAppStore.getState().noteComposerSending).toBe(false);
      expect(textbox()).toHaveValue('one too many');
      expect(useAppStore.getState().notesError).toBeNull();
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to send message:',
        expect.objectContaining({
          message: "You're sending notes too quickly. Wait a minute and try again.",
        })
      );
      expect(errorSpy).not.toHaveBeenCalledWith(
        'Failed to send message:',
        expect.any(NoteRefusedError)
      );
      expect(useAppStore.getState().notes).toEqual([]);
    });

    it('a picture note whose upload fails stays in the thread failed, and the composer empties', async () => {
      const user = userEvent.setup();
      client.lookup = { status: 'linked', partnerId: PARTNER_ID };
      vi.mocked(uploadCompressedBlob).mockRejectedValue(new TypeError('Failed to fetch'));
      render(<MessageInput />);
      await user.type(textbox(), 'look at this');
      await attachPicture(user);

      await user.click(sendButton());

      await waitFor(() => expect(textbox()).toHaveValue(''));
      expect(uploadCompressedBlob).toHaveBeenCalledTimes(1);
      expect(thumbnail()).toBeNull();
      expect(useAppStore.getState().noteComposerSending).toBe(false);
      expect(useAppStore.getState().notes).toEqual([
        expect.objectContaining({ content: 'look at this', error: true, sending: false }),
      ]);
      expect(screen.queryByText(COMPOSER_MESSAGE)).toBeNull();
      expect(errorSpy).not.toHaveBeenCalledWith('Failed to send message:', expect.anything());
      expect(client.requests).toEqual([]);
    });
  });
});
