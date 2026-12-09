import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import { getUserProfile, updateUserProfile } from '../services/profile.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function getProfileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const profile = await getUserProfile(req.dbUser!.id);
    sendSuccess(res, profile, 'Profile retrieved');
  } catch (err) {
    next(err);
  }
}

export async function updateProfileController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const profile = await updateUserProfile(
      req.dbUser!.id,
      req.auth!.clerkUserId,
      req.body,
    );
    sendSuccess(res, profile, 'Profile updated');
  } catch (err) {
    next(err);
  }
}
