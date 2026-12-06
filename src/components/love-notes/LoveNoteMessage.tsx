/**
 * LoveNoteMessage Component
 *
 * Single chat bubble component for Love Notes.
 * Displays message content with sender name and timestamp.
 * Supports image attachments with inline display and full-screen viewer.
 *
 * Styling (style-kit bubbles, tokens from index.css):
 * - Own messages: `fill` pink with white text, right-aligned, 6px bottom-right tail
 * - Partner messages: `card` with an inset 1px `line` edge, left-aligned,
 *   6px bottom-left tail
 * - Radius 20px, max 78% of the row
 *
 * Story 2.1: AC-2.1.1 (message styling), AC-2.1.2 (timestamp display)
 * Love Notes Images: AC-7 (inline display), AC-9 (full-screen view)
 * Epic 18, story 1: press and hold on an own stored note with words offers
 * Edit (`onRequestEdit`, which decides the 15 minutes); while `isEditing` the
 * words are a field inside the bubble (`NoteEditField`); an edited note's
 * caption ends "· Edited".
 * Epic 18, story 3: the field widens from the bubble's width and, when it
 * closes, the bubble narrows back from the field's (`shrinkFrom`), or fades
 * in under Reduce Motion; a bubble that offers Edit keeps the system's text
 * selection and callout off it while its 15 minutes run, so a press and hold
 * in iOS opens the app's menu alone.
 */

import DOMPurify from 'dompurify';
import { motion, useReducedMotion } from 'motion/react';
import { LoaderCircle, Trash } from 'lucide-react';
import {
  memo,
  type HTMLAttributes,
  type ReactElement,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { heldImageUrl, holdImage } from '../../services/heldImages';
import { readCachedImage, writeCachedImage } from '../../services/imageCache';
import { downloadLoveNoteImage, getSignedImageUrl } from '../../services/loveNoteImageService';
import { useAppStore } from '../../stores/useAppStore';
import type { LoveNote } from '../../types/models';
import {
  formatFullTimestamp,
  formatMessageTimestamp,
  loveNoteDisplayTime,
} from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { playBubbleResize } from './bubbleMotion';
import { useEditWindowOpen } from './editWindow';
import { FullScreenImageViewer } from './FullScreenImageViewer';
import { NoteEditField } from './NoteEditField';
import { NoteReplyBox } from './NoteReplyBox';
import { usePressAndHold } from './usePressAndHold';

/** Maximum number of URL refresh attempts before giving up */
const MAX_IMAGE_RETRIES = 2;

export interface LoveNoteMessageProps {
  /** The love note message data */
  message: LoveNote;
  /** Whether this message was sent by the current user */
  isOwnMessage: boolean;
  /** Display name for the sender */
  senderName: string;
  /** The reader's partner, named on the question box's pick chips; "Partner" when unknown */
  partnerName?: string;
  /** Callback when user clicks retry on a failed message (Story 2.2) */
  onRetry?: (tempId: string) => void;
  /** Callback when the user asks to remove this message from their own history */
  onRequestRemove?: (note: LoveNote) => void;
  /**
   * Whether the bubble fades and rises in when it mounts. MessageList's rows
   * also mount for notes already seen (scrolled into range, or after an older
   * page), and it passes false for those.
   */
  animateEntrance?: boolean;
  /**
   * Draw the row only, with no side effects: a held picture shows at once, a
   * stored one is read from the image cache, held and shown if it is there,
   * else the usual loading box shows at its usual size. Nothing is downloaded,
   * cached or signed. MessageList's
   * stand-in (`ThreadStandIn`) draws its rows this way while Virtuoso, whose own
   * rows load the pictures, places its list.
   */
  drawOnly?: boolean;
  /**
   * Called when the person presses and holds this note's bubble, with the
   * bubble's box and the bubble itself (which the menu follows); offered only
   * on the person's own confirmed note with words, and never on a draw-only row.
   * The caller decides the rest (the 15 minutes, no other field open) and
   * answers whether it opened the menu.
   */
  onRequestEdit?: (note: LoveNote, rect: DOMRect, anchor?: HTMLElement) => boolean;
  /** The note's words are being edited: the bubble is the edit field */
  isEditing?: boolean;
  /**
   * Close the edit field (cancel, an accepted save, a too-late refusal) of the
   * note `noteId` (this one), with the field's width as it closes (none when
   * the field was no longer on screen)
   */
  onCloseEdit?: (noteId: string, fromWidth?: number) => void;
  /** While editing: the held bubble's width, which the field widens from */
  editFromWidth?: number;
  /** The field just closed at this width: the bubble narrows from it */
  shrinkFrom?: number;
  /** Told, with the note's id, once the widening or the narrowing has started */
  onWidened?: (noteId: string) => void;
}

/** A bubble's own props, and the width it narrows from when it mounts, if any. */
interface NoteBubbleProps extends HTMLAttributes<HTMLDivElement> {
  shrinkFrom?: number;
  onShrinkStart?: () => void;
}

/**
 * The bubble of a note not being edited. It narrows from `shrinkFrom` when it
 * mounts with one (the edit field just closed), read once at mount; every
 * other bubble is the plain element, with no style of its own.
 */
function NoteBubble({ shrinkFrom, onShrinkStart, children, ...props }: NoteBubbleProps) {
  const [from] = useState(shrinkFrom);
  if (from === undefined) return <div {...props}>{children}</div>;
  return (
    <ShrinkingBubble from={from} onStart={onShrinkStart} {...props}>
      {children}
    </ShrinkingBubble>
  );
}

/** The same element, narrowing from `from` to its own width (or fading in) as it mounts. */
function ShrinkingBubble({
  from,
  onStart,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { from: number; onStart?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  // Set once it has run to its end: never played again
  const played = useRef(false);
  const tellStarted = useEffectEvent(() => onStart?.());
  useLayoutEffect(() => {
    const bubble = ref.current;
    if (!bubble || played.current) return;
    const stop = playBubbleResize(bubble, from, reduceMotion, () => {
      played.current = true;
    });
    tellStarted();
    return stop;
  }, [from, reduceMotion]);
  return (
    <div ref={ref} {...props}>
      {children}
    </div>
  );
}

/**
 * LoveNoteMessage - Chat bubble for a single love note
 *
 * Features:
 * - Visual distinction between own and partner messages
 * - Friendly timestamp display
 * - Optimistic update indicator (sending state)
 * - Error state display
 * - Animated entrance
 * - Accessible with proper ARIA labels
 * - Image display with loading/error states
 * - Full-screen image viewer on tap
 */
function LoveNoteMessageComponent({
  message,
  isOwnMessage,
  senderName,
  partnerName = 'Partner',
  onRetry,
  onRequestRemove,
  animateEntrance = true,
  drawOnly = false,
  onRequestEdit,
  isEditing = false,
  onCloseEdit,
  editFromWidth,
  shrinkFrom,
  onWidened,
}: LoveNoteMessageProps): ReactElement {
  // When it was written, for a note delivered late; otherwise when it arrived.
  const displayTime = loveNoteDisplayTime(message);
  const formattedTime = formatMessageTimestamp(displayTime);
  const fullTimestamp = formatFullTimestamp(displayTime);

  // A note still carrying a tempId has no server row -- its `id` IS the temp
  // string -- so there is nothing a removal could reference. A failed one is
  // offered anyway: LoveNotes confirms it with the same dialog and deletes it
  // from this device (removeFailedMessage), never through removeNote. A note
  // that is sending or waiting to send is offered nothing.
  const canRemove = !!onRequestRemove && (!message.tempId || !!message.error);

  // The signed-in identity: server images are cached per account.
  const userId = useAppStore((state) => state.userId);
  const authSessionVersion = useAppStore((state) => state.authSessionVersion);

  // Image state. A picture saved on this device is held loaded in memory
  // (`heldImages.ts`), so the row starts with it: the picture at its final
  // size in the row's first frame, no loading box.
  const heldAtMount =
    userId && message.image_url && !message.imagePreviewUrl
      ? heldImageUrl(userId, message.image_url)
      : null;
  // What the first render started with, never changed: the effect compares the
  // held URL now with it, and `startedHeld` tells a picture the row started on
  // from one it fetched.
  const [firstHeldUrl] = useState(heldAtMount);
  const [imageUrl, setImageUrl] = useState<string | null>(heldAtMount);
  const [imageLoading, setImageLoading] = useState(
    !!message.image_url && !message.imagePreviewUrl && !heldAtMount
  );
  const [imageError, setImageError] = useState(false);
  const [showFullScreen, setShowFullScreen] = useState(false);
  const [imageRetryCount, setImageRetryCount] = useState(0);

  // Ref to track mounted state for async operations
  const isMountedRef = useRef(true);

  // Track mounted state to prevent state updates after unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Story 2.4 Code Review: XSS sanitization - strip all HTML tags, keep text only
  const sanitizedContent = useMemo(
    () => DOMPurify.sanitize(message.content, { ALLOWED_TAGS: [], KEEP_CONTENT: true }),
    [message.content]
  );

  // Determine sending/error states
  const isSending = message.sending ?? false;
  const hasError = message.error ?? false;
  const isImageUploading = message.imageUploading ?? false;
  // Queued text not being sent right now: offline, or waiting for a retry.
  const isWaiting = (message.queued ?? false) && !isSending && !hasError;

  // Check if message has an image (either from server or optimistic preview)
  const hasImage = !!(message.image_url || message.imagePreviewUrl);

  // Press and hold offers Edit on the person's own stored note with words: not
  // a partner's, not one sending, waiting to send or failed, not a picture
  // with no words, and never on a draw-only row.
  const canOfferEdit =
    !!onRequestEdit &&
    !drawOnly &&
    isOwnMessage &&
    !message.tempId &&
    !isSending &&
    !hasError &&
    sanitizedContent.trim().length > 0;
  const holdHandlers = usePressAndHold(
    canOfferEdit
      ? (rect: DOMRect, bubble: HTMLElement) => onRequestEdit?.(message, rect, bubble) ?? false
      : undefined
  );
  const editing = isEditing && !drawOnly;
  // While its 15 minutes run, a bubble that offers Edit keeps the system's text
  // selection and callout off it, so a press and hold in iOS (Safari, the Home
  // Screen web app, the iPhone app) opens the app's menu alone; after them it
  // selects as before
  const keepSelectionOff = useEditWindowOpen(message.created_at, holdHandlers !== null);
  const selectionOff = keepSelectionOff ? 'select-none [-webkit-touch-callout:none]' : '';
  const widened = useCallback(() => onWidened?.(message.id), [onWidened, message.id]);

  // Generate accessible alt text for images
  const imageAltText = useMemo(() => {
    if (sanitizedContent) {
      // Truncate long captions to prevent overly verbose alt text
      const truncated = sanitizedContent.slice(0, 50);
      return `Image from ${senderName}: ${truncated}${sanitizedContent.length > 50 ? '...' : ''}`;
    }
    return `Photo shared by ${senderName}`;
  }, [sanitizedContent, senderName]);

  // Show server-stored images cache-first. A held picture needs nothing. Else
  // a server image is read from the per-account image cache (so an image seen
  // online shows offline); on a miss it is downloaded by storage path, cached,
  // and shown from a blob URL. Either way the blob is also held
  // (`heldImages.ts`) for the rows that mount later; the row revokes only the
  // URL it made. Only if the download fails does it fall back to a signed URL,
  // as before.
  useEffect(() => {
    let isMounted = true;
    let objectUrl: string | null = null;

    const scheduleStateUpdate = (update: () => void) => {
      queueMicrotask(() => {
        if (isMounted) {
          update();
        }
      });
    };

    // Use preview URL for optimistic display
    if (message.imagePreviewUrl) {
      scheduleStateUpdate(() => {
        setImageUrl(message.imagePreviewUrl ?? null);
        setImageLoading(false);
        setImageError(false);
      });
      return () => {
        isMounted = false;
      };
    }

    if (message.image_url) {
      const storagePath = message.image_url;
      // Held since the row rendered (or just now): nothing to read or download.
      const heldNow = userId ? heldImageUrl(userId, storagePath) : null;
      if (heldNow) {
        if (heldNow !== firstHeldUrl) {
          scheduleStateUpdate(() => {
            setImageUrl(heldNow);
            setImageLoading(false);
            setImageError(false);
          });
        }
        return () => {
          isMounted = false;
        };
      }
      // Identity captured before the first await: an image fetched for one
      // account is never cached or shown under another. The subscription
      // notices a switch synchronously, before React re-renders and re-runs
      // this effect.
      let sessionChanged = false;
      const unsubscribe = useAppStore.subscribe((state) => {
        if (state.userId !== userId || state.authSessionVersion !== authSessionVersion) {
          sessionChanged = true;
        }
      });
      const ownsSession = () => !sessionChanged;

      scheduleStateUpdate(() => {
        setImageLoading(true);
        setImageError(false);
      });

      // The row shows the blob through a URL of its own, revoked when it
      // unmounts, as it always did: a picture the row fetched lands as a later
      // size change, which the thread follows at its bottom (see `startedHeld`).
      // The blob is also held for the rows that mount later, which start with
      // that URL; nothing here waits on it.
      const showBlob = (account: string, blob: Blob) => {
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
        setImageLoading(false);
        holdImage(account, storagePath, blob);
      };

      const showSignedUrl = async () => {
        try {
          const { url } = await getSignedImageUrl(storagePath);
          if (isMounted && ownsSession()) {
            setImageUrl(url);
            setImageLoading(false);
          }
        } catch (error) {
          console.error('[LoveNoteMessage] Failed to get signed URL:', error);
          if (isMounted) {
            setImageError(true);
            setImageLoading(false);
          }
        }
      };

      void (async () => {
        if (!userId) {
          // A draw-only row asks for no signed URL: the loading box stays
          if (!drawOnly) await showSignedUrl();
          return;
        }

        const cached = await readCachedImage(userId, storagePath);
        if (!isMounted || !ownsSession()) return;
        if (cached) {
          showBlob(userId, cached);
          return;
        }
        // A draw-only row downloads nothing: the loading box stays
        if (drawOnly) return;

        let downloaded: Blob;
        try {
          downloaded = await downloadLoveNoteImage(storagePath);
        } catch (error) {
          logger.debug('[LoveNoteMessage] Image download failed; using a signed URL', error);
          if (!isMounted || !ownsSession()) return;
          await showSignedUrl();
          return;
        }
        if (!ownsSession()) return;

        // A failed cache write is logged; the image still shows.
        try {
          await writeCachedImage(userId, storagePath, downloaded);
        } catch (error) {
          console.error('[LoveNoteMessage] Failed to cache image:', error);
        }
        if (!isMounted || !ownsSession()) return;
        showBlob(userId, downloaded);
      })();

      return () => {
        isMounted = false;
        unsubscribe();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    }

    scheduleStateUpdate(() => {
      setImageUrl(null);
      setImageLoading(false);
      setImageError(false);
    });

    return () => {
      isMounted = false;
    };
  }, [
    message.image_url,
    message.imagePreviewUrl,
    userId,
    authSessionVersion,
    drawOnly,
    firstHeldUrl,
  ]);

  // Retry fetching signed URL on 403 error (force refresh to bypass cache)
  // Includes retry limit to prevent infinite loops and mounted check for cleanup
  const handleImageError = useCallback(async () => {
    // A draw-only row asks for no signed URL
    if (drawOnly) return;

    // Prevent infinite retry loops (e.g., if image was deleted from storage)
    if (imageRetryCount >= MAX_IMAGE_RETRIES) {
      if (import.meta.env.DEV) {
        console.warn('[LoveNoteMessage] Max retries reached for image:', message.image_url);
      }
      if (isMountedRef.current) {
        setImageError(true);
      }
      return;
    }

    if (message.image_url && !message.imagePreviewUrl) {
      logger.debug('[LoveNoteMessage] Image load failed, attempt', imageRetryCount + 1);
      try {
        setImageRetryCount((prev) => prev + 1);
        // Force refresh to get a new URL (the cached one may have expired)
        const { url } = await getSignedImageUrl(message.image_url, true);
        // Check mounted before state update to prevent React warnings
        if (isMountedRef.current) {
          setImageUrl(url);
          setImageError(false);
        }
      } catch {
        if (isMountedRef.current) {
          setImageError(true);
        }
      }
    } else {
      if (isMountedRef.current) {
        setImageError(true);
      }
    }
  }, [message.image_url, message.imagePreviewUrl, imageRetryCount, drawOnly]);

  // The row started on a held picture (`heldImages.ts`) and still shows it. Such
  // a picture is already loaded, so its `<img>` is complete with its natural
  // size as the row mounts, and the row lays out at its final height in its
  // first frame; it is not deferred. Its pixels are decoded off the frame
  // (`decoding="async"`) and fill in a moment later: a held picture is the
  // full-size original (up to 2048 px a side), and WebKit (Safari, the iOS
  // shell) decodes a `decoding="sync"` picture on the main thread inside the
  // frame that draws it, so a dock tap on Love Notes waited for every
  // full-size decode on screen. A picture the row fetched itself keeps the lazy
  // load it always had: it lands as a later size change, which the thread
  // follows at its bottom, where one made inside the row's own commit is missed
  // (`love-notes-place-keeping.spec.ts`, "a picture loading at the bottom keeps
  // the newest note in view").
  const startedHeld = firstHeldUrl !== null && imageUrl === firstHeldUrl;

  // Open full-screen viewer
  const handleImageClick = () => {
    if (imageUrl && !imageError) {
      setShowFullScreen(true);
    }
  };

  // The picture, above the words if both are present; the edit field keeps it
  // above the field, unchanged.
  const picture = hasImage ? (
    <div className="relative">
      {imageLoading && (
        <div
          className="flex h-48 w-full items-center justify-center bg-card2"
          data-testid="love-note-image-loading"
        >
          <LoaderCircle className="animate-spin text-muted" size={24} />
        </div>
      )}

      {imageError && (
        <div
          className="flex h-32 w-full items-center justify-center bg-card2 text-sm text-muted"
          data-testid="love-note-image-error"
        >
          Failed to load image
        </div>
      )}

      {imageUrl && !imageLoading && !imageError && (
        <button
          type="button"
          onClick={handleImageClick}
          className="block w-full cursor-pointer focus:ring-2 focus:ring-accent focus:outline-hidden focus:ring-inset"
          aria-label={`View full size: ${imageAltText}`}
        >
          <img
            src={imageUrl}
            alt={imageAltText}
            className="max-h-64 w-full object-cover"
            onError={handleImageError}
            {...(startedHeld
              ? { decoding: 'async' as const }
              : { loading: 'lazy' as const })}
          />
        </button>
      )}

      {/* Image uploading overlay. The bubble cuts off what runs past the
          picture, so on a picture too narrow for the spinner and its word
          together (a tall one is drawn as narrow as its shape at the capped
          height) the spinner shows alone, whole, and the word is left out
          (DW-708). */}
      {isImageUploading && (
        <div
          className="@container absolute inset-0 flex items-center justify-center bg-black/40"
          data-testid="love-note-image-uploading"
        >
          <div className="flex items-center gap-2 text-sm text-white">
            <LoaderCircle className="shrink-0 animate-spin" size={16} />
            <span className="hidden @min-[7.5rem]:inline">Uploading...</span>
          </div>
        </div>
      )}
    </div>
  ) : null;

  return (
    <>
      <motion.div
        initial={animateEntrance ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={`mb-3 flex flex-col px-4 ${isOwnMessage ? 'items-end' : 'items-start'}`}
        role="listitem"
        aria-label={`Message from ${senderName} at ${fullTimestamp}`}
        data-testid="love-note-message"
      >
        {/* Sender name and timestamp caption */}
        {/*
          The control lives inside the existing caption line rather than in a row
          of its own, so it adds no height to the note: MessageList measures each
          note's row, and a taller caption would push every note apart. `h-4`
          matches the caption's own 16px line box.
        */}
        <span
          className={`mb-1 flex items-center gap-2 px-1 text-xs leading-4 text-muted ${
            isOwnMessage ? 'flex-row-reverse' : ''
          }`}
        >
          <span data-testid="love-note-caption">
            {senderName} · {formattedTime}
            {message.edited_at ? ' · Edited' : ''}
          </span>
          {canRemove && (
            // The 16px box keeps the caption line at its own height, but
            // 16px is under the WCAG 2.5.8 floor of 24px and far under what a
            // thumb needs on a phone. The ::after pseudo-element takes the hit
            // area to 32x24 without occupying any layout.
            //
            // Growth on each axis is capped at the gap on that axis, so the
            // overlay never covers something else: 4px vertically for mb-1, and
            // 8px horizontally now that the flex gap is gap-2. Earlier values
            // overshot both -- -inset-3 put 8px of invisible delete target over
            // the top of the bubble, and -inset-x-3 against a 6px gap-1.5 put
            // 6px of it over the end of the timestamp text.
            <button
              type="button"
              onClick={() => onRequestRemove?.(message)}
              className="relative flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted opacity-60 transition after:absolute after:-inset-x-2 after:-inset-y-1 after:content-[''] hover:text-danger hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-hidden"
              aria-label={`Remove message from ${senderName} at ${fullTimestamp} from your history`}
              data-testid="note-remove-button"
            >
              <Trash className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </span>

        {/* The question a reply answers: above the bubble, on its side. A note
            whose day is unread or gone shows none; while the note's field is
            open, a tap on it does nothing. */}
        {message.replyDay && (
          <NoteReplyBox
            replyDay={message.replyDay}
            partnerName={partnerName}
            dayId={message.couple_day_id}
            noteId={message.id}
            disabled={editing}
          />
        )}

        {/* Message bubble */}
        {/* Edges are outlines, not borders or rings: an outline adds no
            height to the note and paints above an image
            child, where an inset ring would be covered. The partner hairline
            sits just inside the edge; a failed send swaps it (or nothing, for
            your own) for a `danger` outline outside the bubble, against the
            page, because on the pink `fill` a danger edge is invisible. */}
        {editing ? (
          <NoteEditField
            message={message}
            words={sanitizedContent}
            picture={picture}
            onClose={(fromWidth) => onCloseEdit?.(message.id, fromWidth)}
            fromWidth={editFromWidth}
            onWidened={widened}
          />
        ) : (
          <NoteBubble
            data-testid="love-note-bubble"
            {...holdHandlers}
            shrinkFrom={drawOnly ? undefined : shrinkFrom}
            onShrinkStart={widened}
            className={`max-w-[78%] overflow-hidden rounded-[20px] ${selectionOff} ${
              isOwnMessage ? 'rounded-br-md bg-fill text-white' : 'rounded-bl-md bg-card text-ink'
            } ${
              hasError
                ? 'outline-2 outline-offset-2 outline-danger'
                : isOwnMessage
                  ? ''
                  : 'outline-1 -outline-offset-1 outline-line'
            }`}
          >
            {picture}

            {/* Text content (only if not empty) */}
            {sanitizedContent && (
              <div className="px-3.5 py-2.5">
                <p
                  data-testid="love-note-text"
                  className="text-[15px] leading-[1.4] wrap-break-word"
                >
                  {sanitizedContent}
                </p>
              </div>
            )}
          </NoteBubble>
        )}

        {/* Status indicators */}
        {isSending && !isImageUploading && (
          <span
            className="mt-1 px-1 text-xs text-muted"
            aria-live="polite"
            data-testid="love-note-status"
          >
            Sending...
          </span>
        )}
        {isWaiting && (
          <span
            className="mt-1 px-1 text-xs text-muted"
            aria-live="polite"
            data-testid="love-note-status"
          >
            Waiting to send
          </span>
        )}
        {hasError && (
          <button
            onClick={() => onRetry?.(message.tempId || message.id)}
            className="mt-1 flex cursor-pointer items-center gap-1 px-1 text-xs text-danger hover:underline"
            aria-live="assertive"
            aria-label="Retry sending message"
          >
            Failed to send · Tap to retry
          </button>
        )}
      </motion.div>

      {/* Full-screen image viewer */}
      <FullScreenImageViewer
        imageUrl={imageUrl}
        isOpen={showFullScreen}
        onClose={() => setShowFullScreen(false)}
        alt={imageAltText}
      />
    </>
  );
}

// Memoize to prevent unnecessary re-renders
export const LoveNoteMessage = memo(LoveNoteMessageComponent);
