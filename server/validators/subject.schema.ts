import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.string().trim().min(1, 'Valid resource ID is required.').max(120),
});

export const difficultyEnum = z.enum(['Easy', 'Medium', 'Difficult']);

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2, 'Subject name must be at least 2 characters.').max(100),
  description: z.string().trim().max(500).optional().default(''),
  difficulty: difficultyEnum.default('Medium'),
  progress: z.coerce.number().int().min(0).max(100).optional().default(0),
  targetHoursPerWeek: z.coerce.number().int().min(1).max(60).optional(),
  targetHours: z.coerce.number().int().min(1).max(60).optional(),
  colorTag: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code.').optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code.').optional(),
});

export const updateSubjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  difficulty: difficultyEnum.optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  targetHoursPerWeek: z.coerce.number().int().min(1).max(60).optional(),
  targetHours: z.coerce.number().int().min(1).max(60).optional(),
  colorTag: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const updateSubjectProgressSchema = z.object({
  progress: z.coerce.number().int().min(0, 'Progress must be between 0 and 100.').max(100),
});

export const listSubjectsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  difficulty: z.enum(['All', 'Easy', 'Medium', 'Difficult']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'progress', 'difficulty', 'targetHoursPerWeek']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
