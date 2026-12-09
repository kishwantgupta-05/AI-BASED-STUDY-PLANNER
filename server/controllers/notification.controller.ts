import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authenticate.ts';
import {
  deleteAllNotifications,
  deleteNotification,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.ts';
import { sendSuccess } from '../utils/apiResponse.ts';

export async function listNotificationsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const items = await listNotifications(req.dbUser!.id);
    sendSuccess(res, items, 'Notifications retrieved');
  } catch (err) {
    next(err);
  }
}

export async function unreadCountController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const unreadCount = await getUnreadNotificationCount(req.dbUser!.id);
    sendSuccess(res, { unreadCount }, 'Unread notification count retrieved');
  } catch (err) {
    next(err);
  }
}

export async function markNotificationReadController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const items = await markNotificationRead(req.dbUser!.id, req.params.id);
    sendSuccess(res, items, 'Notification marked as read');
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsReadController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const items = await markAllNotificationsRead(req.dbUser!.id);
    sendSuccess(res, items, 'All notifications marked as read');
  } catch (err) {
    next(err);
  }
}

export async function deleteNotificationController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const items = await deleteNotification(req.dbUser!.id, req.params.id);
    sendSuccess(res, items, 'Notification deleted');
  } catch (err) {
    next(err);
  }
}

export async function deleteAllNotificationsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await deleteAllNotifications(req.dbUser!.id);
    sendSuccess(res, result, 'All notifications deleted');
  } catch (err) {
    next(err);
  }
}
