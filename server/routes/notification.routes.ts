import { Router } from 'express';
import {
  deleteAllNotificationsController,
  deleteNotificationController,
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  unreadCountController,
} from '../controllers/notification.controller.ts';
import { validateRequest } from '../middleware/validate.ts';
import { idParamSchema } from '../validators/subject.schema.ts';

export function createNotificationRouter(): Router {
  const router = Router();

  router.get('/', listNotificationsController);
  router.get('/unread-count', unreadCountController);
  router.patch('/read-all', markAllNotificationsReadController);
  router.post('/read-all', markAllNotificationsReadController);
  router.patch(
    '/:id/read',
    validateRequest({ params: idParamSchema }),
    markNotificationReadController,
  );
  router.delete(
    '/:id',
    validateRequest({ params: idParamSchema }),
    deleteNotificationController,
  );
  router.delete('/', deleteAllNotificationsController);

  return router;
}
