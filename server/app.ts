import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { isClerkServerConfigured } from './config/clerk.ts';
import { checkDatabaseReady, getPrisma, isDatabaseConfigured } from './config/database.ts';
import { getCorsAllowlist } from './config/env.ts';
import { isGeminiConfigured } from './config/gemini.ts';
import { openApiSpec } from './config/swagger.ts';
import { requireAuth } from './middleware/authenticate.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { apiRateLimiter, contactRateLimiter } from './middleware/rateLimiter.ts';
import { requestLogger } from './middleware/requestLogger.ts';
import { validateRequest } from './middleware/validate.ts';
import { createAIRouter } from './routes/ai.routes.ts';
import { createAuthRouter } from './routes/auth.routes.ts';
import { createAvailabilityRouter } from './routes/availability.routes.ts';
import { createDashboardRouter } from './routes/dashboard.routes.ts';
import { createExamRouter } from './routes/exam.routes.ts';
import { createNotificationRouter } from './routes/notification.routes.ts';
import { createPlannerRouter } from './routes/planner.routes.ts';
import { createProfileRouter } from './routes/profile.routes.ts';
import { createSessionRouter } from './routes/session.routes.ts';
import { createSettingsRouter } from './routes/settings.routes.ts';
import { createSubjectRouter } from './routes/subject.routes.ts';
import { createWebhookRouter, isWebhookConfigured } from './routes/webhooks.ts';
import { AppError, sendError, sendSuccess } from './utils/apiResponse.ts';
import { contactSchema } from './validators/settings.schema.ts';

function buildProtectedResourceRouter(): express.Router {
  const router = express.Router();

  router.use(apiRateLimiter);
  router.use(requireAuth);

  router.use('/auth', createAuthRouter());
  router.use('/dashboard', createDashboardRouter());
  router.use('/subjects', createSubjectRouter());
  router.use('/exams', createExamRouter());
  router.use('/availability', createAvailabilityRouter());
  router.use('/sessions', createSessionRouter());
  router.use('/planner', createPlannerRouter());
  router.use('/ai', createAIRouter());
  router.use('/profile', createProfileRouter());
  router.use('/settings', createSettingsRouter());
  router.use('/notifications', createNotificationRouter());

  return router;
}

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Mount Clerk webhook route BEFORE express.json() so Svix verifies exact raw body bytes
  app.use('/api/webhooks', createWebhookRouter());

  // Security headers (frameguard disabled so embedded iframe previews remain allowed)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    }),
  );

  // Strict CORS allowlist
  const allowlist = getCorsAllowlist();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (allowlist.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new AppError('Origin is not permitted by CORS policy.', 403, 'CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );

  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));

  // Public system health & readiness endpoints
  app.get('/api/health', (_req: Request, res: Response) => {
    const clerkFrontendConfigured = Boolean(process.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
    const clerkSecretConfigured = isClerkServerConfigured();
    const databaseConfigured = isDatabaseConfigured();
    const webhookConfigured = isWebhookConfigured();
    const aiConfigured = isGeminiConfigured();

    res.json({
      ok: true,
      success: true,
      service: 'studyflow-api',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      clerkFrontendConfigured,
      clerkSecretConfigured,
      databaseConfigured,
      webhookConfigured,
      aiConfigured,
    });
  });

  app.get('/api/ready', async (_req: Request, res: Response) => {
    const status = await checkDatabaseReady();
    if (!status.ready) {
      sendError(
        res,
        status.error || 'Database is not ready.',
        503,
        [],
        'DATABASE_NOT_READY',
      );
      return;
    }
    sendSuccess(res, { ready: true, database: 'connected' }, 'Service ready');
  });

  // Swagger / OpenAPI documentation
  app.get('/api/docs.json', (_req: Request, res: Response) => {
    res.json(openApiSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));

  // Public contact inquiry submission (persists to PostgreSQL when configured)
  const contactHandler = async (req: Request, res: Response, next: express.NextFunction) => {
    try {
      const { fullName, email, subject, message } = req.body as {
        fullName: string;
        email: string;
        subject: string;
        message: string;
      };

      let savedId = `msg-${Date.now()}`;
      let receivedAt = new Date().toISOString();

      if (isDatabaseConfigured()) {
        const prisma = getPrisma();
        const created = await prisma.contactMessage.create({
          data: {
            fullName,
            email,
            subject,
            message,
          },
        });
        savedId = created.id;
        receivedAt = created.createdAt.toISOString();
      }

      sendSuccess(
        res,
        { id: savedId, receivedAt },
        'Thank you for reaching out. Your inquiry has been received.',
        201,
      );
    } catch (err) {
      next(err);
    }
  };

  app.post(
    '/api/contact',
    contactRateLimiter,
    validateRequest({ body: contactSchema }),
    contactHandler,
  );
  app.post(
    '/api/v1/contact',
    contactRateLimiter,
    validateRequest({ body: contactSchema }),
    contactHandler,
  );

  // Versioned authenticated REST API (/api/v1/*)
  const v1Router = buildProtectedResourceRouter();
  app.use('/api/v1', v1Router);

  // Backward-compatible unversioned authenticated API aliases (/api/*)
  app.use('/api', v1Router);

  // Return structured 404 for unknown API routes without intercepting SPA frontend routes
  app.use('/api', (req: Request, res: Response) => {
    sendError(
      res,
      `API route ${req.method} ${req.originalUrl} not found.`,
      404,
      [],
      'ROUTE_NOT_FOUND',
    );
  });

  // Centralized error handling middleware
  app.use(errorHandler);

  return app;
}
