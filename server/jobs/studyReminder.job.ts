import { getPrisma, isDatabaseConfigured } from '../config/database.ts';
import { logger } from '../middleware/requestLogger.ts';
import { timeToMinutes } from '../utils/date.ts';
import { getCurrentMinutesInTimezone, getTodayIsoInTimezone } from '../utils/timezone.ts';
import { createNotificationIdempotent } from '../services/notification.service.ts';

function isWithinQuietHours(
  currentMins: number,
  quietStart?: string | null,
  quietEnd?: string | null,
): boolean {
  if (!quietStart || !quietEnd) return false;
  const start = timeToMinutes(quietStart);
  const end = timeToMinutes(quietEnd);
  if (start < 0 || end < 0) return false;
  if (start <= end) {
    return currentMins >= start && currentMins <= end;
  }
  return currentMins >= start || currentMins <= end;
}

export async function runStudyReminderJob(now = new Date()): Promise<{
  checkedSessions: number;
  createdReminders: number;
}> {
  if (!isDatabaseConfigured()) {
    return { checkedSessions: 0, createdReminders: 0 };
  }

  const prisma = getPrisma();
  const pendingSessions = await prisma.studySession.findMany({
    where: { status: { in: ['Pending', 'In Progress'] } },
    include: {
      user: {
        include: {
          settings: true,
          reminderPreference: true,
        },
      },
    },
  });

  let createdReminders = 0;

  for (const session of pendingSessions) {
    const pref = session.user.reminderPreference;
    if (pref && (!pref.studyRemindersEnabled || !pref.inAppEnabled)) {
      continue;
    }

    const tz = session.user.settings?.timezone || 'UTC';
    const todayIso = getTodayIsoInTimezone(tz, now);
    if (session.date !== todayIso) continue;

    const currentMins = getCurrentMinutesInTimezone(tz, now);
    if (isWithinQuietHours(currentMins, pref?.quietHoursStart, pref?.quietHoursEnd)) {
      continue;
    }

    const startMins = timeToMinutes(session.startTime);
    const leadMins = pref?.studyReminderMinutesBefore ?? 30;
    const diff = startMins - currentMins;

    if (diff >= 0 && diff <= leadMins) {
      const dedupeKey = `study-reminder:${session.id}:${todayIso}`;
      try {
        const res = await createNotificationIdempotent({
          userId: session.userId,
          type: 'STUDY_REMINDER',
          title: `Study Session Starting Soon: ${session.subjectName}`,
          description: `"${session.topic}" begins at ${session.startTime}.`,
          actionRoute: '/weekly-plan',
          dedupeKey,
          scheduledAt: now,
          sendEmailIfEnabled: true,
        });
        if (res.created) createdReminders += 1;
      } catch (err) {
        logger.warn({ err, sessionId: session.id }, 'Study reminder creation failed');
      }
    }
  }

  return { checkedSessions: pendingSessions.length, createdReminders };
}
