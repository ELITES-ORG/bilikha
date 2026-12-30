import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { asc, eq, like } from 'drizzle-orm';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { db } from '../../db/index.js';
import {
  creativeDomains,
  creativeSubdomains,
  subdomainAliases,
  taxonomyChanges,
} from '../../db/schema/index.js';
import { hashPassword } from '../../lib/password.js';
import { makeAdmin, makeUser, PASSWORD } from '../../test/factories.js';

/**
 * `TAXONOMY_EDITING` off: the admin area still reads the taxonomy, and nothing
 * can change it. Over HTTP, because the gate is on the routes: a hidden or
 * greyed-out button would not stop a request.
 */
const TEST_PREFIX = 'zz-test-lock-';
const CRAFT = 'video-editors';
const DOMAIN = 'audiovisual-media';

/** Every way the API can change the taxonomy. */
const CHANGES: [method: string, path: string, body?: object][] = [
  ['POST', '/taxonomy/domains', { slug: `${TEST_PREFIX}domain`, name: 'ZZ Lock Domain' }],
  [
    'POST',
    '/taxonomy/subdomains',
    {
      domainSlug: DOMAIN,
      slug: `${TEST_PREFIX}sub`,
      name: 'ZZ Lock Makers',
      singularName: 'ZZ Lock Maker',
    },
  ],
  ['PATCH', `/taxonomy/subdomains/${CRAFT}`, { name: 'Renamed' }],
  ['PATCH', `/taxonomy/subdomains/${CRAFT}`, { displayOrder: 99 }],
  ['PATCH', `/taxonomy/domains/${DOMAIN}`, { name: 'Renamed' }],
  ['POST', `/taxonomy/subdomains/${CRAFT}/archive`],
  ['POST', `/taxonomy/subdomains/${CRAFT}/restore`],
  ['POST', `/taxonomy/domains/${DOMAIN}/archive`],
  ['POST', `/taxonomy/domains/${DOMAIN}/restore`],
  ['DELETE', `/taxonomy/subdomains/${CRAFT}`],
  ['DELETE', `/taxonomy/domains/${DOMAIN}`],
  ['POST', `/taxonomy/subdomains/${CRAFT}/aliases`, { term: 'zqlock' }],
  ['DELETE', `/taxonomy/subdomains/${CRAFT}/aliases/00000000-0000-4000-8000-000000000000`],
];

describe('the taxonomy while editing is switched off', () => {
  const editing = env.TAXONOMY_EDITING;
  let server: Server;
  let base: string;

  beforeAll(() => {
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  beforeEach(() => {
    env.TAXONOMY_EDITING = false;
  });

  afterEach(async () => {
    env.TAXONOMY_EDITING = editing;
    await db.delete(creativeSubdomains).where(like(creativeSubdomains.slug, `${TEST_PREFIX}%`));
    await db.delete(creativeDomains).where(like(creativeDomains.slug, `${TEST_PREFIX}%`));
    await db.delete(taxonomyChanges).where(like(taxonomyChanges.itemSlug, `${TEST_PREFIX}%`));
  });

  afterAll(() => {
    server.close();
  });

  async function signIn(username: string): Promise<string> {
    const response = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    // Read to the end so the session row exists before the next request (see
    // error-check.test.ts).
    await response.text();
    return response.headers.get('set-cookie')!.split(';')[0]!;
  }

  function send(cookie: string, method: string, path: string, body?: object) {
    return fetch(`${base}/admin${path}`, {
      method,
      headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  function everything() {
    return Promise.all([
      db.select().from(creativeDomains).orderBy(asc(creativeDomains.slug)),
      db.select().from(creativeSubdomains).orderBy(asc(creativeSubdomains.slug)),
      db.select().from(subdomainAliases).orderBy(asc(subdomainAliases.id)),
      db.select().from(taxonomyChanges).orderBy(asc(taxonomyChanges.id)),
    ]);
  }

  it('refuses every change, and changes nothing', async () => {
    const admin = await makeAdmin({ passwordHash: await hashPassword(PASSWORD) });
    const cookie = await signIn(admin.username);
    const before = await everything();

    for (const [method, path, body] of CHANGES) {
      const response = await send(cookie, method, path, body);
      const { error } = (await response.json()) as { error: { code: string } };
      expect([method, path, response.status, error.code]).toEqual([
        method,
        path,
        403,
        'TAXONOMY_EDITING_OFF',
      ]);
    }

    expect(await everything()).toEqual(before);
  });

  it('still lists the taxonomy and its history, and says it cannot be edited', async () => {
    const admin = await makeAdmin({ passwordHash: await hashPassword(PASSWORD) });
    const cookie = await signIn(admin.username);

    const tree = await send(cookie, 'GET', '/taxonomy');
    expect(tree.status).toBe(200);
    const body = (await tree.json()) as { data: unknown[]; meta: { editable: boolean } };
    expect(body.data).toHaveLength(9);
    expect(body.meta).toEqual({ editable: false });

    expect((await send(cookie, 'GET', '/taxonomy/changes')).status).toBe(200);
    expect((await send(cookie, 'GET', '/search-misses')).status).toBe(200);
  });

  it('is still not there for anyone else', async () => {
    const user = await makeUser({ passwordHash: await hashPassword(PASSWORD) });
    const cookie = await signIn(user.username);

    expect((await send(cookie, 'GET', '/taxonomy')).status).toBe(404);
    expect((await send(cookie, 'DELETE', `/taxonomy/subdomains/${CRAFT}`)).status).toBe(404);
  });

  it('accepts changes again once editing is switched on', async () => {
    env.TAXONOMY_EDITING = true;
    const admin = await makeAdmin({ passwordHash: await hashPassword(PASSWORD) });
    const cookie = await signIn(admin.username);

    const added = await send(cookie, 'POST', '/taxonomy/subdomains', {
      domainSlug: DOMAIN,
      slug: `${TEST_PREFIX}sub`,
      name: 'ZZ Lock Makers',
      singularName: 'ZZ Lock Maker',
    });
    expect(added.status).toBe(201);
    const rows = await db
      .select()
      .from(creativeSubdomains)
      .where(eq(creativeSubdomains.slug, `${TEST_PREFIX}sub`));
    expect(rows).toHaveLength(1);

    const tree = await send(cookie, 'GET', '/taxonomy');
    expect(((await tree.json()) as { meta: unknown }).meta).toEqual({ editable: true });
  });
});
