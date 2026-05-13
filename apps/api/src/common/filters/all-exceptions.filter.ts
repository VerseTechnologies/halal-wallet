/**
 * Global error filter. Normalises every thrown error into the
 * `ApiError` shape from @zubbi/types.
 */
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '@prisma/client';

interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    const body = toApiError(exception);
    if (body.statusCode >= 500) {
      this.logger.error(
        `${body.code} ${body.message}`,
        (exception as Error).stack,
      );
    }
    res.status(body.statusCode).json(body);
  }
}

function toApiError(exception: unknown): ApiErrorBody {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    if (typeof response === 'string') {
      return { statusCode: status, code: codeFromStatus(status), message: response };
    }
    const obj = response as Record<string, unknown>;
    return {
      statusCode: status,
      code: typeof obj.error === 'string' ? obj.error : codeFromStatus(status),
      message: Array.isArray(obj.message)
        ? (obj.message as string[]).join('; ')
        : typeof obj.message === 'string'
          ? obj.message
          : 'Request failed',
      details: obj.message ?? obj.details,
    };
  }

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    if (exception.code === 'P2002') {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: 'unique_violation',
        message: 'A record with that unique field already exists.',
        details: exception.meta,
      };
    }
    if (exception.code === 'P2025') {
      return {
        statusCode: HttpStatus.NOT_FOUND,
        code: 'not_found',
        message: 'Resource not found.',
      };
    }
    return {
      statusCode: HttpStatus.BAD_REQUEST,
      code: `prisma_${exception.code.toLowerCase()}`,
      message: exception.message.split('\n').pop() ?? exception.message,
    };
  }

  if (exception instanceof Prisma.PrismaClientValidationError) {
    return {
      statusCode: HttpStatus.BAD_REQUEST,
      code: 'prisma_validation',
      message: 'Invalid database query.',
    };
  }

  const message = exception instanceof Error ? exception.message : 'Unexpected error';
  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    code: 'internal_error',
    message,
  };
}

function codeFromStatus(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 422:
      return 'unprocessable_entity';
    case 429:
      return 'rate_limited';
    default:
      return status >= 500 ? 'internal_error' : 'error';
  }
}
