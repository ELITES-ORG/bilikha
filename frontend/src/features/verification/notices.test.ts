import { describe, expect, it } from 'vitest';
import type { OwnIdVerification } from '@contracts/verification';
import type { AuthUser } from '@/features/auth/types';
import { accountNotice, type AccountNotice } from './notices';
import { verifiedNoticeKey } from './status';

const NOW = new Date('2026-12-28T04:00:00Z');

const unsent: OwnIdVerification = { status: 'pending', submitted: false, reason: null };
const waiting: OwnIdVerification = { status: 'pending', submitted: true, reason: null };
const retry: OwnIdVerification = { status: 'declined_retry', submitted: true, reason: 'Blurred.' };
const verified: OwnIdVerification = {
  status: 'verified',
  submitted: true,
  reason: null,
  decidedAt: '2026-12-27T04:00:00Z',
};

function user(
  idVerification: OwnIdVerification | null,
  profileStatus: AuthUser['profileStatus'],
): AuthUser {
  return {
    id: 'u1',
    username: 'juan',
    firstName: 'Juan',
    lastName: 'Cruz',
    email: 'juan@example.test',
    role: 'member',
    viewMode: 'hiring',
    municipalitySlug: 'naval',
    municipalityName: 'Naval',
    profileSlug: null,
    profileStatus,
    rejectionReason: null,
    avatarUrl: null,
    pendingAvatarUrl: null,
    avatarRejectionReason: null,
    mustChangePassword: false,
    idVerification,
  };
}

describe('the one notice an account sees (issue #131)', () => {
  const cases: [string, OwnIdVerification | null, AuthUser['profileStatus'], AccountNotice | null][] = [
    ['ID not accepted, profile not approved', retry, 'suspended', 'id_declined'],
    ['ID not accepted, profile under review', retry, 'pending_review', 'id_declined'],
    ['ID not accepted, profile incomplete', retry, 'draft', 'id_declined'],
    ['no ID sent, profile not approved', unsent, 'suspended', 'profile_declined'],
    ['no ID sent, profile under review', unsent, 'pending_review', 'profile_needs_id'],
    ['no ID sent, profile incomplete', unsent, 'draft', 'profile_draft'],
    ['being verified, profile not approved', waiting, 'suspended', 'profile_declined'],
    ['being verified, profile under review', waiting, 'pending_review', 'id_review'],
    ['being verified, profile incomplete', waiting, 'draft', 'id_review'],
    ['ID verified, profile not approved', verified, 'suspended', 'profile_declined'],
    ['ID verified, profile under review', verified, 'pending_review', 'profile_review'],
    ['ID verified, profile incomplete', verified, 'draft', 'profile_draft'],
    ['ID verified, no profile', verified, null, 'id_verified'],
    ['ID verified, profile published', verified, 'published', 'id_verified'],
    ['no ID sent, no profile', unsent, null, null],
    ['no ID row, profile under review', null, 'pending_review', 'profile_needs_id'],
    ['no ID row, profile published', null, 'published', null],
  ];

  it.each(cases)('%s', (_name, id, profileStatus, expected) => {
    expect(accountNotice(user(id, profileStatus), null, NOW)).toBe(expected);
  });

  it('says nothing once the verified notice is closed, or signed out', () => {
    const account = user(verified, null);
    expect(accountNotice(account, verifiedNoticeKey(account), NOW)).toBeNull();
    expect(accountNotice(null, null, NOW)).toBeNull();
  });
});
