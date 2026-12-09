import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { sendError } from '../utils/apiResponse.ts';
import type { AuthenticatedRequest } from './authenticate.ts';

function rateLimitHandler(_req: Request, res: Response) {
  sendError(
    res,
    'Too many requests. Please wait a moment before trying again.',
    429,
    [],
    'RATE_LIMIT_EXCEEDED',
  );
}

export function createApiRateLimiter(maxRequests = 300) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler,
  });
}

export function createAiRateLimiter(maxRequests = 15) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req: AuthenticatedRequest) => {
      return req.auth?.clerkUserId || ipKeyGenerator(req.ip || '127.0.0.1');
    },
    handler: rateLimitHandler,
  });
}

export function createContactRateLimiter(maxRequests = 20) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler,
  });
}

export const apiRateLimiter = createApiRateLimiter();
export const aiRateLimiter = createAiRateLimiter();
export const contactRateLimiter = createContactRateLimiter();
