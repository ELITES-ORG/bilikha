import { describe, expect, it } from 'vitest';
import type { OwnIdVerification } from '@contracts/verification';
import type { AuthUser } from '@/features/auth/types';
import type { StorageLike } from '@/features/auth/session-cache';
import { CHANGE_PASSWORD_PATH, guardRedirect } from '@/features/auth/guard-redirect';
import {
  afterRegistrationPath,
  idStepPathFor,
  inRegistrationFlow,
  appealFormProblem,
  appealOpenUntil,
  clearDeclineNotice,
  readVerifiedSeen,
  rememberVerifiedSeen,
  showVerifiedNotice,
  verifiedNoticeKey,
  ID_STEP_PATH,
  isBrowseOnly,
  needsIdStep,
  readDeclineNotice,
  sentFromLockedPage,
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
  it('owes its ID when unsent or sent back, never when there is no verification', () => {
    expect(needsIdStep(user(unsent))).toBe(true);
    expect(needsIdStep(user(retry))).toBe(true);
    expect(needsIdStep(user(waiting))).toBe(false);
    expect(needsIdStep(user(verified))).toBe(false);
    expect(needsIdStep(user(null))).toBe(false);
    expect(needsIdStep(null)).toBe(false);
  });

  it('is browse-only while pending or sent back, and never without a verification', () => {
    expect(isBrowseOnly(user(unsent))).toBe(true);
    expect(isBrowseOnly(user(waiting))).toBe(true);
    expect(isBrowseOnly(user(retry))).toBe(true);
    expect(isBrowseOnly(user(verified))).toBe(false);
    expect(isBrowseOnly(user(null))).toBe(false);
  });
});

describe('the signed-in guard', () => {
  it('sends a forced password change first, and never away from its own page', () => {
    const locked = user(unsent, true);

    expect(guardRedirect(locked, '/directory', false)).toBe(CHANGE_PASSWORD_PATH);
    expect(guardRedirect(locked, ID_STEP_PATH, false)).toBe(CHANGE_PASSWORD_PATH);
    expect(guardRedirect(locked, CHANGE_PASSWORD_PATH, false)).toBeNull();
  });

  it('then sends an ID still owed to the ID step, and never away from it', () => {
    expect(guardRedirect(user(unsent), '/directory', false)).toBe(ID_STEP_PATH);
    expect(guardRedirect(user(retry), '/messages', false)).toBe(ID_STEP_PATH);
    expect(guardRedirect(user(unsent), ID_STEP_PATH, false)).toBeNull();
  });

  it('opens Account and Security without an ID, and nothing else of the account', () => {
    for (const account of [user(unsent), user(retry)]) {
      expect(guardRedirect(account, '/account', false)).toBeNull();
      expect(guardRedirect(account, '/account/security', false)).toBeNull();
      expect(guardRedirect(account, '/account/security/', false)).toBeNull();
      for (const path of ['/account/profile', '/account/offers', '/messages', '/history', '/notifications']) {
        expect(guardRedirect(account, path, false), path).toBe(ID_STEP_PATH);
      }
    }
    // A forced password change still comes first.
    expect(guardRedirect(user(unsent, true), '/account', false)).toBe(CHANGE_PASSWORD_PATH);
  });

  it('explains the ID step only to someone sent there from a locked page', () => {
    for (const from of ['/messages', '/messages/abc', '/history', '/notifications']) {
      expect(sentFromLockedPage(from), from).toBe(true);
    }
    for (const from of [undefined, null, '/welcome/profile', '/messages-of-mine', '/account/profile']) {
      expect(sentFromLockedPage(from), String(from)).toBe(false);
    }
  });

  it('cannot loop: following each redirect once always lands somewhere that stays', () => {
    for (const account of [user(unsent, true), user(unsent), user(retry, true), user(waiting)]) {
      let path = '/directory';
      for (let hop = 0; hop < 3; hop += 1) {
        const next = guardRedirect(account, path, false);
        if (!next) break;
        path = next;
      }
      expect(guardRedirect(account, path, false)).toBeNull();
    }
  });

  it("does not act on the device's remembered session, only on the server's answer", () => {
    expect(guardRedirect(user(unsent), '/directory', true)).toBeNull();
  });

  it('leaves a submitted, verified or legacy account where it is', () => {
    for (const verification of [waiting, verified, null]) {
      expect(guardRedirect(user(verification), '/account', false)).toBeNull();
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

describe('registration goes through the ID step', () => {
  // How the ID step and the intent page each read their own `next`.
  const nextOf = (path: string) => new URL(path, 'http://x').searchParams.get('next');

  it('goes to the ID step, then the intent question, then where the person was going', () => {
    const start = afterRegistrationPath('/creatives/ana?tab=offers&x=1');
    expect(start.startsWith('/welcome/id?next=')).toBe(true);

    const afterId = nextOf(start)!;
    expect(afterId.startsWith('/welcome?next=')).toBe(true);
    expect(inRegistrationFlow(afterId)).toBe(true);

    expect(nextOf(afterId)).toBe('/creatives/ana?tab=offers&x=1');
  });

  it('goes to the intent question with no destination when there was none, or an unsafe one', () => {
    expect(afterRegistrationPath(null)).toBe('/welcome/id?next=%2Fwelcome');
    expect(afterRegistrationPath('https://evil.example')).toBe('/welcome/id?next=%2Fwelcome');
    expect(afterRegistrationPath('//evil.example')).toBe('/welcome/id?next=%2Fwelcome');
  });

  it('counts the ID step as part of registration only on its way to the intent question', () => {
    expect(inRegistrationFlow('/welcome')).toBe(true);
    expect(inRegistrationFlow('/welcome?next=%2Fdirectory')).toBe(true);
    expect(inRegistrationFlow('/directory')).toBe(false);
    expect(inRegistrationFlow('/welcome/profile')).toBe(false);
  });
});

describe('signing in with an ID still owed', () => {
  it('goes to the ID step, keeping where the person was going', () => {
    expect(idStepPathFor('/creatives/ana')).toBe('/welcome/id?next=%2Fcreatives%2Fana');
  });

  it('adds nothing for the sign-in screen\'s own default', () => {
    expect(idStepPathFor('/')).toBe('/welcome/id');
  });
});
