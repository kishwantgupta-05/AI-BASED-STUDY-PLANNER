import { createClerkClient } from '@clerk/backend';

export function getClerkSecretKey(): string {
  return process.env.CLERK_SECRET_KEY?.trim() || '';
}

export function isClerkServerConfigured(): boolean {
  const key = getClerkSecretKey();
  return Boolean(key && (key.startsWith('sk_test_') || key.startsWith('sk_live_')));
}

export function getClerkBackendClient() {
  const secretKey = getClerkSecretKey();
  if (!secretKey) return null;
  return createClerkClient({ secretKey });
}

export function getAuthorizedParties(): string[] | undefined {
  const candidates = [
    process.env.FRONTEND_URL,
    process.env.APP_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
  ]
    .map((v) => v?.trim().replace(/\/$/, ''))
    .filter((v): v is string => Boolean(v && !v.includes('MY_APP_URL') && /^https?:\/\//i.test(v)));
  return candidates.length > 0 ? Array.from(new Set(candidates)) : undefined;
}
