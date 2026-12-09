import { z } from 'zod';
import { timeToMinutes, VALID_DAYS } from '../utils/date.ts';
import { isValidTimezone } from '../utils/timezone.ts';

const time24Regex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const dayEnum = z.enum(VALID_DAYS);

export const availabilitySlotInputSchema = z
  .object({
    day: dayEnum,
    startTime: z.string().trim().regex(time24Regex, 'Start time must use 24-hour HH:MM format.'),
    endTime: z.string().trim().regex(time24Regex, 'End time must use 24-hour HH:MM format.'),
    timezone: z
      .string()
      .trim()
      .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone.')
      .optional()
      .default('UTC'),
    isAvailable: z.boolean().optional().default(true),
  })
  .refine((v) => timeToMinutes(v.startTime) < timeToMinutes(v.endTime), {
    message: 'Start time must be earlier than end time.',
    path: ['endTime'],
  })
  .refine((v) => timeToMinutes(v.endTime) - timeToMinutes(v.startTime) >= 30, {
    message: 'Availability slot must be at least 30 minutes long.',
    path: ['endTime'],
  });

export const updateAvailabilitySlotSchema = z.object({
  day: dayEnum.optional(),
  startTime: z.string().trim().regex(time24Regex, 'Start time must use HH:MM format.').optional(),
  endTime: z.string().trim().regex(time24Regex, 'End time must use HH:MM format.').optional(),
  timezone: z
    .string()
    .trim()
    .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone.')
    .optional(),
  isAvailable: z.boolean().optional(),
});

const daySlotItemSchema = z
  .object({
    id: z.string().optional(),
    day: dayEnum.optional(),
    startTime: z.string().trim().regex(time24Regex, 'Use 24-hour HH:MM format.'),
    endTime: z.string().trim().regex(time24Regex, 'Use 24-hour HH:MM format.'),
    timezone: z.string().trim().optional(),
    isAvailable: z.boolean().optional().default(true),
  })
  .refine((v) => timeToMinutes(v.startTime) < timeToMinutes(v.endTime), {
    message: 'Start time must be earlier than end time.',
    path: ['endTime'],
  })
  .refine((v) => timeToMinutes(v.endTime) - timeToMinutes(v.startTime) >= 30, {
    message: 'Availability slot must be at least 30 minutes long.',
    path: ['endTime'],
  });

export const bulkAvailabilitySchema = z.union([
  z.object({
    timezone: z
      .string()
      .trim()
      .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone.')
      .optional(),
    slots: z.array(availabilitySlotInputSchema),
  }),
  z.partialRecord(dayEnum, z.array(daySlotItemSchema)),
]);
