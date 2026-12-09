import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { isProduction } from '../config/env.ts';
import { AppError, sendError } from '../utils/apiResponse.ts';
import { logger } from './requestLogger.ts';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.errors, err.code);
    return;
  }

  if (err instanceof ZodError) {
    const formatted = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    sendError(
      res,
      formatted[0]?.message || 'Validation failed',
      400,
      formatted,
      'VALIDATION_ERROR',
    );
    return;
  }

  // Express malformed JSON body error
  if (
    err instanceof SyntaxError &&
    typeof (err as { status?: number }).status === 'number' &&
    (err as { status?: number }).status === 400
  ) {
    sendError(res, 'Malformed JSON request payload.', 400, [], 'INVALID_JSON');
    return;
  }

  // Prisma known error codes
  const prismaCode = (err as { code?: string })?.code;
  if (prismaCode === 'P2002') {
    sendError(res, 'A record with those unique details already exists.', 409, [], 'UNIQUE_CONFLICT');
    return;
  }
  if (prismaCode === 'P2025') {
    sendError(res, 'Requested record was not found.', 404, [], 'NOT_FOUND');
    return;
  }
  if (prismaCode === 'P2003') {
    sendError(res, 'Referenced related record does not exist.', 400, [], 'INVALID_RELATION');
    return;
  }
  if (prismaCode === 'P2023') {
    sendError(res, 'Invalid identifier format.', 400, [], 'INVALID_ID');
    return;
  }
  if (prismaCode === 'P2000') {
    sendError(res, 'One or more fields exceed the maximum allowed length.', 400, [], 'INPUT_TOO_LONG');
    return;
  }

  logger.error({ err }, 'Unhandled backend error');

  const message =
    !isProduction() && err instanceof Error
      ? err.message
      : 'Internal server error. Please try again later.';

  sendError(res, message, 500, [], 'INTERNAL_SERVER_ERROR');
}
