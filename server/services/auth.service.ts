import type { User } from '@prisma/client';
import { getClerkBackendClient } from '../config/clerk.ts';
import { getPrisma } from '../config/database.ts';
import { deleteClerkUserRecord } from '../db/userSync.ts';
import { resolveAndSyncDbUser } from '../middleware/authenticate.ts';
import { logger } from '../middleware/requestLogger.ts';

export function formatUserDto(user: User) {
  return {
    id: user.id,
    clerkUserId: user.clerkUserId,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.imageUrl || '',
    university: user.university,
    major: user.major,
    memberSince: user.createdAt.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    }),
    studyStreakDays: user.studyStreakDays,
  };
}

export async function bootstrapAuthenticatedUser(clerkUserId: string) {
  const user = await resolveAndSyncDbUser(clerkUserId, { refreshFromClerk: true });
  return formatUserDto(user);
}

export async function deleteAuthenticatedAccount(clerkUserId: string) {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { clerkUserId } });
  const deletedDbCount = await deleteClerkUserRecord(clerkUserId);

  const clerk = getClerkBackendClient();
  let clerkDeleted = false;
  if (clerk) {
    try {
      await clerk.users.deleteUser(clerkUserId);
      clerkDeleted = true;
    } catch (err) {
      logger.warn({ err, clerkUserId }, 'Clerk user deletion skipped or failed');
    }
  }

  return {
    deleted: deletedDbCount > 0 || Boolean(user),
    clerkDeleted,
  };
}
