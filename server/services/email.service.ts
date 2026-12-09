import { Resend } from 'resend';
import { getEnv } from '../config/env.ts';
import { logger } from '../middleware/requestLogger.ts';

let cachedResend: Resend | null = null;

export function isEmailProviderConfigured(): boolean {
  return Boolean(getEnv('RESEND_API_KEY'));
}

function getResendClient(): Resend | null {
  const apiKey = getEnv('RESEND_API_KEY');
  if (!apiKey) return null;
  if (!cachedResend) {
    cachedResend = new Resend(apiKey);
  }
  return cachedResend;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ sent: boolean; skippedReason?: string; id?: string }> {
  const resend = getResendClient();
  if (!resend) {
    return {
      sent: false,
      skippedReason: 'RESEND_API_KEY is not configured.',
    };
  }

  const from = getEnv('RESEND_FROM_EMAIL', 'StudyFlow <notifications@studyflow.edu>');

  try {
    const result = await resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.text ? { text: params.text } : {}),
    });

    if (result.error) {
      logger.warn({ error: result.error }, 'Resend email delivery failed');
      return { sent: false, skippedReason: result.error.message };
    }

    return { sent: true, id: result.data?.id };
  } catch (err) {
    logger.warn({ err }, 'Email provider error');
    return {
      sent: false,
      skippedReason: err instanceof Error ? err.message : 'Email dispatch failed',
    };
  }
}
