import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import { getAIUsageHistory } from '../services/ai.service.ts';
import {
  generateAndSaveStudyPlan,
  getLatestWeeklyPlan,
  getStudyPlanById,
  publishStudyPlan,
  regenerateStudyPlan,
  rollbackStudyPlan,
  updateStudyPlan,
} from '../services/planner.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function generatePlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await generateAndSaveStudyPlan(req.dbUser!.id, req.body);
    sendSuccess(
      res,
      result,
      result.isFallback
        ? 'Study plan generated using deterministic fallback engine'
        : 'Study plan generated with Gemini AI',
      201,
    );
  } catch (err) {
    next(err);
  }
}

export async function getWeeklyPlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const plan = await getLatestWeeklyPlan(req.dbUser!.id);
    sendSuccess(res, plan, 'Latest weekly study plan retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getPlanByIdController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const plan = await getStudyPlanById(req.dbUser!.id, req.params.id);
    sendSuccess(res, plan, 'Study plan retrieved');
  } catch (err) {
    next(err);
  }
}

export async function updatePlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const plan = await updateStudyPlan(req.dbUser!.id, req.params.id, req.body);
    sendSuccess(res, plan, 'Study plan updated');
  } catch (err) {
    next(err);
  }
}

export async function regeneratePlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const plan = await regenerateStudyPlan(req.dbUser!.id, req.params.id, req.body);
    sendSuccess(res, plan, 'Study plan regenerated');
  } catch (err) {
    next(err);
  }
}

export async function publishPlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await publishStudyPlan(req.dbUser!.id, req.params.id);
    sendSuccess(res, result, 'Study plan published to weekly schedule');
  } catch (err) {
    next(err);
  }
}

export async function rollbackPlanController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const plan = await rollbackStudyPlan(req.dbUser!.id, req.params.id, req.body.version);
    sendSuccess(res, plan, `Study plan rolled back to version ${req.body.version}`);
  } catch (err) {
    next(err);
  }
}

export async function getAIUsageController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const usage = await getAIUsageHistory(req.dbUser!.id);
    sendSuccess(res, usage, 'AI usage history retrieved');
  } catch (err) {
    next(err);
  }
}
