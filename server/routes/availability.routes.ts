import { Router } from 'express';
import {
  bulkUpdateAvailabilityController,
  createAvailabilitySlotController,
  deleteAvailabilitySlotController,
  getAvailabilityController,
  updateAvailabilitySlotController,
} from '../controllers/availability.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import {
  availabilitySlotInputSchema,
  bulkAvailabilitySchema,
  updateAvailabilitySlotSchema,
} from '../validators/availability.schema.ts';
import { idParamSchema } from '../validators/subject.schema.ts';

export function createAvailabilityRouter(): Router {
  const router = Router();

  router.get('/', getAvailabilityController);
  router.post(
    '/',
    validateRequest({ body: availabilitySlotInputSchema }),
    createAvailabilitySlotController,
  );
  router.put(
    '/bulk',
    validateRequest({ body: bulkAvailabilitySchema }),
    bulkUpdateAvailabilityController,
  );
  router.put(
    '/',
    validateRequest({ body: bulkAvailabilitySchema }),
    bulkUpdateAvailabilityController,
  );
  router.put(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateAvailabilitySlotSchema }),
    updateAvailabilitySlotController,
  );
  router.patch(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateAvailabilitySlotSchema }),
    updateAvailabilitySlotController,
  );
  router.delete(
    '/:id',
    validateRequest({ params: idParamSchema }),
    deleteAvailabilitySlotController,
  );

  return router;
}
