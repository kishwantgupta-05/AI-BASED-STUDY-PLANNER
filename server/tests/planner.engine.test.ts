import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { generateDeterministicSchedule } from '../utils/schedulingEngine.ts';

const { mockGenerateContent, mockVerifyToken, state, mockPrisma } = vi.hoisted(() => {
  const planStore = {
    plans: [] as Array<Record<string, unknown>>,
    aiUsage: [] as Array<Record<string, unknown>>,
    sessions: [] as Array<Record<string, unknown>>,
    notifications: [] as Array<Record<string, unknown>>,
    user: {
      id: 'user_1',
      clerkUserId: 'clerk_user_1',
      email: 'student@studyflow.edu',
      emailVerified: true,
      fullName: 'Aarav Sharma',
      firstName: 'Aarav',
      lastName: 'Sharma',
      imageUrl: '',
      university: 'NIT',
      major: 'CS',
      studyStreakDays: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    subjects: [
      {
        id: 'sub_1',
        userId: 'user_1',
        name: 'Linear Algebra',
        description: '',
        difficulty: 'Difficult',
        progress: 25,
        targetHoursPerWeek: 6,
        color: '#C69235',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'sub_2',
        userId: 'user_1',
        name: 'Technical Writing',
        description: '',
        difficulty: 'Easy',
        progress: 80,
        targetHoursPerWeek: 2,
        color: '#2E6BD6',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    exams: [
      {
        id: 'exam_1',
        userId: 'user_1',
        subjectId: 'sub_1',
        subjectName: 'Linear Algebra',
        title: 'Final Exam',
        examDate: '2026-12-18',
        priority: 'HIGH',
        syllabusTopics: 'Eigenvalues, SVD',
        status: 'UPCOMING',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    availability: [
      {
        id: 'av_1',
        userId: 'user_1',
        day: 'Monday',
        startTime: '09:00',
        endTime: '13:00',
        timezone: 'UTC',
        isAvailable: true,
      },
      {
        id: 'av_2',
        userId: 'user_1',
        day: 'Wednesday',
        startTime: '14:00',
        endTime: '18:00',
        timezone: 'UTC',
        isAvailable: true,
      },
      {
        id: 'av_3',
        userId: 'user_1',
        day: 'Friday',
        startTime: '09:00',
        endTime: '12:00',
        timezone: 'UTC',
        isAvailable: true,
      },
    ],
  };

  const prismaObj: Record<string, unknown> = {
    user: {
      findUnique: vi.fn(async () => planStore.user),
    },
    subject: {
      findMany: vi.fn(async () => planStore.subjects),
    },
    exam: {
      findMany: vi.fn(async () => planStore.exams),
    },
    availabilitySlot: {
      findMany: vi.fn(async () => planStore.availability),
    },
    studySession: {
      findMany: vi.fn(async () => planStore.sessions),
      createMany: vi.fn(async ({ data }: { data: Array<Record<string, unknown>> }) => {
        for (const row of data) {
          planStore.sessions.push({ id: `ses_${planStore.sessions.length + 1}`, ...row });
        }
        return { count: data.length };
      }),
    },
    userSettings: {
      findUnique: vi.fn(async () => ({
        timezone: 'UTC',
        dailyGoalHours: 4,
        preferredSessionMins: 90,
      })),
    },
    aIUsage: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: `ai_${planStore.aiUsage.length + 1}`, ...data, createdAt: new Date() };
        planStore.aiUsage.push(rec);
        return rec;
      }),
      findMany: vi.fn(async () => planStore.aiUsage),
      aggregate: vi.fn(async () => ({
        _count: { id: planStore.aiUsage.length },
        _sum: {
          tokensUsed: planStore.aiUsage.reduce((s, r) => s + Number(r.tokensUsed || 0), 0),
        },
      })),
    },
    notification: {
      findUnique: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const rec = { id: `notif_${planStore.notifications.length + 1}`, ...data, createdAt: new Date() };
        planStore.notifications.push(rec);
        return rec;
      }),
    },
    studyPlanItem: {
      deleteMany: vi.fn(async () => ({ count: 1 })),
    },
    studyPlan: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `plan_${planStore.plans.length + 1}`,
          userId: data.userId,
          title: data.title,
          weekLabel: data.weekLabel,
          startDate: data.startDate,
          endDate: data.endDate,
          status: data.status,
          generationType: data.generationType,
          isFallback: data.isFallback,
          methodologyNote: data.methodologyNote,
          totalPlannedHours: data.totalPlannedHours,
          warnings: data.warnings,
          currentVersion: data.currentVersion,
          generatedAt: new Date(),
          items: ((data.items as { create: Array<Record<string, unknown>> }).create || []).map(
            (item, idx) => ({ id: `pitem_${idx + 1}`, ...item }),
          ),
          versions: [
            {
              id: 'ver_1',
              version: 1,
              ...(data.versions as { create: Record<string, unknown> }).create,
              createdAt: new Date(),
            },
          ],
        };
        planStore.plans.push(created);
        return created;
      }),
      findFirst: vi.fn(async () => planStore.plans[planStore.plans.length - 1] ?? null),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        planStore.plans.find((p) => p.id === where.id) ?? null,
      ),
      updateMany: vi.fn(async () => ({ count: 0 })),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = planStore.plans.find((p) => p.id === where.id)!;
        if (data.status) target.status = data.status;
        if (data.weekLabel) target.weekLabel = data.weekLabel;
        if (data.methodologyNote) target.methodologyNote = data.methodologyNote;
        if (typeof data.totalPlannedHours === 'number') target.totalPlannedHours = data.totalPlannedHours;
        if (typeof data.currentVersion === 'number') target.currentVersion = data.currentVersion;
        if ((data.items as { create?: Array<Record<string, unknown>> })?.create) {
          target.items = (data.items as { create: Array<Record<string, unknown>> }).create.map(
            (item, idx) => ({ id: `pitem_upd_${idx + 1}`, ...item }),
          );
        }
        if ((data.versions as { create?: Record<string, unknown> })?.create) {
          (target.versions as Array<Record<string, unknown>>).push({
            id: `ver_${(target.versions as unknown[]).length + 1}`,
            ...(data.versions as { create: Record<string, unknown> }).create,
            createdAt: new Date(),
          });
        }
        return target;
      }),
    },
  };

  prismaObj.$transaction = vi.fn(async (fn: (tx: typeof prismaObj) => Promise<unknown>) => fn(prismaObj));

  return {
    mockGenerateContent: vi.fn(),
    mockVerifyToken: vi.fn(async () => ({ sub: 'clerk_user_1', sid: 'sess_1' })),
    state: planStore,
    mockPrisma: prismaObj,
  };
});

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();
  return {
    ...actual,
    GoogleGenAI: class {
      models = {
        generateContent: mockGenerateContent,
      };
    },
  };
});

vi.mock('@clerk/backend', () => ({
  verifyToken: mockVerifyToken,
  createClerkClient: vi.fn(() => ({ users: {} })),
}));

vi.mock('../db/prisma.ts', () => ({
  isDatabaseConfigured: () => true,
  getPrisma: () => mockPrisma,
}));

vi.mock('../config/database.ts', () => ({
  isDatabaseConfigured: () => true,
  getPrisma: () => mockPrisma,
  checkDatabaseReady: async () => ({ ready: true }),
  disconnectDatabase: async () => {},
}));

import { createApp } from '../app.ts';
import { generateAIValidatedSchedule } from '../services/ai.service.ts';

describe('Deterministic Scheduling Engine, Gemini AI Integration & Planner APIs', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'test';
    process.env.CLERK_SECRET_KEY = 'sk_test_mock_secret_key';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/studyflow';
    process.env.GEMINI_API_KEY = 'AIzaSyMockGeminiKeyForTesting';
    state.plans = [];
    state.aiUsage = [];
    state.sessions = [];
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('respects availability bounds, locked sessions, breaks, daily caps, and priority scoring', () => {
    const result = generateDeterministicSchedule(
      state.subjects,
      state.exams,
      state.availability,
      [
        {
          id: 'locked_1',
          date: '2026-12-14', // Monday
          startTime: '09:00',
          endTime: '10:30',
          status: 'Pending',
        },
      ],
      {
        timezone: 'UTC',
        startDate: '2026-12-14',
        now: new Date('2026-12-13T10:00:00Z'),
        maxDailyHours: 3,
        preferredSessionMinutes: 90,
        breakMinutes: 15,
      },
    );

    // Linear Algebra (Difficult + High priority exam + 25% progress) must rank first
    expect(result.items[0].subjectId).toBe('sub_1');
    expect(result.items[0].priority).toBe('High');

    // Monday blocks must respect the locked 09:00-10:30 session + 15m break (>= 10:45)
    const mondayBlocks = result.dailySchedule.Monday;
    for (const block of mondayBlocks) {
      expect(block.startTime >= '10:45').toBe(true);
      expect(block.endTime <= '13:00').toBe(true);
    }

    // No block scheduled on Tuesday or Thursday (no availability slots)
    expect(result.dailySchedule.Tuesday).toHaveLength(0);
    expect(result.dailySchedule.Thursday).toHaveLength(0);
  });

  it('warns cleanly when target hours exceed remaining weekly availability', () => {
    const result = generateDeterministicSchedule(
      [{ id: 's1', name: 'Physics', difficulty: 'Difficult', progress: 10, targetHoursPerWeek: 20 }],
      [],
      [{ day: 'Friday', startTime: '10:00', endTime: '12:00', isAvailable: true }],
      [],
      {
        startDate: '2026-12-14',
        now: new Date('2026-12-13T08:00:00Z'),
        maxDailyHours: 2,
      },
    );

    expect(result.totalPlannedHours).toBeLessThanOrEqual(2);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.includes('exceeds your remaining'))).toBe(true);
  });

  it('generates validated AI study plan when Gemini succeeds and falls back deterministically when Gemini fails', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        weekLabel: 'Finals Prep Week',
        methodologyNote: 'Focused on Linear Algebra exam readiness.',
        items: [
          {
            subjectId: 'sub_1',
            subjectName: 'Linear Algebra',
            priority: 'High',
            recommendedHours: 6,
            scheduledDays: ['Monday', 'Wednesday'],
            focusTopic: 'Eigenvalues & SVD Past Papers',
            reason: 'Exam on Dec 18 and 25% progress.',
            isRevision: true,
          },
          {
            subjectId: 'sub_2',
            subjectName: 'Technical Writing',
            priority: 'Normal',
            recommendedHours: 2,
            scheduledDays: ['Friday'],
            focusTopic: 'Executive Summary Polish',
            reason: 'Maintain light progress.',
            isRevision: false,
          },
        ],
      }),
      usageMetadata: {
        promptTokenCount: 240,
        candidatesTokenCount: 160,
        totalTokenCount: 400,
      },
    });

    const aiSuccess = await generateAIValidatedSchedule({
      userId: 'user_1',
      subjects: state.subjects,
      exams: state.exams,
      availability: state.availability,
      existingSessions: [],
      config: { startDate: '2026-12-14', now: new Date('2026-12-13T08:00:00Z') },
      trackUsage: true,
    });

    expect(aiSuccess.isFallback).toBe(false);
    expect(aiSuccess.generationType).toBe('AI');
    expect(aiSuccess.tokensUsed).toBe(400);
    expect(aiSuccess.schedule.weekLabel).toBe('Finals Prep Week');

    // Now simulate Gemini failure -> automatic deterministic fallback
    mockGenerateContent.mockRejectedValueOnce(new Error('503 Upstream timeout'));

    const fallbackRes = await generateAIValidatedSchedule({
      userId: 'user_1',
      subjects: state.subjects,
      exams: state.exams,
      availability: state.availability,
      existingSessions: [],
      config: { startDate: '2026-12-14', now: new Date('2026-12-13T08:00:00Z') },
      trackUsage: true,
    });

    expect(fallbackRes.isFallback).toBe(true);
    expect(fallbackRes.generationType).toBe('DETERMINISTIC');
    expect(fallbackRes.schedule.items.length).toBe(2);
  });

  it('supports end-to-end planner generate, edit, publish, rollback, and AI usage endpoints', async () => {
    const app = createApp();
    delete process.env.GEMINI_API_KEY; // Deterministic path via API

    const genRes = await request(app)
      .post('/api/v1/planner/generate')
      .set('Authorization', 'Bearer token')
      .send({ maxDailyHours: 4, breakMinutes: 15 });
    expect(genRes.status).toBe(201);
    expect(genRes.body.success).toBe(true);
    expect(genRes.body.data.id).toBe('plan_1');
    expect(genRes.body.data.isFallback).toBe(true);

    const editRes = await request(app)
      .put('/api/v1/planner/plan_1')
      .set('Authorization', 'Bearer token')
      .send({
        weekLabel: 'Edited Plan Week',
        items: [
          {
            subjectId: 'sub_1',
            subjectName: 'Linear Algebra',
            priority: 'High',
            recommendedHours: 5,
            scheduledDays: ['Monday', 'Wednesday'],
            focusTopic: 'SVD Drills',
            reason: 'Updated focus',
          },
        ],
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.currentVersion).toBe(2);
    expect(editRes.body.data.weekLabel).toBe('Edited Plan Week');

    const publishRes = await request(app)
      .post('/api/v1/planner/plan_1/publish')
      .set('Authorization', 'Bearer token');
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.plan.status).toBe('PUBLISHED');
    expect(publishRes.body.data.createdSessionsCount).toBeGreaterThan(0);

    const rollbackRes = await request(app)
      .post('/api/v1/planner/plan_1/rollback')
      .set('Authorization', 'Bearer token')
      .send({ version: 1 });
    expect(rollbackRes.status).toBe(200);
    expect(rollbackRes.body.data.currentVersion).toBe(3);

    const usageRes = await request(app)
      .get('/api/v1/ai/usage')
      .set('Authorization', 'Bearer token');
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.totalRequests).toBeGreaterThanOrEqual(1);
  });
});
