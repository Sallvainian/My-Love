/**
 * Supabase Error Handling Utilities
 *
 * Provides error detection, transformation, and graceful degradation
 * for Supabase API failures and network issues.
 *
 * @module api/errorHandlers
 */

import { PostgrestError } from '@supabase/supabase-js';

export const CHECK_CONSTRAINT_MESSAGE = 'Some values are not allowed - check length and format limits';

/**
 * What a person sees when a request got no answer from the server: no
 * connection, a dropped socket, a timeout. The request's name and the browser's
 * own error text go to the console log, never on screen.
 */
export const CONNECTION_FAILED_MESSAGE =
  "Couldn't reach the server. Check your connection and try again.";

/**
 * supabase-js answers a fetch that failed before any response with a
 * PostgrestError of its own: an empty `code` and the thrown error's
 * "Name: message" ("TypeError: Failed to fetch", "AbortError: …"). An error the
 * server sent always carries a code.
 */
export const isTransportFailure = (error: PostgrestError): boolean =>
  !error.code &&
  typeof error.message === 'string' &&
  /^(TypeError|AbortError|TimeoutError|FetchError)\b/.test(error.message);

/**
 * Internal error class for Supabase service errors
 * Used by error handlers in this module
 */
class SupabaseServiceError extends Error {
  public readonly code: string | undefined;
  public readonly details: string | undefined;
  public readonly hint: string | undefined;
  public readonly isNetworkError: boolean;

  constructor(
    message: string,
    code: string | undefined,
    details: string | undefined,
    hint: string | undefined,
    isNetworkError: boolean = false
  ) {
    super(message);
    this.name = 'SupabaseServiceError';
    this.code = code;
    this.details = details;
    this.hint = hint;
    this.isNetworkError = isNetworkError;
  }
}

/**
 * Check if the device is currently online
 * Uses navigator.onLine for network detection; with no `navigator` at all
 * (no browser), it answers online, so a write is tried rather than refused.
 *
 * @returns true if device has network connection
 */
export const isOnline = (): boolean => {
  return typeof navigator === 'undefined' || navigator.onLine;
};

/**
 * Transform PostgrestError into user-friendly SupabaseServiceError
 *
 * @param error - PostgrestError from Supabase SDK
 * @param context - Optional context string for debugging
 * @returns Transformed SupabaseServiceError
 */
export const handleSupabaseError = (
  error: PostgrestError,
  context?: string
): SupabaseServiceError => {
  if (isTransportFailure(error)) {
    return new SupabaseServiceError(
      CONNECTION_FAILED_MESSAGE,
      error.code,
      error.details,
      error.hint,
      true
    );
  }

  const contextPrefix = context ? `[${context}] ` : '';

  // Map common error codes to user-friendly messages
  const errorMessages: Record<string, string> = {
    '23505': 'This record already exists',
    '23503': 'Referenced record not found',
    '23502': 'Required field is missing',
    '23514': CHECK_CONSTRAINT_MESSAGE,
    '42501': 'Permission denied - check Row Level Security policies',
    '42P01': 'Table not found - database schema may be out of sync',
    PGRST116: 'No rows found',
    PGRST301: 'Invalid request parameters',
  };

  const userMessage =
    errorMessages[error.code] ||
    `Database error: ${
      error.message == null || (typeof error.message === 'string' && !error.message.trim())
        ? 'An unknown database error occurred'
        : error.message
    }`;

  return new SupabaseServiceError(
    `${contextPrefix}${userMessage}`,
    error.code,
    error.details,
    error.hint,
    false
  );
};

/**
 * Handle network errors (fetch failures, timeouts, etc.)
 *
 * @param error - Generic error object
 * @param context - Optional context string for debugging
 * @returns SupabaseServiceError with network error flag
 */
export const handleNetworkError = (error: unknown, context?: string): SupabaseServiceError => {
  const contextPrefix = context ? `[${context}] ` : '';
  const message = error instanceof Error ? error.message : 'Unknown network error';

  return new SupabaseServiceError(
    `${contextPrefix}Network error: ${message}. Your changes will be synced when you're back online.`,
    'NETWORK_ERROR',
    undefined,
    'Check your internet connection',
    true
  );
};

/**
 * Type guard to check if error is a PostgrestError
 *
 * @param error - Error object to check
 * @returns true if error is PostgrestError
 */
export const isPostgrestError = (error: unknown): error is PostgrestError => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'details' in error
  );
};

/**
 * Type guard to check if error is SupabaseServiceError
 *
 * @param error - Error object to check
 * @returns true if error is SupabaseServiceError
 */
const isSupabaseServiceError = (error: unknown): error is SupabaseServiceError => {
  return error instanceof SupabaseServiceError;
};

/**
 * Log Supabase error with context for debugging
 *
 * @param context - Context string (e.g., "MoodSyncService.syncMood")
 * @param error - Error object (PostgrestError or generic)
 */
export const logSupabaseError = (context: string, error: unknown): void => {
  // Check SupabaseServiceError FIRST (more specific - has isNetworkError)
  if (isSupabaseServiceError(error)) {
    console.error(`[Supabase] ${context}:`, {
      message: error.message,
      code: error.code,
      isNetworkError: error.isNetworkError,
    });
  } else if (isPostgrestError(error)) {
    console.error(`[Supabase] ${context}:`, {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
  } else if (error instanceof Error) {
    console.error(`[Supabase] ${context}:`, error.message);
  } else {
    console.error(`[Supabase] ${context}:`, error);
  }
};
