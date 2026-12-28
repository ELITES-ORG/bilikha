import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { logger } from '../lib/logger.js';

/** Through the real app: the body is read before any route runs. */
describe('a request body that cannot be read', () => {
  let server: Server;
  let url: string;

  beforeAll(() => {
    server = createApp().listen(0);
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/auth/login`;
  });

  afterAll(() => {
    server.close();
  });

  async function send(body: string) {
    const logged = vi.spyOn(logger, 'error');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    const answer = (await response.json()) as { error: { code: string; message: string } };
    const unhandled = logged.mock.calls.filter((call) => call.includes('Unhandled error'));
    logged.mockRestore();
    return { status: response.status, error: answer.error, unhandled: unhandled.length };
  }

  it('answers 400 to JSON that does not parse, and logs no fault of ours', async () => {
    const answer = await send('{"username": ');
    expect(answer.status).toBe(400);
    expect(answer.error).toEqual({
      code: 'BAD_REQUEST',
      message: 'The request could not be read.',
    });
    expect(answer.unhandled).toBe(0);
  });

  it('answers 413 to a body over the limit, and logs no fault of ours', async () => {
    const answer = await send(JSON.stringify({ username: 'a'.repeat(1_100_000) }));
    expect(answer.status).toBe(413);
    expect(answer.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(answer.unhandled).toBe(0);
  });
});
