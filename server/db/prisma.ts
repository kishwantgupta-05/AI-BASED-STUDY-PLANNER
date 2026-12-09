import { createRequire } from 'module';
import type { PrismaClient as PrismaClientType } from '@prisma/client';

const require = createRequire(import.meta.url);

declare global {
  var __studyflowPrisma: PrismaClientType | undefined;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes('MY_DATABASE_URL'));
}

export function getPrisma(): PrismaClientType {
  if (!isDatabaseConfigured()) {
    throw new Error(
      'DATABASE_URL is not configured. Add your PostgreSQL connection string in Settings > Secrets.',
    );
  }

  if (!global.__studyflowPrisma) {
    const { PrismaClient } = require('@prisma/client') as {
      PrismaClient: new (options?: { log?: Array<'warn' | 'error'> }) => PrismaClientType;
    };
    global.__studyflowPrisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  return global.__studyflowPrisma;
}
