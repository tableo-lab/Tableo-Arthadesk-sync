import { logger } from '@/utils/logger';
import type { ApiResponse } from '@/types';

// These defaults are overridden per-restaurant from the profile
let BASE_URL = import.meta.env.VITE_TABLEO_SYNC_API_URL ?? '';
let API_KEY  = import.meta.env.VITE_TABLEO_SYNC_API_KEY  ?? '';

/** Called by AuthContext after profile loads — sets per-restaurant API config */
export function setApiConfig(url: string, key: string) {
  BASE_URL = url;
  API_KEY  = key;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string = 'API_ERROR',
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let body: unknown;

  try {
    body = JSON.parse(text);
  } catch {
    throw new ApiError(
      `Invalid JSON response: ${text.slice(0, 100)}`,
      response.status,
      'PARSE_ERROR'
    );
  }

  if (!response.ok) {
    const errBody = body as Record<string, unknown>;
    const message = (errBody?.error as string) || `HTTP ${response.status}`;
    const retryable = response.status === 429 || response.status >= 500;
    throw new ApiError(message, response.status, 'API_ERROR', retryable);
  }

  return body as T;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  idempotencyKey?: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> {
  const { method = 'GET', body, signal, idempotencyKey } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY,
    'x-client-version': '1.0.0',
  };

  if (idempotencyKey) {
    headers['idempotency-key'] = idempotencyKey;
  }

  const url = `${BASE_URL}${path}`;

  logger.debug('API request', { method, url: path });

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });

    const data = await parseResponse<T>(response);

    logger.debug('API response OK', { path, status: response.status });

    return { data, error: null, success: true };
  } catch (err) {
    if (err instanceof ApiError) {
      logger.error('API error', {
        path,
        status: err.status,
        message: err.message,
        retryable: err.retryable,
      });
      return { data: null, error: err.message, success: false };
    }

    if (err instanceof DOMException && err.name === 'AbortError') {
      return { data: null, error: 'Request cancelled', success: false };
    }

    const message =
      err instanceof Error ? err.message : 'Unknown error';
    logger.error('Unexpected API error', { path, message });
    return { data: null, error: message, success: false };
  }
}
