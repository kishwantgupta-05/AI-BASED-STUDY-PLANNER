import express from 'express';
import type { Request, Response } from 'express';
import { Webhook } from 'svix';
import { isDatabaseConfigured } from '../db/prisma.ts';
import {
  deleteClerkUserRecord,
  EmailIdentityConflictError,
  syncClerkUser,
} from '../db/userSync.ts';

interface ClerkWebhookEmail {
  id: string;
  email_address: string;
  verification?: { status?: string } | null;
}

interface ClerkWebhookUserPayload {
  id: string;
  primary_email_address_id?: string | null;
  email_addresses?: ClerkWebhookEmail[];
  first_name?: string | null;
  last_name?: string | null;
  image_url?: string | null;
}

interface ClerkWebhookEvent {
  type: string;
  data: ClerkWebhookUserPayload;
}

export function isWebhookConfigured(): boolean {
  const secret = process.env.CLERK_WEBHOOK_SECRET?.trim();
  return Boolean(secret && secret.startsWith('whsec_'));
}

export function createWebhookRouter() {
  const router = express.Router();

  router.post(
    '/clerk',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response) => {
      const secret = process.env.CLERK_WEBHOOK_SECRET?.trim();
      if (!secret) {
        res.status(503).json({
          error: 'CLERK_WEBHOOK_SECRET is not configured.',
          code: 'WEBHOOK_NOT_CONFIGURED',
        });
        return;
      }

      const svixId = req.header('svix-id');
      const svixTimestamp = req.header('svix-timestamp');
      const svixSignature = req.header('svix-signature');

      if (!svixId || !svixTimestamp || !svixSignature) {
        res.status(400).json({ error: 'Missing Svix verification headers.' });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : JSON.stringify(req.body ?? {});

      let event: ClerkWebhookEvent;
      try {
        const wh = new Webhook(secret);
        const verified = wh.verify(rawBody, {
          'svix-id': svixId,
          'svix-timestamp': svixTimestamp,
          'svix-signature': svixSignature,
        }) as unknown;
        event = (
          verified && typeof verified === 'object' ? verified : JSON.parse(rawBody)
        ) as ClerkWebhookEvent;
      } catch (err) {
        console.warn('Clerk webhook signature verification failed:', err);
        res.status(400).json({ error: 'Invalid webhook signature.' });
        return;
      }

      if (!isDatabaseConfigured()) {
        res.status(503).json({
          error: 'DATABASE_URL is not configured.',
          code: 'DATABASE_NOT_CONFIGURED',
        });
        return;
      }

      try {
        const { type, data } = event;
        if (type === 'user.created' || type === 'user.updated') {
          const primaryEmail =
            data.email_addresses?.find((e) => e.id === data.primary_email_address_id) ??
            data.email_addresses?.[0];
          const email = primaryEmail?.email_address;

          if (data.id && email) {
            await syncClerkUser({
              clerkUserId: data.id,
              email,
              emailVerified: primaryEmail?.verification?.status === 'verified',
              firstName: data.first_name ?? null,
              lastName: data.last_name ?? null,
              imageUrl: data.image_url ?? null,
            });
          }
        } else if (type === 'user.deleted') {
          if (data.id) {
            await deleteClerkUserRecord(data.id);
          }
        }

        res.status(200).json({ received: true, type });
      } catch (err) {
        if (err instanceof EmailIdentityConflictError) {
          res.status(409).json({
            error: err.message,
            code: 'EMAIL_IDENTITY_CONFLICT',
          });
          return;
        }
        console.error('Clerk webhook processing error:', err);
        res.status(500).json({ error: 'Failed to process Clerk webhook event.' });
      }
    },
  );

  return router;
}
