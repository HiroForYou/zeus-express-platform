import type { Context } from 'hono';

/**
 * Error with an HTTP status, rendered with the single API error contract:
 *   { success: false, error: { code, message, field?, details? } }
 * Same shape the NestJS AllExceptionsFilter produced.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly field?: string,
    public readonly details?: string[],
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; field?: string; details?: string[] };
}

const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'TOO_MANY_REQUESTS',
};

export const badRequest = (message: string, code?: string, field?: string) =>
  new HttpError(400, message, code, field);
export const notFound = (message: string, code?: string) => new HttpError(404, message, code);
/** Nest's UnauthorizedException() without arguments used the message "Unauthorized". */
export const unauthorized = (message = 'Unauthorized') => new HttpError(401, message);

/** Validation failure: same text and `details` list that Nest's ValidationPipe produced. */
export const validationError = (details: string[]) =>
  new HttpError(400, 'Hay datos inválidos en la solicitud.', undefined, undefined, details);

export function errorBody(err: HttpError): ApiErrorBody {
  return {
    success: false,
    error: {
      code: err.code ?? CODE_BY_STATUS[err.status] ?? 'ERROR',
      message: err.message,
      ...(err.field ? { field: err.field } : {}),
      ...(err.details ? { details: err.details } : {}),
    },
  };
}

/** Hono onError handler. Unknown errors are logged and never leak internals. */
export function handleError(err: Error, c: Context): Response {
  if (err instanceof HttpError) {
    return c.json(errorBody(err), err.status as 400);
  }
  console.error(err.stack ?? String(err));
  const body: ApiErrorBody = {
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado. Inténtalo de nuevo.' },
  };
  return c.json(body, 500);
}
