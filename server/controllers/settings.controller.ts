import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import { getUserSettings, updateUserSettings } from '../services/settings.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function getSettingsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const settings = await getUserSettings(req.dbUser!.id);
    sendSuccess(res, settings, 'Settings retrieved');
  } catch (err) {
    next(err);
  }
}

export async function updateSettingsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const settings = await updateUserSettings(req.dbUser!.id, req.body);
    sendSuccess(res, settings, 'Settings updated');
  } catch (err) {
    next(err);
  }
}
