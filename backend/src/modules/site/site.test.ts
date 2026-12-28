import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { makeCreative } from '../../test/factories.js';
import { createSite, TUNNEL_HOST } from './site.js';

const PHONE = 'Mozilla/5.0 (Linux; Android 13) Chrome/143.0.0.0 Mobile Safari/537.36';
const FACEBOOK = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

let siteDir: string;
let server: Server;
let base: string;

function listen(app: express.Express): [Server, string] {
  const started = app.listen(0);
  return [started, `http://127.0.0.1:${(started.address() as AddressInfo).port}`];
}

function get(url: string, userAgent = PHONE) {
  return fetch(`${base}${url}`, { headers: { 'User-Agent': userAgent } });
}

beforeAll(() => {
  siteDir = mkdtempSync(path.join(tmpdir(), 'bilikha-site-'));
  mkdirSync(path.join(siteDir, 'assets'));
  writeFileSync(path.join(siteDir, 'index.html'), '<title>the app</title>');
  writeFileSync(path.join(siteDir, 'assets', 'index-abc123.js'), 'export {};');
  writeFileSync(path.join(siteDir, 'build-id.txt'), 'abc123');
  [server, base] = listen(createApp({ siteDir }));
});

afterAll(() => {
  server.close();
  rmSync(siteDir, { recursive: true, force: true });
});

describe('the website, served beside the API (ADR 0062)', () => {
  it.each(['/', '/directory?q=juan', '/creatives/juan', '/account/security'])(
    'answers %s with the app',
    async (url) => {
      const response = await get(url);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('the app');
      expect(response.headers.get('cache-control')).toBe('no-cache');
    },
  );

  it('sets no session cookie and no content policy that would block photos', async () => {
    const response = await get('/');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('content-security-policy')).toBeNull();
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('caches a hashed file for a year', async () => {
    const response = await get('/assets/index-abc123.js');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });

  it('answers a missing hashed file with 404, never the app (ADR 0040)', async () => {
    const response = await get('/assets/index-gone.js');
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('the app');
  });

  it('makes the browser ask again for the build id', async () => {
    const response = await get('/build-id.txt');
    expect(await response.text()).toBe('abc123');
    expect(response.headers.get('cache-control')).toBe('no-cache');
  });

  it('leaves the API alone, with its own headers and its own 404', async () => {
    const health = await get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.headers.get('content-security-policy')).toBeTruthy();

    const missing = await get('/api/v1/nothing-here');
    expect(missing.status).toBe(404);
    expect(missing.headers.get('content-type')).toMatch(/json/);
  });

  it('gives a crawler the preview card and a person the app', async () => {
    const { profile } = await makeCreative({ profile: { displayName: 'Juana Reyes' } });
    const url = `/creatives/${profile.slug}`;

    expect(await (await get(url, FACEBOOK)).text()).toContain('Juana Reyes');
    expect(await (await get(url)).text()).toContain('the app');
  });

  it('gives a crawler the app on every other page', async () => {
    expect(await (await get('/directory', FACEBOOK)).text()).toContain('the app');
  });
});

describe('search engines', () => {
  async function robots(branch: string | undefined) {
    const [started, url] = listen(express().use(createSite(siteDir, branch)));
    try {
      return (await fetch(url)).headers.get('x-robots-tag');
    } finally {
      started.close();
    }
  }

  it('are turned away everywhere but production', async () => {
    expect(await robots('main')).toBe('noindex');
    expect(await robots(undefined)).toBe('noindex');
    expect(await robots('production')).toBeNull();
  });
});

describe('browser error reports (ADR 0053)', () => {
  const realFetch = globalThis.fetch;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Stands in for Sentry only; the test's own requests still go through. */
  function stubSentry(answer: () => Promise<Response>) {
    const sentry = vi.fn(answer);
    vi.stubGlobal('fetch', (input: string, init?: RequestInit) =>
      String(input).startsWith(base) ? realFetch(input, init) : sentry.apply(null, [input, init] as never),
    );
    return sentry;
  }

  const send = (project: string) =>
    fetch(`${base}/e/${project}`, { method: 'POST', body: '{"dsn":"x"}\n{}' });

  it('are forwarded to our own Sentry organisation, body and nothing else', async () => {
    const sentry = stubSentry(async () => new Response(null, { status: 200 }));

    expect((await send('4512218697826304')).status).toBe(200);

    const [url, init] = sentry.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://${TUNNEL_HOST}/api/4512218697826304/envelope/`);
    expect(Buffer.from(init.body as Uint8Array).toString()).toBe('{"dsn":"x"}\n{}');
    expect(Object.keys(init.headers as object)).toEqual(['Content-Type']);
  });

  it('are refused for anything but a numeric project', async () => {
    const sentry = stubSentry(async () => new Response(null, { status: 200 }));
    expect((await send('evil.example')).status).toBe(404);
    expect(sentry).not.toHaveBeenCalled();
  });

  it('answer 502 when Sentry cannot be reached', async () => {
    stubSentry(async () => {
      throw new Error('offline');
    });
    expect((await send('1')).status).toBe(502);
  });
});
