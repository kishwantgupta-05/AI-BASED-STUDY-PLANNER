import { z } from 'zod';
import { VALID_DAYS } from '../utils/date.ts';

export const plannerItemInputSchema = z.object({
  id: z.string().optional(),
  subjectId: z.string().trim().min(1),
  subjectName: z.string().trim().min(1),
  difficulty: z.enum(['Easy', 'Medium', 'Difficult']).optional(),
  priority: z.enum(['High', 'Medium', 'Normal']),
  recommendedHours: z.coerce.number().min(0.5).max(40),
  scheduledDays: z.array(z.enum(VALID_DAYS)).min(1),
  focusTopic: z.string().trim().min(1).max(200),
  reason: z.string().trim().min(1).max(400),
  isRevision: z.boolean().optional(),
});

export const generatePlannerSchema = z.object({
  variationSeed: z.coerce.number().int().min(0).max(1000).optional().default(0),
  maxDailyHours: z.coerce.number().min(1).max(16).optional(),
  preferredSessionMinutes: z.coerce.number().int().min(30).max(180).optional(),
  breakMinutes: z.coerce.number().int().min(0).max(60).optional().default(15),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  useAI: z.boolean().optional().default(true),
  // Optional overrides allowed only for pre-DB compatibility checks; server still validates ownership against DB
  subjects: z.array(z.any()).optional(),
  exams: z.array(z.any()).optional(),
  availability: z.record(z.string(), z.any()).optional(),
});

export const updatePlanSchema = z.object({
  weekLabel: z.string().trim().min(2).max(100).optional(),
  methodologyNote: z.string().trim().max(1000).optional(),
  items: z.array(plannerItemInputSchema).min(1),
});

export const rollbackPlanSchema = z.object({
  version: z.coerce.number().int().min(1),
});
