import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  createSession,
  deleteSession,
  getSessionById,
  getSessionStatistics,
  listSessions,
  updateSession,
  updateSessionStatus,
} from '../services/session.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';
import { getUserConfiguredTimezone } from '../utils/timezone.ts';

export async function listSessionsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await listSessions(req.dbUser!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      subjectId: typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sortBy: req.query.sortBy as never,
      sortOrder: req.query.sortOrder as never,
    });
    sendSuccess(res, result.items, 'Study sessions retrieved', 200, { ...result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getSessionHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await listSessions(req.dbUser!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      subjectId: typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
      sortBy: 'date',
      sortOrder: 'desc',
    });
    sendSuccess(res, result.items, 'Session history retrieved', 200, { ...result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getSessionStatsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(
      req.dbUser!.id,
      typeof req.query.timezone === 'string' ? req.query.timezone : undefined,
    );
    const stats = await getSessionStatistics(req.dbUser!.id, timezone);
    sendSuccess(res, stats, 'Session statistics retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getSessionController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const session = await getSessionById(req.dbUser!.id, req.params.id);
    sendSuccess(res, session, 'Study session retrieved');
  } catch (err) {
    next(err);
  }
}

export async function createSessionController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(req.dbUser!.id);
    const created = await createSession(req.dbUser!.id, req.body, timezone);
    sendSuccess(res, created, 'Study session created', 201);
  } catch (err) {
    next(err);
  }
}

export async function updateSessionController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(req.dbUser!.id);
    const updated = await updateSession(req.dbUser!.id, req.params.id, req.body, timezone);
    sendSuccess(res, updated, 'Study session updated');
  } catch (err) {
    next(err);
  }
}

export async function updateSessionStatusController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = await getUserConfiguredTimezone(req.dbUser!.id);
    const updated = await updateSessionStatus(
      req.dbUser!.id,
      req.params.id,
      req.body.status,
      req.body.notes,
      timezone,
    );
    sendSuccess(res, updated, 'Study session status updated');
  } catch (err) {
    next(err);
  }
}

export async function deleteSessionController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await deleteSession(req.dbUser!.id, req.params.id);
    sendSuccess(res, { id: req.params.id, deleted: true }, 'Study session deleted');
  } catch (err) {
    next(err);
  }
}
