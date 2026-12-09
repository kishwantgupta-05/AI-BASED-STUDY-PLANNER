import { Router } from 'express';
import {
  generatePlanController,
  getPlanByIdController,
  getWeeklyPlanController,
  publishPlanController,
  regeneratePlanController,
  rollbackPlanController,
  updatePlanController,
} from '../controllers/planner.controller.ts';
import { aiRateLimiter } from '../middleware/rateLimiter.ts';
import { validateRequest } from '../middleware/validate.ts';
import {
  generatePlannerSchema,
  rollbackPlanSchema,
  updatePlanSchema,
} from '../validators/planner.schema.ts';
import { idParamSchema } from '../validators/subject.schema.ts';

export function createPlannerRouter(): Router {
  const router = Router();

  router.post(
    '/generate',
    aiRateLimiter,
    validateRequest({ body: generatePlannerSchema }),
    generatePlanController,
  );
  router.get('/weekly', getWeeklyPlanController);
  router.get(
    '/:id',
    validateRequest({ params: idParamSchema }),
    getPlanByIdController,
  );
  router.put(
    '/:id',
    validateRequest({ params: idParamSchema, body: updatePlanSchema }),
    updatePlanController,
  );
  router.post(
    '/:id/regenerate',
    aiRateLimiter,
    validateRequest({ params: idParamSchema, body: generatePlannerSchema.partial() }),
    regeneratePlanController,
  );
  router.post(
    '/:id/publish',
    validateRequest({ params: idParamSchema }),
    publishPlanController,
  );
  router.post(
    '/:id/rollback',
    validateRequest({ params: idParamSchema, body: rollbackPlanSchema }),
    rollbackPlanController,
  );

  return router;
}
