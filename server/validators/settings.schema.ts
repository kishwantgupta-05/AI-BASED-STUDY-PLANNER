import { z } from 'zod';
import { isValidTimezone } from '../utils/timezone.ts';

export const updateSettingsSchema = z.object({
  theme: z.enum(['light', 'system', 'dark']).optional(),
  timezone: z
    .string()
    .trim()
    .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone identifier.')
    .optional(),
  dailyGoalHours: z.coerce.number().int().min(1).max(16).optional(),
  preferredSessionMins: z.coerce.number().int().min(30).max(180).optional(),
  examReminderDays: z.coerce.number().int().min(1).max(30).optional(),
  emailNotifications: z.boolean().optional(),
  studyReminders: z.boolean().optional(),
  weeklyDigest: z.boolean().optional(),
  aiRebalancing: z.boolean().optional(),
  emailDigest: z.boolean().optional(),
  reminderPreferences: z
    .object({
      examRemindersEnabled: z.boolean().optional(),
      examReminderDaysBefore: z.array(z.coerce.number().int().min(0).max(30)).max(6).optional(),
      studyRemindersEnabled: z.boolean().optional(),
      studyReminderMinutesBefore: z.coerce.number().int().min(5).max(240).optional(),
      quietHoursStart: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).nullable().optional(),
      quietHoursEnd: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).nullable().optional(),
      emailEnabled: z.boolean().optional(),
      inAppEnabled: z.boolean().optional(),
    })
    .optional(),
});

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  subject: z.string().trim().min(3, 'Please enter a brief subject.').max(200),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(4000),
});
