import type { Response } from 'express';

export class AppError extends Error {
  statusCode: number;
  code: string;
  errors: unknown[];

  constructor(
    message: string,
    statusCode = 400,
    code = 'BAD_REQUEST',
    errors: unknown[] = [],
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Operation successful',
  status = 200,
  meta?: Record<string, unknown>,
): Response {
  return res.status(status).json({
    success: true,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  });
}

export function sendError(
  res: Response,
  message: string,
  status = 400,
  errors: unknown[] = [],
  code?: string,
): Response {
  return res.status(status).json({
    success: false,
    message,
    error: message,
    ...(code ? { code } : {}),
    errors,
  });
}
