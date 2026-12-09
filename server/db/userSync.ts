import type { User } from '@prisma/client';
import { getPrisma, isDatabaseConfigured } from './prisma.ts';

export interface ClerkUserProfileInput {
  clerkUserId: string;
  email: string;
  emailVerified?: boolean;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  imageUrl?: string | null;
}

export class EmailIdentityConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmailIdentityConflictError';
  }
}

function buildDisplayName(input: ClerkUserProfileInput): string {
  const combined = [input.firstName, input.lastName].filter(Boolean).join(' ').trim();
  if (input.fullName?.trim()) return input.fullName.trim();
  if (combined) return combined;
  if (input.email) return input.email.split('@')[0];
  return 'Student';
}

export async function syncClerkUser(input: ClerkUserProfileInput): Promise<User> {
  const prisma = getPrisma();
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName = buildDisplayName(input);

  const existingByClerkId = await prisma.user.findUnique({
    where: { clerkUserId: input.clerkUserId },
  });

  if (existingByClerkId) {
    const resolvedFullName =
      existingByClerkId.fullName?.trim() && existingByClerkId.fullName !== 'Student'
        ? existingByClerkId.fullName
        : displayName;
    return prisma.user.update({
      where: { clerkUserId: input.clerkUserId },
      data: {
        email: normalizedEmail,
        firstName: input.firstName ?? existingByClerkId.firstName,
        lastName: input.lastName ?? existingByClerkId.lastName,
        fullName: resolvedFullName,
        imageUrl: input.imageUrl ?? existingByClerkId.imageUrl,
      },
    });
  }

  const existingByEmail = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingByEmail && existingByEmail.clerkUserId !== input.clerkUserId) {
    throw new EmailIdentityConflictError(
      'An account with this email is already linked to a different authentication identity.',
    );
  }

  try {
    return await prisma.user.upsert({
      where: { clerkUserId: input.clerkUserId },
      update: {
        email: normalizedEmail,
        firstName: input.firstName ?? null,
        lastName: input.lastName ?? null,
        fullName: displayName,
        imageUrl: input.imageUrl ?? null,
      },
      create: {
        clerkUserId: input.clerkUserId,
        email: normalizedEmail,
        firstName: input.firstName ?? null,
        lastName: input.lastName ?? null,
        fullName: displayName,
        imageUrl: input.imageUrl ?? null,
        settings: {
          create: {
            theme: 'system',
            timezone: 'UTC',
            dailyGoalHours: 4,
            preferredSessionMins: 90,
            examReminderDays: 3,
            aiRebalancing: true,
            emailDigest: false,
          },
        },
        reminderPreference: {
          create: {
            examRemindersEnabled: true,
            examReminderDaysBefore: [7, 3, 1],
            studyRemindersEnabled: true,
            studyReminderMinutesBefore: 30,
            emailEnabled: false,
            inAppEnabled: true,
          },
        },
      },
    });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      const retry = await prisma.user.findUnique({
        where: { clerkUserId: input.clerkUserId },
      });
      if (retry) return retry;
    }
    throw err;
  }
}

export async function deleteClerkUserRecord(clerkUserId: string): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  const prisma = getPrisma();
  const res = await prisma.user.deleteMany({
    where: { clerkUserId },
  });
  return res.count;
}
