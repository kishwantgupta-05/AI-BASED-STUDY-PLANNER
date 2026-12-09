export const VALID_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type DayOfWeek = (typeof VALID_DAYS)[number];

export function timeToMinutes(timeStr: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeDurationMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (start >= 0 && end > start) return end - start;
  return 0;
}

export function parseIsoDateUtcNoon(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return new Date(NaN);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day, 12, 0, 0));
}

export function formatUtcDateIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const dt = parseIsoDateUtcNoon(isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDateIso(dt);
}

export function getMondayIso(isoDate: string): string {
  const dt = parseIsoDateUtcNoon(isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const utcDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return formatUtcDateIso(dt);
}

export function formatMonthDayUtc(isoDate: string): string {
  const dt = parseIsoDateUtcNoon(isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

export function computeDaysUntil(examDateIso: string, referenceIso: string): number {
  const examMs = Date.parse(`${examDateIso}T12:00:00Z`);
  const refMs = Date.parse(`${referenceIso}T12:00:00Z`);
  if (Number.isNaN(examMs) || Number.isNaN(refMs)) return 0;
  return Math.round((examMs - refMs) / (1000 * 60 * 60 * 24));
}
