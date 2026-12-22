import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import type { RequestWithContext } from './request-id.middleware';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<RequestWithContext>();
    const requestId = req?.requestId || 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errorCode = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const b = body as Record<string, unknown>;
        message = Array.isArray(b.message)
          ? b.message.join('; ')
          : String(b.message || exception.message);
        if (b.errorCode) errorCode = String(b.errorCode);
      }
      if (errorCode === 'INTERNAL_ERROR') {
        if (status === HttpStatus.UNAUTHORIZED) errorCode = 'UNAUTHORIZED';
        else if (status === HttpStatus.FORBIDDEN) errorCode = 'FORBIDDEN';
        else if (status === HttpStatus.BAD_REQUEST) errorCode = 'VALIDATION_ERROR';
        else if (status === HttpStatus.TOO_MANY_REQUESTS) errorCode = 'RATE_LIMITED';
        else if (status === HttpStatus.NOT_FOUND) errorCode = 'NOT_FOUND';
      }
    } else {
      // Never leak database or internal stack traces to clients
      this.logger.error(
        `Unhandled exception [${requestId}] ${req?.method} ${req?.url}: ${
          exception instanceof Error ? exception.message : String(exception)
        }`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    res.status(status).json({
      success: false,
      message,
      errorCode,
      requestId,
      timestamp: new Date().toISOString(),
    });
  }
}
