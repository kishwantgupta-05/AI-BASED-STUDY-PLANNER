import { Router } from 'express';
import {
  generatePlanController,
  getAIUsageController,
} from '../controllers/planner.controller.ts';
import { aiRateLimiter } from '../middleware/rateLimiter.ts';
import { validateRequest } from '../middleware/validate.ts';
import { generatePlannerSchema } from '../validators/planner.schema.ts';

export function createAIRouter(): Router {
  const router = Router();

  router.post(
    '/generate-plan',
    aiRateLimiter,
    validateRequest({ body: generatePlannerSchema }),
    generatePlanController,
  );
  router.get('/usage', getAIUsageController);

  return router;
}
