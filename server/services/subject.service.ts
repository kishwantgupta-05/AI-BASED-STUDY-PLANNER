import type { Prisma, Subject } from '@prisma/client';
import { getPrisma } from '../config/database.ts';
import { assertResourceOwner } from '../middleware/authorize.ts';
import { AppError } from '../utils/apiResponse.ts';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.ts';

export interface SubjectListFilters {
  search?: string;
  difficulty?: string;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'progress' | 'difficulty' | 'targetHoursPerWeek';
  sortOrder?: 'asc' | 'desc';
}

export function formatSubjectDto(s: Subject) {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    difficulty: s.difficulty,
    progress: s.progress,
    targetHoursPerWeek: s.targetHoursPerWeek,
    colorTag: s.color,
    updatedAt: s.updatedAt.toISOString().slice(0, 10),
  };
}

export async function listSubjects(userId: string, filters: SubjectListFilters = {}) {
  const prisma = getPrisma();
  const { page, limit, skip } = parsePagination(filters.page, filters.limit, 50, 100);

  const where: Prisma.SubjectWhereInput = { userId };
  if (filters.difficulty && filters.difficulty !== 'All') {
    where.difficulty = filters.difficulty;
  }
  if (filters.search?.trim()) {
    where.OR = [
      { name: { contains: filters.search.trim(), mode: 'insensitive' } },
      { description: { contains: filters.search.trim(), mode: 'insensitive' } },
    ];
  }

  const sortBy = filters.sortBy || 'createdAt';
  const sortOrder = filters.sortOrder || 'desc';

  const [rows, total] = await Promise.all([
    prisma.subject.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip,
      take: limit,
    }),
    prisma.subject.count({ where }),
  ]);

  return {
    items: rows.map(formatSubjectDto),
    meta: buildPaginationMeta(total, page, limit),
  };
}

export async function getSubjectById(userId: string, subjectId: string) {
  const prisma = getPrisma();
  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject) {
    throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
  }
  assertResourceOwner(subject.userId, userId, 'subject');
  return formatSubjectDto(subject);
}

export async function createSubject(
  userId: string,
  input: {
    name: string;
    description?: string;
    difficulty?: string;
    progress?: number;
    targetHoursPerWeek?: number;
    targetHours?: number;
    colorTag?: string;
    color?: string;
  },
) {
  const prisma = getPrisma();
  const normalizedName = input.name.trim();

  const existingDuplicate = await prisma.subject.findFirst({
    where: {
      userId,
      name: { equals: normalizedName, mode: 'insensitive' },
    },
  });
  if (existingDuplicate) {
    throw new AppError(
      `You already have a subject named "${normalizedName}".`,
      409,
      'DUPLICATE_SUBJECT',
    );
  }

  const targetHours = input.targetHoursPerWeek ?? input.targetHours ?? 4;
  const color = input.colorTag ?? input.color ?? '#C69235';

  const created = await prisma.subject.create({
    data: {
      userId,
      name: normalizedName,
      description: input.description?.trim() || '',
      difficulty: input.difficulty || 'Medium',
      progress: Math.max(0, Math.min(100, Math.round(input.progress ?? 0))),
      targetHoursPerWeek: Math.max(1, Math.min(60, Math.round(targetHours))),
      color,
    },
  });

  return formatSubjectDto(created);
}

export async function updateSubject(
  userId: string,
  subjectId: string,
  input: {
    name?: string;
    description?: string;
    difficulty?: string;
    progress?: number;
    targetHoursPerWeek?: number;
    targetHours?: number;
    colorTag?: string;
    color?: string;
  },
) {
  const prisma = getPrisma();
  const existing = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!existing) {
    throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'subject');

  if (input.name?.trim() && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await prisma.subject.findFirst({
      where: {
        userId,
        id: { not: existing.id },
        name: { equals: input.name.trim(), mode: 'insensitive' },
      },
    });
    if (duplicate) {
      throw new AppError(
        `You already have a subject named "${input.name.trim()}".`,
        409,
        'DUPLICATE_SUBJECT',
      );
    }
  }

  const nextTarget = input.targetHoursPerWeek ?? input.targetHours;
  const nextColor = input.colorTag ?? input.color;

  const updated = await prisma.$transaction(async (tx) => {
    const sub = await tx.subject.update({
      where: { id: existing.id },
      data: {
        name: input.name?.trim() || existing.name,
        description:
          input.description !== undefined ? input.description.trim() : existing.description,
        difficulty: input.difficulty ?? existing.difficulty,
        progress:
          input.progress !== undefined
            ? Math.max(0, Math.min(100, Math.round(input.progress)))
            : existing.progress,
        targetHoursPerWeek:
          nextTarget !== undefined
            ? Math.max(1, Math.min(60, Math.round(nextTarget)))
            : existing.targetHoursPerWeek,
        color: nextColor ?? existing.color,
      },
    });

    if (input.name?.trim() && input.name.trim() !== existing.name) {
      await Promise.all([
        tx.exam.updateMany({
          where: { userId, subjectId: existing.id },
          data: { subjectName: sub.name },
        }),
        tx.studySession.updateMany({
          where: { userId, subjectId: existing.id },
          data: { subjectName: sub.name },
        }),
      ]);
    }

    return sub;
  });

  return formatSubjectDto(updated);
}

export async function updateSubjectProgress(
  userId: string,
  subjectId: string,
  progress: number,
) {
  return updateSubject(userId, subjectId, { progress });
}

export async function deleteSubject(userId: string, subjectId: string) {
  const prisma = getPrisma();
  const existing = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!existing) {
    throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'subject');
  await prisma.subject.delete({ where: { id: existing.id } });
}
