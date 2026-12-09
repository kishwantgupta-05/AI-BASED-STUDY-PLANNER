import { z } from 'zod';

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120).optional(),
  university: z.string().trim().max(160).optional(),
  major: z.string().trim().max(160).optional(),
  studyStreakDays: z.coerce.number().int().min(0).max(3650).optional(),
});
