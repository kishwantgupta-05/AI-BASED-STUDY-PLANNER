import { Router } from 'express';
import { z } from 'zod';
import {
  getDashboardExamsController,
  getDashboardOverviewController,
  getDashboardStatsController,
  getRecentActivityController,
  getStreakController,
  getTodayScheduleController,
  getWeeklyProgressController,
} from '../controllers/dashboard.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import { isValidTimezone } from '../utils/timezone.ts';

const dashboardQuerySchema = z.object({
  weekOffset: z.coerce.number().int().min(-52).max(52).optional(),
  timezone: z
    .string()
    .trim()
    .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone identifier.')
    .optional(),
});

export function createDashboardRouter(): Router {
  const router = Router();

  router.get(
    '/overview',
    validateRequest({ query: dashboardQuerySchema }),
    getDashboardOverviewController,
  );
  router.get(
    '/summary',
    validateRequest({ query: dashboardQuerySchema }),
    getDashboardOverviewController,
  );
  router.get(
    '/stats',
    validateRequest({ query: dashboardQuerySchema }),
    getDashboardStatsController,
  );
  router.get(
    '/weekly-progress',
    validateRequest({ query: dashboardQuerySchema }),
    getWeeklyProgressController,
  );
  router.get(
    '/today-schedule',
    validateRequest({ query: dashboardQuerySchema }),
    getTodayScheduleController,
  );
  router.get(
    '/upcoming-exams',
    validateRequest({ query: dashboardQuerySchema }),
    getDashboardExamsController,
  );
  router.get('/recent-activity', getRecentActivityController);
  router.get(
    '/streak',
    validateRequest({ query: dashboardQuerySchema }),
    getStreakController,
  );

  return router;
}
