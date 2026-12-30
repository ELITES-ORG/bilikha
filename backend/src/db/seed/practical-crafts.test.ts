import { readFileSync } from 'node:fs';
import { eq, inArray } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { makeCreative, makeOffer, makePosting } from '../../test/factories.js';
import { db } from '../index.js';
import {
  creativeDomains,
  creativeProfileSubdomains,
  creativeSubdomains,
  offers,
  postings,
  subdomainAliases,
} from '../schema/index.js';
import { CREATIVE_DOMAINS } from './taxonomy-data.js';

const read = (file: string) =>
  readFileSync(new URL(`../../../drizzle/${file}`, import.meta.url), 'utf8');

const MIGRATION = read('0044_practical_crafts.sql').split('--> statement-breakpoint');
/** The 81 slugs every database had before ADR 0064, from the backfill that names them. */
const FIRST_SLUGS = [
  ...read('0032_backfill_subdomain_singular_name.sql').matchAll(/WHEN '([a-z-]+)'/g),
].map((match) => match[1]!);
const SEED = CREATIVE_DOMAINS.flatMap((domain) =>
  domain.subdomains.map((sub, index) => ({ ...sub, displayOrder: index + 1 })),
);

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
class Undo extends Error {}

/**
 * Reference tables are never truncated (`src/test/setup.ts`), so each case puts
 * the old crafts back, runs the real migration file, and rolls all of it back.
 */
async function onAnOldDatabase(
  work: (tx: Tx, id: (slug: string) => Promise<string>, migrate: () => Promise<void>) => Promise<void>,
): Promise<void> {
  const undone = db.transaction(async (tx) => {
    const [domain] = await tx.select({ id: creativeDomains.id }).from(creativeDomains).limit(1);
    const added = SEED.map((sub) => sub.slug).filter((slug) => !FIRST_SLUGS.includes(slug));
    await tx.delete(creativeSubdomains).where(inArray(creativeSubdomains.slug, added));
    await tx.update(creativeSubdomains).set({ archivedAt: null, displayOrder: 99 });
    await tx
      .insert(creativeSubdomains)
      .values(
        [...FIRST_SLUGS, 'website-developer'].map((slug) => ({
          domainId: domain!.id,
          slug,
          name: slug,
          singularName: slug,
          displayOrder: 99,
        })),
      )
      .onConflictDoNothing();

    const id = async (slug: string) => {
      const [row] = await tx
        .select({ id: creativeSubdomains.id })
        .from(creativeSubdomains)
        .where(eq(creativeSubdomains.slug, slug));
      return row!.id;
    };
    await work(tx, id, async () => {
      for (const statement of MIGRATION) await tx.execute(statement);
    });
    throw new Undo();
  });
  await expect(undone).rejects.toBeInstanceOf(Undo);
}

const crafts = (tx: Tx, profileId: string) =>
  tx
    .select({ slug: creativeSubdomains.slug, isPrimary: creativeProfileSubdomains.isPrimary })
    .from(creativeProfileSubdomains)
    .innerJoin(creativeSubdomains, eq(creativeSubdomains.id, creativeProfileSubdomains.subdomainId))
    .where(eq(creativeProfileSubdomains.profileId, profileId))
    .orderBy(creativeSubdomains.slug);

describe('the practical craft list, on a database that has the first 81 (ADR 0064)', () => {
  it('archives exactly the crafts that left the list, and orders the rest as the seed does', async () => {
    await onAnOldDatabase(async (tx, _id, migrate) => {
      await migrate();
      const rows = await tx.select().from(creativeSubdomains);
      const kept = new Map(SEED.map((sub) => [sub.slug, sub.displayOrder]));

      expect(rows.filter((row) => row.archivedAt).map((row) => row.slug).sort()).toEqual(
        [...FIRST_SLUGS.filter((slug) => !kept.has(slug)), 'website-developer'].sort(),
      );
      for (const row of rows.filter((candidate) => !candidate.archivedAt)) {
        expect(row.displayOrder, row.slug).toBe(kept.get(row.slug));
      }
    });
  });

  it('gives a renamed craft the names the seed has, and keeps one an administrator chose', async () => {
    await onAnOldDatabase(async (tx, _id, migrate) => {
      const rename = (slug: string, name: string) =>
        tx.update(creativeSubdomains).set({ name }).where(eq(creativeSubdomains.slug, slug));
      await rename('podcasts', 'Podcasts');
      await rename('vloggers', 'Chosen In The Admin Area');
      await migrate();

      const rows = await tx
        .select()
        .from(creativeSubdomains)
        .where(inArray(creativeSubdomains.slug, ['podcasts', 'vloggers']))
        .orderBy(creativeSubdomains.slug);
      expect(rows.map((row) => [row.name, row.singularName])).toEqual([
        ['Podcasters', 'Podcaster'],
        ['Chosen In The Admin Area', 'Vlogger or Content Creator'],
      ]);
    });
  });

  it('writes the same names and places as the seed', () => {
    const file = MIGRATION.join('');
    const renamed = [...file.matchAll(/\('([a-z-]+)', '([^']+)', '([^']+)', '([^']+)'\)/g)];
    const inserted = [...file.matchAll(/\('[a-z-]+', '([a-z-]+)', '([^']+)', '([^']+)', (\d+)\)/g)];

    expect(renamed.length).toBeGreaterThan(0);
    for (const [, slug, , name, singularName] of renamed) {
      expect(SEED).toContainEqual(expect.objectContaining({ slug, name, singularName }));
    }
    expect(inserted).toHaveLength(3);
    for (const [, slug, name, singularName, place] of inserted) {
      expect(SEED).toContainEqual({ slug, name, singularName, displayOrder: Number(place) });
    }
  });

  it('moves a creative, their offer, a posting and a search word to the craft that took over', async () => {
    const { user, profile } = await makeCreative();
    const offer = await makeOffer(profile.id);
    const posting = await makePosting(user.id);

    await onAnOldDatabase(async (tx, id, migrate) => {
      const textile = await id('textile-developers');
      await tx.update(creativeProfileSubdomains).set({ subdomainId: textile });
      await tx.update(offers).set({ subdomainId: textile });
      await tx.update(postings).set({ subdomainId: textile });
      await tx.insert(subdomainAliases).values({ subdomainId: textile, term: 'handloom' });
      await migrate();

      const weavers = await id('weavers');
      expect(await crafts(tx, profile.id)).toEqual([{ slug: 'weavers', isPrimary: true }]);
      const [movedOffer] = await tx.select().from(offers).where(eq(offers.id, offer.id));
      const [movedPosting] = await tx.select().from(postings).where(eq(postings.id, posting.id));
      const [word] = await tx.select().from(subdomainAliases);
      expect([movedOffer!.subdomainId, movedPosting!.subdomainId, word!.subdomainId]).toEqual([
        weavers,
        weavers,
        weavers,
      ]);
    });
  });

  it('leaves one craft, still the main one, when a creative had both', async () => {
    const { profile } = await makeCreative();

    await onAnOldDatabase(async (tx, id, migrate) => {
      await tx.update(creativeProfileSubdomains).set({ subdomainId: await id('novelists') });
      await tx
        .insert(creativeProfileSubdomains)
        .values({ profileId: profile.id, subdomainId: await id('authors'), isPrimary: false });
      await migrate();

      expect(await crafts(tx, profile.id)).toEqual([{ slug: 'authors', isPrimary: true }]);
    });
  });

  it('lets a creative keep a craft that left without a replacement', async () => {
    const { profile } = await makeCreative();

    await onAnOldDatabase(async (tx, id, migrate) => {
      await tx.update(creativeProfileSubdomains).set({ subdomainId: await id('orchestras') });
      await migrate();

      expect(await crafts(tx, profile.id)).toEqual([{ slug: 'orchestras', isPrimary: true }]);
      const [orchestras] = await tx
        .select()
        .from(creativeSubdomains)
        .where(eq(creativeSubdomains.slug, 'orchestras'));
      expect(orchestras!.archivedAt).not.toBeNull();
    });
  });
});
