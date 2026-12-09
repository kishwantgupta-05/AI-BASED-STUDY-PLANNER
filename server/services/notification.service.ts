import type { Notification } from '@prisma/client';
import { getPrisma } from '../config/database.ts';
import { assertResourceOwner } from '../middleware/authorize.ts';
import { AppError } from '../utils/apiResponse.ts';
import { sendTransactionalEmail } from './email.service.ts';

export type CanonicalNotificationType =
  | 'EXAM_REMINDER'
  | 'STUDY_REMINDER'
  | 'SESSION_COMPLETED'
  | 'PLAN_GENERATED'
  | 'GENERAL';

export function mapNotificationTypeToUi(
  type: string,
): 'exam' | 'reminder' | 'completed' | 'plan' {
  switch (type) {
    case 'EXAM_REMINDER':
    case 'exam':
      return 'exam';
    case 'SESSION_COMPLETED':
    case 'completed':
      return 'completed';
    case 'PLAN_GENERATED':
    case 'plan':
      return 'plan';
    case 'STUDY_REMINDER':
    case 'GENERAL':
    case 'reminder':
    default:
      return 'reminder';
  }
}

export function formatNotificationDto(n: Notification) {
  return {
    id: n.id,
    type: mapNotificationTypeToUi(n.type),
    category: n.type,
    title: n.title,
    message: n.description,
    timestamp: n.timeLabel,
    read: !n.unread,
    actionRoute: n.actionRoute ?? undefined,
    scheduledAt: n.scheduledAt?.toISOString() ?? undefined,
    sentAt: n.sentAt?.toISOString() ?? undefined,
    createdAt: n.createdAt.toISOString(),
  };
}

export async function listNotifications(userId: string) {
  const prisma = getPrisma();
  const list = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return list.map(formatNotificationDto);
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const prisma = getPrisma();
  return prisma.notification.count({
    where: { userId, unread: true },
  });
}

export async function createNotificationIdempotent(params: {
  userId: string;
  type: CanonicalNotificationType;
  title: string;
  description: string;
  actionRoute?: string;
  dedupeKey?: string;
  scheduledAt?: Date;
  sendEmailIfEnabled?: boolean;
}) {
  const prisma = getPrisma();

  if (params.dedupeKey) {
    const existing = await prisma.notification.findUnique({
      where: { dedupeKey: params.dedupeKey },
    });
    if (existing) {
      return { notification: formatNotificationDto(existing), created: false };
    }
  }

  const created = await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      description: params.description,
      timeLabel: 'Just now',
      unread: true,
      actionRoute: params.actionRoute ?? null,
      dedupeKey: params.dedupeKey ?? null,
      scheduledAt: params.scheduledAt ?? null,
      sentAt: new Date(),
    },
  });

  if (params.sendEmailIfEnabled) {
    const [user, pref] = await Promise.all([
      prisma.user.findUnique({ where: { id: params.userId } }),
      prisma.reminderPreference.findUnique({ where: { userId: params.userId } }),
    ]);

    if (user?.email && pref?.emailEnabled) {
      await sendTransactionalEmail({
        to: user.email,
        subject: `StudyFlow: ${params.title}`,
        html: `<p>Hi ${user.fullName},</p><p>${params.description}</p>`,
        text: params.description,
      });
    }
  }

  return { notification: formatNotificationDto(created), created: true };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const prisma = getPrisma();
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'notification');

  await prisma.notification.update({
    where: { id: existing.id },
    data: { unread: false },
  });
  return listNotifications(userId);
}

export async function markAllNotificationsRead(userId: string) {
  const prisma = getPrisma();
  await prisma.notification.updateMany({
    where: { userId, unread: true },
    data: { unread: false },
  });
  return listNotifications(userId);
}

export async function deleteNotification(userId: string, notificationId: string) {
  const prisma = getPrisma();
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'notification');

  await prisma.notification.delete({ where: { id: existing.id } });
  return listNotifications(userId);
}

export async function deleteAllNotifications(userId: string) {
  const prisma = getPrisma();
  const res = await prisma.notification.deleteMany({ where: { userId } });
  return { deletedCount: res.count };
}
