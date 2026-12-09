export function getEnv(key: string, fallback = ''): string {
  return process.env[key]?.trim() || fallback;
}

export function getPort(): number {
  const parsed = Number(process.env.PORT);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3000;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function isTestEnv(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
}

export function getCorsAllowlist(): string[] {
  const raw = [
    process.env.FRONTEND_URL,
    process.env.APP_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
  ];

  const origins = raw
    .map((item) => item?.trim())
    .filter(
      (item): item is string =>
        Boolean(item && !item.includes('MY_APP_URL') && /^https?:\/\//i.test(item)),
    )
    .map((item) => item.replace(/\/$/, ''));

  if (!isProduction()) {
    origins.push('http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173');
  }

  return Array.from(new Set(origins));
}
