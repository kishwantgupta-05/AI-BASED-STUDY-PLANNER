import { Router } from 'express';
import {
  createExamController,
  deleteExamController,
  getExamController,
  listExamsController,
  listUpcomingExamsController,
  updateExamController,
} from '../controllers/exam.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import {
  createExamSchema,
  listExamsQuerySchema,
  updateExamSchema,
} from '../validators/exam.schema.ts';
import { idParamSchema } from '../validators/subject.schema.ts';

export function createExamRouter(): Router {
  const router = Router();

  router.get(
    '/',
    validateRequest({ query: listExamsQuerySchema }),
    listExamsController,
  );
  router.get('/upcoming', listUpcomingExamsController);
  router.get(
    '/:id',
    validateRequest({ params: idParamSchema }),
    getExamController,
  );
  router.post(
    '/',
    validateRequest({ body: createExamSchema }),
    createExamController,
  );
  router.put(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateExamSchema }),
    updateExamController,
  );
  router.patch(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateExamSchema }),
    updateExamController,
  );
  router.delete(
    '/:id',
    validateRequest({ params: idParamSchema }),
    deleteExamController,
  );

  return router;
}
