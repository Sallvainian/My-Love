/**
 * Love Note Image Service
 *
 * Handles image uploads for love notes chat messages.
 * Uses Edge Function for server-side validation + Supabase Storage.
 *
 * Features:
 * - Image compression via imageCompressionService (client-side, saves bandwidth)
 * - Server-side validation via Edge Function (MIME, size, rate limiting)
 * - Signed URL generation for viewing with caching
 * - Storage path format: {user_id}/{timestamp}-{uuid}.jpg
 */

import { supabase } from '../api/supabaseClient';
import { IMAGE_STORAGE } from '../config/images';
import { logger } from '../utils/logger';
import { REQUEST_TIMEOUT_MS, requestTimeout } from './accountDataError';
import { imageCompressionService } from './imageCompressionService';

/** Edge Function URL for image upload with server-side validation */
const UPLOAD_FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-love-note-image`;

/**
 * How long one upload of a note's picture may take before it is abandoned.
 * Longer than the 30 s other requests get (`REQUEST_TIMEOUT_MS`), because an
 * upload sends the whole picture, up to 5 MB, and a weak connection can
 * honestly need longer. Without a limit, an upload a stalled socket left
 * pending never settled: the note stayed "sending" and the composer locked
 * until the app restarted.
 */
export const UPLOAD_TIMEOUT_MS = 120_000;

const {
  BUCKET_NAME,
  SIGNED_URL_EXPIRY_SECONDS: SIGNED_URL_EXPIRY,
  URL_REFRESH_BUFFER_MS: URL_REFRESH_BUFFER,
  MAX_CACHE_SIZE,
} = IMAGE_STORAGE;

/**
 * Cache for signed URLs with expiry tracking
 * Prevents unnecessary API calls and handles expiry proactively
 */
interface CachedUrl {
  url: string;
  expiresAt: number;
  lastAccessed: number; // For LRU eviction
}

const signedUrlCache = new Map<string, CachedUrl>();

/**
 * In-flight request deduplication
 * Prevents duplicate API calls when multiple components request same path
 */
const pendingRequests = new Map<string, Promise<SignedUrlResult>>();

/**
 * Check if a cached URL is still valid (not expired or about to expire)
 */
function isCacheValid(cached: CachedUrl): boolean {
  return Date.now() < cached.expiresAt - URL_REFRESH_BUFFER;
}

/**
 * Clear expired entries from the cache
 * Also enforces max cache size with LRU eviction
 */
function cleanCache(): void {
  const now = Date.now();

  // First, remove expired entries
  for (const [path, cached] of signedUrlCache) {
    if (now >= cached.expiresAt) {
      signedUrlCache.delete(path);
    }
  }

  // If still over limit, remove least recently accessed
  if (signedUrlCache.size > MAX_CACHE_SIZE) {
    const entries = Array.from(signedUrlCache.entries()).sort(
      (a, b) => a[1].lastAccessed - b[1].lastAccessed
    );

    const toRemove = entries.slice(0, signedUrlCache.size - MAX_CACHE_SIZE);
    for (const [path] of toRemove) {
      signedUrlCache.delete(path);
    }

    logger.debug('[LoveNoteImageService] Cache LRU eviction:', toRemove.length, 'entries');
  }
}

interface UploadResult {
  storagePath: string;
  compressedSize: number;
}

interface SignedUrlResult {
  url: string;
  expiresAt: number;
}

/**
 * Edge Function response type
 */
interface EdgeFunctionResponse {
  success?: boolean;
  storagePath?: string;
  size?: number;
  mimeType?: string;
  rateLimitRemaining?: number;
  error?: string;
  message?: string;
}

/**
 * Upload a love note image via Edge Function
 *
 * Flow:
 * 1. Client-side validation and compression (saves bandwidth)
 * 2. Upload to Edge Function for server-side validation
 * 3. Edge Function validates MIME (magic bytes), size, rate limit
 * 4. Edge Function uploads to Storage and returns path
 *
 * @param file - Image file to upload
 * @param _userId - Current user's ID (unused - Edge Function gets from JWT)
 * @returns Storage path for database record
 * @throws Error if validation, compression, or upload fails
 */
export async function uploadLoveNoteImage(file: File, _userId: string): Promise<UploadResult> {
  // Client-side validation first (fast feedback)
  const validation = imageCompressionService.validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid image file');
  }

  // Compress the image client-side (saves bandwidth)
  const { blob, compressedSize } = await imageCompressionService.compressImage(file);

  // Get current session for auth header
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }

  // Upload via Edge Function for server-side validation
  const response = await fetch(UPLOAD_FUNCTION_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/octet-stream',
    },
    body: blob,
  });

  const result: EdgeFunctionResponse = await response.json();

  if (!response.ok || !result.success) {
    const errorMessage = result.message || result.error || 'Upload failed';
    console.error('[LoveNoteImageService] Edge Function error:', result);

    // Handle specific error codes
    if (response.status === 429) {
      throw new Error('Too many uploads. Please wait a minute and try again.');
    }
    if (response.status === 413) {
      throw new Error('Image is too large. Please try a smaller image.');
    }
    if (response.status === 415) {
      throw new Error('Invalid image type. Please use JPEG, PNG, WebP, or GIF.');
    }
    // The Edge Function's request-shape refusals: 411 when Content-Length is
    // absent, 400 when it is malformed or the body did not match it. Their
    // messages are raw protocol text ("Content-Length declared 1048576 bytes
    // but 524288 were received"), so they are mapped rather than shown as-is.
    if (response.status === 411 || response.status === 400) {
      throw new Error('Image upload was interrupted. Please try again.');
    }

    throw new Error(errorMessage);
  }

  logger.info('[LoveNoteImageService] Image uploaded via Edge Function:', result.storagePath);

  return {
    storagePath: result.storagePath!,
    compressedSize,
  };
}

/**
 * Upload a pre-compressed blob via Edge Function (for retry flows)
 * Avoids re-compression when retrying failed uploads
 *
 * @param blob - Already compressed image blob
 * @param _userId - Current user's ID (unused - Edge Function gets from JWT)
 * @returns Storage path for database record
 * @throws Error if the upload fails, or gets no answer within `UPLOAD_TIMEOUT_MS`
 */
export async function uploadCompressedBlob(blob: Blob, _userId: string): Promise<UploadResult> {
  // Get current session for auth header
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }

  // Upload via Edge Function for server-side validation
  const response = await fetch(UPLOAD_FUNCTION_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/octet-stream',
    },
    body: blob,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
  });

  const result: EdgeFunctionResponse = await response.json();

  if (!response.ok || !result.success) {
    const errorMessage = result.message || result.error || 'Upload failed';
    console.error('[LoveNoteImageService] Edge Function error:', result);
    throw new Error(errorMessage);
  }

  return {
    storagePath: result.storagePath!,
    compressedSize: blob.size,
  };
}

/**
 * Get a signed URL for viewing a love note image
 * Uses caching with automatic expiry handling and request deduplication
 *
 * @param storagePath - Storage path from love_notes.image_url
 * @param forceRefresh - Force fetching a new URL even if cached
 * @returns Signed URL with expiry timestamp
 * @throws Error if URL generation fails
 */
export async function getSignedImageUrl(
  storagePath: string,
  forceRefresh = false
): Promise<SignedUrlResult> {
  const now = Date.now();

  // Check cache first (unless force refresh requested)
  if (!forceRefresh) {
    const cached = signedUrlCache.get(storagePath);
    if (cached && isCacheValid(cached)) {
      // Update last accessed time for LRU tracking
      cached.lastAccessed = now;
      logger.debug('[LoveNoteImageService] Cache hit for:', storagePath);
      return {
        url: cached.url,
        expiresAt: cached.expiresAt,
      };
    }
  }

  // Check for in-flight request to prevent duplicate API calls
  const pending = pendingRequests.get(storagePath);
  if (pending && !forceRefresh) {
    logger.debug('[LoveNoteImageService] Deduplicating request for:', storagePath);
    return pending;
  }

  // Create the fetch promise
  const fetchPromise = (async (): Promise<SignedUrlResult> => {
    try {
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .createSignedUrl(storagePath, SIGNED_URL_EXPIRY);

      if (error) {
        console.error('[LoveNoteImageService] Signed URL failed:', error);
        throw new Error(`Failed to get image URL: ${error.message}`);
      }

      const result: SignedUrlResult = {
        url: data.signedUrl,
        expiresAt: Date.now() + SIGNED_URL_EXPIRY * 1000,
      };

      // Cache the result with LRU tracking
      signedUrlCache.set(storagePath, {
        ...result,
        lastAccessed: Date.now(),
      });

      // Clean cache if needed (deterministic, on size threshold)
      if (signedUrlCache.size > MAX_CACHE_SIZE) {
        cleanCache();
      }

      logger.debug('[LoveNoteImageService] Cached new URL for:', storagePath);

      return result;
    } finally {
      // Remove from pending requests when complete
      pendingRequests.delete(storagePath);
    }
  })();

  // Track pending request for deduplication
  pendingRequests.set(storagePath, fetchPromise);

  return fetchPromise;
}

/**
 * Download a love note image as a Blob with the authenticated Storage
 * `download()` API — no signed URL involved, so the result can be cached by
 * storage path (`imageCache.ts`) and shown offline later.
 *
 * @param storagePath - Storage path from love_notes.image_url
 * @throws Error if the download fails (offline included)
 */
export async function downloadLoveNoteImage(storagePath: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET_NAME).download(storagePath);
  if (error || !data) {
    throw new Error(`Failed to download image: ${error?.message ?? 'no data'}`);
  }
  return data;
}

/**
 * Delete a love note image from storage
 * Used only to remove an uploaded picture no note points at: after a failed
 * save, after a Retry finds its note already stored, or after the session ends
 * during the upload (`discardOrphanedImage` in `notesSlice.ts`).
 *
 * Bounded by `REQUEST_TIMEOUT_MS`: a send or Retry awaits this delete of a
 * picture nothing points at before it settles, and storage-js `remove()` takes
 * no signal, so a delete that gets no answer would otherwise keep the note
 * sending for good. The request left behind may still finish, which is harmless.
 *
 * @param storagePath - Storage path to delete
 * @throws Error if the delete fails, or gets no answer within `REQUEST_TIMEOUT_MS`
 */
export async function deleteLoveNoteImage(storagePath: string): Promise<void> {
  const limit = requestTimeout();
  let onTimeout: () => void = () => {};
  const timedOut = new Promise<never>((_resolve, reject) => {
    onTimeout = () =>
      reject(
        new Error(`Failed to delete image: no answer within ${REQUEST_TIMEOUT_MS / 1000} s`, {
          cause: limit.reason,
        })
      );
    limit.addEventListener('abort', onTimeout, { once: true });
  });
  const { error } = await Promise.race([
    supabase.storage.from(BUCKET_NAME).remove([storagePath]),
    timedOut,
  ]).finally(() => limit.removeEventListener('abort', onTimeout));

  if (error) {
    console.error('[LoveNoteImageService] Delete failed:', error);
    throw new Error(`Failed to delete image: ${error.message}`);
  }
}
