import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  getDashboardOverview,
  getDashboardStats,
  getDashboardUpcomingExams,
  getRecentActivity,
  getStreakDetails,
  getTodaySchedule,
  getWeeklyProgressChart,
} from '../services/dashboard.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function getDashboardOverviewController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const weekOffset = Number(req.query.weekOffset) || 0;
    const timezone = typeof req.query.timezone === 'string' ? req.query.timezone : undefined;
    const data = await getDashboardOverview(req.dbUser!.id, weekOffset, timezone);
    sendSuccess(res, data, 'Dashboard overview retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getDashboardStatsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const weekOffset = Number(req.query.weekOffset) || 0;
    const timezone = typeof req.query.timezone === 'string' ? req.query.timezone : undefined;
    const data = await getDashboardStats(req.dbUser!.id, weekOffset, timezone);
    sendSuccess(res, data, 'Dashboard statistics retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getWeeklyProgressController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const weekOffset = Number(req.query.weekOffset) || 0;
    const timezone = typeof req.query.timezone === 'string' ? req.query.timezone : undefined;
    const data = await getWeeklyProgressChart(req.dbUser!.id, weekOffset, timezone);
    sendSuccess(res, data, 'Weekly progress retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getTodayScheduleController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = typeof req.query.timezone === 'string' ? req.query.timezone : undefined;
    const data = await getTodaySchedule(req.dbUser!.id, timezone);
    sendSuccess(res, data, "Today's schedule retrieved");
  } catch (err) {
    next(err);
  }
}

export async function getDashboardExamsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = typeof req.query.timezone === 'string' ? req.query.timezone : undefined;
    const data = await getDashboardUpcomingExams(req.dbUser!.id, timezone);
    sendSuccess(res, data, 'Upcoming exams retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getRecentActivityController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await getRecentActivity(req.dbUser!.id);
    sendSuccess(res, data, 'Recent activity retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getStreakController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const timezone = typeof req.query.timezone === 'string' ? req.query.timezone : undefined;
    const data = await getStreakDetails(req.dbUser!.id, timezone);
    sendSuccess(res, data, 'Study streak retrieved');
  } catch (err) {
    next(err);
  }
}
