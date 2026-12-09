import test from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, Response } from 'express';
import { isClerkServerConfigured, requireClerkAuth } from './auth.ts';

function createMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown> | null,
  };
}

test('isClerkServerConfigured validates real sk_test_ / sk_live_ key format', () => {
  const prev = process.env.CLERK_SECRET_KEY;
  try {
    delete process.env.CLERK_SECRET_KEY;
    assert.equal(isClerkServerConfigured(), false);

    process.env.CLERK_SECRET_KEY = 'invalid_placeholder';
    assert.equal(isClerkServerConfigured(), false);

    process.env.CLERK_SECRET_KEY = 'sk_test_example_key_12345';
    assert.equal(isClerkServerConfigured(), true);
  } finally {
    if (prev === undefined) delete process.env.CLERK_SECRET_KEY;
    else process.env.CLERK_SECRET_KEY = prev;
  }
});

test('requireClerkAuth fails closed with 503 when CLERK_SECRET_KEY is missing', async () => {
  const prev = process.env.CLERK_SECRET_KEY;
  delete process.env.CLERK_SECRET_KEY;
  try {
    const req = { headers: {} } as Request;
    const mock = createMockRes();
    let nextCalled = false;
    await requireClerkAuth(req, mock.res, (() => {
      nextCalled = true;
    }) as NextFunction);

    assert.equal(nextCalled, false);
    assert.equal(mock.getStatus(), 503);
    assert.equal(mock.getBody()?.code, 'CLERK_NOT_CONFIGURED');
  } finally {
    if (prev !== undefined) process.env.CLERK_SECRET_KEY = prev;
  }
});

test('requireClerkAuth rejects missing or invalid Bearer tokens with 401', async () => {
  const prev = process.env.CLERK_SECRET_KEY;
  process.env.CLERK_SECRET_KEY = 'sk_test_unit_test_secret_key';
  try {
    // Missing Authorization header -> 401
    const reqMissing = { headers: {} } as Request;
    const mockMissing = createMockRes();
    let nextMissing = false;
    await requireClerkAuth(reqMissing, mockMissing.res, (() => {
      nextMissing = true;
    }) as NextFunction);
    assert.equal(nextMissing, false);
    assert.equal(mockMissing.getStatus(), 401);
    assert.equal(mockMissing.getBody()?.code, 'MISSING_TOKEN');

    // Malformed JWT -> 401
    const reqInvalid = { headers: { authorization: 'Bearer invalid.jwt.token' } } as Request;
    const mockInvalid = createMockRes();
    let nextInvalid = false;
    await requireClerkAuth(reqInvalid, mockInvalid.res, (() => {
      nextInvalid = true;
    }) as NextFunction);
    assert.equal(nextInvalid, false);
    assert.equal(mockInvalid.getStatus(), 401);
    assert.equal(mockInvalid.getBody()?.code, 'INVALID_OR_EXPIRED_TOKEN');
  } finally {
    if (prev === undefined) delete process.env.CLERK_SECRET_KEY;
    else process.env.CLERK_SECRET_KEY = prev;
  }
});
