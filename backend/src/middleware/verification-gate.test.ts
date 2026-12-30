import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { createApp } from '../app.js';
import { hashPassword } from '../lib/password.js';
import { makeIdVerification, makeUser, PASSWORD } from '../test/factories.js';
import { requireAuth } from './require-auth.js';

/**
 * What needs a verified ID, and what does not (ADR 0065), through the real app:
 * a routing guard only means something with the routers mounted behind it.
 */

const SOME_ID = randomUUID();

/** The four actions that need a verified ID. */
const NEEDS_ID: { method: string; path: string; body?: unknown }[] = [
  { method: 'POST', path: `/conversations/${SOME_ID}/agreements`, body: {} },
  { method: 'POST', path: `/agreements/${SOME_ID}/accept`, body: {} },
  { method: 'POST', path: '/postings', body: {} },
  { method: 'PATCH', path: `/postings/${SOME_ID}`, body: {} },
];

/** Everything else is open to any account: one write per router, and the near misses. */
const OPEN: { method: string; path: string; body?: unknown }[] = [
  { method: 'POST', path: '/me/profile', body: {} },
  { method: 'POST', path: '/me/blocks', body: {} },
  { method: 'POST', path: '/media/upload-url', body: { kind: 'avatar' } },
  { method: 'POST', path: '/offers', body: {} },
  { method: 'POST', path: '/conversations', body: {} },
  { method: 'POST', path: `/conversations/${SOME_ID}/messages`, body: {} },
  { method: 'POST', path: `/agreements/${SOME_ID}/revision`, body: {} },
  { method: 'POST', path: `/agreements/${SOME_ID}/events`, body: {} },
  { method: 'POST', path: `/postings/${SOME_ID}/close` },
  { method: 'DELETE', path: `/postings/${SOME_ID}` },
  { method: 'POST', path: `/ratings/${SOME_ID}/report`, body: {} },
  { method: 'POST', path: '/organizations', body: {} },
  { method: 'POST', path: '/verification/submission', body: {} },
];

/** Every way an account can be without a verified ID, and still be open. */
const UNVERIFIED = {
  'never sent': null,
  'an open row with no photos': {},
  'waiting for review': { submittedAt: new Date(), idType: 'umid' },
  'sent back to try again': {
    status: 'declined_retry',
    submittedAt: new Date(),
    decidedAt: new Date(),
    decisionReason: 'Blurred.',
  },
} as const;

describe('the verified-ID gate', () => {
  let server: Server;
  let base: string;

  beforeAll(() => {
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(() => {
    server.close();
  });

  async function signedInUser(): Promise<{ id: string; cookie: string }> {
    const user = await makeUser({ passwordHash: await hashPassword(PASSWORD) });
    const response = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: user.username, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    // The session row is written as the body finishes; read it to the end.
    await response.text();
    return { id: user.id, cookie: response.headers.get('set-cookie')!.split(';')[0]! };
  }

  async function call(cookie: string, method: string, path: string, body?: unknown) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { cookie, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const code = text ? ((JSON.parse(text) as { error?: { code?: string } }).error?.code ?? null) : null;
    return { status: response.status, code, text };
  }

  for (const [name, row] of Object.entries(UNVERIFIED)) {
    it(`refuses agreements and job posts, and nothing else, with an ID ${name}`, async () => {
      const user = await signedInUser();
      if (row) await makeIdVerification(user.id, row);

      for (const { method, path, body } of NEEDS_ID) {
        const result = await call(user.cookie, method, path, body);
        expect({ method, path, status: result.status, code: result.code }).toEqual({
          method,
          path,
          status: 403,
          code: 'ID_REQUIRED',
        });
      }

      // Through the gate means whatever the route itself answers: a validation
      // error or a 404 here, never a refusal of the account.
      for (const { method, path, body } of OPEN) {
        const result = await call(user.cookie, method, path, body);
        expect({ method, path, refused: result.status === 401 || result.status === 403 }).toEqual({
          method,
          path,
          refused: false,
        });
      }
    });
  }

  it('lets a verified account through to every route', async () => {
    const user = await signedInUser();
    await makeIdVerification(user.id, { status: 'verified', submittedAt: new Date(), decidedAt: new Date() });

    for (const { method, path, body } of [...NEEDS_ID, ...OPEN]) {
      const result = await call(user.cookie, method, path, body);
      expect({ method, path, refused: result.status === 401 || result.status === 403 }).toEqual({
        method,
        path,
        refused: false,
      });
    }
  });

  it('goes by the latest ID: verified after a try again is verified', async () => {
    const user = await signedInUser();
    await makeIdVerification(user.id, {
      status: 'declined_retry',
      decidedAt: new Date(),
      createdAt: new Date(Date.now() - 60_000),
    });
    await makeIdVerification(user.id, { status: 'verified', decidedAt: new Date() });

    expect((await call(user.cookie, 'POST', '/postings', {})).code).toBe('VALIDATION_ERROR');
  });

  it('asks who is signed in before it asks for an ID', async () => {
    const result = await call('', 'POST', '/postings', {});
    expect(result).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('ends a session whose ID was declined as not from Biliran, with the reason', async () => {
    const user = await signedInUser();
    await makeIdVerification(user.id, {
      status: 'declined_final',
      decidedAt: new Date(),
      decisionReason: 'The address is outside Biliran.',
    });

    const first = await call(user.cookie, 'GET', '/auth/me');
    expect(first.status).toBe(401);
    expect(first.code).toBe('ID_DECLINED');
    expect(JSON.parse(first.text).error.details).toEqual({
      kind: 'final',
      reason: 'The address is outside Biliran.',
    });

    // The session is gone: the next request is an ordinary signed-out 401.
    const second = await call(user.cookie, 'GET', '/auth/me');
    expect(second.status).toBe(401);
    expect(second.code).not.toBe('ID_DECLINED');
  });
});

describe('a session carrying a decline notice', () => {
  function run(req: Request): Promise<unknown> {
    return new Promise((resolve) => {
      requireAuth(req, {} as Response, ((error?: unknown) => resolve(error)) as NextFunction);
    });
  }

  it('answers 401 ID_DECLINED with the notice, before asking whether anyone is signed in', async () => {
    const destroy = vi.fn((cb: (err?: unknown) => void) => cb());
    const req = {
      session: { declineNotice: { kind: 'retry', reason: 'The back is unreadable.' }, destroy },
    } as unknown as Request;

    const error = (await run(req)) as { status: number; code: string; details: unknown };

    expect(error.status).toBe(401);
    expect(error.code).toBe('ID_DECLINED');
    expect(error.details).toEqual({ kind: 'retry', reason: 'The back is unreadable.' });
    expect(destroy).toHaveBeenCalled();
  });
});
