import cron, { type ScheduledTask } from 'node-cron';
import { isDatabaseConfigured } from '../config/database.ts';
import { isTestEnv } from '../config/env.ts';
import { runExamReminderJob } from '../jobs/examReminder.job.ts';
import { runStudyReminderJob } from '../jobs/studyReminder.job.ts';
import { logger } from '../middleware/requestLogger.ts';

const activeTasks: ScheduledTask[] = [];

export function startReminderScheduler(): void {
  if (isTestEnv() || !isDatabaseConfigured() || activeTasks.length > 0) {
    return;
  }

  // Check study session reminders every 15 minutes
  const studyTask = cron.schedule('*/15 * * * *', () => {
    void runStudyReminderJob().catch((err) => {
      logger.error({ err }, 'Study reminder cron job failed');
    });
  });

  // Check exam reminders every hour
  const examTask = cron.schedule('0 * * * *', () => {
    void runExamReminderJob().catch((err) => {
      logger.error({ err }, 'Exam reminder cron job failed');
    });
  });

  activeTasks.push(studyTask, examTask);
  logger.info('Background reminder scheduler initialized');
}

export function stopReminderScheduler(): void {
  while (activeTasks.length > 0) {
    const task = activeTasks.pop();
    task?.stop();
  }
}
