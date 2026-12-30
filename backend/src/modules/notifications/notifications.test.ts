import { describe, expect, it } from 'vitest';
import { count, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { creativeSubdomains, notifications, organizations, users } from '../../db/schema/index.js';
import { moderate } from '../admin/admin.service.js';
import { foundOrganization } from '../organizations/organizations.service.js';
import {
  listNotifications,
  markRead,
  notify,
  notifyOnce,
  unreadCount,
} from './notifications.service.js';
import { makeAdmin, makeCreative, makeIdVerification, makeUser, reinstate, suspend } from '../../test/factories.js';

/**
 * These were verified once by a script that was written, run, and deleted.
 * This is that script, kept.
 */
describe('notifications', () => {
  it('tells the profile owner when it is approved, and not the admin', async () => {
    const admin = await makeAdmin();
    const { user, profile } = await makeCreative({ profile: { status: 'pending_review' } });

    await makeIdVerification(user.id, { status: 'verified', submittedAt: new Date(), decidedAt: new Date() });
    await moderate({ profileId: profile.id, adminId: admin.id, action: 'approved' });

    expect(await unreadCount(user.id)).toBe(1);
    expect(await unreadCount(admin.id)).toBe(0);

    const { data } = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(data[0]?.type).toBe('profile_approved');
    expect(data[0]?.link).toBe(`/creatives/${profile.slug}`);
  });

  it('tells the owner when it is rejected', async () => {
    const admin = await makeAdmin();
    const { user, profile } = await makeCreative({ profile: { status: 'pending_review' } });

    await moderate({
      profileId: profile.id,
      adminId: admin.id,
      action: 'rejected',
      reason: 'Needs a clearer bio.',
    });

    const { data } = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(data[0]?.type).toBe('profile_rejected');
  });

  it('never notifies someone of their own action', async () => {
    const person = await makeUser();
    const { profile } = await makeCreative();

    await notify({
      userId: person.id,
      actorUserId: person.id,
      type: 'profile_approved',
      targetId: profile.id,
    });

    expect(await unreadCount(person.id)).toBe(0);
  });

  it.each([
    'profile_approved',
    'profile_rejected',
    'profile_edit_acknowledged',
    'organization_approved',
    'organization_rejected',
    'id_verified',
    'offer_approved',
    'offer_rejected',
    'avatar_rejected',
    'logo_rejected',
    'cover_rejected',
    'attachment_expiring',
  ] as const)('speaks as Bilikha for %s, and never names the administrator', async (type) => {
    const admin = await makeAdmin({ firstName: 'Zenaida', lastName: 'Quisumbing' });
    const { user, profile } = await makeCreative();
    await notify({ userId: user.id, actorUserId: admin.id, type, targetId: profile.id });

    const result = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(result.data[0]?.sender).toBe('bilikha');
    expect(result.data[0]?.actor).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/Zenaida|Quisumbing/);

    // Still on the row: who decided is recorded, only not told.
    const [row] = await db.select().from(notifications).where(eq(notifications.userId, user.id));
    expect(row?.actorUserId).toBe(admin.id);
  });

  it.each([
    'posting_replied',
    'agreement_issued',
    'agreement_revision_requested',
    'agreement_accepted',
    'agreement_event',
    'agreement_delivered',
    'agreement_completed',
    'agreement_cancelled',
    'rating_received',
    'organization_invited',
    'organization_invitation_accepted',
  ] as const)('names the person for %s', async (type) => {
    const person = await makeUser();
    const { user, profile } = await makeCreative();
    await notify({ userId: user.id, actorUserId: person.id, type, targetId: profile.id });

    const { data } = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(data[0]?.sender).toBe('person');
    expect(data[0]?.actor?.name).toBe(`${person.firstName} ${person.lastName}`);
  });

  it('hides a suspended actor without dropping the notification', async () => {
    const client = await makeUser();
    const { user, profile } = await makeCreative();
    await notify({
      userId: user.id,
      actorUserId: client.id,
      type: 'rating_received',
      targetId: profile.id,
    });

    const visible = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(visible.data[0]?.actor).not.toBeNull();

    await suspend(client.id);
    const hidden = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(hidden.data).toHaveLength(1);
    expect(hidden.data[0]?.actor).toBeNull();

    await reinstate(client.id);
    const back = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(back.data[0]?.actor).not.toBeNull();
  });

  it('tombstones a target that no longer resolves', async () => {
    const admin = await makeAdmin();
    const { user, profile } = await makeCreative({ profile: { status: 'pending_review' } });
    await makeIdVerification(user.id, { status: 'verified', submittedAt: new Date(), decidedAt: new Date() });
    await moderate({ profileId: profile.id, adminId: admin.id, action: 'approved' });

    await db
      .update(notifications)
      .set({ targetId: '00000000-0000-0000-0000-000000000000' })
      .where(eq(notifications.userId, user.id));

    const { data } = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(data).toHaveLength(1);
    expect(data[0]?.link).toBeNull();
    expect(data[0]?.detail).toBe('This is no longer available.');
  });

  it('will not let one person mark another’s notification read', async () => {
    const admin = await makeAdmin();
    const stranger = await makeUser();
    const { user, profile } = await makeCreative({ profile: { status: 'pending_review' } });
    await makeIdVerification(user.id, { status: 'verified', submittedAt: new Date(), decidedAt: new Date() });
    await moderate({ profileId: profile.id, adminId: admin.id, action: 'approved' });

    const { data } = await listNotifications(user.id, { page: 1, limit: 10 });
    await markRead(stranger.id, data[0]!.id);

    expect(await unreadCount(user.id)).toBe(1);

    await markRead(user.id, data[0]!.id);
    expect(await unreadCount(user.id)).toBe(0);
  });

  it('collapses repeats while unread, and allows a new one after reading', async () => {
    const actor = await makeUser();
    const recipient = await makeUser();
    const { profile } = await makeCreative();

    await notifyOnce({ userId: recipient.id, actorUserId: actor.id, type: 'posting_replied', targetId: profile.id });
    await notifyOnce({ userId: recipient.id, actorUserId: actor.id, type: 'posting_replied', targetId: profile.id });
    await notifyOnce({ userId: recipient.id, actorUserId: actor.id, type: 'posting_replied', targetId: profile.id });
    expect(await unreadCount(recipient.id)).toBe(1);

    const { data } = await listNotifications(recipient.id, { page: 1, limit: 10 });
    await markRead(recipient.id, data[0]!.id);

    await notifyOnce({ userId: recipient.id, actorUserId: actor.id, type: 'posting_replied', targetId: profile.id });
    expect(await unreadCount(recipient.id)).toBe(1);
  });

  it('sends a verified ID to the directory, with no lookup of the record', async () => {
    const user = await makeUser();
    const admin = await makeAdmin();

    await notify({
      userId: user.id,
      actorUserId: admin.id,
      type: 'id_verified',
      // A record that no longer exists still links: nothing about it is shown.
      targetId: '00000000-0000-4000-8000-000000000000',
    });

    const { data } = await listNotifications(user.id, { page: 1, limit: 10 });
    expect(data[0]).toMatchObject({
      type: 'id_verified',
      title: 'Your ID was verified',
      link: '/directory',
    });
  });

  it('links each organisation notification to where it is answered, not to the directory', async () => {
    // Organisations and ID verification each added cases to one switch; a
    // missing `break` between them would send every organisation notification
    // to the ID case's /directory.
    const founder = await makeCreative();
    const [craft] = await db.select({ slug: creativeSubdomains.slug }).from(creativeSubdomains).limit(1);
    const { slug } = await foundOrganization({
      userId: founder.user.id,
      data: {
        name: `ZZ Notify ${Date.now()}`,
        municipalitySlug: 'almeria',
        subdomainSlugs: [craft!.slug],
        primarySubdomainSlug: craft!.slug,
      },
    });
    const [organization] = await db.select().from(organizations).where(eq(organizations.slug, slug));
    const recipient = await makeUser();

    const expected = {
      organization_approved: `/organizations/${slug}`,
      organization_rejected: `/organizations/${slug}/manage`,
      organization_invited: '/account',
      organization_invitation_accepted: `/organizations/${slug}/manage`,
    } as const;
    for (const type of Object.keys(expected) as Array<keyof typeof expected>) {
      await notify({ userId: recipient.id, actorUserId: founder.user.id, type, targetId: organization!.id });
    }

    const { data } = await listNotifications(recipient.id, { page: 1, limit: 10 });
    for (const [type, link] of Object.entries(expected)) {
      expect(data.find((row) => row.type === type)?.link, type).toBe(link);
    }
  });

  it('does not fail the thing that caused it', async () => {
    // A notification is a side effect. If writing it throws, the moderation
    // decision it followed must still stand.
    const ghost = '00000000-0000-0000-0000-000000000009';
    const { profile } = await makeCreative();

    await expect(
      notify({ userId: ghost, type: 'profile_approved', targetId: profile.id }),
    ).resolves.toBeUndefined();

    const [rows] = await db.select({ value: count() }).from(notifications);
    expect(rows?.value).toBe(0);
  });

  it('removes notifications when the recipient is deleted', async () => {
    const admin = await makeAdmin();
    const { user, profile } = await makeCreative({ profile: { status: 'pending_review' } });
    await makeIdVerification(user.id, { status: 'verified', submittedAt: new Date(), decidedAt: new Date() });
    await moderate({ profileId: profile.id, adminId: admin.id, action: 'approved' });

    await db.delete(users).where(eq(users.id, user.id));

    const [rows] = await db.select({ value: count() }).from(notifications);
    expect(rows?.value).toBe(0);
  });
});
