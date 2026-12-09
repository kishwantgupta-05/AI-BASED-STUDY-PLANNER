import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Webhook } from 'svix';

const {
  mockVerifyToken,
  mockClerkGetUser,
  mockClerkUpdateUser,
  mockClerkDeleteUser,
  mockPrisma,
  state,
} = vi.hoisted(() => {
  const stateObj = {
    dbConfigured: true,
    user: {
      id: 'user_db_1',
      clerkUserId: 'clerk_user_1',
      email: 'student@studyflow.edu',
      emailVerified: true,
      fullName: 'Aarav Sharma',
      firstName: 'Aarav',
      lastName: 'Sharma',
      imageUrl: 'https://example.com/avatar.png',
      university: 'IIT Bengaluru',
      major: 'Computer Science',
      studyStreakDays: 4,
      createdAt: new Date('2026-01-15T00:00:00Z'),
      updatedAt: new Date('2026-01-15T00:00:00Z'),
    },
  };

  const prismaMock = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { clerkUserId?: string; id?: string; email?: string } }) => {
        if (where.clerkUserId && where.clerkUserId === stateObj.user.clerkUserId) {
          return stateObj.user;
        }
        if (where.id && where.id === stateObj.user.id) {
          return stateObj.user;
        }
        if (where.email && where.email === stateObj.user.email) {
          return stateObj.user;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...stateObj.user,
        ...data,
      })),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...stateObj.user,
        ...data,
      })),
      deleteMany: vi.fn(async () => ({ count: 1 })),
    },
    reminderPreference: {
      upsert: vi.fn(async () => ({ id: 'rp_1', userId: stateObj.user.id })),
    },
    contactMessage: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'contact_1',
        ...data,
        createdAt: new Date('2026-12-09T00:00:00Z'),
      })),
    },
  };

  return {
    mockVerifyToken: vi.fn(),
    mockClerkGetUser: vi.fn(),
    mockClerkUpdateUser: vi.fn(),
    mockClerkDeleteUser: vi.fn(async () => ({ deleted: true })),
    mockPrisma: prismaMock,
    state: stateObj,
  };
});

vi.mock('@clerk/backend', () => ({
  verifyToken: mockVerifyToken,
  createClerkClient: vi.fn(() => ({
    users: {
      getUser: mockClerkGetUser,
      updateUser: mockClerkUpdateUser,
      deleteUser: mockClerkDeleteUser,
    },
  })),
}));

vi.mock('../db/prisma.ts', () => ({
  isDatabaseConfigured: () => state.dbConfigured,
  getPrisma: () => mockPrisma,
}));

vi.mock('../config/database.ts', () => ({
  isDatabaseConfigured: () => state.dbConfigured,
  getPrisma: () => mockPrisma,
  checkDatabaseReady: async () =>
    state.dbConfigured ? { ready: true } : { ready: false, error: 'DATABASE_URL is not configured.' },
  disconnectDatabase: async () => {},
}));

import { createApp } from '../app.ts';

describe('Auth, Health, Contact & Clerk Webhook APIs', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    state.dbConfigured = true;
    process.env.NODE_ENV = 'test';
    process.env.CLERK_SECRET_KEY = 'sk_test_mock_secret_key';
    process.env.CLERK_WEBHOOK_SECRET = 'whsec_dGVzdF9zZWNyZXRfa2V5XzEyMzQ1Njc4OTA=';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/studyflow';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('returns service configuration flags on GET /api/health and DB status on GET /api/ready', async () => {
    const app = createApp();

    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.ok).toBe(true);
    expect(healthRes.body.clerkSecretConfigured).toBe(true);
    expect(healthRes.body.databaseConfigured).toBe(true);

    const readyRes = await request(app).get('/api/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.success).toBe(true);
    expect(readyRes.body.data.ready).toBe(true);

    state.dbConfigured = false;
    const notReadyRes = await request(app).get('/api/ready');
    expect(notReadyRes.status).toBe(503);
    expect(notReadyRes.body.success).toBe(false);
    expect(notReadyRes.body.code).toBe('DATABASE_NOT_READY');
  });

  it('validates and persists contact messages on POST /api/contact', async () => {
    const app = createApp();

    const badRes = await request(app).post('/api/contact').send({
      fullName: 'A',
      email: 'not-an-email',
      subject: 'Hi',
      message: 'short',
    });
    expect(badRes.status).toBe(400);
    expect(badRes.body.success).toBe(false);
    expect(badRes.body.code).toBe('VALIDATION_ERROR');

    const okRes = await request(app).post('/api/contact').send({
      fullName: 'Aarav Sharma',
      email: 'aarav@university.edu',
      subject: 'Question about weekly AI planner',
      message: 'How does the planner prioritize two exams on the same week?',
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.id).toBe('contact_1');
    expect(mockPrisma.contactMessage.create).toHaveBeenCalledTimes(1);
  });

  it('rejects missing or invalid Clerk JWT tokens and authenticates valid tokens', async () => {
    const app = createApp();

    const missingRes = await request(app).get('/api/v1/auth/me');
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.code).toBe('MISSING_TOKEN');

    mockVerifyToken.mockRejectedValueOnce(new Error('Token expired'));
    const invalidRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer expired.jwt.token');
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.code).toBe('INVALID_OR_EXPIRED_TOKEN');

    mockVerifyToken.mockResolvedValueOnce({
      sub: 'clerk_user_1',
      sid: 'sess_123',
    });
    const validRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer valid.jwt.token');
    expect(validRes.status).toBe(200);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.data.clerkUserId).toBe('clerk_user_1');
    expect(validRes.body.data.user.email).toBe('student@studyflow.edu');
  });

  it('supports bootstrap sync and account deletion for authenticated Clerk users', async () => {
    const app = createApp();

    mockVerifyToken.mockResolvedValue({ sub: 'clerk_user_1', sid: 'sess_123' });
    mockClerkGetUser.mockResolvedValue({
      id: 'clerk_user_1',
      primaryEmailAddressId: 'em_1',
      emailAddresses: [
        { id: 'em_1', emailAddress: 'student@studyflow.edu', verification: { status: 'verified' } },
      ],
      firstName: 'Aarav',
      lastName: 'Sharma',
      imageUrl: 'https://example.com/avatar.png',
    });

    const syncRes = await request(app)
      .post('/api/v1/auth/sync')
      .set('Authorization', 'Bearer valid.jwt.token');
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.success).toBe(true);
    expect(syncRes.body.data.user.clerkUserId).toBe('clerk_user_1');

    const delRes = await request(app)
      .delete('/api/v1/auth/account')
      .set('Authorization', 'Bearer valid.jwt.token');
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);
    expect(delRes.body.data.deleted).toBe(true);
    expect(mockPrisma.user.deleteMany).toHaveBeenCalledWith({
      where: { clerkUserId: 'clerk_user_1' },
    });
  });

  it('verifies Svix signatures on POST /api/webhooks/clerk and processes user lifecycle events', async () => {
    const app = createApp();

    const missingHeadersRes = await request(app)
      .post('/api/webhooks/clerk')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ type: 'user.created', data: { id: 'clerk_user_1' } }));
    expect(missingHeadersRes.status).toBe(400);

    const invalidSigRes = await request(app)
      .post('/api/webhooks/clerk')
      .set('Content-Type', 'application/json')
      .set('svix-id', 'msg_bad')
      .set('svix-timestamp', String(Math.floor(Date.now() / 1000)))
      .set('svix-signature', 'v1,invalidsignature')
      .send(JSON.stringify({ type: 'user.created', data: { id: 'clerk_user_1' } }));
    expect(invalidSigRes.status).toBe(400);

    const payload = JSON.stringify({
      type: 'user.created',
      data: {
        id: 'clerk_user_1',
        primary_email_address_id: 'em_1',
        email_addresses: [
          {
            id: 'em_1',
            email_address: 'student@studyflow.edu',
            verification: { status: 'verified' },
          },
        ],
        first_name: 'Aarav',
        last_name: 'Sharma',
        image_url: 'https://example.com/a.png',
      },
    });
    const svixId = 'msg_test_1';
    const svixTimestamp = String(Math.floor(Date.now() / 1000));
    const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET!);
    const signature = wh.sign(svixId, new Date(Number(svixTimestamp) * 1000), payload);

    const validHookRes = await request(app)
      .post('/api/webhooks/clerk')
      .set('Content-Type', 'application/json')
      .set('svix-id', svixId)
      .set('svix-timestamp', svixTimestamp)
      .set('svix-signature', signature)
      .send(payload);

    expect(validHookRes.status).toBe(200);
    expect(validHookRes.body.received).toBe(true);
    expect(validHookRes.body.type).toBe('user.created');
  });

  it('serves OpenAPI specification at GET /api/docs.json', async () => {
    const app = createApp();
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/v1/subjects']).toBeDefined();
    expect(res.body.paths['/v1/planner/generate']).toBeDefined();
  });

  it('creates and syncs a Google OAuth user on first login without duplicates on repeat sync', async () => {
    const app = createApp();
    const createdGoogleRecord = {
      id: 'user_google_1',
      clerkUserId: 'user_google_clerk_1',
      email: 'priya.google@gmail.com',
      emailVerified: true,
      fullName: 'Priya Nair',
      firstName: 'Priya',
      lastName: 'Nair',
      imageUrl: 'https://lh3.googleusercontent.com/a/priya',
      university: '',
      major: '',
      studyStreakDays: 0,
      createdAt: new Date('2026-12-09T00:00:00Z'),
      updatedAt: new Date('2026-12-09T00:00:00Z'),
    };

    let persistedGoogleUser: typeof createdGoogleRecord | null = null;
    mockPrisma.user.findUnique.mockImplementation(
      async ({ where }: { where: { clerkUserId?: string; id?: string; email?: string } }) => {
        if (where.clerkUserId === state.user.clerkUserId || where.email === state.user.email) {
          return state.user;
        }
        if (
          persistedGoogleUser &&
          (where.clerkUserId === persistedGoogleUser.clerkUserId ||
            where.email === persistedGoogleUser.email)
        ) {
          return persistedGoogleUser;
        }
        return null;
      },
    );
    (mockPrisma.user as unknown as { upsert: ReturnType<typeof vi.fn> }).upsert = vi.fn(
      async ({ create }: { create: Record<string, unknown> }) => {
        persistedGoogleUser = { ...createdGoogleRecord, ...create };
        return persistedGoogleUser;
      },
    );

    mockVerifyToken.mockResolvedValue({ sub: 'user_google_clerk_1', sid: 'sess_google_1' });
    mockClerkGetUser.mockResolvedValue({
      id: 'user_google_clerk_1',
      primaryEmailAddressId: 'em_g1',
      emailAddresses: [
        { id: 'em_g1', emailAddress: 'Priya.Google@gmail.com', verification: { status: 'verified' } },
      ],
      firstName: 'Priya',
      lastName: 'Nair',
      imageUrl: 'https://lh3.googleusercontent.com/a/priya',
    });

    const firstMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer google.jwt.token');
    expect(firstMe.status).toBe(200);
    expect(firstMe.body.data.user.email).toBe('priya.google@gmail.com');
    expect(firstMe.body.data.user.fullName).toBe('Priya Nair');
    expect(firstMe.body.data.user.avatarUrl).toBe('https://lh3.googleusercontent.com/a/priya');

    // Repeat login / sync must update existing record cleanly and preserve user-edited profile name
    persistedGoogleUser!.fullName = 'Priya R. Nair';
    const repeatSync = await request(app)
      .post('/api/v1/auth/sync')
      .set('Authorization', 'Bearer google.jwt.token');
    expect(repeatSync.status).toBe(200);
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clerkUserId: 'user_google_clerk_1' },
        data: expect.objectContaining({ fullName: 'Priya R. Nair' }),
      }),
    );
  });

  it('rejects conflicting Clerk identity claiming an email already owned by another Clerk user', async () => {
    const app = createApp();
    mockPrisma.user.findUnique.mockImplementation(
      async ({ where }: { where: { clerkUserId?: string; email?: string } }) => {
        if (where.email === state.user.email) {
          return state.user;
        }
        return null;
      },
    );

    mockVerifyToken.mockResolvedValueOnce({ sub: 'clerk_other_google_user', sid: 'sess_conflict' });
    mockClerkGetUser.mockResolvedValueOnce({
      id: 'clerk_other_google_user',
      primaryEmailAddressId: 'em_conflict',
      emailAddresses: [
        { id: 'em_conflict', emailAddress: state.user.email, verification: { status: 'verified' } },
      ],
      firstName: 'Other',
      lastName: 'User',
      imageUrl: null,
    });

    const conflictRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer conflicting.google.jwt');
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.code).toBe('EMAIL_IDENTITY_CONFLICT');
  });

  it('returns 409 EMAIL_IDENTITY_CONFLICT cleanly from Clerk webhook when email belongs to another Clerk user', async () => {
    const app = createApp();
    mockPrisma.user.findUnique.mockImplementation(
      async ({ where }: { where: { clerkUserId?: string; email?: string } }) => {
        if (where.email === state.user.email) {
          return state.user;
        }
        return null;
      },
    );

    const payload = JSON.stringify({
      type: 'user.created',
      data: {
        id: 'clerk_conflicting_webhook_user',
        primary_email_address_id: 'em_w1',
        email_addresses: [
          {
            id: 'em_w1',
            email_address: state.user.email,
            verification: { status: 'verified' },
          },
        ],
        first_name: 'Dup',
        last_name: 'User',
      },
    });
    const svixId = 'msg_conflict_1';
    const svixTimestamp = String(Math.floor(Date.now() / 1000));
    const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET!);
    const signature = wh.sign(svixId, new Date(Number(svixTimestamp) * 1000), payload);

    const webhookRes = await request(app)
      .post('/api/webhooks/clerk')
      .set('Content-Type', 'application/json')
      .set('svix-id', svixId)
      .set('svix-timestamp', svixTimestamp)
      .set('svix-signature', signature)
      .send(payload);

    expect(webhookRes.status).toBe(409);
    expect(webhookRes.body.code).toBe('EMAIL_IDENTITY_CONFLICT');
  });
});
