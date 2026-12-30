import { describe, expect, it } from 'vitest';
import type { OwnIdVerification } from '@contracts/verification';
import type { AuthUser } from '@/features/auth/types';
import type { StorageLike } from '@/features/auth/session-cache';
import { CHANGE_PASSWORD_PATH, guardRedirect } from '@/features/auth/guard-redirect';
import {
  afterRegistrationPath,
  idStepPathFor,
  appealFormProblem,
  appealOpenUntil,
  clearDeclineNotice,
  readVerifiedSeen,
  rememberVerifiedSeen,
  showVerifiedNotice,
  verifiedNoticeKey,
  ID_STEP_PATH,
  idStanding,
  readDeclineNotice,
  storeDeclineNotice,
} from './status';

function user(idVerification: OwnIdVerification | null, mustChangePassword = false): AuthUser {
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
    profileStatus: null,
    rejectionReason: null,
    avatarUrl: null,
    pendingAvatarUrl: null,
    avatarRejectionReason: null,
    mustChangePassword,
    idVerification,
  };
}

const unsent: OwnIdVerification = { status: 'pending', submitted: false, reason: null };
const waiting: OwnIdVerification = { status: 'pending', submitted: true, reason: null };
const retry: OwnIdVerification = { status: 'declined_retry', submitted: true, reason: 'Blurred.' };
const verified: OwnIdVerification = { status: 'verified', submitted: true, reason: null };

function memoryStore(): StorageLike & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

describe('where an account stands', () => {
  it('needs an ID when none was sent, whether or not an older registration left a row', () => {
    expect(idStanding(user(null))).toBe('needed');
    expect(idStanding(user(unsent))).toBe('needed');
  });

  it('is waiting, sent back, or verified', () => {
    expect(idStanding(user(waiting))).toBe('review');
    expect(idStanding(user(retry))).toBe('declined');
    expect(idStanding(user(verified))).toBe('verified');
  });

  it('has no standing when signed out, or closed by its ID', () => {
    expect(idStanding(null)).toBeNull();
    expect(idStanding(undefined)).toBeNull();
    expect(idStanding(user({ status: 'declined_final', submitted: true, reason: 'x' }))).toBeNull();
    expect(idStanding(user({ status: 'appealed', submitted: true, reason: 'x' }))).toBeNull();
  });
});

describe('the signed-in guard', () => {
  it('sends a forced password change to its own page, and never away from it', () => {
    const locked = user(null, true);

    expect(guardRedirect(locked, '/directory')).toBe(CHANGE_PASSWORD_PATH);
    expect(guardRedirect(locked, ID_STEP_PATH)).toBe(CHANGE_PASSWORD_PATH);
    expect(guardRedirect(locked, CHANGE_PASSWORD_PATH)).toBeNull();
  });

  it('never sends anyone away over an ID', () => {
    for (const verification of [null, unsent, waiting, retry, verified]) {
      for (const path of ['/directory', '/messages', '/account/profile', '/postings/new', ID_STEP_PATH]) {
        expect(guardRedirect(user(verification), path), path).toBeNull();
      }
    }
  });
});

describe('the decline notice for the sign-in screen', () => {
  it('keeps a notice until it is cleared', () => {
    const store = memoryStore();
    storeDeclineNotice({ kind: 'retry', reason: 'The back is unreadable.' }, store);

    expect(readDeclineNotice(store)).toEqual({ kind: 'retry', reason: 'The back is unreadable.' });
    expect(readDeclineNotice(store)).not.toBeNull();
    clearDeclineNotice(store);
    expect(readDeclineNotice(store)).toBeNull();
  });

  it('keeps until when a not-from-Biliran decline can be appealed', () => {
    const store = memoryStore();
    const notice = { kind: 'final', reason: 'Ormoc address.', appealUntil: '2026-10-20T08:00:00.000Z' } as const;
    storeDeclineNotice(notice, store);

    expect(readDeclineNotice(store)).toEqual(notice);
  });

  it('ignores anything that is not a notice', () => {
    const store = memoryStore();
    storeDeclineNotice({ kind: 'nonsense' }, store);
    storeDeclineNotice({ kind: 'final', reason: 'x', appealUntil: 7 }, store);
    expect(store.items.size).toBe(0);

    store.setItem('bilikha:decline-notice', '{not json');
    expect(readDeclineNotice(store)).toBeNull();
  });

  it('works without storage at all', () => {
    expect(() => storeDeclineNotice({ kind: 'final', reason: 'x' }, null)).not.toThrow();
    expect(readDeclineNotice(null)).toBeNull();
  });
});

describe('"your ID is verified"', () => {
  const now = new Date('2026-10-13T08:00:00.000Z');
  const decidedAt = '2026-10-12T08:00:00.000Z';
  const justVerified = user({ status: 'verified', submitted: true, reason: null, decidedAt });

  it('shows for a week after the ID is verified', () => {
    expect(showVerifiedNotice(justVerified, null, now)).toBe(true);
    const longAgo = user({ status: 'verified', submitted: true, reason: null, decidedAt: '2026-10-05T08:00:00.000Z' });
    expect(showVerifiedNotice(longAgo, null, now)).toBe(false);
  });

  it('never shows while waiting, after a decline, for an account that needed none, or without a date', () => {
    for (const verification of [waiting, retry, null, verified]) {
      expect(showVerifiedNotice(user(verification), null, now)).toBe(false);
    }
    expect(showVerifiedNotice(user({ ...verified, decidedAt: 'not a date' }), null, now)).toBe(false);
    expect(showVerifiedNotice(null, null, now)).toBe(false);
  });

  it('stays closed once closed, until a later decision verifies it again', () => {
    const key = verifiedNoticeKey(justVerified)!;
    expect(showVerifiedNotice(justVerified, key, now)).toBe(false);

    const again = user({ status: 'verified', submitted: true, reason: null, decidedAt: '2026-10-13T07:00:00.000Z' });
    expect(showVerifiedNotice(again, key, now)).toBe(true);
  });

  it('remembers the closed notice on the device, and works without storage', () => {
    const store = memoryStore();
    expect(readVerifiedSeen(store)).toBeNull();
    rememberVerifiedSeen('u1:2026-10-12T08:00:00.000Z', store);
    expect(readVerifiedSeen(store)).toBe('u1:2026-10-12T08:00:00.000Z');

    expect(() => rememberVerifiedSeen('x', null)).not.toThrow();
    expect(readVerifiedSeen(null)).toBeNull();
  });
});

describe('the appeal on the sign-in screen', () => {
  const now = new Date('2026-10-13T08:00:00.000Z');
  const final = { kind: 'final' as const, reason: 'Ormoc address.' };

  it('is offered for a not-from-Biliran decline until its window closes', () => {
    expect(appealOpenUntil({ ...final, appealUntil: '2026-10-20T08:00:00.000Z' }, now)).toEqual(
      new Date('2026-10-20T08:00:00.000Z'),
    );
    expect(appealOpenUntil({ ...final, appealUntil: '2026-10-13T07:59:59.000Z' }, now)).toBeNull();
    expect(appealOpenUntil(final, now)).toBeNull();
    expect(appealOpenUntil({ kind: 'retry', reason: 'x', appealUntil: '2026-10-20T08:00:00.000Z' }, now)).toBeNull();
    expect(appealOpenUntil({ ...final, appealUntil: 'not a date' }, now)).toBeNull();
    expect(appealOpenUntil(null, now)).toBeNull();
  });

  it('needs the username, the password and a message of 20 characters', () => {
    const message = 'I live in Naval, Biliran, since last year.';
    expect(appealFormProblem({ username: '', password: 'p', message })).toBe('needsCredentials');
    expect(appealFormProblem({ username: 'juan', password: '', message })).toBe('needsCredentials');
    expect(appealFormProblem({ username: 'juan', password: 'p', message: `  ${'x'.repeat(19)}  ` })).toBe('tooShort');
    expect(appealFormProblem({ username: 'juan', password: 'p', message })).toBeNull();
  });
});

describe('where registration goes', () => {
  it('asks what brings them, then goes where the person was going, with no ID on the way', () => {
    const start = afterRegistrationPath('/creatives/ana?tab=offers&x=1');
    expect(start.startsWith('/welcome?next=')).toBe(true);
    expect(new URL(start, 'http://x').searchParams.get('next')).toBe('/creatives/ana?tab=offers&x=1');
  });

  it('carries no destination when there was none, or an unsafe one', () => {
    for (const next of [null, 'https://evil.example', '//evil.example']) {
      expect(afterRegistrationPath(next)).toBe('/welcome');
    }
  });
});

describe('going to add an ID', () => {
  it('comes back to where the person was', () => {
    expect(idStepPathFor('/messages/abc?offerId=1')).toBe('/welcome/id?next=%2Fmessages%2Fabc%3FofferId%3D1');
  });
});
