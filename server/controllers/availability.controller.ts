import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  addAvailabilitySlot,
  bulkReplaceAvailability,
  deleteAvailabilitySlot,
  getWeeklyAvailability,
  updateAvailabilitySlot,
} from '../services/availability.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function getAvailabilityController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await getWeeklyAvailability(req.dbUser!.id);
    sendSuccess(res, data, 'Availability retrieved');
  } catch (err) {
    next(err);
  }
}

export async function createAvailabilitySlotController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const slot = await addAvailabilitySlot(req.dbUser!.id, req.body);
    sendSuccess(res, slot, 'Availability slot added', 201);
  } catch (err) {
    next(err);
  }
}

export async function updateAvailabilitySlotController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const slot = await updateAvailabilitySlot(req.dbUser!.id, req.params.id, req.body);
    sendSuccess(res, slot, 'Availability slot updated');
  } catch (err) {
    next(err);
  }
}

export async function deleteAvailabilitySlotController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteAvailabilitySlot(req.dbUser!.id, req.params.id);
    sendSuccess(res, { id: req.params.id, deleted: true }, 'Availability slot deleted');
  } catch (err) {
    next(err);
  }
}

export async function bulkUpdateAvailabilityController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await bulkReplaceAvailability(req.dbUser!.id, req.body);
    sendSuccess(res, data, 'Weekly availability updated');
  } catch (err) {
    next(err);
  }
}
