import { Router } from 'express';
import {
  getSettingsController,
  updateSettingsController,
} from '../controllers/settings.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import { updateSettingsSchema } from '../validators/settings.schema.ts';

export function createSettingsRouter(): Router {
  const router = Router();

  router.get('/', getSettingsController);
  router.put(
    '/',
    validateRequest({ body: updateSettingsSchema }),
    updateSettingsController,
  );
  router.patch(
    '/',
    validateRequest({ body: updateSettingsSchema }),
    updateSettingsController,
  );

  return router;
}
