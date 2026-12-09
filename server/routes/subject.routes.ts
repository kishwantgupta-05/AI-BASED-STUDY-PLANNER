import { Router } from 'express';
import {
  createSubjectController,
  deleteSubjectController,
  getSubjectController,
  listSubjectsController,
  updateSubjectController,
  updateSubjectProgressController,
} from '../controllers/subject.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import {
  createSubjectSchema,
  idParamSchema,
  listSubjectsQuerySchema,
  updateSubjectProgressSchema,
  updateSubjectSchema,
} from '../validators/subject.schema.ts';

export function createSubjectRouter(): Router {
  const router = Router();

  router.get(
    '/',
    validateRequest({ query: listSubjectsQuerySchema }),
    listSubjectsController,
  );
  router.get(
    '/:id',
    validateRequest({ params: idParamSchema }),
    getSubjectController,
  );
  router.post(
    '/',
    validateRequest({ body: createSubjectSchema }),
    createSubjectController,
  );
  router.put(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateSubjectSchema }),
    updateSubjectController,
  );
  router.patch(
    '/:id',
    validateRequest({ params: idParamSchema, body: updateSubjectSchema }),
    updateSubjectController,
  );
  router.patch(
    '/:id/progress',
    validateRequest({ params: idParamSchema, body: updateSubjectProgressSchema }),
    updateSubjectProgressController,
  );
  router.delete(
    '/:id',
    validateRequest({ params: idParamSchema }),
    deleteSubjectController,
  );

  return router;
}
