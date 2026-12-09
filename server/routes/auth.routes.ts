import { Router } from 'express';
import {
  deleteAccountController,
  getMeController,
  syncAuthUserController,
} from '../controllers/auth.controller.ts';

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/me', getMeController);
  router.post('/sync', syncAuthUserController);
  router.delete('/account', deleteAccountController);

  return router;
}
