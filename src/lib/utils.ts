// Shared OfferTrust Utility Functions

export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

/**
 * Joins conditional class names cleanly without external dependencies.
 */
export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];

  const append = (value: ClassValue): void => {
    if (!value) return;
    if (typeof value === 'string' || typeof value === 'number') {
      const str = String(value).trim();
      if (str) classes.push(str);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) append(item);
      return;
    }
    if (typeof value === 'object') {
      for (const [key, enabled] of Object.entries(value)) {
        if (enabled && key.trim()) {
          classes.push(key.trim());
        }
      }
    }
  };

  for (const input of inputs) {
    append(input);
  }

  return classes.join(' ');
}

/**
 * Formats an ISO date string, timestamp, or Date instance into a readable date string.
 */
export function formatDate(
  dateInput: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  },
  locale = 'en-US'
): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') {
    return '—';
  }

  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat(locale, options).format(date);
}

/**
 * Formats a date relative to now (e.g., "just now", "5m ago", "3d ago").
 */
export function formatRelativeTime(
  dateInput: string | number | Date | null | undefined,
  nowInput: Date = new Date()
): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') {
    return '—';
  }

  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  const diffMs = nowInput.getTime() - date.getTime();
  const absSeconds = Math.floor(Math.abs(diffMs) / 1000);
  const isFuture = diffMs < 0;

  const formatUnit = (value: number, unit: string): string =>
    isFuture ? `in ${value}${unit}` : `${value}${unit} ago`;

  if (absSeconds < 45) return isFuture ? 'in a moment' : 'just now';
  if (absSeconds < 3600) return formatUnit(Math.floor(absSeconds / 60), 'm');
  if (absSeconds < 86400) return formatUnit(Math.floor(absSeconds / 3600), 'h');
  if (absSeconds < 604800) return formatUnit(Math.floor(absSeconds / 86400), 'd');
  if (absSeconds < 2592000) return formatUnit(Math.floor(absSeconds / 604800), 'w');

  return formatDate(date);
}

/**
 * Truncates text to a maximum length, appending a suffix (default "...") when trimmed.
 */
export function truncate(
  text: string | null | undefined,
  maxLength = 100,
  suffix = '...'
): string {
  if (!text) return '';
  if (maxLength <= 0) return '';
  if (text.length <= maxLength) return text;
  if (maxLength <= suffix.length) return suffix.slice(0, maxLength);
  return `${text.slice(0, maxLength - suffix.length).trimEnd()}${suffix}`;
}

/**
 * Generates a unique UUID v4 (or prefixed ID when a prefix is supplied).
 */
export function generateId(prefix?: string): string {
  const uuid =
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
          const rand = (Math.random() * 16) | 0;
          const val = char === 'x' ? rand : (rand & 0x3) | 0x8;
          return val.toString(16);
        });

  return prefix ? `${prefix}_${uuid}` : uuid;
}

export interface DebouncedFunction<TArgs extends unknown[]> {
  (...args: TArgs): void;
  cancel: () => void;
}

/**
 * Creates a debounced wrapper around a function that delays invocation until
 * `waitMs` milliseconds have elapsed since the last call.
 */
export function debounce<TArgs extends unknown[]>(
  fn: (...args: TArgs) => unknown,
  waitMs = 300
): DebouncedFunction<TArgs> {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const debounced = (...args: TArgs): void => {
    if (timer !== null) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, waitMs);
  };

  debounced.cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  return debounced;
}

/**
 * Formats numeric monetary values cleanly.
 */
export function formatCurrency(
  amount: number | null | undefined,
  currency = 'USD',
  locale = 'en-US'
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Extracts normalized lowercase domain from an email address or URL.
 */
export function extractDomain(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    const parts = trimmed.split('@');
    return parts[parts.length - 1] || null;
  }

  try {
    const withProtocol = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    return new URL(withProtocol).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}
