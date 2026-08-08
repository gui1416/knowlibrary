import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface RequestWithId extends Request {
  requestId?: string;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithId>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const source =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const details = typeof source === 'object' ? source : undefined;
    const sourceMessage =
      typeof source === 'string'
        ? source
        : typeof source === 'object' && source !== null && 'message' in source
          ? (source as { message: string | string[] }).message
          : undefined;
    const message = Array.isArray(sourceMessage)
      ? sourceMessage.join(', ')
      : (sourceMessage ??
        (exception instanceof Error ? exception.message : 'Erro interno'));

    response.status(status).json({
      code:
        exception instanceof HttpException
          ? exception.name.replace(/Exception$/, '').toUpperCase()
          : 'INTERNAL_ERROR',
      message,
      details,
      requestId:
        request.requestId ??
        String(response.getHeader('x-request-id') ?? 'unavailable'),
    });
  }
}
