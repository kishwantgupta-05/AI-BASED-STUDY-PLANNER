import { getPrisma, isDatabaseConfigured } from '../config/database.ts';
import { addDaysIso, getMondayIso, VALID_DAYS, type DayOfWeek } from './date.ts';

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(timezone?: string | null): string {
  if (!timezone?.trim()) return 'UTC';
  return isValidTimezone(timezone.trim()) ? timezone.trim() : 'UTC';
}

export async function getUserConfiguredTimezone(
  userId: string,
  explicitTimezone?: string | null,
): Promise<string> {
  if (explicitTimezone?.trim() && isValidTimezone(explicitTimezone.trim())) {
    return explicitTimezone.trim();
  }
  if (!isDatabaseConfigured()) return 'UTC';
  try {
    const settings = await getPrisma().userSettings.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    return normalizeTimezone(settings?.timezone);
  } catch {
    return 'UTC';
  }
}

export function getTodayIsoInTimezone(timezone?: string | null, now = new Date()): string {
  const tz = normalizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getCurrentMinutesInTimezone(timezone?: string | null, now = new Date()): number {
  const tz = normalizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function getWeekDatesForTimezone(
  timezone?: string | null,
  weekOffset = 0,
  now = new Date(),
): Array<{ day: DayOfWeek; dateIso: string }> {
  const todayIso = getTodayIsoInTimezone(timezone, now);
  const baseMondayIso = addDaysIso(getMondayIso(todayIso), weekOffset * 7);

  return VALID_DAYS.map((day, idx) => ({
    day,
    dateIso: addDaysIso(baseMondayIso, idx),
  }));
}
