import { getPrisma } from '../config/database.ts';
import { normalizeTimezone } from '../utils/timezone.ts';

export async function getUserSettings(userId: string) {
  const prisma = getPrisma();
  const [settings, reminderPref] = await Promise.all([
    prisma.userSettings.upsert({
      where: { userId },
      update: {},
      create: { userId },
    }),
    prisma.reminderPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    }),
  ]);

  return {
    theme: settings.theme,
    timezone: settings.timezone,
    emailNotifications: settings.emailDigest,
    studyReminders: settings.aiRebalancing,
    weeklyDigest: settings.emailDigest,
    dailyGoalHours: settings.dailyGoalHours,
    preferredSessionMins: settings.preferredSessionMins,
    examReminderDays: settings.examReminderDays,
    aiRebalancing: settings.aiRebalancing,
    reminderPreferences: {
      examRemindersEnabled: reminderPref.examRemindersEnabled,
      examReminderDaysBefore: reminderPref.examReminderDaysBefore,
      studyRemindersEnabled: reminderPref.studyRemindersEnabled,
      studyReminderMinutesBefore: reminderPref.studyReminderMinutesBefore,
      quietHoursStart: reminderPref.quietHoursStart,
      quietHoursEnd: reminderPref.quietHoursEnd,
      emailEnabled: reminderPref.emailEnabled,
      inAppEnabled: reminderPref.inAppEnabled,
    },
  };
}

export async function updateUserSettings(
  userId: string,
  input: {
    theme?: string;
    timezone?: string;
    dailyGoalHours?: number;
    preferredSessionMins?: number;
    examReminderDays?: number;
    emailNotifications?: boolean;
    studyReminders?: boolean;
    weeklyDigest?: boolean;
    aiRebalancing?: boolean;
    emailDigest?: boolean;
    reminderPreferences?: {
      examRemindersEnabled?: boolean;
      examReminderDaysBefore?: number[];
      studyRemindersEnabled?: boolean;
      studyReminderMinutesBefore?: number;
      quietHoursStart?: string | null;
      quietHoursEnd?: string | null;
      emailEnabled?: boolean;
      inAppEnabled?: boolean;
    };
  },
) {
  const prisma = getPrisma();
  const nextEmail = input.emailNotifications ?? input.emailDigest ?? input.weeklyDigest;
  const nextReminders = input.studyReminders ?? input.aiRebalancing;
  const nextTimezone = input.timezone ? normalizeTimezone(input.timezone) : undefined;

  await prisma.$transaction(async (tx) => {
    await tx.userSettings.upsert({
      where: { userId },
      update: {
        theme: input.theme,
        timezone: nextTimezone,
        dailyGoalHours: input.dailyGoalHours,
        preferredSessionMins: input.preferredSessionMins,
        examReminderDays: input.examReminderDays,
        aiRebalancing: nextReminders,
        emailDigest: nextEmail,
      },
      create: {
        userId,
        theme: input.theme ?? 'system',
        timezone: nextTimezone ?? 'UTC',
        dailyGoalHours: input.dailyGoalHours ?? 4,
        preferredSessionMins: input.preferredSessionMins ?? 90,
        examReminderDays: input.examReminderDays ?? 3,
        aiRebalancing: nextReminders ?? true,
        emailDigest: nextEmail ?? false,
      },
    });

    if (input.reminderPreferences || nextEmail !== undefined || nextReminders !== undefined) {
      const rp = input.reminderPreferences ?? {};
      await tx.reminderPreference.upsert({
        where: { userId },
        update: {
          examRemindersEnabled: rp.examRemindersEnabled,
          examReminderDaysBefore: rp.examReminderDaysBefore,
          studyRemindersEnabled: rp.studyRemindersEnabled ?? nextReminders,
          studyReminderMinutesBefore: rp.studyReminderMinutesBefore,
          quietHoursStart: rp.quietHoursStart,
          quietHoursEnd: rp.quietHoursEnd,
          emailEnabled: rp.emailEnabled ?? nextEmail,
          inAppEnabled: rp.inAppEnabled,
        },
        create: {
          userId,
          examRemindersEnabled: rp.examRemindersEnabled ?? true,
          examReminderDaysBefore: rp.examReminderDaysBefore ?? [7, 3, 1],
          studyRemindersEnabled: rp.studyRemindersEnabled ?? nextReminders ?? true,
          studyReminderMinutesBefore: rp.studyReminderMinutesBefore ?? 30,
          quietHoursStart: rp.quietHoursStart ?? null,
          quietHoursEnd: rp.quietHoursEnd ?? null,
          emailEnabled: rp.emailEnabled ?? nextEmail ?? false,
          inAppEnabled: rp.inAppEnabled ?? true,
        },
      });
    }
  });

  return getUserSettings(userId);
}
