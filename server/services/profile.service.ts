import { getClerkBackendClient } from '../config/clerk.ts';
import { getPrisma } from '../config/database.ts';
import { logger } from '../middleware/requestLogger.ts';
import { formatUserDto } from './auth.service.ts';

export async function getUserProfile(userId: string) {
  const prisma = getPrisma();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return formatUserDto(user);
}

export async function updateUserProfile(
  userId: string,
  clerkUserId: string,
  input: {
    fullName?: string;
    university?: string;
    major?: string;
    studyStreakDays?: number;
  },
) {
  const prisma = getPrisma();
  const existing = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  const nextName = input.fullName?.trim() || existing.fullName;
  const parts = nextName.split(/\s+/);
  const firstName = parts[0] || null;
  const lastName = parts.slice(1).join(' ') || null;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      fullName: nextName,
      firstName,
      lastName,
      university: input.university !== undefined ? input.university.trim() : existing.university,
      major: input.major !== undefined ? input.major.trim() : existing.major,
      studyStreakDays:
        typeof input.studyStreakDays === 'number' && input.studyStreakDays >= 0
          ? Math.floor(input.studyStreakDays)
          : existing.studyStreakDays,
    },
  });

  if (input.fullName?.trim()) {
    const clerk = getClerkBackendClient();
    if (clerk) {
      await clerk.users
        .updateUser(clerkUserId, {
          firstName: firstName ?? undefined,
          lastName: lastName ?? undefined,
        })
        .catch((err) => logger.warn({ err }, 'Clerk profile sync warning'));
    }
  }

  return formatUserDto(updated);
}
