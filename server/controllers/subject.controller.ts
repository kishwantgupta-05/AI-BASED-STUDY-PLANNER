import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  createSubject,
  deleteSubject,
  getSubjectById,
  listSubjects,
  updateSubject,
  updateSubjectProgress,
} from '../services/subject.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function listSubjectsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await listSubjects(req.dbUser!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      difficulty: typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sortBy: req.query.sortBy as never,
      sortOrder: req.query.sortOrder as never,
    });
    sendSuccess(res, result.items, 'Subjects retrieved', 200, { ...result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getSubjectController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const subject = await getSubjectById(req.dbUser!.id, req.params.id);
    sendSuccess(res, subject, 'Subject retrieved');
  } catch (err) {
    next(err);
  }
}

export async function createSubjectController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const created = await createSubject(req.dbUser!.id, req.body);
    sendSuccess(res, created, 'Subject created', 201);
  } catch (err) {
    next(err);
  }
}

export async function updateSubjectController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const updated = await updateSubject(req.dbUser!.id, req.params.id, req.body);
    sendSuccess(res, updated, 'Subject updated');
  } catch (err) {
    next(err);
  }
}

export async function updateSubjectProgressController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const updated = await updateSubjectProgress(
      req.dbUser!.id,
      req.params.id,
      Number(req.body.progress),
    );
    sendSuccess(res, updated, 'Subject progress updated');
  } catch (err) {
    next(err);
  }
}

export async function deleteSubjectController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteSubject(req.dbUser!.id, req.params.id);
    sendSuccess(res, { id: req.params.id, deleted: true }, 'Subject deleted');
  } catch (err) {
    next(err);
  }
}
