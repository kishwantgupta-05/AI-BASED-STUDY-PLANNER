import { z } from 'zod';
import { timeToMinutes } from '../utils/date.ts';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const time24Regex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const sessionStatusInputEnum = z.enum([
  'Pending',
  'In Progress',
  'Done',
  'Missed',
  'Cancelled',
  'PLANNED',
  'IN_PROGRESS',
  'COMPLETED',
  'MISSED',
  'CANCELLED',
]);

export const createSessionSchema = z
  .object({
    subjectId: z.string().trim().min(1, 'Subject is required.'),
    subjectName: z.string().trim().max(100).optional(),
    studyPlanId: z.string().trim().optional(),
    title: z.string().trim().min(1).max(160).optional(),
    topic: z.string().trim().min(1).max(160).optional(),
    date: z.string().trim().regex(isoDateRegex, 'Date must be in YYYY-MM-DD format.'),
    startTime: z.string().trim().regex(time24Regex, 'Start time must use HH:MM format.').default('09:00'),
    endTime: z.string().trim().regex(time24Regex, 'End time must use HH:MM format.').default('10:30'),
    durationMinutes: z.coerce.number().int().min(15).max(720).optional(),
    status: sessionStatusInputEnum.optional().default('Pending'),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((v) => Boolean(v.title?.trim() || v.topic?.trim()), {
    message: 'Session title or topic is required.',
    path: ['title'],
  })
  .refine((v) => timeToMinutes(v.startTime) < timeToMinutes(v.endTime), {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

export const updateSessionSchema = z.object({
  subjectId: z.string().trim().min(1).optional(),
  subjectName: z.string().trim().max(100).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  topic: z.string().trim().min(1).max(160).optional(),
  date: z.string().trim().regex(isoDateRegex, 'Date must be in YYYY-MM-DD format.').optional(),
  startTime: z.string().trim().regex(time24Regex, 'Start time must use HH:MM format.').optional(),
  endTime: z.string().trim().regex(time24Regex, 'End time must use HH:MM format.').optional(),
  durationMinutes: z.coerce.number().int().min(15).max(720).optional(),
  status: sessionStatusInputEnum.optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateSessionStatusSchema = z.object({
  status: sessionStatusInputEnum,
  notes: z.string().trim().max(2000).optional(),
});

export const listSessionsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  subjectId: z.string().trim().optional(),
  status: z.string().trim().optional(),
  date: z.string().trim().regex(isoDateRegex).optional(),
  from: z.string().trim().regex(isoDateRegex).optional(),
  to: z.string().trim().regex(isoDateRegex).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sortBy: z.enum(['date', 'startTime', 'durationMinutes', 'status', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
