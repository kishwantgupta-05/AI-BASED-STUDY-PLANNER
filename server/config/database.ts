import { getPrisma, isDatabaseConfigured } from '../db/prisma.ts';

export { getPrisma, isDatabaseConfigured };

export async function checkDatabaseReady(): Promise<{ ready: boolean; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { ready: false, error: 'DATABASE_URL is not configured.' };
  }
  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    return { ready: true };
  } catch (err) {
    return {
      ready: false,
      error: err instanceof Error ? err.message : 'Database readiness check failed.',
    };
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (global.__studyflowPrisma) {
    await global.__studyflowPrisma.$disconnect();
    global.__studyflowPrisma = undefined;
  }
}
