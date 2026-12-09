import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  bootstrapAuthenticatedUser,
  deleteAuthenticatedAccount,
  formatUserDto,
} from '../services/auth.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function getMeController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userDto = formatUserDto(req.dbUser!);
    sendSuccess(
      res,
      {
        clerkUserId: req.auth!.clerkUserId,
        user: userDto,
      },
      'Authenticated user retrieved',
    );
  } catch (err) {
    next(err);
  }
}

export async function syncAuthUserController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userDto = await bootstrapAuthenticatedUser(req.auth!.clerkUserId);
    sendSuccess(
      res,
      {
        clerkUserId: req.auth!.clerkUserId,
        user: userDto,
      },
      'User identity synchronized',
    );
  } catch (err) {
    next(err);
  }
}

export async function deleteAccountController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await deleteAuthenticatedAccount(req.auth!.clerkUserId);
    sendSuccess(res, result, 'Account deleted successfully');
  } catch (err) {
    next(err);
  }
}
