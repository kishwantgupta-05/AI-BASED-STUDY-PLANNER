import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '@clerk/backend';
import type { User } from '@prisma/client';
import {
  getAuthorizedParties,
  getClerkBackendClient,
  getClerkSecretKey,
  isClerkServerConfigured,
} from '../config/clerk.ts';
import { getPrisma, isDatabaseConfigured } from '../config/database.ts';
import { EmailIdentityConflictError, syncClerkUser } from '../db/userSync.ts';
import { logger } from './requestLogger.ts';

export { getClerkBackendClient, getClerkSecretKey, isClerkServerConfigured };

export interface ClerkAuthContext {
  clerkUserId: string;
  sessionId: string;
  email?: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: ClerkAuthContext;
  dbUser?: User;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function requireClerkAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const secretKey = getClerkSecretKey();
  if (!secretKey) {
    res.status(503).json({
      success: false,
      message: 'CLERK_SECRET_KEY is not configured on the server.',
      error: 'CLERK_SECRET_KEY is not configured on the server.',
      code: 'CLERK_NOT_CONFIGURED',
      errors: [],
    });
    return;
  }

  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Unauthorized: Missing Bearer session token.',
      error: 'Unauthorized: Missing Bearer session token.',
      code: 'MISSING_TOKEN',
      errors: [],
    });
    return;
  }

  try {
    const authorizedParties = getAuthorizedParties();
    const payload = await verifyToken(token, {
      secretKey,
      ...(authorizedParties ? { authorizedParties } : {}),
    });

    const clerkUserId = payload.sub;
    if (!clerkUserId) {
      res.status(401).json({
        success: false,
        message: 'Unauthorized: Token missing subject claim.',
        error: 'Unauthorized: Token missing subject claim.',
        code: 'INVALID_TOKEN',
        errors: [],
      });
      return;
    }

    req.auth = {
      clerkUserId,
      sessionId: typeof payload.sid === 'string' ? payload.sid : '',
    };
    next();
  } catch (err) {
    logger.warn(
      { reason: err instanceof Error ? err.message : 'Invalid token' },
      'Clerk token verification failed',
    );
    res.status(401).json({
      success: false,
      message: 'Unauthorized: Invalid or expired session token.',
      error: 'Unauthorized: Invalid or expired session token.',
      code: 'INVALID_OR_EXPIRED_TOKEN',
      errors: [],
    });
  }
}

export async function resolveAndSyncDbUser(
  clerkUserId: string,
  options?: { refreshFromClerk?: boolean },
): Promise<User> {
  const prisma = getPrisma();
  if (!options?.refreshFromClerk) {
    const existing = await prisma.user.findUnique({
      where: { clerkUserId },
    });
    if (existing) return existing;
  }

  const clerk = getClerkBackendClient();
  if (!clerk) {
    throw new Error('CLERK_NOT_CONFIGURED');
  }

  const clerkUser = await clerk.users.getUser(clerkUserId);
  const primaryEmailObj =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId) ??
    clerkUser.emailAddresses[0];
  const email = primaryEmailObj?.emailAddress;

  if (!email) {
    throw new Error('EMAIL_REQUIRED');
  }

  const emailVerified = primaryEmailObj?.verification?.status === 'verified';
  return syncClerkUser({
    clerkUserId: clerkUser.id,
    email,
    emailVerified,
    firstName: clerkUser.firstName,
    lastName: clerkUser.lastName,
    imageUrl: clerkUser.imageUrl,
  });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await requireClerkAuth(req, res, async () => {
    if (!req.auth) return;

    if (!isDatabaseConfigured()) {
      res.status(503).json({
        success: false,
        message: 'DATABASE_URL is not configured on the server.',
        error: 'DATABASE_URL is not configured on the server.',
        code: 'DATABASE_NOT_CONFIGURED',
        errors: [],
      });
      return;
    }

    try {
      const dbUser = await resolveAndSyncDbUser(req.auth.clerkUserId);
      req.dbUser = dbUser;
      req.auth.email = dbUser.email;
      next();
    } catch (err) {
      if (err instanceof Error && err.message === 'CLERK_NOT_CONFIGURED') {
        res.status(503).json({
          success: false,
          message: 'CLERK_SECRET_KEY is not configured on the server.',
          error: 'CLERK_SECRET_KEY is not configured on the server.',
          code: 'CLERK_NOT_CONFIGURED',
          errors: [],
        });
        return;
      }
      if (err instanceof Error && err.message === 'EMAIL_REQUIRED') {
        res.status(403).json({
          success: false,
          message: 'Authenticated Clerk account does not have a primary email address.',
          error: 'Authenticated Clerk account does not have a primary email address.',
          code: 'EMAIL_REQUIRED',
          errors: [],
        });
        return;
      }
      if (err instanceof EmailIdentityConflictError) {
        res.status(409).json({
          success: false,
          message: err.message,
          error: err.message,
          code: 'EMAIL_IDENTITY_CONFLICT',
          errors: [],
        });
        return;
      }
      logger.error({ err }, 'Database user resolution error');
      res.status(500).json({
        success: false,
        message: 'Unable to synchronize authenticated user record.',
        error: 'Unable to synchronize authenticated user record.',
        code: 'USER_SYNC_FAILED',
        errors: [],
      });
    }
  });
}
