/**
 * Structured logger for ArthaDesk Sync
 * In production, replace console output with a service like Sentry / LogRocket
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  timestamp: string;
}

const LOG_HISTORY: LogEntry[] = [];
const MAX_HISTORY = 200;
const IS_DEV = import.meta.env.DEV;

function createEntry(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>
): LogEntry {
  return {
    level,
    message,
    context,
    timestamp: new Date().toISOString(),
  };
}

function emit(entry: LogEntry) {
  // Store in memory ring buffer
  LOG_HISTORY.push(entry);
  if (LOG_HISTORY.length > MAX_HISTORY) LOG_HISTORY.shift();

  if (!IS_DEV && entry.level === 'debug') return;

  const prefix = `[ArthaDesk][${entry.level.toUpperCase()}]`;
  const msg = `${prefix} ${entry.message}`;

  switch (entry.level) {
    case 'debug':
      console.debug(msg, entry.context ?? '');
      break;
    case 'info':
      console.info(msg, entry.context ?? '');
      break;
    case 'warn':
      console.warn(msg, entry.context ?? '');
      break;
    case 'error':
      console.error(msg, entry.context ?? '');
      break;
  }
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) =>
    emit(createEntry('debug', message, context)),

  info: (message: string, context?: Record<string, unknown>) =>
    emit(createEntry('info', message, context)),

  warn: (message: string, context?: Record<string, unknown>) =>
    emit(createEntry('warn', message, context)),

  error: (message: string, context?: Record<string, unknown>) =>
    emit(createEntry('error', message, context)),

  /** Export recent logs for support/debugging */
  getHistory: (): LogEntry[] => [...LOG_HISTORY],

  /** Clear log history */
  clear: () => {
    LOG_HISTORY.length = 0;
  },
};
