import { Router } from 'express';
import {
  createSessionController,
  deleteSessionController,
  getSessionController,
  getSessionHistoryController,
  getSessionStatsController,
  listSessionsController,
  updateSessionController,
  updateSessionStatusController,
} from '../controllers/session.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import {
  createSessionSchema,
  listSessionsQuerySchema,
  updateSessionSchema,
  updateSessionStatusSchema,
} from '../validators/session.schema.ts';
import { idParamSchema } from '../validators/subject.schema.ts';

export function createSessionRouter(): Router {
  const router = Router();

  router.get(
    '/',
    validateRequest({ query: listSessionsQuerySchema }),
    listSessionsController,
  );
  router.get(
    '/history',
    validateRequest({ query: listSessionsQuerySchema }),
    getSessionHistoryController,
  );
  router.get('/statistics', getSessionStatsController);
  router.get(
    '/:id',
    validateRequest({ params: idParamSchema }),
    getSessionController,
  );
  router.post(
    '/',
    validateRequest({ body: createSessionSchema }),
    createSessionController,
  );
  router.put(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateSessionSchema }),
    updateSessionController,
  );
  router.patch(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateSessionSchema }),
    updateSessionController,
  );
  router.patch(
    '/:id/status',
    validateRequest({ params: idParamSchema, body: updateSessionStatusSchema }),
    updateSessionStatusController,
  );
  router.delete(
    '/:id',
    validateRequest({ params: idParamSchema }),
    deleteSessionController,
  );

  return router;
}
