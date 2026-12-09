import { getPrisma, isDatabaseConfigured } from '../config/database.ts';
import { logger } from '../middleware/requestLogger.ts';
import { computeDaysUntil } from '../utils/date.ts';
import { getTodayIsoInTimezone } from '../utils/timezone.ts';
import { createNotificationIdempotent } from '../services/notification.service.ts';

export async function runExamReminderJob(now = new Date()): Promise<{
  processedExams: number;
  createdReminders: number;
}> {
  if (!isDatabaseConfigured()) {
    return { processedExams: 0, createdReminders: 0 };
  }

  const prisma = getPrisma();
  const exams = await prisma.exam.findMany({
    where: { status: 'UPCOMING' },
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

  for (const exam of exams) {
    const pref = exam.user.reminderPreference;
    if (pref && (!pref.examRemindersEnabled || !pref.inAppEnabled)) {
      continue;
    }

    const tz = exam.user.settings?.timezone || 'UTC';
    const todayIso = getTodayIsoInTimezone(tz, now);
    const daysLeft = computeDaysUntil(exam.examDate, todayIso);
    if (daysLeft < 0) continue;

    const triggerDays = pref?.examReminderDaysBefore?.length
      ? pref.examReminderDaysBefore
      : [exam.user.settings?.examReminderDays ?? 3, 1, 0];

    if (!triggerDays.includes(daysLeft)) continue;

    const dedupeKey = `exam-reminder:${exam.id}:${daysLeft}d:${todayIso}`;
    const dayLabel =
      daysLeft === 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`;

    try {
      const res = await createNotificationIdempotent({
        userId: exam.userId,
        type: 'EXAM_REMINDER',
        title: `Upcoming Exam: ${exam.subjectName}`,
        description: `${exam.title} is scheduled ${dayLabel} (${exam.examDate}).`,
        actionRoute: '/exams',
        dedupeKey,
        scheduledAt: now,
        sendEmailIfEnabled: true,
      });
      if (res.created) createdReminders += 1;
    } catch (err) {
      logger.warn({ err, examId: exam.id }, 'Exam reminder creation failed');
    }
  }

  return { processedExams: exams.length, createdReminders };
}
