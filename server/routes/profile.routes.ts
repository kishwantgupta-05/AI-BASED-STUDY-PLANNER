import { Router } from 'express';
import {
  getProfileController,
  updateProfileController,
} from '../controllers/profile.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import { updateProfileSchema } from '../validators/profile.schema.ts';

export function createProfileRouter(): Router {
  const router = Router();

  router.get('/', getProfileController);
  router.put(
    '/',
    validateRequest({ body: updateProfileSchema }),
    updateProfileController,
  );
  router.patch(
    '/',
    validateRequest({ body: updateProfileSchema }),
    updateProfileController,
  );

  return router;
}
