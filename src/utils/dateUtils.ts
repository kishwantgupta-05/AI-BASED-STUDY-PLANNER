import { addDays, format, parseISO, startOfWeek, differenceInCalendarDays } from 'date-fns';
import { DayOfWeek } from '../types';
import { DAYS_OF_WEEK } from '../constants/navigation';

export function getLocalTodayIso(referenceDate: Date = new Date()): string {
  return format(referenceDate, 'yyyy-MM-dd');
}

export function getMondayOfWeek(referenceDate: Date = new Date()): Date {
  return startOfWeek(referenceDate, { weekStartsOn: 1 });
}

export function getWeekDates(weekStart: Date): { day: DayOfWeek; date: Date; iso: string; display: string }[] {
  return DAYS_OF_WEEK.map((day, idx) => {
    const date = addDays(weekStart, idx);
    return {
      day,
      date,
      iso: format(date, 'yyyy-MM-dd'),
      display: format(date, 'MMM d'),
    };
  });
}

export function formatShortDate(isoDate: string): string {
  try {
    return format(parseISO(isoDate), 'MMM d, yyyy');
  } catch {
    return isoDate;
  }
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function computeDaysDifference(targetIsoDate: string, fromDate: Date = new Date()): number {
  const parsed = parseISO(targetIsoDate);
  return differenceInCalendarDays(parsed, fromDate);
}
