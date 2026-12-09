import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createExamSchema = z.object({
  subjectId: z.string().trim().min(1, 'Subject is required.'),
  subjectName: z.string().trim().max(100).optional(),
  title: z.string().trim().min(2, 'Exam title must be at least 2 characters.').max(140),
  examDate: z.string().trim().regex(isoDateRegex, 'Exam date must be in YYYY-MM-DD format.'),
  syllabusTopics: z.string().trim().max(1000).optional().default(''),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW', 'High', 'Medium', 'Low']).optional().default('MEDIUM'),
  status: z.enum(['UPCOMING', 'COMPLETED', 'CANCELLED']).optional().default('UPCOMING'),
});

export const updateExamSchema = z.object({
  subjectId: z.string().trim().min(1).optional(),
  subjectName: z.string().trim().max(100).optional(),
  title: z.string().trim().min(2).max(140).optional(),
  examDate: z.string().trim().regex(isoDateRegex, 'Exam date must be in YYYY-MM-DD format.').optional(),
  syllabusTopics: z.string().trim().max(1000).optional(),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW', 'High', 'Medium', 'Low']).optional(),
  status: z.enum(['UPCOMING', 'COMPLETED', 'CANCELLED']).optional(),
});

export const listExamsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  subjectId: z.string().trim().optional(),
  filter: z.enum(['all', 'upcoming', 'past']).optional().default('all'),
  priority: z.enum(['ALL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
