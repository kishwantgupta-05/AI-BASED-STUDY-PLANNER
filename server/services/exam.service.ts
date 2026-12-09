import type { Exam, Prisma } from '@prisma/client';
import { getPrisma } from '../config/database.ts';
import { assertResourceOwner } from '../middleware/authorize.ts';
import { AppError } from '../utils/apiResponse.ts';
import { computeDaysUntil } from '../utils/date.ts';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.ts';
import { getTodayIsoInTimezone } from '../utils/timezone.ts';

export interface ExamListFilters {
  search?: string;
  subjectId?: string;
  filter?: 'all' | 'upcoming' | 'past';
  priority?: string;
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
  timezone?: string;
}

export function formatExamDto(e: Exam, todayIso: string) {
  const daysRemaining = computeDaysUntil(e.examDate, todayIso);
  return {
    id: e.id,
    subjectId: e.subjectId,
    subjectName: e.subjectName,
    title: e.title,
    examDate: e.examDate,
    syllabusTopics: e.syllabusTopics,
    description: e.syllabusTopics,
    priority: e.priority,
    status: daysRemaining < 0 && e.status === 'UPCOMING' ? 'COMPLETED' : e.status,
    daysRemaining,
    isPast: daysRemaining < 0,
    createdAt: e.createdAt.toISOString().slice(0, 10),
  };
}

export async function listExams(userId: string, filters: ExamListFilters = {}) {
  const prisma = getPrisma();
  const todayIso = getTodayIsoInTimezone(filters.timezone);
  const { page, limit, skip } = parsePagination(filters.page, filters.limit, 50, 100);

  const where: Prisma.ExamWhereInput = { userId };
  if (filters.subjectId) {
    where.subjectId = filters.subjectId;
  }
  if (filters.priority && filters.priority !== 'ALL') {
    where.priority = filters.priority.toUpperCase();
  }
  if (filters.filter === 'upcoming') {
    where.examDate = { gte: todayIso };
  } else if (filters.filter === 'past') {
    where.examDate = { lt: todayIso };
  }
  if (filters.search?.trim()) {
    where.OR = [
      { title: { contains: filters.search.trim(), mode: 'insensitive' } },
      { subjectName: { contains: filters.search.trim(), mode: 'insensitive' } },
      { syllabusTopics: { contains: filters.search.trim(), mode: 'insensitive' } },
    ];
  }

  const sortOrder = filters.sortOrder || 'asc';

  const [rows, total] = await Promise.all([
    prisma.exam.findMany({
      where,
      orderBy: { examDate: sortOrder },
      skip,
      take: limit,
    }),
    prisma.exam.count({ where }),
  ]);

  return {
    items: rows.map((e) => formatExamDto(e, todayIso)),
    meta: buildPaginationMeta(total, page, limit),
  };
}

export async function listUpcomingExams(userId: string, timezone?: string) {
  const res = await listExams(userId, { filter: 'upcoming', sortOrder: 'asc', timezone });
  return res.items;
}

export async function getExamById(userId: string, examId: string, timezone?: string) {
  const prisma = getPrisma();
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) {
    throw new AppError('Exam not found.', 404, 'EXAM_NOT_FOUND');
  }
  assertResourceOwner(exam.userId, userId, 'exam');
  return formatExamDto(exam, getTodayIsoInTimezone(timezone));
}

export async function createExam(
  userId: string,
  input: {
    subjectId: string;
    title: string;
    examDate: string;
    syllabusTopics?: string;
    description?: string;
    priority?: string;
    status?: string;
  },
  timezone?: string,
) {
  const prisma = getPrisma();
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject || subject.userId !== userId) {
    throw new AppError('Forbidden: Invalid subject reference.', 403, 'INVALID_SUBJECT_OWNER');
  }

  const created = await prisma.exam.create({
    data: {
      userId,
      subjectId: subject.id,
      subjectName: subject.name,
      title: input.title.trim(),
      examDate: input.examDate,
      syllabusTopics: (input.syllabusTopics ?? input.description ?? '').trim(),
      priority: (input.priority || 'MEDIUM').toUpperCase(),
      status: (input.status || 'UPCOMING').toUpperCase(),
    },
  });

  return formatExamDto(created, getTodayIsoInTimezone(timezone));
}

export async function updateExam(
  userId: string,
  examId: string,
  input: {
    subjectId?: string;
    title?: string;
    examDate?: string;
    syllabusTopics?: string;
    description?: string;
    priority?: string;
    status?: string;
  },
  timezone?: string,
) {
  const prisma = getPrisma();
  const existing = await prisma.exam.findUnique({ where: { id: examId } });
  if (!existing) {
    throw new AppError('Exam not found.', 404, 'EXAM_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'exam');

  let subjectId = existing.subjectId;
  let subjectName = existing.subjectName;
  if (input.subjectId && input.subjectId !== existing.subjectId) {
    const targetSubject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
    if (!targetSubject || targetSubject.userId !== userId) {
      throw new AppError('Forbidden: Invalid subject reference.', 403, 'INVALID_SUBJECT_OWNER');
    }
    subjectId = targetSubject.id;
    subjectName = targetSubject.name;
  }

  const nextTopics =
    input.syllabusTopics !== undefined
      ? input.syllabusTopics.trim()
      : input.description !== undefined
        ? input.description.trim()
        : existing.syllabusTopics;

  const updated = await prisma.exam.update({
    where: { id: existing.id },
    data: {
      subjectId,
      subjectName,
      title: input.title?.trim() || existing.title,
      examDate: input.examDate ?? existing.examDate,
      syllabusTopics: nextTopics,
      priority: input.priority ? input.priority.toUpperCase() : existing.priority,
      status: input.status ? input.status.toUpperCase() : existing.status,
    },
  });

  return formatExamDto(updated, getTodayIsoInTimezone(timezone));
}

export async function deleteExam(userId: string, examId: string) {
  const prisma = getPrisma();
  const existing = await prisma.exam.findUnique({ where: { id: examId } });
  if (!existing) {
    throw new AppError('Exam not found.', 404, 'EXAM_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'exam');
  await prisma.exam.delete({ where: { id: existing.id } });
}
