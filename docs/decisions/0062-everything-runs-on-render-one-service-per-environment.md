# 0062. Everything runs on Render, one service per environment

- **Status:** Accepted (reyxdz, 2026-12-28)
- **Date:** 2026-12-28
- **Amends:** [0042](./0042-main-is-staging-production-is-a-branch.md) — the
  hosts, not the branches · [0053](./0053-errors-are-reported-to-sentry-without-personal-data.md)
  — what forwards `/e` · [0056](./0056-link-previews-come-from-a-crawler-only-html-endpoint.md)
  — what routes crawlers
- **Related:** [0040](./0040-a-deploy-must-not-break-an-open-tab.md) ·
  [0057](./0057-new-accounts-are-verified-with-a-biliran-id.md)

## Context

The website ran on Vercel and the API on Render, in two Render workspaces and
two personal accounts. reyxdz wants one place to run Bilikha and the
organisation's other projects, under one account.

Vercel did more than hold files. It forwarded `/api` so the session cookie
stayed first-party, gave crawlers their preview cards, forwarded error reports,
kept staging out of search results and set the cache headers. A Render static
site matches rules on the path only, so it cannot tell a crawler from a person.

## Decision

**One Render web service per environment serves the website and the API.**
`backend/src/modules/site/` does what Vercel did. The page and `/api` share an
origin because they are the same server, not because of a forwarding rule.

**The branch names the environment and Render names the address.** The build
reads `RENDER_GIT_BRANCH` and `RENDER_EXTERNAL_URL`. No hostname is written in
the application, so a new address needs no code.

**The settings are in `render.yaml`**, one Render project per product with a
Production and a Staging environment. Secrets stay in the dashboard.

**Production stays on a free instance for now, and the ID photo rule is
relaxed.** Production was to be always-on before ID verification was released,
because the pass that deletes ID photos runs inside the API. reyxdz chose to
release without it. A photo can now be deleted late, but it cannot be opened
late: no link to one is issued more than 7 days after the decision, whatever
the pass has done, and the pass runs a minute after every start.

**`bilikha.vercel.app` is shut down without a redirect.**

## Alternatives considered

**A Render static site plus the API service.** The page would load without
waiting for a sleeping server. Rejected: link previews on Facebook and
Messenger, which is how profiles are shared, would show the generic card.

**Render Starter for production (about $7 a month).** Never sleeps, and deletes
ID photos on time. Not chosen yet, on cost.

**An owned domain now.** The address would never change again. Deferred; the
address will change once more when it comes.

## Consequences

- **A sleeping service shows nothing for about a minute.** Before, the page
  appeared at once and only its data waited.
- **Both environments share one workspace's 750 free hours a month**, with any
  other free service in it. Running out suspends all of them until the next
  month. A paid service does not count.
- Shared links to the old address stop working, everyone signs in again, and an
  installed app must be installed again from the new address.
- There are no preview deployments for pull requests.
- An error report cannot be sent while the server is down.
- An owned domain needs one code change: `siteOrigin()` and the build read
  Render's address, which stays `onrender.com` when a domain is added.
- The rate limits now count the visitor. The old proxy count was wrong for
  Render, so visitors shared limits — see
  [Deployments](../reference/deployments.md#how-many-proxies).
