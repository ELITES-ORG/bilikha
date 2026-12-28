import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { db } from '../../db/index.js';
import { sessions } from '../../db/schema/index.js';
import { hashPassword } from '../../lib/password.js';
import { makeUser, PASSWORD } from '../../test/factories.js';

const NEW_PASSWORD = 'a-password-they-chose-1234';

/**
 * Through the real app: what matters is which cookies still work afterwards,
 * and that depends on the route, the service and the session store together.
 */
describe('POST /api/v1/me/password and the account’s sessions', () => {
  let server: Server;
  let base: string;

  beforeAll(() => {
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(() => {
    server.close();
  });

  async function makeAccount() {
    return makeUser({ passwordHash: await hashPassword(PASSWORD) });
  }

  async function signIn(username: string): Promise<string> {
    const response = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    // Read to the end: express-session holds back the last byte of the body
    // until the session row is written.
    await response.text();
    return response.headers.get('set-cookie')!.split(';')[0]!;
  }

  async function changePassword(cookie: string, currentPassword: string) {
    const response = await fetch(`${base}/me/password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        currentPassword,
        newPassword: NEW_PASSWORD,
        confirmPassword: NEW_PASSWORD,
      }),
    });
    await response.text();
    return response;
  }

  async function statusWith(cookie: string): Promise<number> {
    const response = await fetch(`${base}/me/blocks`, { headers: { cookie } });
    await response.text();
    return response.status;
  }

  it('signs every other device out and keeps this one signed in', async () => {
    const user = await makeAccount();
    const thisDevice = await signIn(user.username);
    const otherDevice = await signIn(user.username);
    expect(await statusWith(otherDevice)).toBe(200);

    const response = await changePassword(thisDevice, PASSWORD);
    expect(response.status).toBe(200);
    const newCookie = response.headers.get('set-cookie')!.split(';')[0]!;

    expect(await statusWith(otherDevice)).toBe(401);
    // The cookie this device held before the change is worth nothing either.
    expect(await statusWith(thisDevice)).toBe(401);
    expect(await statusWith(newCookie)).toBe(200);
  });

  it('ends a session signed in before user_id existed', async () => {
    const user = await makeAccount();
    const thisDevice = await signIn(user.username);
    await db.insert(sessions).values({
      sid: 'sid-legacy',
      data: JSON.stringify({ cookie: {}, userId: user.id }),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    expect((await changePassword(thisDevice, PASSWORD)).status).toBe(200);

    expect(await db.select().from(sessions).where(eq(sessions.sid, 'sid-legacy'))).toHaveLength(0);
  });

  it('ends no session when the current password is wrong', async () => {
    const user = await makeAccount();
    const thisDevice = await signIn(user.username);
    const otherDevice = await signIn(user.username);

    expect((await changePassword(thisDevice, 'not-the-right-one')).status).toBe(401);

    expect(await statusWith(thisDevice)).toBe(200);
    expect(await statusWith(otherDevice)).toBe(200);
  });

  it('leaves everyone else signed in', async () => {
    const user = await makeAccount();
    const bystander = await makeAccount();
    const thisDevice = await signIn(user.username);
    const theirs = await signIn(bystander.username);

    expect((await changePassword(thisDevice, PASSWORD)).status).toBe(200);

    expect(await statusWith(theirs)).toBe(200);
  });
});
