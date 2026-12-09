import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  createExam,
  deleteExam,
  getExamById,
  listExams,
  listUpcomingExams,
  updateExam,
} from '../services/exam.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';
import { getUserConfiguredTimezone } from '../utils/timezone.ts';

export async function listExamsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(
      req.dbUser!.id,
      typeof req.query.timezone === 'string' ? req.query.timezone : undefined,
    );
    const result = await listExams(req.dbUser!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      subjectId: typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined,
      filter: req.query.filter as 'all' | 'upcoming' | 'past' | undefined,
      priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sortOrder: req.query.sortOrder as 'asc' | 'desc' | undefined,
      timezone,
    });
    sendSuccess(res, result.items, 'Exams retrieved', 200, { ...result.meta });
  } catch (err) {
    next(err);
  }
}

export async function listUpcomingExamsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(
      req.dbUser!.id,
      typeof req.query.timezone === 'string' ? req.query.timezone : undefined,
    );
    const items = await listUpcomingExams(req.dbUser!.id, timezone);
    sendSuccess(res, items, 'Upcoming exams retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getExamController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(req.dbUser!.id);
    const exam = await getExamById(req.dbUser!.id, req.params.id, timezone);
    sendSuccess(res, exam, 'Exam retrieved');
  } catch (err) {
    next(err);
  }
}

export async function createExamController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(req.dbUser!.id);
    const created = await createExam(req.dbUser!.id, req.body, timezone);
    sendSuccess(res, created, 'Exam created', 201);
  } catch (err) {
    next(err);
  }
}

export async function updateExamController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(req.dbUser!.id);
    const updated = await updateExam(req.dbUser!.id, req.params.id, req.body, timezone);
    sendSuccess(res, updated, 'Exam updated');
  } catch (err) {
    next(err);
  }
}

export async function deleteExamController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteExam(req.dbUser!.id, req.params.id);
    sendSuccess(res, { id: req.params.id, deleted: true }, 'Exam deleted');
  } catch (err) {
    next(err);
  }
}
