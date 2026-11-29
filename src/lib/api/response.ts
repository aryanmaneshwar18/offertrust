import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export interface ApiSuccessBody<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
  timestamp: string;
}

export interface ApiErrorBody {
  success: false;
  error: {
    message: string;
    code: string;
    details?: unknown;
  };
  timestamp: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiPaginatedBody<T> {
  success: true;
  data: T[];
  pagination: PaginationMeta;
  meta?: Record<string, unknown>;
  timestamp: string;
}

const DEFAULT_ERROR_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'RATE_LIMITED',
  500: 'INTERNAL_SERVER_ERROR',
};

/**
 * Custom exception class for throwing typed HTTP API errors from services/handlers.
 */
export class ApiException extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    status = 400,
    code?: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'ApiException';
    this.status = status;
    this.code = code ?? DEFAULT_ERROR_CODES[status] ?? 'API_ERROR';
    this.details = details;
  }
}

/**
 * Returns a standardized JSON success response.
 */
export function apiSuccess<T>(
  data: T,
  status = 200,
  meta?: Record<string, unknown>,
  init?: ResponseInit
): NextResponse<ApiSuccessBody<T>> {
  const body: ApiSuccessBody<T> = {
    success: true,
    data,
    ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(body, {
    ...init,
    status,
  });
}

/**
 * Returns a standardized JSON error response.
 */
export function apiError(
  message: string,
  status = 400,
  code?: string,
  details?: unknown,
  init?: ResponseInit
): NextResponse<ApiErrorBody> {
  const resolvedCode = code ?? DEFAULT_ERROR_CODES[status] ?? 'API_ERROR';
  const body: ApiErrorBody = {
    success: false,
    error: {
      message,
      code: resolvedCode,
      ...(details !== undefined ? { details } : {}),
    },
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(body, {
    ...init,
    status,
  });
}

/**
 * Returns a standardized paginated JSON response.
 */
export function apiPaginated<T>(
  items: T[],
  pagination: {
    page: number;
    limit: number;
    total: number;
  },
  meta?: Record<string, unknown>,
  status = 200
): NextResponse<ApiPaginatedBody<T>> {
  const safeLimit = Math.max(1, pagination.limit);
  const safePage = Math.max(1, pagination.page);
  const total = Math.max(0, pagination.total);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));

  const body: ApiPaginatedBody<T> = {
    success: true,
    data: items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
    ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(body, { status });
}

/**
 * Converts unknown thrown errors (including ZodError and ApiException)
 * into a safe, standardized API error response.
 */
export function handleApiError(error: unknown): NextResponse<ApiErrorBody> {
  if (error instanceof ApiException) {
    return apiError(error.message, error.status, error.code, error.details);
  }

  if (error instanceof ZodError) {
    const fieldErrors = error.issues.map((issue) => ({
      path: issue.path.join('.') || 'root',
      message: issue.message,
      code: issue.code,
    }));
    return apiError(
      'Validation failed. Please check the submitted fields.',
      400,
      'VALIDATION_ERROR',
      fieldErrors
    );
  }

  if (error instanceof SyntaxError) {
    return apiError('Invalid JSON request payload.', 400, 'INVALID_JSON');
  }

  console.error('[API Error]', error);
  return apiError(
    'An unexpected internal error occurred.',
    500,
    'INTERNAL_SERVER_ERROR'
  );
}
