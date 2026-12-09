import type { AvailabilitySlot } from '@prisma/client';
import { getPrisma } from '../config/database.ts';
import { assertResourceOwner } from '../middleware/authorize.ts';
import { AppError } from '../utils/apiResponse.ts';
import { timeToMinutes, VALID_DAYS, type DayOfWeek } from '../utils/date.ts';
import { normalizeTimezone } from '../utils/timezone.ts';

export interface SlotCandidate {
  id?: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  timezone?: string;
  isAvailable?: boolean;
}

export function validateSlotBoundsAndOverlap(
  candidate: { id?: string; startTime: string; endTime: string },
  existingSameDay: Array<{ id?: string; startTime: string; endTime: string }>,
): void {
  const start = timeToMinutes(candidate.startTime);
  const end = timeToMinutes(candidate.endTime);

  if (start < 0 || end < 0) {
    throw new AppError('Use valid 24-hour HH:MM time format.', 400, 'INVALID_TIME_FORMAT');
  }
  if (start >= end) {
    throw new AppError('Start time must be earlier than end time.', 400, 'INVALID_TIME_RANGE');
  }
  if (end - start < 30) {
    throw new AppError('Availability slot must be at least 30 minutes long.', 400, 'SLOT_TOO_SHORT');
  }

  const overlap = existingSameDay.some((other) => {
    if (candidate.id && other.id && candidate.id === other.id) return false;
    const oStart = timeToMinutes(other.startTime);
    const oEnd = timeToMinutes(other.endTime);
    return start < oEnd && end > oStart;
  });

  if (overlap) {
    throw new AppError(
      `Time slot ${candidate.startTime}–${candidate.endTime} overlaps with an existing slot.`,
      409,
      'OVERLAPPING_AVAILABILITY',
    );
  }
}

export function groupAvailabilitySlots(slots: AvailabilitySlot[]) {
  const grouped: Record<DayOfWeek, Array<{
    id: string;
    day: string;
    startTime: string;
    endTime: string;
    timezone: string;
    isAvailable: boolean;
  }>> = {
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: [],
    Saturday: [],
    Sunday: [],
  };

  for (const slot of slots) {
    if (VALID_DAYS.includes(slot.day as DayOfWeek)) {
      grouped[slot.day as DayOfWeek].push({
        id: slot.id,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        timezone: slot.timezone,
        isAvailable: slot.isAvailable,
      });
    }
  }
  return grouped;
}

export async function getWeeklyAvailability(userId: string) {
  const prisma = getPrisma();
  const slots = await prisma.availabilitySlot.findMany({
    where: { userId },
    orderBy: { startTime: 'asc' },
  });
  return groupAvailabilitySlots(slots);
}

export async function addAvailabilitySlot(userId: string, input: SlotCandidate) {
  const prisma = getPrisma();
  const existingForDay = await prisma.availabilitySlot.findMany({
    where: { userId, day: input.day },
  });

  validateSlotBoundsAndOverlap(input, existingForDay);

  return prisma.availabilitySlot.create({
    data: {
      userId,
      day: input.day,
      startTime: input.startTime,
      endTime: input.endTime,
      timezone: normalizeTimezone(input.timezone),
      isAvailable: input.isAvailable ?? true,
    },
  });
}

export async function updateAvailabilitySlot(
  userId: string,
  slotId: string,
  updates: Partial<SlotCandidate>,
) {
  const prisma = getPrisma();
  const existing = await prisma.availabilitySlot.findUnique({ where: { id: slotId } });
  if (!existing) {
    throw new AppError('Availability slot not found.', 404, 'SLOT_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'availability slot');

  const targetDay = (updates.day ?? existing.day) as DayOfWeek;
  const nextStart = updates.startTime ?? existing.startTime;
  const nextEnd = updates.endTime ?? existing.endTime;

  const sameDaySlots = await prisma.availabilitySlot.findMany({
    where: { userId, day: targetDay },
  });

  validateSlotBoundsAndOverlap(
    { id: existing.id, startTime: nextStart, endTime: nextEnd },
    sameDaySlots,
  );

  return prisma.availabilitySlot.update({
    where: { id: existing.id },
    data: {
      day: targetDay,
      startTime: nextStart,
      endTime: nextEnd,
      timezone: updates.timezone ? normalizeTimezone(updates.timezone) : existing.timezone,
      isAvailable: updates.isAvailable ?? existing.isAvailable,
    },
  });
}

export async function deleteAvailabilitySlot(userId: string, slotId: string) {
  const prisma = getPrisma();
  const existing = await prisma.availabilitySlot.findUnique({ where: { id: slotId } });
  if (!existing) {
    throw new AppError('Availability slot not found.', 404, 'SLOT_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'availability slot');
  await prisma.availabilitySlot.delete({ where: { id: existing.id } });
}

export async function bulkReplaceAvailability(
  userId: string,
  payload:
    | { timezone?: string; slots: SlotCandidate[] }
    | Record<string, Array<{ startTime: string; endTime: string; timezone?: string; isAvailable?: boolean }>>,
) {
  const prisma = getPrisma();
  const flatSlots: Array<{
    userId: string;
    day: DayOfWeek;
    startTime: string;
    endTime: string;
    timezone: string;
    isAvailable: boolean;
  }> = [];

  if (
    'slots' in payload &&
    Array.isArray((payload as { slots?: unknown }).slots)
  ) {
    const structured = payload as { timezone?: string; slots: SlotCandidate[] };
    const defaultTz = normalizeTimezone(
      typeof structured.timezone === 'string' ? structured.timezone : undefined,
    );
    for (const s of structured.slots) {
      flatSlots.push({
        userId,
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
        timezone: normalizeTimezone(s.timezone || defaultTz),
        isAvailable: s.isAvailable ?? true,
      });
    }
  } else {
    const grouped = payload as Record<
      string,
      Array<{ startTime: string; endTime: string; timezone?: string; isAvailable?: boolean }>
    >;
    for (const day of VALID_DAYS) {
      const list = Array.isArray(grouped[day]) ? grouped[day] : [];
      for (const s of list) {
        if (s.startTime && s.endTime) {
          flatSlots.push({
            userId,
            day,
            startTime: s.startTime,
            endTime: s.endTime,
            timezone: normalizeTimezone(s.timezone),
            isAvailable: s.isAvailable ?? true,
          });
        }
      }
    }
  }

  // Validate per-day non-overlapping slots before saving
  const byDay = new Map<DayOfWeek, Array<{ startTime: string; endTime: string }>>();
  for (const slot of flatSlots) {
    const dayList = byDay.get(slot.day) ?? [];
    validateSlotBoundsAndOverlap(slot, dayList);
    dayList.push({ startTime: slot.startTime, endTime: slot.endTime });
    byDay.set(slot.day, dayList);
  }

  await prisma.$transaction([
    prisma.availabilitySlot.deleteMany({ where: { userId } }),
    ...(flatSlots.length > 0 ? [prisma.availabilitySlot.createMany({ data: flatSlots })] : []),
  ]);

  return getWeeklyAvailability(userId);
}
