import { logger } from './logger';

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  onRetry?: (attempt: number, error: Error) => void;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  baseDelayMs: 500,
  maxDelayMs: 8000,
  onRetry: () => {},
};

/**
 * Retry an async operation with exponential backoff + jitter.
 * CRITICAL: If the operation is "mark-billed", it MUST be idempotent
 * to safely retry without double-billing.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error = new Error('Unknown error');

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      const result = await operation();
      if (attempt > 1) {
        logger.info('Retry succeeded', { attempt });
      }
      return result;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      if (attempt === opts.maxAttempts) break;

      // Exponential backoff with jitter
      const delay = Math.min(
        opts.baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 200,
        opts.maxDelayMs
      );

      logger.warn('Retrying after failure', {
        attempt,
        maxAttempts: opts.maxAttempts,
        delayMs: Math.round(delay),
        error: lastError.message,
      });

      opts.onRetry(attempt, lastError);
      await sleep(delay);
    }
  }

  logger.error('All retry attempts exhausted', {
    maxAttempts: opts.maxAttempts,
    error: lastError.message,
  });

  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Generate a unique idempotency key */
export function generateIdempotencyKey(prefix = 'idk'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
