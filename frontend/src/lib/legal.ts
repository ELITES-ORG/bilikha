/**
 * Shared facts for the privacy notice and the terms of use.
 *
 * These live in one place because both documents cite them and because a date
 * or an address that disagrees between the two pages is worse than not having
 * one — a reader who spots the mismatch stops trusting either.
 */

/**
 * Who operates the registry: the personal information controller under
 * RA 10173. The province funds and runs Bilikha; Elites builds and maintains
 * the software for it. Named by the privacy notice and the site footer.
 */
export const LEGAL_OPERATOR = 'Provincial Government of Biliran';

/**
 * Where a person writes to exercise a right under RA 10173, or to reach
 * whoever runs the registry. Shown on both pages and in the site footer.
 *
 * Chosen by reyxdz on 2026-12-30 (issue #134). **Somebody must read this
 * inbox**: a privacy notice naming an address nobody reads looks answered and
 * is not. Change it here, and nowhere else, if the inbox changes.
 */
export const LEGAL_CONTACT = 'connect.with.elites@gmail.com';

/**
 * When these documents were last changed. Shown on both pages: a notice with no
 * date cannot be checked against what a person agreed to.
 */
export const LEGAL_LAST_UPDATED = '31 December 2026';

/**
 * Mirrors `CONSENT_VERSION` in `backend/src/modules/auth/auth.service.ts`,
 * which is stamped on every account at registration. Keep the two equal.
 *
 * 2026-09-15 stood while the documents described what the service had done
 * since launch. It moved to 2026-10-11 when the privacy notice began naming
 * Sentry and the transfer of error reports to the United States: processing
 * that started after the earlier version, so an account registered before it
 * agreed to a notice without them, and its stored version says so.
 *
 * 2026-10-13: the terms began listing audio, video and PDF on offers, and
 * saying uploads must be the uploader's own work or theirs to share; and the
 * notice began saying that searches which find nothing are counted by word and
 * day (issue #24) — again processing that started after the earlier version.
 * Both changed on staging the same day and reach production together.
 *
 * 2026-10-15: new accounts began adding a photo of their ID (ADR 0057, plan
 * 0053 Phase 5) — the notice gained "The photo of your ID", and the terms say
 * Bilikha is for people from Biliran.
 *
 * 2026-10-24: the notice began saying that photos, audio, video and PDFs can
 * be sent in messages, that only the two people can open them, and that all
 * but PDFs are deleted after 30 days (ADR 0060, plan 0060 Step 6.4).
 *
 * 2026-12-30: the notice began giving an address to write to, listing the
 * cover photo among what is public, and saying which details people can change
 * themselves (issue #134).
 *
 * 2026-12-31: an ID stopped being asked for at registration. The notice and the
 * terms say it is needed before a creative page goes public, and for a work
 * agreement or a job post (ADR 0065, issue #152).
 */
export const CONSENT_VERSION = '2026-12-31';
