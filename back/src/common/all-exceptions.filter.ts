import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    field?: string;
    details?: string[];
  };
}

const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'TOO_MANY_REQUESTS',
};

/**
 * Single error contract for the whole API:
 *   { success: false, error: { code, message, field?, details? } }
 * Unknown errors are logged and never leak internals to the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (!(exception instanceof HttpException)) {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
      const body: ApiErrorBody = {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
        },
      };
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
      return;
    }

    const status = exception.getStatus();
    const raw = exception.getResponse();
    const payload =
      typeof raw === 'string' ? { message: raw } : (raw as Record<string, unknown>);

    // class-validator sends message: string[]
    const details = Array.isArray(payload.message)
      ? (payload.message as string[])
      : undefined;
    const message = details
      ? 'Hay datos inválidos en la solicitud.'
      : String(payload.message ?? exception.message);

    const body: ApiErrorBody = {
      success: false,
      error: {
        code:
          typeof payload.code === 'string'
            ? payload.code
            : (CODE_BY_STATUS[status] ?? 'ERROR'),
        message,
        ...(typeof payload.field === 'string' ? { field: payload.field } : {}),
        ...(details ? { details } : {}),
      },
    };
    res.status(status).json(body);
  }
}
