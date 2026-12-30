# Decision records

Short records of decisions with consequences, and the reasoning behind them.

They exist so nobody re-litigates a settled question from scratch — and so that
when a decision *should* be revisited, the reasoning that produced it is visible
rather than guessed at.

---

## Status

| Status | Means |
|---|---|
| **Accepted** | Decided and reflected in the code today |
| **Proposed** | Decided in principle, not yet built. Still open to change |
| **Superseded** | Replaced. Links to what replaced it. **Never deleted** |

A superseded record keeps its reasoning. "We tried X and moved to Y because Z"
is more valuable than a record that only shows Y.

---

## Writing one

Copy `_template.md`. Keep it under a page.

Write a record when a choice would be expensive to reverse, when you rejected a
reasonable alternative, or when the decision will look wrong to someone without
the context. Do not write one for choices with an obvious default.

Number sequentially. Never renumber.

---

## Log

| # | Decision | Status |
|---|---|---|
| [0001](./0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](./0002-pern-with-client-rendered-spa.md) | PERN with a client-rendered SPA | Accepted |
| [0003](./0003-postgres-native-search.md) | Postgres-native search, no PostGIS | Accepted (amended 2026-10-10) |
| [0004](./0004-unified-account-model.md) | Unified account, creative profile as a role | Accepted (refined by 0015) |
| [0005](./0005-organization-pages.md) | Public pages for organisations only | Accepted (amended by 0054) |
| [0006](./0006-asymmetric-reviews.md) | Asymmetric, restrained reputation | Proposed |
| [0007](./0007-phone-as-primary-identity.md) | Phone number as primary identity | Superseded by 0013 |
| [0008](./0008-publish-immediately-with-tiers.md) | Publish immediately with verification tiers | Proposed (narrowed by 0013; account ID check in 0057; offers and images superseded by 0058) |
| [0009](./0009-migrations-over-db-push.md) | Generated migrations over `db:push` | Accepted |
| [0010](./0010-theme-static-tokens.md) | `@theme static` for design tokens | Accepted |
| [0011](./0011-self-hosted-variable-fonts.md) | Self-hosted variable fonts | Accepted |
| [0012](./0012-versioned-api-prefix.md) | Versioned API prefix from day one | Accepted |
| [0013](./0013-username-password-auth-sprint-1.md) | Username and password auth for sprint 1 | Accepted |
| [0014](./0014-modular-monolith-architecture.md) | Modular monolith with feature slices | Accepted |
| [0015](./0015-clients-register-through-the-inquiry-flow.md) | Clients register through the inquiry flow | Partly superseded by 0017, 0020 |
| [0016](./0016-edits-never-unpublish.md) | Edits never un-publish; public edits flag for re-review | Accepted (offers and photos review their own changes, 0058) |
| [0017](./0017-sign-in-before-contacting.md) | Sign in before contacting a creative | Accepted |
| [0018](./0018-conversations-replace-one-shot-inquiries.md) | Conversations replace one-shot inquiries, in-app only | Accepted (amended by 0024) |
| [0019](./0019-one-account-creative-as-attachable-role.md) | One account; creative is a role you add | Accepted (amended by 0020) |
| [0020](./0020-location-required-biliran-only.md) | Location required at registration, Biliran only | Accepted (proved by an ID, 0057) |
| [0021](./0021-image-storage-and-upload-path.md) | Image storage, sized in the browser, uploaded directly | Accepted (scope and budget superseded by 0046; private ID bucket in 0057; cover sizes in 0061; photo quality in 0063) |
| [0022](./0022-offers-replace-portfolio.md) | Offers replace the portfolio; the directory indexes offers | Accepted (amended by 0046) |
| [0023](./0023-bottom-navigation-on-phones.md) | Bottom navigation on phones | Accepted |
| [0024](./0024-offers-attach-to-messages.md) | An offer attaches to a message, not a conversation | Accepted |
| [0025](./0025-client-postings-and-mirrored-home.md) | Client postings; Home shows the other side of the market | Accepted |
| [0026](./0026-dark-mode-follows-the-device.md) | Dark mode, following the device | Accepted |
| [0027](./0027-account-is-a-hub.md) | The account page is a hub, not a page | Accepted |
| [0028](./0028-suspension-is-enforced-per-request.md) | Suspension is enforced per request; content hidden by derivation | Accepted |
| [0029](./0029-work-agreements-not-invoices.md) | Work agreements, accepted by re-authentication | Accepted |
| [0030](./0030-notifications.md) | Notifications: a record, and two ways to deliver it | Accepted (four review notifications added by 0058, a fifth by 0061) |
| [0031](./0031-testing-strategy.md) | Tests run against a real database, at the service layer | Accepted |
| [0032](./0032-an-accepted-agreement-is-not-deleted.md) | An accepted agreement is not deleted | Accepted |
| [0033](./0033-ratings-earned-by-a-completed-agreement.md) | A rating is earned by a completed agreement | Accepted |
| [0034](./0034-navigation-transitions.md) | Navigation transitions use the browser's, not a library | Accepted |
| [0035](./0035-the-admin-area-is-a-layout.md) | The admin area is a layout, not five pages | Accepted (sections by subject, 0059) |
| [0036](./0036-persistent-chrome-holds-the-most-used-control.md) | Persistent chrome holds a surface's most-used control | Accepted |
| [0037](./0037-one-definition-of-an-api-shape.md) | One definition of an API shape, imported by both sides | Accepted |
| [0038](./0038-mode-is-a-role-you-are-in-not-a-filter.md) | Mode is a role you are in, not a filter you apply | Accepted |
| [0039](./0039-the-creative-dashboard-answers-what-to-do-next.md) | A creative's dashboard answers what to do next | Accepted |
| [0040](./0040-a-deploy-must-not-break-an-open-tab.md) | A deploy must not break an open tab | Accepted |
| [0041](./0041-ai-attribution-is-blocked-by-a-hook-not-a-rule.md) | AI attribution is blocked by a check, not by a rule | Accepted |
| [0042](./0042-main-is-staging-production-is-a-branch.md) | `main` deploys to staging; production is a branch it is promoted to | Accepted |
| [0043](./0043-only-reyxdz-merges-and-releases.md) | Only reyxdz merges and releases, and a pull request must be ready first | Accepted |
| [0044](./0044-navy-and-red-identity.md) | Navy and red identity, with Plus Jakarta Sans | Accepted |
| [0045](./0045-headings-stay-in-fraunces.md) | Set headings in Fraunces; keep Plus Jakarta Sans for UI and body | Accepted |
| [0046](./0046-offers-and-profiles-carry-audio-video-and-pdf.md) | Offers carry audio, video and PDF, through one checked upload pipeline | Accepted (production waits for Supabase Pro) |
| [0047](./0047-animated-icons-load-lazily-with-motion.md) | Animated icons use motion, loaded lazily behind their static icon | Accepted |
| [0048](./0048-one-radius-for-every-box.md) | One radius for every box | Accepted |
| [0049](./0049-the-database-is-the-taxonomy-source-of-truth.md) | The database is the taxonomy's source of truth; archiving replaces deletion | Accepted |
| [0050](./0050-loading-states-are-skeletons-of-the-page.md) | Loading states are skeletons of the page | Accepted |
| [0051](./0051-an-admin-reset-issues-a-one-time-password.md) | An admin reset issues a one-time password, revokes every session, and forces a change | Accepted |
| [0052](./0052-pull-requests-merge-by-squash-only.md) | Pull requests merge into `main` by squash only | Accepted |
| [0053](./0053-errors-are-reported-to-sentry-without-personal-data.md) | Errors are reported to Sentry, without personal data | Accepted |
| [0054](./0054-organisations-are-teams-of-creatives.md) | Organisations are teams of creatives, founded by one of them | Accepted |
| [0055](./0055-copy-is-translated-per-device-never-by-machine.md) | Language is a per-device choice, catalogues load on demand, and no string ships machine-translated | Accepted |
| [0056](./0056-link-previews-come-from-a-crawler-only-html-endpoint.md) | Link previews come from a crawler-only HTML endpoint | Accepted |
| [0057](./0057-new-accounts-are-verified-with-a-biliran-id.md) | New accounts are verified with a photo of a Biliran ID | Accepted (when it is asked for: 0065) |
| [0058](./0058-content-waits-for-approval-beside-what-is-public.md) | Offers and images wait for approval, beside what is already public | Accepted |
| [0059](./0059-the-admin-area-is-organised-by-subject.md) | The admin area is organised by what is being decided | Accepted |
| [0060](./0060-message-files-are-private-and-photos-audio-video-expire.md) | Message files are private, and photos, audio and video expire after 30 days | Accepted (amended 2026-10-19) |
| [0061](./0061-a-cover-is-a-reviewed-profile-image.md) | A cover is a reviewed profile image, stored at two fixed widths | Accepted |
| [0062](./0062-everything-runs-on-render-one-service-per-environment.md) | Everything runs on Render, one service per environment | Accepted |
| [0063](./0063-uploads-are-kept-small.md) | Uploads are kept small, and unused files are deleted every day | Accepted |
| [0064](./0064-a-craft-names-what-a-person-does.md) | A craft names what a person does | Accepted |
| [0065](./0065-an-id-is-needed-to-go-public-not-to-join.md) | An ID is needed to go public or make an agreement, not to join | Accepted |
