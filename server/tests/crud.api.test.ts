import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

const { mockVerifyToken, state, mockPrisma } = vi.hoisted(() => {
  const store = {
    user1: {
      id: 'user_1',
      clerkUserId: 'clerk_user_1',
      email: 'user1@studyflow.edu',
      emailVerified: true,
      fullName: 'User One',
      firstName: 'User',
      lastName: 'One',
      imageUrl: '',
      university: 'MIT',
      major: 'CS',
      studyStreakDays: 0,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
    subjects: [
      {
        id: 'sub_1',
        userId: 'user_1',
        name: 'Algorithms',
        description: 'Graphs & DP',
        difficulty: 'Difficult',
        progress: 20,
        targetHoursPerWeek: 6,
        color: '#C69235',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        id: 'sub_other',
        userId: 'user_2',
        name: 'Secret Course',
        description: '',
        difficulty: 'Easy',
        progress: 50,
        targetHoursPerWeek: 2,
        color: '#2E6BD6',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    exams: [
      {
        id: 'exam_1',
        userId: 'user_1',
        subjectId: 'sub_1',
        subjectName: 'Algorithms',
        title: 'Final Exam',
        examDate: '2026-12-12',
        syllabusTopics: 'Shortest Paths, DP',
        priority: 'HIGH',
        status: 'UPCOMING',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    availability: [
      {
        id: 'slot_1',
        userId: 'user_1',
        day: 'Monday',
        startTime: '09:00',
        endTime: '12:00',
        timezone: 'UTC',
        isAvailable: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    sessions: [
      {
        id: 'ses_1',
        userId: 'user_1',
        subjectId: 'sub_1',
        studyPlanId: null as string | null,
        subjectName: 'Algorithms',
        topic: 'Dijkstra Practice',
        date: new Date().toISOString().slice(0, 10),
        startTime: '09:00',
        endTime: '10:30',
        durationMinutes: 90,
        status: 'Pending',
        completedAt: null as Date | null,
        notes: null as string | null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    notifications: [] as Array<Record<string, unknown>>,
    studyPlans: [
      { id: 'plan_user2', userId: 'user_2', status: 'DRAFT' },
      { id: 'plan_user1', userId: 'user_1', status: 'DRAFT' },
    ],
    settings: {
      id: 'set_1',
      userId: 'user_1',
      theme: 'system',
      timezone: 'UTC',
      dailyGoalHours: 4,
      preferredSessionMins: 90,
      examReminderDays: 3,
      aiRebalancing: true,
      emailDigest: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    reminderPreference: {
      id: 'rp_1',
      userId: 'user_1',
      examRemindersEnabled: true,
      examReminderDaysBefore: [7, 3, 1, 0],
      studyRemindersEnabled: true,
      studyReminderMinutesBefore: 30,
      quietHoursStart: null as string | null,
      quietHoursEnd: null as string | null,
      emailEnabled: false,
      inAppEnabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };

  const prismaObj: Record<string, unknown> = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { clerkUserId?: string; id?: string } }) => {
        if (where.clerkUserId === 'clerk_user_1' || where.id === 'user_1') return store.user1;
        return null;
      }),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(store.user1, data);
        return store.user1;
      }),
    },
    subject: {
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) =>
        store.subjects.filter((s) => s.userId === where.userId),
      ),
      count: vi.fn(async ({ where }: { where: { userId: string } }) =>
        store.subjects.filter((s) => s.userId === where.userId).length,
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.subjects.find((s) => s.id === where.id) ?? null,
      ),
      findFirst: vi.fn(async ({ where }: { where: { userId: string; name?: { equals: string } } }) =>
        store.subjects.find(
          (s) =>
            s.userId === where.userId &&
            (!where.name || s.name.toLowerCase() === where.name.equals.toLowerCase()),
        ) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `sub_${store.subjects.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        store.subjects.push(created as never);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = store.subjects.find((s) => s.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const idx = store.subjects.findIndex((s) => s.id === where.id);
        if (idx >= 0) store.subjects.splice(idx, 1);
      }),
    },
    exam: {
      findMany: vi.fn(async ({ where }: { where?: { userId?: string; status?: string } }) =>
        store.exams
          .filter((e) => (!where?.userId || e.userId === where.userId) && (!where?.status || e.status === where.status))
          .map((e) => ({
            ...e,
            user: { settings: store.settings, reminderPreference: store.reminderPreference },
          })),
      ),
      count: vi.fn(async ({ where }: { where: { userId: string } }) =>
        store.exams.filter((e) => e.userId === where.userId).length,
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.exams.find((e) => e.id === where.id) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `exam_${store.exams.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        store.exams.push(created as never);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = store.exams.find((e) => e.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      }),
      updateMany: vi.fn(async () => ({ count: 0 })),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const idx = store.exams.findIndex((e) => e.id === where.id);
        if (idx >= 0) store.exams.splice(idx, 1);
      }),
    },
    availabilitySlot: {
      findMany: vi.fn(async ({ where }: { where: { userId: string; day?: string } }) =>
        store.availability.filter((a) => a.userId === where.userId && (!where.day || a.day === where.day)),
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.availability.find((a) => a.id === where.id) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = { id: `slot_${store.availability.length + 1}`, ...data, createdAt: new Date(), updatedAt: new Date() };
        store.availability.push(created as never);
        return created;
      }),
      deleteMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        store.availability = store.availability.filter((a) => a.userId !== where.userId);
        return { count: 1 };
      }),
      createMany: vi.fn(async ({ data }: { data: Array<Record<string, unknown>> }) => {
        for (const item of data) {
          store.availability.push({
            id: `slot_${store.availability.length + 1}`,
            ...item,
            createdAt: new Date(),
            updatedAt: new Date(),
          } as never);
        }
        return { count: data.length };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        store.availability = store.availability.filter((a) => a.id !== where.id);
      }),
    },
    studySession: {
      findMany: vi.fn(async ({ where }: { where: { userId?: string; date?: string; status?: unknown; id?: { not?: string } } }) =>
        store.sessions
          .filter((s) => {
            if (where?.userId && s.userId !== where.userId) return false;
            if (typeof where?.date === 'string' && s.date !== where.date) return false;
            if (where?.id?.not && s.id === where.id.not) return false;
            if (typeof where?.status === 'string' && s.status !== where.status) return false;
            return true;
          })
          .map((s) => ({
            ...s,
            user: { settings: store.settings, reminderPreference: store.reminderPreference },
          })),
      ),
      count: vi.fn(async ({ where }: { where: { userId: string } }) =>
        store.sessions.filter((s) => s.userId === where.userId).length,
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.sessions.find((s) => s.id === where.id) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `ses_${store.sessions.length + 1}`,
          completedAt: null,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        store.sessions.push(created as never);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = store.sessions.find((s) => s.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      }),
      updateMany: vi.fn(async () => ({ count: 0 })),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        store.sessions = store.sessions.filter((s) => s.id !== where.id);
      }),
    },
    notification: {
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) =>
        store.notifications.filter((n) => n.userId === where.userId),
      ),
      count: vi.fn(async ({ where }: { where: { userId: string; unread?: boolean } }) =>
        store.notifications.filter((n) => n.userId === where.userId && (!where.unread || n.unread === true)).length,
      ),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; dedupeKey?: string } }) => {
        if (where.dedupeKey) {
          return store.notifications.find((n) => n.dedupeKey === where.dedupeKey) ?? null;
        }
        return store.notifications.find((n) => n.id === where.id) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `notif_${store.notifications.length + 1}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        store.notifications.push(created);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const n = store.notifications.find((item) => item.id === where.id)!;
        Object.assign(n, data);
        return n;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { userId: string }; data: Record<string, unknown> }) => {
        for (const n of store.notifications) {
          if (n.userId === where.userId) Object.assign(n, data);
        }
        return { count: store.notifications.length };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        store.notifications = store.notifications.filter((n) => n.id !== where.id);
      }),
      deleteMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        const count = store.notifications.filter((n) => n.userId === where.userId).length;
        store.notifications = store.notifications.filter((n) => n.userId !== where.userId);
        return { count };
      }),
    },
    studyPlan: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.studyPlans.find((p) => p.id === where.id) ?? null,
      ),
    },
    userSettings: {
      findUnique: vi.fn(async () => store.settings),
      upsert: vi.fn(async () => store.settings),
    },
    reminderPreference: {
      findUnique: vi.fn(async () => store.reminderPreference),
      upsert: vi.fn(async () => store.reminderPreference),
    },
  };

  prismaObj.$transaction = vi.fn(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof prismaObj) => Promise<unknown>)(prismaObj);
    }
    if (Array.isArray(arg)) {
      return Promise.all(arg);
    }
    return null;
  });

  return {
    mockVerifyToken: vi.fn(async () => ({ sub: 'clerk_user_1', sid: 'sess_1' })),
    state: store,
    mockPrisma: prismaObj,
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
import { createAiRateLimiter } from '../middleware/rateLimiter.ts';
import { runExamReminderJob } from '../jobs/examReminder.job.ts';
import { getWeekDatesForTimezone } from '../utils/timezone.ts';
import { computeDaysUntil } from '../utils/date.ts';

describe('CRUD APIs, Conflict Checks, Ownership Security & Reminder Jobs', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.CLERK_SECRET_KEY = 'sk_test_mock_secret_key';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/studyflow';
    state.notifications = [];
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('supports Subjects CRUD, duplicate check, validation, and cross-user IDOR blocking (403)', async () => {
    const app = createApp();

    const listRes = await request(app)
      .get('/api/v1/subjects')
      .set('Authorization', 'Bearer token');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const idorRes = await request(app)
      .get('/api/v1/subjects/sub_other')
      .set('Authorization', 'Bearer token');
    expect(idorRes.status).toBe(403);
    expect(idorRes.body.code).toBe('FORBIDDEN_RESOURCE');

    const dupRes = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', 'Bearer token')
      .send({ name: 'Algorithms', difficulty: 'Medium' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_SUBJECT');

    const createRes = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', 'Bearer token')
      .send({ name: 'Operating Systems', difficulty: 'Difficult', targetHoursPerWeek: 5 });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.name).toBe('Operating Systems');

    const progressRes = await request(app)
      .patch(`/api/v1/subjects/${createRes.body.data.id}/progress`)
      .set('Authorization', 'Bearer token')
      .send({ progress: 65 });
    expect(progressRes.status).toBe(200);
    expect(progressRes.body.data.progress).toBe(65);
  });

  it('validates Exams date format, ownership, and upcoming filtering', async () => {
    const app = createApp();

    const badDate = await request(app)
      .post('/api/v1/exams')
      .set('Authorization', 'Bearer token')
      .send({ subjectId: 'sub_1', title: 'Quiz 1', examDate: '12/20/2026' });
    expect(badDate.status).toBe(400);

    const badOwner = await request(app)
      .post('/api/v1/exams')
      .set('Authorization', 'Bearer token')
      .send({ subjectId: 'sub_other', title: 'Quiz 1', examDate: '2026-12-20' });
    expect(badOwner.status).toBe(403);

    const created = await request(app)
      .post('/api/v1/exams')
      .set('Authorization', 'Bearer token')
      .send({ subjectId: 'sub_1', title: 'Midterm 2', examDate: '2026-12-22', priority: 'HIGH' });
    expect(created.status).toBe(201);
    expect(created.body.data.title).toBe('Midterm 2');
  });

  it('rejects overlapping availability slots (409) and invalid timezones (400)', async () => {
    const app = createApp();

    const overlapRes = await request(app)
      .post('/api/v1/availability')
      .set('Authorization', 'Bearer token')
      .send({
        day: 'Monday',
        startTime: '10:00',
        endTime: '11:30',
        timezone: 'America/New_York',
      });
    expect(overlapRes.status).toBe(409);
    expect(overlapRes.body.code).toBe('OVERLAPPING_AVAILABILITY');

    const badTzRes = await request(app)
      .post('/api/v1/availability')
      .set('Authorization', 'Bearer token')
      .send({
        day: 'Tuesday',
        startTime: '10:00',
        endTime: '12:00',
        timezone: 'Mars/Olympus',
      });
    expect(badTzRes.status).toBe(400);

    const okRes = await request(app)
      .post('/api/v1/availability')
      .set('Authorization', 'Bearer token')
      .send({
        day: 'Tuesday',
        startTime: '14:00',
        endTime: '16:00',
        timezone: 'America/New_York',
      });
    expect(okRes.status).toBe(201);
  });

  it('detects session scheduling conflicts, completes sessions, updates streak/progress, and creates notifications', async () => {
    const app = createApp();
    const today = new Date().toISOString().slice(0, 10);

    const conflictRes = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', 'Bearer token')
      .send({
        subjectId: 'sub_1',
        title: 'Conflicting Block',
        date: today,
        startTime: '09:30',
        endTime: '11:00',
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.code).toBe('SESSION_CONFLICT');

    const completeRes = await request(app)
      .patch('/api/v1/sessions/ses_1/status')
      .set('Authorization', 'Bearer token')
      .send({ status: 'Done' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('Done');
    expect(state.user1.studyStreakDays).toBeGreaterThanOrEqual(1);
    expect(state.subjects[0].progress).toBeGreaterThan(20);
    expect(state.notifications.length).toBeGreaterThan(0);

    const unreadRes = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', 'Bearer token');
    expect(unreadRes.status).toBe(200);
    expect(unreadRes.body.data.unreadCount).toBe(1);

    const readAllRes = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', 'Bearer token');
    expect(readAllRes.status).toBe(200);
    expect(readAllRes.body.data[0].read).toBe(true);
  });

  it('deduplicates exam reminder notifications in background cron job', async () => {
    const examDate = state.exams[0].examDate; // 2026-12-12
    const now = new Date(`${examDate}T08:00:00Z`);

    const first = await runExamReminderJob(now);
    const second = await runExamReminderJob(now);

    expect(first.createdReminders).toBe(1);
    expect(second.createdReminders).toBe(0);
    expect(state.notifications).toHaveLength(1);
  });

  it('rejects disallowed CORS origins and enforces rate limits', async () => {
    const app = createApp();

    const corsRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-attacker.example.com');
    expect(corsRes.status).toBe(403);

    const limitedApp = express();
    limitedApp.use('/ai', createAiRateLimiter(1), (_req, res) => {
      res.json({ ok: true });
    });

    const first = await request(limitedApp).post('/ai');
    const second = await request(limitedApp).post('/ai');
    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
    expect(second.body.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('accepts partial weekday maps on PUT /api/v1/availability/bulk and rejects unknown day keys', async () => {
    const app = createApp();

    const partialRes = await request(app)
      .put('/api/v1/availability/bulk')
      .set('Authorization', 'Bearer token')
      .send({
        Monday: [{ startTime: '08:00', endTime: '10:00', isAvailable: true, timezone: 'Asia/Kolkata' }],
        Wednesday: [{ startTime: '15:00', endTime: '17:00', isAvailable: true, timezone: 'Asia/Kolkata' }],
      });
    expect(partialRes.status).toBe(200);
    expect(partialRes.body.data.Monday).toHaveLength(1);
    expect(partialRes.body.data.Wednesday).toHaveLength(1);
    expect(partialRes.body.data.Tuesday).toHaveLength(0);

    const invalidDayRes = await request(app)
      .put('/api/v1/availability/bulk')
      .set('Authorization', 'Bearer token')
      .send({
        slots: {
          Funday: [{ startTime: '08:00', endTime: '10:00', isAvailable: true }],
        },
      });
    expect(invalidDayRes.status).toBe(400);
    expect(invalidDayRes.body.code).toBe('VALIDATION_ERROR');
  });

  it('blocks foreign studyPlanId IDOR and updates streak/progress when creating a Done session directly', async () => {
    const app = createApp();
    const today = new Date().toISOString().slice(0, 10);

    const idorPlanRes = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', 'Bearer token')
      .send({
        subjectId: 'sub_1',
        studyPlanId: 'plan_user2',
        title: 'IDOR Attempt',
        date: today,
        startTime: '18:00',
        endTime: '19:00',
      });
    expect(idorPlanRes.status).toBe(403);
    expect(idorPlanRes.body.code).toBe('INVALID_PLAN_OWNER');

    const prevProgress = state.subjects[0].progress;
    const directDoneRes = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', 'Bearer token')
      .send({
        subjectId: 'sub_1',
        studyPlanId: 'plan_user1',
        title: 'Completed Direct Drill',
        date: today,
        startTime: '19:30',
        endTime: '21:00',
        status: 'Done',
      });
    expect(directDoneRes.status).toBe(201);
    expect(directDoneRes.body.data.status).toBe('Done');
    expect(state.subjects[0].progress).toBeGreaterThan(prevProgress);
    expect(state.user1.studyStreakDays).toBeGreaterThanOrEqual(1);
  });

  it('computes calendar week dates and exam countdowns consistently regardless of host TZ', () => {
    const week = getWeekDatesForTimezone('Asia/Kolkata', 0, new Date('2026-12-09T01:00:00Z'));
    expect(week[0].day).toBe('Monday');
    expect(week[0].dateIso).toBe('2026-12-07');
    expect(week[6].day).toBe('Sunday');
    expect(week[6].dateIso).toBe('2026-12-13');
    expect(computeDaysUntil('2026-12-12', '2026-12-09')).toBe(3);
  });
});
